/**
 * M-003 — Critical alert push notifications
 *
 * Sends Expo push notifications to owner's mobile device for:
 * - Branch offline > 5 min
 * - Void request pending
 * - Shift close anomaly (cash discrepancy > Rs 500)
 * - FBR submission failure
 * - PIN lockout
 * - Revenue milestone alerts
 *
 * Uses Expo's push notification service.
 */

interface PushTokenRecord {
  user_id: string;
  expo_push_token: string;
  platform: 'ios' | 'android';
}

interface CriticalAlert {
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  priority: 'default' | 'high' | 'critical';
  sound: boolean;
  badge?: number;
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/**
 * Send push notifications via Expo's push service.
 */
export async function sendExpoPushNotifications(
  tokens: string[],
  alert: CriticalAlert,
): Promise<{ sent: number; failed: number; errors: string[] }> {
  if (tokens.length === 0) {
    return { sent: 0, failed: 0, errors: ['No push tokens available'] };
  }

  const messages = tokens.map(token => ({
    to: token,
    sound: alert.sound ? 'default' : undefined,
    title: alert.title,
    body: alert.body,
    data: alert.data,
    priority: alert.priority === 'critical' ? 'high' : alert.priority,
    badge: alert.badge,
    channelId: alert.priority === 'critical' ? 'critical-alerts' : 'default',
  }));

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  // Batch in chunks of 100 (Expo limit)
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Accept-Encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(chunk),
      });

      const result = await response.json();
      if (result.data) {
        for (const ticket of result.data) {
          if (ticket.status === 'ok') sent++;
          else { failed++; errors.push(ticket.message ?? 'Unknown error'); }
        }
      }
    } catch (err: any) {
      failed += chunk.length;
      errors.push(err.message);
    }
  }

  return { sent, failed, errors };
}

/**
 * Get push tokens for a tenant's owner/manager users.
 */
export async function getOwnerPushTokens(
  pool: any,
  tenantId: string,
): Promise<string[]> {
  const result = await pool.query(
    `SELECT dpt.expo_push_token
     FROM device_push_tokens dpt
     JOIN users u ON dpt.user_id = u.id AND u.tenant_id = $1
     JOIN user_role_assignments ura ON u.id = ura.user_id AND ura.tenant_id = $1
     WHERE ura.role_key IN ('owner', 'brand_manager', 'general_manager')
       AND dpt.is_active = true`,
    [tenantId],
  );
  return result.rows.map((r: any) => r.expo_push_token);
}

/**
 * Build alert for common critical scenarios.
 */
export const ALERT_BUILDERS = {
  branchOffline: (outletName: string, minutesOffline: number): CriticalAlert => ({
    type: 'branch_offline',
    title: '🔴 Branch Offline',
    body: `${outletName} has been offline for ${minutesOffline} minutes`,
    priority: 'critical',
    sound: true,
  }),

  voidRequest: (billNumber: string, amount: number, cashierName: string): CriticalAlert => ({
    type: 'void_request',
    title: '⚠️ Void Request',
    body: `Bill #${billNumber} (Rs ${amount}) — requested by ${cashierName}`,
    data: { screen: 'VoidApproval' },
    priority: 'high',
    sound: true,
    badge: 1,
  }),

  cashDiscrepancy: (outletName: string, discrepancy: number): CriticalAlert => ({
    type: 'cash_discrepancy',
    title: '💰 Cash Discrepancy',
    body: `${outletName}: Rs ${Math.abs(discrepancy)} ${discrepancy > 0 ? 'over' : 'short'}`,
    priority: 'high',
    sound: true,
  }),

  fbrFailure: (outletName: string, invoiceCount: number): CriticalAlert => ({
    type: 'fbr_failure',
    title: '📋 FBR Submission Failed',
    body: `${invoiceCount} invoice(s) failed at ${outletName}. Manual review needed.`,
    priority: 'critical',
    sound: true,
  }),

  pinLockout: (userName: string, outletName: string): CriticalAlert => ({
    type: 'pin_lockout',
    title: '🔒 PIN Lockout',
    body: `${userName} locked out after 5 failed PINs at ${outletName}`,
    priority: 'high',
    sound: true,
  }),

  revenueMilestone: (amount: number, period: string): CriticalAlert => ({
    type: 'revenue_milestone',
    title: '🎉 Revenue Milestone',
    body: `Rs ${amount.toLocaleString()} in ${period}!`,
    priority: 'default',
    sound: false,
  }),
};
