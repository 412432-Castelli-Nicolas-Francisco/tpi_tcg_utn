import { energyIconUrl } from './energy-icon.utils';

describe('energyIconUrl', () => {
  it('returns URL for a known type like Fire', () => {
    const url = energyIconUrl('Fire');
    expect(url).toContain('/energyTypeIconsv3/');
    expect(url).toContain('fire');
  });

  it('resolves card ID to type (xy1-132 → Grass)', () => {
    expect(energyIconUrl('xy1-132')).toContain('grass');
  });

  it('resolves card ID for Water (xy1-134)', () => {
    expect(energyIconUrl('xy1-134')).toContain('water');
  });

  it('falls back to Colorless for unknown type', () => {
    expect(energyIconUrl('UnknownType')).toContain('colorless');
  });

  it('returns a .svg path', () => {
    expect(energyIconUrl('Lightning')).toContain('.svg');
  });

  it('handles Darkness type', () => {
    expect(energyIconUrl('Darkness')).toContain('dark');
  });
});
