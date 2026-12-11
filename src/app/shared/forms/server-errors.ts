import { FormGroup } from '@angular/forms';
import { ValidationErrors } from '../models/api.model';

/**
 * Shows the first server message under each matching control until it is validated again.
 *
 * `aliases` maps API field names to control names; array items such as `service_ids.0`
 * are reported on the control that holds the whole array.
 */
export function applyServerErrors(
  form: FormGroup,
  errors: ValidationErrors,
  aliases: Readonly<Record<string, string>> = {},
): void {
  for (const [field, messages] of Object.entries(errors)) {
    const name = aliases[field] ?? field;
    const control = form.get(name) ?? form.get(name.split('.')[0] ?? name);

    control?.setErrors({ server: messages[0] });
    control?.markAsTouched();
  }
}

/** Clears server messages from the previous attempt by validating every control again. */
export function revalidate(form: FormGroup): void {
  Object.keys(form.controls).forEach((name) => {
    form.get(name)?.updateValueAndValidity();
  });
}
