import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { find } from '../testing/dom';
import { Skeleton } from './skeleton';
import { StatCard, StatStatus } from './stat-card';

@Component({
  selector: 'app-stat-host',
  imports: [StatCard],
  template: `
    <app-stat-card
      label="Clients"
      icon="contactRound"
      hint="Registered"
      link="/clients"
      linkLabel="Open clients"
      [status]="status()"
      [value]="30"
      (retry)="retries.set(retries() + 1)"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly status = signal<StatStatus>('loaded');
  readonly retries = signal(0);
}

describe('StatCard', () => {
  async function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();

    return {
      host: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement,
      settle: () => fixture.whenStable(),
    };
  }

  it('shows the number, its hint and a link to where the numbers come from', async () => {
    const { element } = await render();

    expect(element.textContent).toContain('Clients');
    expect(element.textContent).toContain('30');
    expect(element.textContent).toContain('Registered');
    expect(find(element, 'a').getAttribute('aria-label')).toBe('Open clients');
    expect(find(element, 'a').getAttribute('href')).toBe('/clients');
  });

  it('hides everything but a busy marker while loading', async () => {
    const { host, element, settle } = await render();

    host.status.set('loading');
    await settle();

    expect(find(element, 'app-stat-card').getAttribute('aria-busy')).toBe('true');
    expect(element.querySelector('a')).toBeNull();
    expect(element.textContent).not.toContain('30');
  });

  it('says what failed and lets the user try again', async () => {
    const { host, element, settle } = await render();

    host.status.set('error');
    await settle();
    expect(element.textContent).toContain('Could not load');

    find(element, 'button[aria-label="Try loading clients again"]').click();
    await settle();
    expect(host.retries()).toBe(1);
    expect(element.querySelector('a')).toBeNull();
  });
});

describe('Skeleton schedule variant', () => {
  it('renders rows shaped like schedule rows', async () => {
    const fixture = TestBed.createComponent(Skeleton);
    fixture.componentRef.setInput('variant', 'schedule');
    fixture.componentRef.setInput('count', 3);
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('li[data-skeleton-row]')).toHaveLength(3);
    expect(find(element, 'ul').getAttribute('aria-hidden')).toBe('true');
  });
});
