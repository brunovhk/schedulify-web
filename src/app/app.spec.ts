import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { NotificationService } from './core/notifications/notification.service';

describe('App', () => {
  it('renders the router outlet and dismissible notifications', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    const element = fixture.nativeElement as HTMLElement;
    TestBed.inject(NotificationService).show('Something failed.');
    await fixture.whenStable();

    expect(element.querySelector('router-outlet')).not.toBeNull();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Something failed.');

    element.querySelector('button')?.click();
    await fixture.whenStable();
    expect(element.querySelector('[role="alert"]')?.textContent.trim()).toBe('');
  });
});
