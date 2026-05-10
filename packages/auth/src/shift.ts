import { toZonedTime, format } from 'date-fns-tz';

export interface ShiftRestriction {
  day_of_week: number;
  allowed_from_pkt: string; // "09:00:00"
  allowed_to_pkt: string;   // "17:00:00"
  crosses_midnight: boolean;
}

export function isWithinShiftHours(restrictions: ShiftRestriction[], nowTimestampMs: number = Date.now()): boolean {
  if (!restrictions || restrictions.length === 0) {
    // If no restrictions are defined, assume permitted
    return true;
  }

  // Convert current time to Pakistan Standard Time
  const timeZone = 'Asia/Karachi';
  const pktDate = toZonedTime(nowTimestampMs, timeZone);
  
  // day_of_week in PostgreSQL/date-fns: 0 = Sunday, 1 = Monday
  const currentDay = pktDate.getDay();
  const currentHourMinSec = format(pktDate, 'HH:mm:ss'); // "14:30:00"

  // Find restrictions for today
  const todayRestrictions = restrictions.filter(r => r.day_of_week === currentDay);
  
  // Also check yesterday's restrictions if they cross midnight
  const yesterday = currentDay === 0 ? 6 : currentDay - 1;
  const yesterdayRestrictions = restrictions.filter(r => r.day_of_week === yesterday && r.crosses_midnight);

  for (const r of todayRestrictions) {
    if (r.crosses_midnight) {
      // e.g. 20:00:00 to 04:00:00. Today, we are valid if > 20:00:00
      if (currentHourMinSec >= r.allowed_from_pkt) return true;
    } else {
      // standard e.g. 09:00:00 to 17:00:00
      if (currentHourMinSec >= r.allowed_from_pkt && currentHourMinSec <= r.allowed_to_pkt) return true;
    }
  }

  for (const r of yesterdayRestrictions) {
    // We are on the 'next day' portion of a shift that started yesterday
    if (currentHourMinSec <= r.allowed_to_pkt) return true;
  }

  return false;
}
