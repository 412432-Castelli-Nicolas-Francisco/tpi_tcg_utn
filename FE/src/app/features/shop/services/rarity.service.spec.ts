import { TestBed } from '@angular/core/testing';
import { RarityService } from './rarity.service';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';

describe('RarityService', () => {
  let service: RarityService;
  let translateSpy: jasmine.SpyObj<TranslateService>;

  beforeEach(() => {
    translateSpy = jasmine.createSpyObj('TranslateService', ['instant']);
    translateSpy.instant.and.callFake((key: string) => key);

    TestBed.configureTestingModule({
      providers: [
        RarityService,
        { provide: TranslateService, useValue: translateSpy },
      ],
    });
    service = TestBed.inject(RarityService);
  });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('getLabel() returns translated key for known rarity', () => {
    service.getLabel('common');
    expect(translateSpy.instant).toHaveBeenCalledWith('SHOP.RARITY.COMMON');
  });

  it('getLabel() returns rarity as-is for unknown rarity', () => {
    const result = service.getLabel('SuperRare');
    expect(result).toBe('SuperRare');
  });

  it('getColor() returns color for known rarity', () => {
    expect(service.getColor('common')).toBe('#6b7280');
    expect(service.getColor('rare')).toBe('#0ea5e9');
  });

  it('getColor() returns fallback for unknown rarity', () => {
    expect(service.getColor('unknown')).toBe('#9ca3af');
  });

  it('getGlow() returns glow for known rarity', () => {
    expect(service.getGlow('legendary')).toContain('rgba');
  });

  it('getGlow() returns fallback glow for unknown', () => {
    expect(service.getGlow('none')).toContain('rgba(156,163,175');
  });

  it('isHighRarity() returns true for rare and above', () => {
    expect(service.isHighRarity('rare')).toBe(true);
    expect(service.isHighRarity('legendary')).toBe(true);
    expect(service.isHighRarity('Rare Holo')).toBe(true);
  });

  it('isHighRarity() returns false for common', () => {
    expect(service.isHighRarity('common')).toBe(false);
  });

  it('isEpicRarity() returns true for epic/legendary/holo', () => {
    expect(service.isEpicRarity('epic')).toBe(true);
    expect(service.isEpicRarity('holo')).toBe(true);
    expect(service.isEpicRarity('Rare Ultra')).toBe(true);
  });

  it('isEpicRarity() returns false for common/rare', () => {
    expect(service.isEpicRarity('common')).toBe(false);
    expect(service.isEpicRarity('rare')).toBe(false);
  });

  it('toNormalizedRarity() maps known rarities', () => {
    expect(service.toNormalizedRarity('Common')).toBe('common');
    expect(service.toNormalizedRarity('Rare Holo')).toBe('holo');
    expect(service.toNormalizedRarity('Rare Ultra')).toBe('epic');
  });

  it('toNormalizedRarity() lowercases unknown rarities', () => {
    expect(service.toNormalizedRarity('Some Rare')).toBe('some-rare');
  });
});
