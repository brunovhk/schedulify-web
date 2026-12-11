import { FormControl, FormGroup, Validators } from '@angular/forms';
import { errorMessage } from './error-messages';
import { price, toCents } from './money';
import { applyServerErrors, revalidate } from './server-errors';
import { multipleOf } from './validators';

function touched(control: FormControl): FormControl {
  control.markAsTouched();
  return control;
}

describe('toCents', () => {
  it.each([
    ['90', 9000],
    ['90.5', 9050],
    ['90.05', 9005],
    ['0.99', 99],
    [' 12.00 ', 1200],
    ['100000.00', 10_000_000],
  ])('converts %s to %i cents', (amount, cents) => {
    expect(toCents(amount)).toBe(cents);
  });

  it.each(['', 'abc', '1.234', '-5', '1,50', '.5', '1.'])('rejects "%s"', (amount) => {
    expect(toCents(amount)).toBeNull();
  });
});

describe('validators', () => {
  it('multipleOf only rejects numbers that are not divisible', () => {
    const validator = multipleOf(5);

    expect(validator(new FormControl(45))).toBeNull();
    expect(validator(new FormControl(null))).toBeNull();
    expect(validator(new FormControl(47))).toEqual({ multipleOf: { step: 5 } });
  });

  it('price accepts empty values, well-formed amounts and amounts up to the limit', () => {
    const validator = price(10_000);

    expect(validator(new FormControl(''))).toBeNull();
    expect(validator(new FormControl('100.00'))).toBeNull();
    expect(validator(new FormControl('abc'))).toEqual({ price: true });
    expect(validator(new FormControl('100.01'))).toEqual({ max: { max: 100, actual: 100.01 } });
  });
});

describe('errorMessage', () => {
  it('stays quiet until the control is touched', () => {
    expect(errorMessage(new FormControl('', Validators.required))).toBeNull();
  });

  it.each([
    [new FormControl('', Validators.required), 'This field is required.'],
    [new FormControl('x', Validators.email), 'Enter a valid email address.'],
    [new FormControl('abcd', Validators.maxLength(3)), 'Use at most 3 characters.'],
    [new FormControl(2, Validators.min(5)), 'Must be at least 5.'],
    [new FormControl(9, Validators.max(5)), 'Must be at most 5.'],
    [new FormControl(7, multipleOf(5)), 'Must be a multiple of 5.'],
    [new FormControl('x', price(100)), 'Enter an amount such as 90 or 90.50.'],
    [new FormControl('x', Validators.pattern(/^\d+$/)), 'Enter a valid value.'],
  ])('describes the first problem of a touched control', (control, message) => {
    expect(errorMessage(touched(control as FormControl))).toBe(message);
  });

  it('prefers the message of the server', () => {
    const control = touched(new FormControl('', Validators.required));
    control.setErrors({ server: 'Taken.', required: true });

    expect(errorMessage(control)).toBe('Taken.');
  });
});

describe('server errors', () => {
  function build(): FormGroup<{
    name: FormControl<string>;
    price: FormControl<string>;
    ids: FormControl<number[]>;
  }> {
    return new FormGroup({
      name: new FormControl('', { nonNullable: true }),
      price: new FormControl('', { nonNullable: true }),
      ids: new FormControl<number[]>([], { nonNullable: true }),
    });
  }

  it('maps aliases and array items to their controls', () => {
    const form = build();

    applyServerErrors(
      form,
      { name: ['Taken.'], price_cents: ['Too high.'], 'ids.0': ['Unknown.'], other: ['Ignored.'] },
      { price_cents: 'price' },
    );

    expect(form.controls.name.errors).toEqual({ server: 'Taken.' });
    expect(form.controls.price.errors).toEqual({ server: 'Too high.' });
    expect(form.controls.ids.errors).toEqual({ server: 'Unknown.' });
    expect(form.controls.name.touched).toBe(true);
  });

  it('clears messages when the form is validated again', () => {
    const form = build();
    applyServerErrors(form, { name: ['Taken.'] });

    revalidate(form);

    expect(form.valid).toBe(true);
  });
});
