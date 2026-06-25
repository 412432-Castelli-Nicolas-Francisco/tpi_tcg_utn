import { ArrayToDatePipe } from './array-to-date.pipe';

describe('ArrayToDatePipe', () => {
  let pipe: ArrayToDatePipe;

  beforeEach(() => { pipe = new ArrayToDatePipe(); });

  it('returns null for null input', () => {
    expect(pipe.transform(null)).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(pipe.transform('')).toBeNull();
  });

  it('converts a [year, month, day] array to Date', () => {
    const result = pipe.transform([2024, 3, 15] as any);
    expect(result).toBeInstanceOf(Date);
    expect(result!.getFullYear()).toBe(2024);
    expect(result!.getMonth()).toBe(2); // 0-indexed
    expect(result!.getDate()).toBe(15);
  });

  it('converts a full [y, m, d, h, min, s] array', () => {
    const result = pipe.transform([2024, 1, 1, 10, 30, 45] as any);
    expect(result!.getHours()).toBe(10);
    expect(result!.getMinutes()).toBe(30);
    expect(result!.getSeconds()).toBe(45);
  });

  it('defaults hour/minute/second to 0 when not provided', () => {
    const result = pipe.transform([2024, 6, 24] as any);
    expect(result!.getHours()).toBe(0);
    expect(result!.getMinutes()).toBe(0);
    expect(result!.getSeconds()).toBe(0);
  });

  it('converts an ISO string to Date', () => {
    const result = pipe.transform('2024-03-15T10:00:00' as any);
    expect(result).toBeInstanceOf(Date);
  });
});
