import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiError } from '@ledger-lock/core/models';
import { AuthService } from '@ledger-lock/core/services';
import { RegisterComponent } from './register.component';

describe('RegisterComponent', () => {
  it('keeps submit disabled for weak passwords and updates live password checklist', () => {
    TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: { register: vi.fn() } }],
    });

    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    const setVal = (selector: string, val: string) => {
      const el = fixture.nativeElement.querySelector(selector) as HTMLInputElement;
      el.value = val;
      el.dispatchEvent(new Event('input'));
    };

    setVal('#reg-firstname', 'Sara');
    setVal('#reg-lastname', 'Mansour');
    setVal('#reg-email', 'sara@example.com');
    setVal('#reg-phone', '+201000000000');
    setVal('#reg-password', 'short');
    fixture.detectChanges();

    const submitBtn = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    const items = Array.from(
      fixture.nativeElement.querySelectorAll('ul[aria-label="Password requirements"] li'),
    ) as HTMLLIElement[];
    expect(items.length).toBe(5);
    expect(items[0].className).not.toContain('text-ledger-emerald-dark');
    expect(items[2].className).toContain('text-ledger-emerald-dark');

    setVal('#reg-password', 'StrongPass!1');
    setVal('#reg-confirm-password', 'Different!1');
    fixture.detectChanges();
    expect(submitBtn.disabled).toBe(true);

    setVal('#reg-confirm-password', 'StrongPass!1');
    fixture.detectChanges();
    expect(submitBtn.disabled).toBe(false);
    expect(items.every((li) => li.className.includes('text-ledger-emerald-dark'))).toBe(true);
  });

  it('auto-signs in after valid registration and navigates to /dashboard', () => {
    const registerSpy = vi.fn().mockReturnValue(
      of({
        id: '11111111-1111-1111-1111-111111111111',
        fullName: 'Sara Mansour',
        email: 'sara@example.com',
        phoneNumber: '+201000000000',
        role: 'CUSTOMER',
        verificationLevel: 'BASIC',
      }),
    );
    const loginSpy = vi.fn().mockReturnValue(
      of({
        id: '11111111-1111-1111-1111-111111111111',
        fullName: 'Sara Mansour',
        email: 'sara@example.com',
        phoneNumber: '+201000000000',
        role: 'CUSTOMER',
        verificationLevel: 'BASIC',
        active: true,
        manuallyBlocked: false,
        velocityBlockedUntil: null,
      }),
    );

    TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { register: registerSpy, login: loginSpy } },
      ],
    });

    const router = TestBed.inject(Router);
    const navByUrlSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    const setVal = (selector: string, val: string) => {
      const el = fixture.nativeElement.querySelector(selector) as HTMLInputElement;
      el.value = val;
      el.dispatchEvent(new Event('input'));
    };

    setVal('#reg-firstname', 'Sara');
    setVal('#reg-lastname', 'Mansour');
    setVal('#reg-email', 'sara@example.com');
    setVal('#reg-phone', '+201000000000');
    setVal('#reg-password', 'StrongPass!1');
    setVal('#reg-confirm-password', 'StrongPass!1');
    fixture.detectChanges();

    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(registerSpy).toHaveBeenCalled();
    expect(loginSpy).toHaveBeenCalledWith({
      email: 'sara@example.com',
      password: 'StrongPass!1',
    });
    expect(navByUrlSpy).toHaveBeenCalledWith('/dashboard');
  });

  it('falls back to /login with email param if auto-login fails after registration', () => {
    const registerSpy = vi.fn().mockReturnValue(
      of({
        id: '11111111-1111-1111-1111-111111111111',
        fullName: 'Sara Mansour',
        email: 'sara@example.com',
        phoneNumber: '+201000000000',
        role: 'CUSTOMER',
        verificationLevel: 'BASIC',
      }),
    );
    const loginSpy = vi.fn().mockReturnValue(throwError(() => new ApiError(401, 'Login failed')));

    TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { register: registerSpy, login: loginSpy } },
      ],
    });

    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    const setVal = (selector: string, val: string) => {
      const el = fixture.nativeElement.querySelector(selector) as HTMLInputElement;
      el.value = val;
      el.dispatchEvent(new Event('input'));
    };

    setVal('#reg-firstname', 'Sara');
    setVal('#reg-lastname', 'Mansour');
    setVal('#reg-email', 'sara@example.com');
    setVal('#reg-phone', '+201000000000');
    setVal('#reg-password', 'StrongPass!1');
    setVal('#reg-confirm-password', 'StrongPass!1');
    fixture.detectChanges();

    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(navSpy).toHaveBeenCalledWith(['/login'], {
      queryParams: { email: 'sara@example.com' },
    });
  });

  it('shows conflict error when email is already registered', () => {
    TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            register: () => throwError(() => new ApiError(409, 'Email already registered')),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    const setVal = (selector: string, val: string) => {
      const el = fixture.nativeElement.querySelector(selector) as HTMLInputElement;
      el.value = val;
      el.dispatchEvent(new Event('input'));
    };

    setVal('#reg-firstname', 'Sara');
    setVal('#reg-lastname', 'Mansour');
    setVal('#reg-email', 'sara@example.com');
    setVal('#reg-phone', '+201000000000');
    setVal('#reg-password', 'StrongPass!1');
    setVal('#reg-confirm-password', 'StrongPass!1');
    fixture.detectChanges();

    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(
      'Email already registered',
    );
  });
});
