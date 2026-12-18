import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = TestBed.inject(ToastService);
    service.clear();
  });

  afterEach(() => {
    service.clear();
    vi.useRealTimers();
  });

  it('pushes and dismisses toasts across all tones', () => {
    const id1 = service.success('Saved', 'Wallet topped up', 0);
    service.error('Failed', 'Insufficient funds', 0);
    service.info('Pending', 'Awaiting callback', 0);
    service.warning('Notice', 'Daily limit near', 0);

    expect(service.toasts().length).toBe(4);

    service.dismiss(id1);
    expect(service.toasts().length).toBe(3);

    service.clear();
    expect(service.toasts().length).toBe(0);
  });

  it('auto-dismisses after durationMs', () => {
    service.info('Auto', undefined, 1000);
    expect(service.toasts().length).toBe(1);

    vi.advanceTimersByTime(1000);
    expect(service.toasts().length).toBe(0);
  });
});
