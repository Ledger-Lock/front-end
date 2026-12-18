import { Injectable, signal } from '@angular/core';

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly _toasts = signal<ToastItem[]>([]);
  private nextId = 1;

  readonly toasts = this._toasts.asReadonly();

  success(title: string, message?: string, durationMs = 4500): number {
    return this.push('success', title, message, durationMs);
  }

  error(title: string, message?: string, durationMs = 6000): number {
    return this.push('error', title, message, durationMs);
  }

  info(title: string, message?: string, durationMs = 4500): number {
    return this.push('info', title, message, durationMs);
  }

  warning(title: string, message?: string, durationMs = 5500): number {
    return this.push('warning', title, message, durationMs);
  }

  dismiss(id: number): void {
    this._toasts.update((items) => items.filter((item) => item.id !== id));
  }

  clear(): void {
    this._toasts.set([]);
  }

  private push(tone: ToastTone, title: string, message?: string, durationMs = 4500): number {
    const id = this.nextId++;
    this._toasts.update((items) => [...items, { id, tone, title, message }]);

    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
    return id;
  }
}
