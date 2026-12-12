import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { controlMessage } from './control-message';

/** Shows the validation message of a control; `errorId` lets inputs point at it with `aria-describedby`. */
@Component({
  selector: 'app-field-error',
  template: '<p [id]="errorId()" class="mt-1 min-h-5 text-sm text-red-700">{{ message() }}</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldError {
  readonly control = input.required<AbstractControl>();
  readonly errorId = input.required<string>();

  protected readonly message = controlMessage(this.control);
}
