import { Location } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, finalize, map, of, switchMap } from 'rxjs';
import { normalizeHttpError } from '../../../core/models';
import { AuthService, ToastService } from '../../../core/services';
import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import {
  PASSWORD_RULES,
  passwordsMatchValidator,
  strongPasswordValidator,
} from '../../../shared/validators/password.validators';

@Component({
  selector: 'll-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, BrandLogoComponent, IconComponent],
  templateUrl: './register.component.html',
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
    const email = raw.email.trim();
    const password = raw.password;

    this.authService
      .register({
        fullName: `${raw.firstName.trim()} ${raw.lastName.trim()}`,
        email,
        phoneNumber: raw.phoneNumber.trim(),
        password,
      })
      .pipe(
        switchMap((created) =>
          this.authService.login({ email, password }).pipe(
            map(() => ({ email: created.email, signedIn: true })),
            catchError(() => of({ email: created.email, signedIn: false })),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: ({ email: createdEmail, signedIn }) => {
          if (signedIn) {
            this.toastService.success('Welcome to Ledger Lock', 'Your account is ready.');
            void this.router.navigateByUrl('/dashboard');
            return;
          }
          this.toastService.success('Account created', 'Sign in with your new credentials.');
          void this.router.navigate(['/login'], { queryParams: { email: createdEmail } });
        },
        error: (err: unknown) => {
          this.errorMessage.set(normalizeHttpError(err).message);
        },
      });
  }
}
