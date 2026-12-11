import { AbstractControl, ValidationErrors } from '@angular/forms';

/**
 * Validates one weekday of a schedule form: a group with `enabled`, `start_time`, `end_time`,
 * `break_start` and `break_end` controls holding `HH:mm` strings (empty when unset).
 * `HH:mm` strings compare correctly as text.
 */
export function workingDay(group: AbstractControl): ValidationErrors | null {
  if (group.get('enabled')?.value !== true) {
    return null;
  }

  const start = text(group, 'start_time');
  const end = text(group, 'end_time');
  const breakStart = text(group, 'break_start');
  const breakEnd = text(group, 'break_end');

  if (start === '' || end === '') {
    return { message: 'Enter the start and end times.' };
  }
  if (end <= start) {
    return { message: 'The end time must be after the start time.' };
  }
  if ((breakStart === '') !== (breakEnd === '')) {
    return { message: 'Set both break times, or neither.' };
  }
  if (breakStart !== '' && (breakStart <= start || breakEnd <= breakStart || breakEnd >= end)) {
    return { message: 'The break must fall inside the working hours.' };
  }

  return null;
}

function text(group: AbstractControl, name: string): string {
  const value: unknown = group.get(name)?.value;

  return typeof value === 'string' ? value : '';
}
