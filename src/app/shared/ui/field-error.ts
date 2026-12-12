import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { controlMessage } from './control-message';
import { AppIcon } from './icon';

/**
 * Shows the validation message of a control that has no {@link FormField} around it (a group of
 * checkboxes, a whole row of fields); `errorId` lets it be referenced with `aria-describedby`.
 */
@Component({
  selector: 'app-field-error',
  imports: [AppIcon],
  template: `
    <p
      [id]="errorId()"
      class="flex items-center gap-1.5 text-xs font-medium text-red-700"
      [class.mt-1.5]="message() !== null"
    >
      @if (message(); as text) {
        <app-icon name="circleAlert" size="1rem" />
        {{ text }}
      }
    </p>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldError {
  readonly control = input.required<AbstractControl>();
  readonly errorId = input.required<string>();

  protected readonly message = controlMessage(this.control);
}
