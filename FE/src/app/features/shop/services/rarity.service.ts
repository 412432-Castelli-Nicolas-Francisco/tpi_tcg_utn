import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

const RARITY_I18N_KEYS: Record<string, string> = {
  common: 'SHOP.RARITY.COMMON', uncommon: 'SHOP.RARITY.UNCOMMON', rare: 'SHOP.RARITY.RARE',
  epic: 'SHOP.RARITY.EPIC', holo: 'SHOP.RARITY.HOLOGRAPHIC', legendary: 'SHOP.RARITY.LEGENDARY',
  'Common': 'SHOP.RARITY.COMMON', 'Uncommon': 'SHOP.RARITY.UNCOMMON', 'Rare': 'SHOP.RARITY.RARE',
  'Rare Holo': 'SHOP.RARITY.HOLOGRAPHIC', 'Rare Holo EX': 'SHOP.RARITY.HOLO_EX', 'Rare Ultra': 'SHOP.RARITY.ULTRA_RARE',
};

export const RARITY_COLORS: Record<string, string> = {
  common: '#6b7280', uncommon: '#10b981', rare: '#0ea5e9',
  epic: '#a855f7', holo: '#c9a227', legendary: '#f59e0b',
  'Common': '#6b7280', 'Uncommon': '#10b981', 'Rare': '#0ea5e9',
  'Rare Holo': '#c9a227', 'Rare Holo EX': '#f59e0b', 'Rare Ultra': '#a855f7',
};

export const RARITY_GLOWS: Record<string, string> = {
  common: 'rgba(107,114,128,0.3)', uncommon: 'rgba(16,185,129,0.4)', rare: 'rgba(14,165,233,0.5)',
  epic: 'rgba(168,85,247,0.6)', holo: 'rgba(201,162,39,0.6)', legendary: 'rgba(245,158,11,0.8)',
  'Common': 'rgba(107,114,128,0.3)', 'Uncommon': 'rgba(16,185,129,0.4)', 'Rare': 'rgba(14,165,233,0.5)',
  'Rare Holo': 'rgba(201,162,39,0.6)', 'Rare Holo EX': 'rgba(245,158,11,0.8)', 'Rare Ultra': 'rgba(168,85,247,0.6)',
};

const HIGH_RARITIES = new Set(['rare', 'epic', 'holo', 'legendary', 'Rare', 'Rare Holo', 'Rare Holo EX', 'Rare Ultra']);
const EPIC_RARITIES = new Set(['epic', 'holo', 'legendary', 'Rare Holo', 'Rare Holo EX', 'Rare Ultra']);

@Injectable({ providedIn: 'root' })
export class RarityService {
  private readonly translate = inject(TranslateService);

  getLabel(rarity: string): string {
    const key = RARITY_I18N_KEYS[rarity];
    return key ? this.translate.instant(key) : rarity;
  }

  getColor(rarity: string): string {
    return RARITY_COLORS[rarity] ?? '#9ca3af';
  }

  getGlow(rarity: string): string {
    return RARITY_GLOWS[rarity] ?? 'rgba(156,163,175,0.3)';
  }

  isHighRarity(rarity: string): boolean {
    return HIGH_RARITIES.has(rarity);
  }

  isEpicRarity(rarity: string): boolean {
    return EPIC_RARITIES.has(rarity);
  }

  toNormalizedRarity(r: string): string {
    const map: Record<string, string> = {
      'Common': 'common', 'Uncommon': 'uncommon', 'Rare': 'rare',
      'Rare Holo': 'holo', 'Rare Holo EX': 'legendary', 'Rare Ultra': 'epic',
    };
    return map[r] ?? r.toLowerCase().replace(/\s+/g, '-');
  }
}
