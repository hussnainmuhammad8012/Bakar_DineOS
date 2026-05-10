import type { Pool } from "pg";

const DEFAULT_FREQ_THRESHOLD = Number(
  process.env["WASTAGE_FREQ_THRESHOLD_PER_STAFF_ITEM_7D"] ?? 3,
);
const DEFAULT_DAILY_COST_THRESHOLD = Number(
  process.env["WASTAGE_DAILY_BRANCH_COST_THRESHOLD_PKR"] ?? 0,
);

export async function runWastagePatternDetector(pool: Pool): Promise<{
  staffItemAlerts: number;
  branchDailyAlerts: number;
}> {
  const freqThreshold = Math.max(DEFAULT_FREQ_THRESHOLD, 1);
  const dailyCostThreshold = Math.max(DEFAULT_DAILY_COST_THRESHOLD, 0);

  // per-staff per-item burst: > N events over rolling 7d
  const staffItem = await pool.query(
    `
    SELECT
      wl.tenant_id,
      wl.outlet_id,
      wl.recorded_by AS user_id,
      wl.inventory_item_id,
      COUNT(*)::int AS event_count,
      COALESCE(SUM(wl.cost_pkr), 0)::numeric AS total_cost
    FROM waste_logs wl
    WHERE wl.occurred_at >= now() - interval '7 days'
    GROUP BY wl.tenant_id, wl.outlet_id, wl.recorded_by, wl.inventory_item_id
    HAVING COUNT(*) > $1
    `,
    [freqThreshold],
  );

  for (const row of staffItem.rows as Record<string, unknown>[]) {
    await pool.query(
      `
      INSERT INTO notifications (id, tenant_id, type, title, body, created_at)
      VALUES (
        gen_random_uuid(),
        $1,
        'wastage_pattern_alert',
        'Wastage pattern exceeded',
        $2,
        now()
      )
      `,
      [
        row["tenant_id"],
        JSON.stringify({
          rule: "item_86_frequency_exceeded",
          outlet_id: row["outlet_id"],
          user_id: row["user_id"],
          inventory_item_id: row["inventory_item_id"],
          event_count: row["event_count"],
          total_cost: row["total_cost"],
          window: "7d",
        }),
      ],
    );
  }

  // branch daily wastage cost threshold
  let daily = { rows: [] as Record<string, unknown>[] };
  if (dailyCostThreshold > 0) {
    daily = await pool.query(
      `
      SELECT
        wl.tenant_id,
        wl.outlet_id,
        date_trunc('day', wl.occurred_at) AS day_bucket,
        COALESCE(SUM(wl.cost_pkr), 0)::numeric AS total_cost
      FROM waste_logs wl
      WHERE wl.occurred_at >= now() - interval '2 days'
      GROUP BY wl.tenant_id, wl.outlet_id, date_trunc('day', wl.occurred_at)
      HAVING COALESCE(SUM(wl.cost_pkr), 0) > $1
      `,
      [dailyCostThreshold],
    );

    for (const row of daily.rows as Record<string, unknown>[]) {
      await pool.query(
        `
        INSERT INTO notifications (id, tenant_id, type, title, body, created_at)
        VALUES (
          gen_random_uuid(),
          $1,
          'wastage_cost_alert',
          'Daily branch wastage exceeded threshold',
          $2,
          now()
        )
        `,
        [
          row["tenant_id"],
          JSON.stringify({
            outlet_id: row["outlet_id"],
            day_bucket: row["day_bucket"],
            total_cost: row["total_cost"],
            threshold: dailyCostThreshold,
          }),
        ],
      );
    }
  }

  return {
    staffItemAlerts: staffItem.rows.length,
    branchDailyAlerts: daily.rows.length,
  };
}
