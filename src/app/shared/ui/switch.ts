import { Directive } from '@angular/core';
import { FOCUS_RING } from './classes';

/**
 * Turns a native checkbox into an on/off switch. It is still an `<input type="checkbox">`, so
 * forms, labels and the keyboard work as usual; `role="switch"` tells assistive technology.
 */
@Directive({
  selector: 'input[type=checkbox][appSwitch]',
  host: {
    role: 'switch',
    class: `relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-slate-300 transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-white before:shadow-sm before:transition-transform checked:bg-brand-700 checked:before:translate-x-5 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`,
  },
})
export class AppSwitch {}
