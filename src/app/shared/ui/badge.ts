import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BadgeTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

const TONES: Readonly<Record<BadgeTone, string>> = {
  success: 'bg-green-50 text-green-800 ring-green-600/20',
  info: 'bg-blue-50 text-blue-800 ring-blue-600/20',
  warning: 'bg-amber-50 text-amber-900 ring-amber-600/30',
  danger: 'bg-red-50 text-red-800 ring-red-600/20',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-500/20',
};

/** A short status label. The text carries the meaning; the colour only reinforces it. */
@Component({
  selector: 'app-badge',
  template: `
    <span
      class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset"
      [class]="classes()"
    >
      @if (dot()) {
        <span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>
      }
      <ng-content />
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Badge {
  readonly tone = input<BadgeTone>('neutral');
  /** The small coloured dot before the text; chips that are not a status can leave it out. */
  readonly dot = input(true);

  protected readonly classes = computed(() => TONES[this.tone()]);
}
