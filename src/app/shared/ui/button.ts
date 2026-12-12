import { Directive, computed, input } from '@angular/core';
import { FOCUS_RING } from './classes';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm';

const BASE = `inline-flex items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap transition-colors ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-50`;

const VARIANTS: Readonly<Record<ButtonVariant, string>> = {
  primary: 'bg-brand-700 text-white shadow-sm hover:bg-brand-800',
  secondary: 'border border-slate-300 bg-white text-slate-800 shadow-sm hover:bg-slate-50',
  ghost: 'text-slate-700 hover:bg-slate-100',
  danger: 'bg-red-700 text-white shadow-sm hover:bg-red-800',
};

const SIZES: Readonly<Record<ButtonSize, string>> = {
  md: 'h-10 px-4 text-sm',
  sm: 'h-9 px-3 text-sm',
};

/** Styles a native `<button>` or `<a>`; the element keeps its own semantics and behaviour. */
@Directive({
  selector: 'button[appButton], a[appButton]',
  host: {
    '[class]': 'classes()',
    '[attr.aria-busy]': 'loading() ? "true" : null',
  },
})
export class AppButton {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  /** Marks the control as working; the label is expected to say so (for example "Saving…"). */
  readonly loading = input(false);

  protected readonly classes = computed(
    () =>
      `${BASE} ${VARIANTS[this.variant()]} ${SIZES[this.size()]}${this.loading() ? ' opacity-70' : ''}`,
  );
}

/** A square button that only shows an icon; callers must give it an `aria-label`. */
@Directive({
  selector: 'button[appIconButton]',
  host: {
    class: `inline-flex size-10 items-center justify-center rounded-control text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 ${FOCUS_RING}`,
  },
})
export class AppIconButton {}
