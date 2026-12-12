import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A thin bar along the top of a block that is reloading its content; it never takes space. */
@Component({
  selector: 'app-refresh-bar',
  host: {
    class: 'pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden rounded-full',
    'aria-hidden': 'true',
  },
  template: `
    @if (active()) {
      <div
        class="h-full w-1/4 bg-brand-600 motion-safe:animate-indeterminate motion-reduce:w-full"
      ></div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefreshBar {
  readonly active = input(false);
}
