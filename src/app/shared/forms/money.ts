import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const AMOUNT = /^(\d+)(?:\.(\d{1,2}))?$/;

/** Converts an amount such as `90` or `90.5` to cents without floating-point arithmetic. */
export function toCents(amount: string): number | null {
  const match = AMOUNT.exec(amount.trim());

  if (match === null) {
    return null;
  }

  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** Accepts empty values (`required` covers those), well-formed amounts and amounts up to `maxCents`. */
export function price(maxCents: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value: unknown = control.value;

    if (typeof value !== 'string' || value.trim() === '') {
      return null;
    }

    const cents = toCents(value);

    if (cents === null) {
      return { price: true };
    }

    return cents > maxCents ? { max: { max: maxCents / 100, actual: cents / 100 } } : null;
  };
}
