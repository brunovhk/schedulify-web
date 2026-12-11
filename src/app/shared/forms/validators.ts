import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Accepts empty values (`required` covers those) and numbers divisible by `step`. */
export function multipleOf(step: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value: unknown = control.value;

    return typeof value === 'number' && value % step !== 0 ? { multipleOf: { step } } : null;
  };
}
