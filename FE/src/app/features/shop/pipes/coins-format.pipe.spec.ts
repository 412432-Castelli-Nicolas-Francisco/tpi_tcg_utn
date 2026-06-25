import { CoinsFormatPipe } from './coins-format.pipe';

describe('CoinsFormatPipe', () => {
  let pipe: CoinsFormatPipe;
  beforeEach(() => { pipe = new CoinsFormatPipe(); });

  it('returns empty string for null', () => { expect(pipe.transform(null)).toBe(''); });
  it('returns empty string for undefined', () => { expect(pipe.transform(undefined)).toBe(''); });
  it('formats coins with emoji prefix', () => {
    const result = pipe.transform(500);
    expect(result).toContain('🪙');
    expect(result).toContain('500');
  });
  it('formats large numbers with locale separator', () => {
    const result = pipe.transform(1000);
    expect(result).toContain('1.000');
  });
});
