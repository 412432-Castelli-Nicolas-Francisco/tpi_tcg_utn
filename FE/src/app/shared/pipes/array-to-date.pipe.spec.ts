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

  it('converts a [year, month, day] array to Date (hora AR)', () => {
    const result = pipe.transform([2024, 3, 15] as any);
    expect(result).toBeInstanceOf(Date);
    // [2024, 3, 15] en AR = 2024-03-15T03:00:00Z
    expect(result!.getUTCFullYear()).toBe(2024);
    expect(result!.getUTCMonth()).toBe(2);
    expect(result!.getUTCDate()).toBe(15);
    expect(result!.getUTCHours()).toBe(3);
  });

  it('converts a full [y, m, d, h, min, s] array (hora AR)', () => {
    const result = pipe.transform([2024, 1, 1, 10, 30, 45] as any);
    // [2024, 1, 1, 10, 30, 45] en AR = 2024-01-01T13:30:45Z
    expect(result!.getUTCFullYear()).toBe(2024);
    expect(result!.getUTCMonth()).toBe(0);
    expect(result!.getUTCDate()).toBe(1);
    expect(result!.getUTCHours()).toBe(13);
    expect(result!.getUTCMinutes()).toBe(30);
    expect(result!.getUTCSeconds()).toBe(45);
  });

  it('defaults hour/minute/second to 0 when not provided (hora AR)', () => {
    const result = pipe.transform([2024, 6, 24] as any);
    // [2024, 6, 24] en AR = 2024-06-24T03:00:00Z
    expect(result!.getUTCHours()).toBe(3);
    expect(result!.getUTCMinutes()).toBe(0);
    expect(result!.getUTCSeconds()).toBe(0);
  });

  it('converts an ISO string without timezone to AR date', () => {
    const result = pipe.transform('2024-03-15T10:00:00' as any);
    expect(result).toBeInstanceOf(Date);
    expect(result!.getUTCHours()).toBe(13); // +3h por offset AR
  });
});
