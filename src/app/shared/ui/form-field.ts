import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  InjectionToken,
  Signal,
  computed,
  forwardRef,
  inject,
  input,
} from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { FOCUS_RING } from './classes';
import { controlMessage } from './control-message';
import { AppIcon } from './icon';

/** What a field shares with the control inside it. */
interface FormFieldContext {
  readonly describedBy: Signal<string | null>;
  readonly invalid: Signal<boolean>;
}

const FORM_FIELD = new InjectionToken<FormFieldContext>('FORM_FIELD');

/**
 * A label, a control, an optional hint and the validation message, wired together: the label
 * targets the control (`for`) and the control points at the hint and the message.
 *
 * ```html
 * <app-form-field label="Email" controlId="email" [control]="form.controls.email">
 *   <input id="email" appControl type="email" [formControl]="form.controls.email" />
 * </app-form-field>
 * ```
 */
@Component({
  selector: 'app-form-field',
  imports: [AppIcon],
  providers: [{ provide: FORM_FIELD, useExisting: forwardRef(() => FormField) }],
  host: { class: 'block' },
  template: `
    <label [attr.for]="controlId()" class="mb-1.5 block text-sm font-medium text-slate-800">
      {{ label() }}
      @if (optional()) {
        <span class="font-normal text-slate-600">(optional)</span>
      }
    </label>
    <ng-content />
    @if (hint(); as text) {
      <p [id]="hintId()" class="mt-1.5 text-xs text-slate-600">{{ text }}</p>
    }
    <p
      [id]="messageId()"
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
export class FormField implements FormFieldContext {
  readonly label = input.required<string>();
  /** The `id` of the control inside, so the label can target it. */
  readonly controlId = input.required<string>();
  readonly control = input<AbstractControl | null>(null);
  readonly hint = input<string | null>(null);
  readonly optional = input(false);
  /** Overrides the default `<controlId>-error` id of the message. */
  readonly errorId = input<string | null>(null);

  protected readonly message = controlMessage(this.control);

  protected readonly messageId = computed(() => this.errorId() ?? `${this.controlId()}-error`);
  protected readonly hintId = computed(() => `${this.controlId()}-hint`);

  readonly invalid = computed(() => this.message() !== null);
  readonly describedBy = computed(() => {
    const ids = [this.hint() === null ? null : this.hintId(), this.messageId()];

    return ids.filter((id) => id !== null).join(' ');
  });
}

const CONTROL =
  'block w-full rounded-control border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-500 hover:border-slate-400 focus:border-brand-600 disabled:bg-slate-100 disabled:text-slate-500';

/** Styles a text input, select or textarea and links it to its surrounding form field. */
@Directive({
  selector: 'input[appControl], select[appControl], textarea[appControl]',
  host: {
    '[class]': 'classes()',
    '[attr.aria-describedby]': 'field?.describedBy() ?? null',
    '[attr.aria-invalid]': 'field?.invalid() === true ? "true" : null',
  },
})
export class AppControl {
  protected readonly field = inject(FORM_FIELD, { optional: true });

  private readonly multiline =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName === 'TEXTAREA';

  protected readonly classes = computed(() => {
    const border = this.field?.invalid() === true ? 'border-red-600' : 'border-slate-300';
    const size = this.multiline ? 'min-h-24 py-2' : 'h-10';

    return `${CONTROL} ${border} ${size} ${FOCUS_RING}`;
  });
}
