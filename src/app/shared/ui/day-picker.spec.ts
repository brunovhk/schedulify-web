import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { find } from '../testing/dom';
import { BOOKING_HORIZON_DAYS, dayFromToday } from '../formatters';
import { DayPicker, addDays, addMonths } from './day-picker';

describe('day arithmetic', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('keeps the day of the month, or the last day of a shorter one', () => {
    expect(addMonths('2026-01-15', 1)).toBe('2026-02-15');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-12-10', 1)).toBe('2027-01-10');
    expect(addMonths('2026-01-10', -1)).toBe('2025-12-10');
  });
});

@Component({
  selector: 'app-day-picker-host',
  imports: [ReactiveFormsModule, DayPicker],
  template: '<app-day-picker [min]="min" [max]="max" [formControl]="control" />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly min = dayFromToday();
  readonly max = dayFromToday(BOOKING_HORIZON_DAYS);
  readonly control = new FormControl('', { nonNullable: true });
}

@Component({
  selector: 'app-day-picker-alone',
  imports: [DayPicker],
  template: '<app-day-picker [min]="min" [max]="max" />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Alone {
  readonly min = dayFromToday();
  readonly max = dayFromToday(BOOKING_HORIZON_DAYS);
}

describe('DayPicker without a form', () => {
  it('can be used on its own: choosing a day marks it', async () => {
    const fixture = TestBed.createComponent(Alone);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const day = addDays(fixture.componentInstance.min, 1);

    find(element, `button[data-day="${day}"]`).click();
    await fixture.whenStable();

    expect(find(element, `button[data-day="${day}"]`).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('DayPicker', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const button = (day: string): HTMLButtonElement => {
    const match = find(element, `button[data-day="${day}"]`);
    if (!(match instanceof HTMLButtonElement)) {
      throw new Error('Not a button');
    }
    return match;
  };
  const named = (label: string): HTMLButtonElement => {
    const match = find(element, `button[aria-label="${label}"]`);
    if (!(match instanceof HTMLButtonElement)) {
      throw new Error('Not a button');
    }
    return match;
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement as HTMLElement;
    document.body.append(element);
    await fixture.whenStable();
  });

  afterEach(() => {
    element.remove();
  });

  it('shows the current month with today marked', () => {
    const { min } = fixture.componentInstance;

    expect(button(min).disabled).toBe(false);
    expect(button(min).getAttribute('aria-current')).toBe('date');
    expect(button(addDays(min, 1)).disabled).toBe(false);
  });

  it('does not let days after the last allowed one be chosen', async () => {
    const { max } = fixture.componentInstance;

    for (
      let step = 0;
      step < 4 && element.querySelector(`[data-day="${max}"]`) === null;
      step += 1
    ) {
      named('Next month').click();
      await fixture.whenStable();
    }

    expect(button(max).disabled).toBe(false);
    expect(named('Next month').disabled || button(addDays(max, 1)).disabled).toBe(true);
  });

  it('writes the chosen day to the form control and marks it', async () => {
    const day = addDays(fixture.componentInstance.min, 1);

    button(day).click();
    await fixture.whenStable();

    expect(fixture.componentInstance.control.value).toBe(day);
    expect(button(day).getAttribute('aria-pressed')).toBe('true');
    expect(fixture.componentInstance.control.touched).toBe(true);
  });

  it('shows the month of a value set from outside', async () => {
    const later = addDays(fixture.componentInstance.min, 45);

    fixture.componentInstance.control.setValue(later);
    await fixture.whenStable();

    expect(button(later).getAttribute('aria-pressed')).toBe('true');
  });

  it('changes the month with the buttons, within the allowed range', async () => {
    const { min } = fixture.componentInstance;

    expect(named('Previous month').disabled).toBe(true);
    named('Next month').click();
    await fixture.whenStable();

    expect(named('Previous month').disabled).toBe(false);
    expect(element.querySelector(`[data-day="${min}"]`)).toBeNull();
  });

  it('moves with the arrow keys and clamps at the edges of the range', async () => {
    const { min } = fixture.componentInstance;
    const press = async (key: string): Promise<void> => {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      );
      await fixture.whenStable();
    };

    button(min).focus();
    await press('ArrowRight');
    expect(document.activeElement).toBe(button(addDays(min, 1)));

    await press('ArrowDown');
    expect(document.activeElement).toBe(button(addDays(min, 8)));

    await press('ArrowLeft');
    await press('ArrowUp');
    await press('ArrowUp');
    // Cannot go before the first allowed day.
    expect(document.activeElement).toBe(button(min));
  });

  it('jumps a month with Page Down', async () => {
    const { min } = fixture.componentInstance;

    button(min).focus();
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(document.activeElement).toBe(button(addMonths(min, 1)));
  });

  it('can be disabled', async () => {
    fixture.componentInstance.control.disable();
    await fixture.whenStable();

    expect(button(fixture.componentInstance.min).disabled).toBe(true);
  });
});
