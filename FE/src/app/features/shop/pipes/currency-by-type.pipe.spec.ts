import { CurrencyByTypePipe } from './currency-by-type.pipe';

describe('CurrencyByTypePipe', () => {
  let pipe: CurrencyByTypePipe;
  beforeEach(() => { pipe = new CurrencyByTypePipe(); });

  it('returns empty string for null amount', () => { expect(pipe.transform(null, 'ARS')).toBe(''); });
  it('returns empty string for undefined amount', () => { expect(pipe.transform(undefined, 'COINS')).toBe(''); });
  it('formats COINS currency with coin pipe', () => {
    const result = pipe.transform(200, 'COINS');
    expect(result).toContain('200');
  });
  it('formats ARS currency with ars pipe', () => {
    const result = pipe.transform(200, 'ARS');
    expect(result).toContain('ARS');
  });
  it('defaults to ARS for unknown currency', () => {
    const result = pipe.transform(100, 'USD');
    expect(result).toContain('ARS');
  });
});
