import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type AvatarSize = 'sm' | 'md' | 'lg';

const SIZES: Readonly<Record<AvatarSize, string>> = {
  sm: 'size-8 text-xs',
  md: 'size-9 text-sm',
  lg: 'size-10 text-sm',
};

/** The initials of a name in a soft circle. Decorative: the name is always shown next to it. */
@Component({
  selector: 'app-avatar',
  template: `
    <span
      class="inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-800"
      [class]="sizeClass()"
      aria-hidden="true"
    >
      {{ initials() }}
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly size = input<AvatarSize>('md');

  protected readonly sizeClass = computed(() => SIZES[this.size()]);

  protected readonly initials = computed(() => {
    // Titles and suffixes such as "Dr." or "Jr." are not part of the initials.
    const words = this.name()
      .split(/\s+/)
      .filter((word) => word !== '' && !word.endsWith('.') && /^\p{L}/u.test(word));
    const first = words[0]?.charAt(0) ?? '';
    const last = words.length > 1 ? (words[words.length - 1]?.charAt(0) ?? '') : '';

    return (first + last).toUpperCase();
  });
}
