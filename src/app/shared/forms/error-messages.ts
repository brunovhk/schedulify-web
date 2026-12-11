import { AbstractControl } from '@angular/forms';

function hasKey<K extends string>(value: unknown, key: K): value is Record<K, number> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<K, unknown>)[key] === 'number'
  );
}

/** A human-readable message for the first problem of a control, or null when it is fine. */
export function errorMessage(control: AbstractControl): string | null {
  if (!control.touched || control.errors === null) {
    return null;
  }

  const errors = control.errors;
  const server: unknown = errors['server'];
  const length: unknown = errors['maxlength'];
  const min: unknown = errors['min'];
  const max: unknown = errors['max'];
  const step: unknown = errors['multipleOf'];

  if (typeof server === 'string') {
    return server;
  }
  if (typeof errors['message'] === 'string') {
    return errors['message'];
  }
  if ('required' in errors) {
    return 'This field is required.';
  }
  if ('price' in errors) {
    return 'Enter an amount such as 90 or 90.50.';
  }
  if ('email' in errors) {
    return 'Enter a valid email address.';
  }
  if (hasKey(length, 'requiredLength')) {
    return `Use at most ${String(length.requiredLength)} characters.`;
  }
  if (hasKey(min, 'min')) {
    return `Must be at least ${String(min.min)}.`;
  }
  if (hasKey(max, 'max')) {
    return `Must be at most ${String(max.max)}.`;
  }
  if (hasKey(step, 'step')) {
    return `Must be a multiple of ${String(step.step)}.`;
  }

  return 'Enter a valid value.';
}
