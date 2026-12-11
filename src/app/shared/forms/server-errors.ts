import { FormGroup } from '@angular/forms';
import { ValidationErrors } from '../models/api.model';

/** Shows the first server message under each matching control until it is validated again. */
export function applyServerErrors(form: FormGroup, errors: ValidationErrors): void {
  for (const [field, messages] of Object.entries(errors)) {
    const control = form.get(field);

    control?.setErrors({ server: messages[0] });
    control?.markAsTouched();
  }
}
