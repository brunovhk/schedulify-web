import { Directive } from '@angular/core';

/** The white, softly bordered surface every block of content sits on. */
@Directive({
  selector: '[appCard]',
  host: { class: 'rounded-card border border-slate-200 bg-white shadow-card' },
})
export class AppCard {}
