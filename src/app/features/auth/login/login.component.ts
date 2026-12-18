import { Location } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { normalizeHttpError } from '../../../core/models';
import { AuthService, ToastService } from '../../../core/services';
import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-login',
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

        <section
          class="surface-stadium relative overflow-hidden bg-lifted-cream p-8 sm:p-10 card-halo"
        >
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
          <span class="eyebrow-label">Account Access</span>
          <h1 class="mt-3 text-3xl font-medium tracking-[-0.02em] text-ink-black">Welcome back</h1>
          <p class="mt-2 text-sm text-granite">
            Sign in to manage your account, pay utility bills, or access operations.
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

          <form [formGroup]="form" (ngSubmit)="submit()" class="mt-6 space-y-5">
            <div>
              <label for="login-email" class="block text-sm font-medium text-ink-black">
                Email address
              </label>
              <input
                id="login-email"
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
              <label for="login-password" class="block text-sm font-medium text-ink-black">
                Password
              </label>
              <div class="relative mt-1.5">
                <input
                  id="login-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="Enter your password"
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
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <p class="mt-1 text-xs text-rose-700">Password is required.</p>
              }
            </div>

            <button
              type="submit"
              [disabled]="form.invalid || submitting()"
              class="btn-ink-pill min-h-11 w-full disabled:cursor-not-allowed disabled:opacity-50"
            >
              @if (submitting()) {
                <span>Signing in...</span>
              } @else {
                <span>Sign in</span>
                <app-icon name="arrow-right" [size]="16" />
              }
            </button>
          </form>

          <p class="mt-6 text-center text-sm text-granite">
            New to Ledger Lock?
            <a routerLink="/register" class="font-medium text-link-blue hover:underline">
              Create a customer account
            </a>
          </p>
        </section>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: [
      this.route.snapshot.queryParamMap.get('email') ?? '',
      [Validators.required, Validators.email, Validators.maxLength(255)],
    ],
    password: ['', [Validators.required]],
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

    const { email, password } = this.form.getRawValue();
    this.authService
      .login({ email: email.trim(), password })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (user) => {
          this.toastService.success('Welcome back', `Signed in as ${user.fullName}`);
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          const safeTarget = returnUrl && returnUrl.startsWith('/') ? returnUrl : '/dashboard';
          void this.router.navigateByUrl(safeTarget);
        },
        error: (err: unknown) => {
          this.errorMessage.set(normalizeHttpError(err).message);
        },
      });
  }
}
