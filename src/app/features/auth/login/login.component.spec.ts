import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { ApiError } from '@ledger-lock/core/models';
import { AuthService } from '@ledger-lock/core/services';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  it('disables submit button while request is in flight and navigates on success', () => {
    const response$ = new Subject<unknown>();
    const loginSpy = vi.fn().mockReturnValue(response$);

    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: { login: loginSpy } }],
    });

    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    const emailInput = fixture.nativeElement.querySelector('#login-email') as HTMLInputElement;
    const passInput = fixture.nativeElement.querySelector('#login-password') as HTMLInputElement;
    const submitBtn = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;

    emailInput.value = 'eyad@example.com';
    emailInput.dispatchEvent(new Event('input'));
    passInput.value = 'StrongPass!1';
    passInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(submitBtn.disabled).toBe(false);
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(submitBtn.disabled).toBe(true);
    expect(submitBtn.textContent).toContain('Signing in...');

    response$.next({ fullName: 'Eyad Sharkawy' });
    response$.complete();
    fixture.detectChanges();

    expect(submitBtn.disabled).toBe(false);
    expect(navSpy).toHaveBeenCalledWith('/dashboard');
  });

  it('displays normalized error message when login fails', () => {
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            login: () => throwError(() => new ApiError(401, 'Invalid credentials')),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    const emailInput = fixture.nativeElement.querySelector('#login-email') as HTMLInputElement;
    const passInput = fixture.nativeElement.querySelector('#login-password') as HTMLInputElement;
    emailInput.value = 'eyad@example.com';
    emailInput.dispatchEvent(new Event('input'));
    passInput.value = 'wrong';
    passInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(
      'Invalid credentials',
    );
  });

  it('ignores invalid empty submit', () => {
    const loginSpy = vi.fn().mockReturnValue(of({}));
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: { login: loginSpy } }],
    });

    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    expect(loginSpy).not.toHaveBeenCalled();
  });
});
