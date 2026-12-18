import { AbstractControl, ValidationErrors } from '@angular/forms';

export interface PasswordRule {
  key: string;
  label: string;
  test: (value: string) => boolean;
}

export const PASSWORD_RULES: readonly PasswordRule[] = [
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

export function strongPasswordValidator(control: AbstractControl<string>): ValidationErrors | null {
  const value = control.value ?? '';
  const allMet = PASSWORD_RULES.every((rule) => rule.test(value));
  return allMet ? null : { weakPassword: true };
}

export function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value as string | undefined;
  const confirm = group.get('confirmPassword')?.value as string | undefined;
  if (!confirm) {
    return null;
  }
  return password === confirm ? null : { passwordMismatch: true };
}
