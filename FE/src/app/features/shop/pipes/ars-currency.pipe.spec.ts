import { ArsCurrencyPipe } from './ars-currency.pipe';

describe('ArsCurrencyPipe', () => {
  let pipe: ArsCurrencyPipe;
  beforeEach(() => { pipe = new ArsCurrencyPipe(); });

  it('returns empty string for null', () => { expect(pipe.transform(null)).toBe(''); });
  it('returns empty string for undefined', () => { expect(pipe.transform(undefined)).toBe(''); });
  it('formats a positive number', () => {
    const result = pipe.transform(1500);
    expect(result).toContain('1.500');
    expect(result).toContain('ARS');
  });
  it('includes two decimal places', () => {
    expect(pipe.transform(10)).toContain(',00');
  });
});
