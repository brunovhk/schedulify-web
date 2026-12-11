/** ISO-8601 weekdays, as the API numbers them. */
export const WEEKDAYS = [
  { number: 1, name: 'Monday' },
  { number: 2, name: 'Tuesday' },
  { number: 3, name: 'Wednesday' },
  { number: 4, name: 'Thursday' },
  { number: 5, name: 'Friday' },
  { number: 6, name: 'Saturday' },
  { number: 7, name: 'Sunday' },
] as const;

/** Working hours of one weekday; times are `HH:mm`. */
export interface ProviderSchedule {
  readonly id: number;
  readonly day_of_week: number;
  readonly day_name: string;
  readonly start_time: string;
  readonly end_time: string;
  readonly break_start: string | null;
  readonly break_end: string | null;
}

export interface WorkingDayInput {
  readonly day_of_week: number;
  readonly start_time: string;
  readonly end_time: string;
  readonly break_start: string | null;
  readonly break_end: string | null;
}
