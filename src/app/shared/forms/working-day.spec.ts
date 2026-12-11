import { FormControl, FormGroup } from '@angular/forms';
import { workingDay } from './working-day';

function day(values: Partial<Record<string, string | boolean>> = {}): FormGroup {
  return new FormGroup(
    {
      enabled: new FormControl(values['enabled'] ?? true),
      start_time: new FormControl(values['start_time'] ?? '09:00'),
      end_time: new FormControl(values['end_time'] ?? '17:00'),
      break_start: new FormControl(values['break_start'] ?? ''),
      break_end: new FormControl(values['break_end'] ?? ''),
    },
    { validators: workingDay },
  );
}

const message = (group: FormGroup): unknown => group.errors?.['message'];

describe('workingDay', () => {
  it('accepts a day with and without a break', () => {
    expect(day().valid).toBe(true);
    expect(day({ break_start: '12:00', break_end: '13:00' }).valid).toBe(true);
  });

  it('ignores a day that is off, whatever its times', () => {
    expect(day({ enabled: false, start_time: '', end_time: '' }).valid).toBe(true);
  });

  it('requires both times', () => {
    expect(message(day({ start_time: '' }))).toBe('Enter the start and end times.');
    expect(message(day({ end_time: '' }))).toBe('Enter the start and end times.');
  });

  it('requires the day to end after it starts', () => {
    expect(message(day({ start_time: '17:00', end_time: '09:00' }))).toBe(
      'The end time must be after the start time.',
    );
    expect(message(day({ start_time: '09:00', end_time: '09:00' }))).toBe(
      'The end time must be after the start time.',
    );
  });

  it('wants both break times or neither', () => {
    expect(message(day({ break_start: '12:00' }))).toBe('Set both break times, or neither.');
    expect(message(day({ break_end: '13:00' }))).toBe('Set both break times, or neither.');
  });

  it('keeps the break inside the working hours and in order', () => {
    const outside = 'The break must fall inside the working hours.';

    expect(message(day({ break_start: '09:00', break_end: '10:00' }))).toBe(outside);
    expect(message(day({ break_start: '16:00', break_end: '17:00' }))).toBe(outside);
    expect(message(day({ break_start: '13:00', break_end: '12:00' }))).toBe(outside);
  });
});
