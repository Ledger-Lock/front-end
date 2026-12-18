import { TestBed } from '@angular/core/testing';
import { IdempotencyService } from './idempotency.service';

describe('IdempotencyService', () => {
  it('generates prefixed unique keys', () => {
    const service = TestBed.inject(IdempotencyService);
    const first = service.generateKey('topup');
    const second = service.generateKey('topup');

    expect(first.startsWith('topup-')).toBe(true);
    expect(second.startsWith('topup-')).toBe(true);
    expect(first).not.toBe(second);
  });

  it('uses crypto.getRandomValues when randomUUID is unavailable', () => {
    const service = TestBed.inject(IdempotencyService);
    const spy = vi.spyOn(crypto, 'randomUUID').mockImplementation(undefined as never);
    const originalRandomUuid = crypto.randomUUID;
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });

    try {
      const key = service.generateKey('pay');
      expect(key).toMatch(/^pay-[0-9a-f]{32}$/);
    } finally {
      Object.defineProperty(crypto, 'randomUUID', {
        value: originalRandomUuid,
        configurable: true,
      });
      spy.mockRestore();
    }
  });
});
