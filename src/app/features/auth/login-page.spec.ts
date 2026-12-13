import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { testUser } from '../../core/auth/testing';
import { DEMO_ACCOUNTS } from './demo-accounts';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let element: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(LoginPage);
    element = fixture.nativeElement as HTMLElement;
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
  });

  function type(selector: string, value: string): void {
    const input = element.querySelector<HTMLInputElement>(selector);
    if (!input) {
      throw new Error(`Missing element: ${selector}`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function submit(): Promise<void> {
    element.querySelector('button')?.click();
    await fixture.whenStable();
  }

  function text(selector: string): string {
    return element.querySelector(selector)?.textContent.trim() ?? '';
  }

  it('validates before calling the API', async () => {
    type('#email', 'not-an-email');
    await submit();

    expect(text('#email-error')).toBe('Enter a valid email address.');
    expect(text('#password-error')).toBe('This field is required.');
    http.expectNone('/api/auth/login');
  });

  it('shows server errors under the field', async () => {
    type('#email', testUser.email);
    type('#password', 'wrong');
    await submit();

    http
      .expectOne('/api/auth/login')
      .flush(
        { errors: { email: ['The provided credentials are incorrect.'] } },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    await fixture.whenStable();

    expect(text('#email-error')).toBe('The provided credentials are incorrect.');
    expect(element.querySelector('button')?.disabled).toBe(false);
  });

  it('allows a retry when only the password is corrected', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    type('#email', testUser.email);
    type('#password', 'wrong');
    await submit();
    http
      .expectOne('/api/auth/login')
      .flush(
        { errors: { email: ['The provided credentials are incorrect.'] } },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    await fixture.whenStable();

    type('#password', 'password');
    await submit();

    http.expectOne('/api/auth/login').flush({ data: testUser });
  });

  it('disables the button while signing in and then opens the dashboard', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    type('#email', testUser.email);
    type('#password', 'password');
    await submit();

    expect(element.querySelector('button')?.disabled).toBe(true);
    http.expectOne('/api/auth/login').flush({ data: testUser });

    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('fills the form from a demo account, ready to sign in', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const admin = DEMO_ACCOUNTS[0];

    element.querySelector<HTMLButtonElement>('app-demo-access button')?.click();
    await fixture.whenStable();

    expect(element.querySelector<HTMLInputElement>('#email')?.value).toBe(admin?.email);
    expect(element.querySelector<HTMLInputElement>('#password')?.value).toBe(admin?.password);

    await submit();
    http.expectOne('/api/auth/login').flush({ data: testUser });
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('clears the errors of an earlier attempt when a demo account is picked', async () => {
    type('#email', testUser.email);
    type('#password', 'wrong');
    await submit();
    http
      .expectOne('/api/auth/login')
      .flush(
        { errors: { email: ['The provided credentials are incorrect.'] } },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    await fixture.whenStable();
    expect(text('#email-error')).not.toBe('');

    element.querySelector<HTMLButtonElement>('app-demo-access button')?.click();
    await fixture.whenStable();

    expect(text('#email-error')).toBe('');
  });
});
