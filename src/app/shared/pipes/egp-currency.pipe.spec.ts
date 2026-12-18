import { EgpCurrencyPipe } from './egp-currency.pipe';

describe('EgpCurrencyPipe', () => {
  const pipe = new EgpCurrencyPipe();

  it('formats numbers with EGP prefix and 2 decimal places', () => {
    expect(pipe.transform(1250)).toBe('EGP 1,250.00');
    expect(pipe.transform(42.5)).toBe('EGP 42.50');
    expect(pipe.transform(0)).toBe('EGP 0.00');
  });

  it('formats numeric strings and omits code when showCode is false', () => {
    expect(pipe.transform('9876.54')).toBe('EGP 9,876.54');
    expect(pipe.transform('100', false)).toBe('100.00');
  });

  it('handles null, undefined, and invalid values gracefully', () => {
    expect(pipe.transform(null)).toBe('EGP 0.00');
    expect(pipe.transform(undefined)).toBe('EGP 0.00');
    expect(pipe.transform('')).toBe('EGP 0.00');
    expect(pipe.transform('not-a-number', false)).toBe('0.00');
  });
});
