import { BOOKING_HORIZON_DAYS, dayFromToday, formatDuration } from './formatters';

describe('formatDuration', () => {
  it.each([
    [5, '5 min'],
    [45, '45 min'],
    [60, '1 h'],
    [90, '1 h 30 min'],
    [480, '8 h'],
  ])('formats %i minutes as %s', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});

describe('dayFromToday', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives the day in UTC, today and ahead', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-01-31T23:30:00Z'));

    expect(dayFromToday()).toBe('2030-01-31');
    expect(dayFromToday(1)).toBe('2030-02-01');
    expect(dayFromToday(BOOKING_HORIZON_DAYS)).toBe('2030-05-01');
  });
});
