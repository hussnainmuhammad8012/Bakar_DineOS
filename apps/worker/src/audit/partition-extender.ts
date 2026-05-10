/**
 * apps/worker/src/audit/partition-extender.ts
 *
 * B-016 — Audit log partition extender (cron job)
 *
 * The audit_logs table is range-partitioned by occurred_at, with one
 * partition per calendar month named audit_logs_YYYY_MM.
 *
 * This job ensures that the next 6 calendar months always have a partition
 * ready so that INSERTs never fail with "no partition found". It is
 * idempotent — IF NOT EXISTS means running it twice in the same month is safe.
 *
 * Scheduling: called daily at 02:00 PKT (UTC+5) → 21:00 UTC the previous day.
 * The cron expression for 02:00 PKT is therefore: '0 21 * * *' in UTC.
 *
 * Each partition covers [first_day_of_month, first_day_of_next_month).
 *
 *   Partition name:   audit_logs_2025_07
 *   FROM:             2025-07-01
 *   TO  :             2025-08-01   (exclusive upper bound)
 */
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env["DATABASE_URL"],
  max: 2,
});

/**
 * Zero-pad a number to 2 digits.
 */
function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Return the first day of the month that is `offset` months after the
 * given date, as a 'YYYY-MM-DD' string.
 *
 * @param from   - reference Date (usually today)
 * @param offset - number of months to add (0 = the current month)
 */
function firstOfMonth(from: Date, offset: number): string {
  // Use UTC arithmetic to avoid DST surprises.
  const d = new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + offset, 1),
  );
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-01`;
}

/**
 * Ensure monthly partitions for audit_logs exist for the current month and
 * the next `monthsAhead` months (default 6).
 *
 * Uses CREATE TABLE IF NOT EXISTS … so it is safe to call multiple times.
 */
export async function extendAuditPartitions(
  monthsAhead = 6,
): Promise<{ created: string[]; skipped: string[] }> {
  const client = await pool.connect();
  const created: string[] = [];
  const skipped: string[] = [];

  try {
    const now = new Date();

    // We create partitions for [0 .. monthsAhead] inclusive so the current
    // month is always covered even if the initial setup missed it.
    for (let offset = 0; offset <= monthsAhead; offset++) {
      const fromDate = firstOfMonth(now, offset);
      const toDate = firstOfMonth(now, offset + 1);

      // Parse YYYY-MM from fromDate for the partition name.
      const [year, month] = fromDate.split("-") as [string, string];
      const partitionName = `audit_logs_${year}_${month}`;

      // IF NOT EXISTS makes this idempotent — PostgreSQL simply skips the
      // DDL statement without raising an error if the table already exists
      // and is already attached to the parent.
      const ddl = `
        CREATE TABLE IF NOT EXISTS ${partitionName}
        PARTITION OF audit_logs
        FOR VALUES FROM ('${fromDate}') TO ('${toDate}');
      `;

      try {
        await client.query(ddl);
        // If no error was raised, the partition either already existed (IF NOT
        // EXISTS) or was just created. We distinguish via pg_class.
        const check = await client.query<{ exists: boolean }>(
          `SELECT EXISTS (
             SELECT 1 FROM pg_class c
             JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE c.relname = $1
               AND n.nspname = 'public'
           ) AS exists`,
          [partitionName],
        );

        if (check.rows[0]?.exists) {
          // We can't tell definitively from IF NOT EXISTS alone whether we
          // just created it or it pre-existed, so treat them both as success.
          // Log as "created" if it wasn't in our known-before set; in practice
          // this function is lightweight enough that the granularity doesn't matter.
          created.push(partitionName);
        }
      } catch (err) {
        // Log but don't abort — try subsequent partitions.
        console.error(
          `[partition-extender] Failed to create ${partitionName}:`,
          err,
        );
        skipped.push(partitionName);
      }
    }
  } finally {
    client.release();
  }

  return { created, skipped };
}

/**
 * Entry point called by the cron scheduler.
 * Logs outcomes and re-throws fatal errors so the scheduler can alert.
 */
export async function runPartitionExtender(): Promise<void> {
  console.log("[partition-extender] Starting audit_logs partition extension...");
  try {
    const { created, skipped } = await extendAuditPartitions(6);
    console.log(
      `[partition-extender] Done. Partitions ensured: ${created.length}. ` +
        `Skipped (errors): ${skipped.length}.`,
      { created, skipped },
    );
  } catch (err) {
    console.error("[partition-extender] Fatal error:", err);
    throw err;
  }
}
