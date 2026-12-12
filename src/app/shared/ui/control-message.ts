import { Signal, computed } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { scan, startWith, switchMap } from 'rxjs';
import { errorMessage } from '../forms/error-messages';

/**
 * The validation message of a control as a signal. Form controls are not signals, so a counter of
 * their events (always new) is what makes the view update. Call it in an injection context.
 */
export function controlMessage(control: Signal<AbstractControl | null>): Signal<string | null> {
  const changes = toSignal(
    toObservable(control).pipe(
      switchMap((current) =>
        current === null
          ? [0]
          : current.events.pipe(
              startWith(null),
              scan((count) => count + 1, 0),
            ),
      ),
    ),
  );

  return computed(() => {
    changes();
    const current = control();

    return current === null ? null : errorMessage(current);
  });
}
