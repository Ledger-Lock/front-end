import { ShortIdPipe, formatCategoryLabel, isLookupablePaymentRef } from './short-id.pipe';

describe('ShortIdPipe', () => {
  const pipe = new ShortIdPipe();

  it('formats TOPUP:<uuid> references cleanly', () => {
    expect(pipe.transform('TOPUP:9f86d081-1111-2222-3333-444455556666')).toBe('Top-Up #9f86d081');
  });

  it('formats LL-<uuid> references to a compact prefix', () => {
    expect(pipe.transform('LL-550e8400-e29b-41d4-a716-446655440000')).toBe('LL-550e8400');
  });

  it('formats raw 36-char UUIDs to #first8', () => {
    expect(pipe.transform('11111111-2222-3333-4444-555566667777')).toBe('#11111111');
  });

  it('preserves human-readable short references as-is', () => {
    expect(pipe.transform('LL-20261217-0001')).toBe('LL-20261217-0001');
    expect(pipe.transform('PAY-123')).toBe('PAY-123');
    expect(pipe.transform('')).toBe('—');
    expect(pipe.transform(null)).toBe('—');
  });

  it('identifies lookupable payment references', () => {
    expect(isLookupablePaymentRef('LL-20261217-0001')).toBe(true);
    expect(isLookupablePaymentRef('PAY-123')).toBe(true);
    expect(isLookupablePaymentRef('TOPUP:9f86d081-1111-2222-3333-444455556666')).toBe(false);
    expect(isLookupablePaymentRef('')).toBe(false);
  });

  it('formats service category labels cleanly', () => {
    expect(formatCategoryLabel('MOBILE_TOPUP')).toBe('Mobile Top-Up');
    expect(formatCategoryLabel('ELECTRICITY')).toBe('Electricity');
    expect(formatCategoryLabel('WATER')).toBe('Water');
    expect(formatCategoryLabel('INTERNET')).toBe('Internet');
  });
});
