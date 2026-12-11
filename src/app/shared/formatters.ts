/** Prices come from the API in cents without a currency; the demo data is in US dollars. */
export const CURRENCY_CODE = 'USD';

/**
 * The API stores and returns times in UTC, and working hours are wall-clock times in the same
 * zone, so the application shows every time in it too; mixing zones would make a slot look
 * outside the provider's hours.
 */
export const APP_TIME_ZONE = 'UTC';

const MINUTES_PER_HOUR = 60;

export function formatDuration(minutes: number): string {
  if (minutes < MINUTES_PER_HOUR) {
    return `${String(minutes)} min`;
  }

  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;

  return rest === 0 ? `${String(hours)} h` : `${String(hours)} h ${String(rest)} min`;
}

const MS_PER_DAY = 86_400_000;

/** A `YYYY-MM-DD` day in `APP_TIME_ZONE`, `offsetDays` from today. */
export function dayFromToday(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * MS_PER_DAY).toISOString().slice(0, 10);
}

/** How far ahead the API accepts bookings. */
export const BOOKING_HORIZON_DAYS = 90;
