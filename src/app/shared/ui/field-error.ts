import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { scan, startWith, switchMap } from 'rxjs';
import { errorMessage } from '../forms/error-messages';

/** Shows the validation message of a control; `errorId` lets inputs point at it with `aria-describedby`. */
@Component({
  selector: 'app-field-error',
  template: '<p [id]="errorId()" class="mt-1 min-h-5 text-sm text-red-700">{{ message() }}</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldError {
  readonly control = input.required<AbstractControl>();
  readonly errorId = input.required<string>();

  /** Form controls are not signals, so a counter of their events (always new) drives the view. */
  private readonly changes = toSignal(
    toObservable(this.control).pipe(
      switchMap((control) =>
        control.events.pipe(
          startWith(null),
          scan((count) => count + 1, 0),
        ),
      ),
    ),
  );

  protected readonly message = computed(() => {
    this.changes();
    return errorMessage(this.control());
  });
}
