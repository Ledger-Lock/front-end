import { Location } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { normalizeHttpError } from '../../../core/models';
import { AuthService, ToastService } from '../../../core/services';
import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

interface PasswordRule {
  key: string;
  label: string;
  test: (value: string) => boolean;
}

const PASSWORD_RULES: PasswordRule[] = [
  { key: 'minLength', label: 'At least 8 characters', test: (v) => v.length >= 8 },
  { key: 'uppercase', label: 'One uppercase letter (A-Z)', test: (v) => /[A-Z]/.test(v) },
  { key: 'lowercase', label: 'One lowercase letter (a-z)', test: (v) => /[a-z]/.test(v) },
  { key: 'number', label: 'One number (0-9)', test: (v) => /\d/.test(v) },
  {
    key: 'special',
    label: 'One special character (!@#$...)',
    test: (v) => /[^A-Za-z0-9]/.test(v),
  },
];

function strongPasswordValidator(control: AbstractControl<string>): ValidationErrors | null {
  const value = control.value ?? '';
  const allMet = PASSWORD_RULES.every((rule) => rule.test(value));
  return allMet ? null : { weakPassword: true };
}

function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value as string | undefined;
  const confirm = group.get('confirmPassword')?.value as string | undefined;
  if (!confirm) {
    return null;
  }
  return password === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, BrandLogoComponent, IconComponent],
  template: `
    <div
      class="min-h-screen flex flex-col justify-center bg-canvas-cream px-4 py-12 text-ink-black"
    >
      <div class="mx-auto w-full max-w-md">
        <div class="mb-8 flex justify-center">
          <a routerLink="/" aria-label="Ledger Lock home">
            <app-brand-logo size="md" />
          </a>
        </div>

        <section class="surface-stadium bg-lifted-cream p-8 sm:p-10 card-halo">
          <div class="mb-3">
            <button
              type="button"
              (click)="goBack()"
              class="inline-flex items-center gap-1 text-xs font-medium text-granite transition-colors hover:text-ink-black hover:underline"
            >
              <app-icon name="arrow-left" [size]="14" />
              <span>Back</span>
            </button>
          </div>
          <span class="eyebrow-label">New Customer Account</span>
          <h1 class="mt-3 text-3xl font-medium tracking-[-0.02em] text-ink-black">
            Create your account
          </h1>
          <p class="mt-2 text-sm text-granite">
            Open a Ledger Lock account to pay utility bills and track every transaction in one
            place.
          </p>

          @if (errorMessage()) {
            <div
              role="alert"
              class="mt-5 flex items-start gap-2.5 rounded-[20px] border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
            >
              <app-icon name="alert" [size]="18" class="mt-0.5 text-rose-700" />
              <span>{{ errorMessage() }}</span>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" class="mt-6 space-y-4">
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="reg-firstname" class="block text-sm font-medium text-ink-black">
                  First name
                </label>
                <input
                  id="reg-firstname"
                  type="text"
                  formControlName="firstName"
                  autocomplete="given-name"
                  placeholder="First name"
                  class="mt-1.5 min-h-11 w-full rounded-[20px] border border-dust-taupe bg-white px-4 py-2.5 text-sm text-ink-black placeholder:text-slate-gray focus:border-ink-black focus:outline-none"
                />
                @if (form.controls.firstName.touched && form.controls.firstName.invalid) {
                  <p class="mt-1 text-xs text-rose-700">First name is required.</p>
                }
              </div>

              <div>
                <label for="reg-lastname" class="block text-sm font-medium text-ink-black">
                  Last name
                </label>
                <input
                  id="reg-lastname"
                  type="text"
                  formControlName="lastName"
                  autocomplete="family-name"
                  placeholder="Last name"
                  class="mt-1.5 min-h-11 w-full rounded-[20px] border border-dust-taupe bg-white px-4 py-2.5 text-sm text-ink-black placeholder:text-slate-gray focus:border-ink-black focus:outline-none"
                />
                @if (form.controls.lastName.touched && form.controls.lastName.invalid) {
                  <p class="mt-1 text-xs text-rose-700">Last name is required.</p>
                }
              </div>
            </div>

            <div>
              <label for="reg-email" class="block text-sm font-medium text-ink-black">
                Email address
              </label>
              <input
                id="reg-email"
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="Enter your email"
                class="mt-1.5 min-h-11 w-full rounded-[20px] border border-dust-taupe bg-white px-4 py-2.5 text-sm text-ink-black placeholder:text-slate-gray focus:border-ink-black focus:outline-none"
              />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <p class="mt-1 text-xs text-rose-700">Enter a valid email address.</p>
              }
            </div>

            <div>
              <label for="reg-phone" class="block text-sm font-medium text-ink-black">
                Phone number
              </label>
              <input
                id="reg-phone"
                type="tel"
                formControlName="phoneNumber"
                autocomplete="tel"
                placeholder="+201000000000"
                class="mt-1.5 min-h-11 w-full rounded-[20px] border border-dust-taupe bg-white px-4 py-2.5 font-mono text-sm text-ink-black placeholder:text-slate-gray focus:border-ink-black focus:outline-none"
              />
              @if (form.controls.phoneNumber.touched && form.controls.phoneNumber.invalid) {
                <p class="mt-1 text-xs text-rose-700">
                  Phone number is required (max 32 characters).
                </p>
              }
            </div>

            <div>
              <label for="reg-password" class="block text-sm font-medium text-ink-black">
                Password
              </label>
              <div class="relative mt-1.5">
                <input
                  id="reg-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="new-password"
                  placeholder="Create a password (min. 8 characters)"
                  class="min-h-11 w-full rounded-[20px] border border-dust-taupe bg-white py-2.5 pr-12 pl-4 text-sm text-ink-black placeholder:text-slate-gray focus:border-ink-black focus:outline-none"
                />
                <button
                  type="button"
                  (click)="showPassword.set(!showPassword())"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                  class="absolute top-1/2 right-2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-slate-gray transition-colors hover:bg-canvas-cream hover:text-ink-black"
                >
                  <app-icon [name]="showPassword() ? 'eye-off' : 'eye'" [size]="16" />
                </button>
              </div>

              <ul
                aria-label="Password requirements"
                class="mt-3 space-y-1.5 rounded-[20px] border border-dust-taupe/70 bg-canvas-cream/70 px-4 py-3"
              >
                @for (check of passwordChecks(); track check.key) {
                  <li
                    class="flex items-center gap-2 text-xs transition-colors"
                    [class.text-ledger-emerald-dark]="check.met"
                    [class.font-medium]="check.met"
                    [class.text-rose-700]="!check.met && form.controls.password.touched"
                    [class.text-slate-gray]="!check.met && !form.controls.password.touched"
                  >
                    <app-icon [name]="check.met ? 'check' : 'x'" [size]="14" />
                    <span>{{ check.label }}</span>
                  </li>
                }
              </ul>
            </div>

            <div>
              <label for="reg-confirm-password" class="block text-sm font-medium text-ink-black">
                Confirm password
              </label>
              <div class="relative mt-1.5">
                <input
                  id="reg-confirm-password"
                  [type]="showConfirmPassword() ? 'text' : 'password'"
                  formControlName="confirmPassword"
                  autocomplete="new-password"
                  placeholder="Re-enter your password"
                  class="min-h-11 w-full rounded-[20px] border border-dust-taupe bg-white py-2.5 pr-12 pl-4 text-sm text-ink-black placeholder:text-slate-gray focus:border-ink-black focus:outline-none"
                />
                <button
                  type="button"
                  (click)="showConfirmPassword.set(!showConfirmPassword())"
                  [attr.aria-label]="
                    showConfirmPassword() ? 'Hide confirm password' : 'Show confirm password'
                  "
                  class="absolute top-1/2 right-2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-slate-gray transition-colors hover:bg-canvas-cream hover:text-ink-black"
                >
                  <app-icon [name]="showConfirmPassword() ? 'eye-off' : 'eye'" [size]="16" />
                </button>
              </div>
              @if (
                form.controls.confirmPassword.touched &&
                (form.controls.confirmPassword.invalid || form.hasError('passwordMismatch'))
              ) {
                <p class="mt-1 text-xs text-rose-700">Passwords do not match.</p>
              }
            </div>

            <button
              type="submit"
              [disabled]="form.invalid || submitting()"
              class="btn-ink-pill mt-2 min-h-11 w-full disabled:cursor-not-allowed disabled:opacity-50"
            >
              @if (submitting()) {
                <span>Creating account...</span>
              } @else {
                <span>Create account</span>
                <app-icon name="arrow-right" [size]="16" />
              }
            </button>
          </form>

          <p class="mt-6 text-center text-sm text-granite">
            Already have an account?
            <a routerLink="/login" class="font-medium text-link-blue hover:underline">Sign in</a>
          </p>
        </section>
      </div>
    </div>
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly showConfirmPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.maxLength(120)]],
      lastName: ['', [Validators.required, Validators.maxLength(120)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      phoneNumber: ['', [Validators.required, Validators.maxLength(32)]],
      password: ['', [Validators.required, strongPasswordValidator]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatchValidator },
  );

  private readonly passwordValue = toSignal(this.form.controls.password.valueChanges, {
    initialValue: '',
  });

  protected readonly passwordChecks = computed(() => {
    const value = this.passwordValue();
    return PASSWORD_RULES.map((rule) => ({
      key: rule.key,
      label: rule.label,
      met: rule.test(value),
    }));
  });

  protected goBack(): void {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      this.location.back();
      return;
    }
    void this.router.navigateByUrl('/');
  }

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMessage.set(null);
    this.submitting.set(true);

    const raw = this.form.getRawValue();
    this.authService
      .register({
        fullName: `${raw.firstName.trim()} ${raw.lastName.trim()}`,
        email: raw.email.trim(),
        phoneNumber: raw.phoneNumber.trim(),
        password: raw.password,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (created) => {
          this.toastService.success('Account created', 'Sign in with your new credentials.');
          void this.router.navigate(['/login'], { queryParams: { email: created.email } });
        },
        error: (err: unknown) => {
          this.errorMessage.set(normalizeHttpError(err).message);
        },
      });
  }
}
