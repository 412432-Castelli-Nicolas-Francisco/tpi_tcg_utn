import { TestBed } from '@angular/core/testing';
import { ShopThemeService } from './shop-theme.service';
import { BoosterPack } from '../../../shared/models/shop.models';

function makePack(overrides: Partial<BoosterPack>): BoosterPack {
  return { id: 1, name: 'Test Pack', price: 100, cardCount: 5, ...overrides } as BoosterPack;
}

describe('ShopThemeService', () => {
  let service: ShopThemeService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ShopThemeService);
  });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('getTheme() returns elemental theme for Fire pack', () => {
    const pack = makePack({ id: 100, elementType: 'Fire' } as any);
    const theme = service.getTheme(pack, 0);
    expect(theme.emoji).toBe('🔥');
    expect(theme.themeColor).toBe('#ef4444');
  });

  it('getTheme() returns elemental theme for Water pack', () => {
    const pack = makePack({ id: 101, elementType: 'Water' } as any);
    const theme = service.getTheme(pack, 1);
    expect(theme.emoji).toBe('💧');
  });

  it('getTheme() returns default theme for non-elemental pack', () => {
    const pack = makePack({ id: 200, name: 'Classic Pack' } as any);
    const theme = service.getTheme(pack, 0);
    expect(theme.emoji).toBeTruthy();
    expect(theme.bg).toBeTruthy();
  });

  it('getTheme() caches result for same pack id', () => {
    const pack = makePack({ id: 300, elementType: 'Grass' } as any);
    const t1 = service.getTheme(pack, 0);
    const t2 = service.getTheme(pack, 5);
    expect(t1).toBe(t2);
  });

  it('getTheme() cycles through default themes by index', () => {
    const p1 = makePack({ id: 401 } as any);
    const p2 = makePack({ id: 402 } as any);
    const p3 = makePack({ id: 403 } as any);
    const t0 = service.getTheme(p1, 0);
    const t3 = service.getTheme(p2, 3);
    expect(t0.themeColor).toBe(t3.themeColor);
    const t1 = service.getTheme(p3, 1);
    expect(t1.themeColor).not.toBe(t0.themeColor);
  });

  it('getEmojiForType() returns correct emoji', () => {
    expect(service.getEmojiForType(['Fire'])).toBe('🔥');
    expect(service.getEmojiForType(['Water'])).toBe('💧');
  });

  it('getEmojiForType() returns fallback for unknown type', () => {
    expect(service.getEmojiForType(['Unknown'])).toBe('🃏');
    expect(service.getEmojiForType(undefined)).toBe('🃏');
  });

  it('getTypeIcon() delegates to getEmojiForType', () => {
    expect(service.getTypeIcon(['Grass'])).toBe('🌿');
  });
});
