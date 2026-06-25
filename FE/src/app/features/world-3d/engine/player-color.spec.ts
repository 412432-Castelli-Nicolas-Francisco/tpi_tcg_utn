import { playerColor } from './player-color';

describe('playerColor', () => {
  it('returns a hex color string', () => {
    const color = playerColor('ash');
    expect(color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('returns the same color for the same username', () => {
    expect(playerColor('misty')).toBe(playerColor('misty'));
  });

  it('returns different colors for different usernames (usually)', () => {
    const colors = ['ash', 'brock', 'misty', 'gary', 'oak'].map(playerColor);
    const unique = new Set(colors);
    expect(unique.size).toBeGreaterThan(1);
  });

  it('handles empty string without throwing', () => {
    expect(() => playerColor('')).not.toThrow();
  });

  it('handles long usernames without throwing', () => {
    expect(() => playerColor('a'.repeat(200))).not.toThrow();
  });
});
