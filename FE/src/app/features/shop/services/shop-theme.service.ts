import { Injectable } from '@angular/core';
import { BoosterPack } from '../../../shared/models/shop.models';

export interface PackTheme {
  emoji: string;
  imageUrl?: string;
  bg: string;
  hot: boolean;
  themeColor: string;
  packColors: {
    c1: string;
    c2: string;
    border: string;
    glow: string;
  };
}

const ELEMENT_THEMES: Record<string, Omit<PackTheme, 'emoji'> & { emoji?: string }> = {
  Fire:      { bg: 'rgba(239,68,68,0.12)',   hot: false, themeColor: '#ef4444', packColors: { c1: '#3b0f0f', c2: '#1a0000', border: 'rgba(239,68,68,0.7)',   glow: 'rgba(239,68,68,0.5)'   } },
  Water:     { bg: 'rgba(14,165,233,0.12)',  hot: false, themeColor: '#0ea5e9', packColors: { c1: '#0c2340', c2: '#030d1a', border: 'rgba(14,165,233,0.7)',  glow: 'rgba(14,165,233,0.5)'  } },
  Grass:     { bg: 'rgba(34,197,94,0.12)',   hot: false, themeColor: '#22c55e', packColors: { c1: '#052e16', c2: '#021208', border: 'rgba(34,197,94,0.7)',   glow: 'rgba(34,197,94,0.5)'   } },
  Lightning: { bg: 'rgba(234,179,8,0.12)',   hot: false, themeColor: '#eab308', packColors: { c1: '#3a2800', c2: '#1a1100', border: 'rgba(234,179,8,0.7)',   glow: 'rgba(234,179,8,0.5)'   } },
  Psychic:   { bg: 'rgba(168,85,247,0.12)',  hot: false, themeColor: '#a855f7', packColors: { c1: '#2e1065', c2: '#0d0028', border: 'rgba(168,85,247,0.7)',  glow: 'rgba(168,85,247,0.5)'  } },
  Fighting:  { bg: 'rgba(217,119,6,0.12)',   hot: false, themeColor: '#d97706', packColors: { c1: '#3a1a00', c2: '#1a0a00', border: 'rgba(217,119,6,0.7)',   glow: 'rgba(217,119,6,0.5)'   } },
  Darkness:  { bg: 'rgba(99,102,241,0.12)',  hot: false, themeColor: '#6366f1', packColors: { c1: '#1e1b4b', c2: '#0a091a', border: 'rgba(99,102,241,0.7)',  glow: 'rgba(99,102,241,0.5)'  } },
  Metal:     { bg: 'rgba(148,163,184,0.12)', hot: false, themeColor: '#94a3b8', packColors: { c1: '#1e293b', c2: '#0a1020', border: 'rgba(148,163,184,0.7)', glow: 'rgba(148,163,184,0.5)' } },
  Colorless: { bg: 'rgba(229,231,235,0.08)', hot: false, themeColor: '#e5e7eb', packColors: { c1: '#1f2937', c2: '#0d1117', border: 'rgba(229,231,235,0.5)', glow: 'rgba(229,231,235,0.3)' } },
  Fairy:     { bg: 'rgba(236,72,153,0.12)',  hot: false, themeColor: '#ec4899', packColors: { c1: '#3b0a20', c2: '#1a0310', border: 'rgba(236,72,153,0.7)',  glow: 'rgba(236,72,153,0.5)'  } },
};

const DEFAULT_THEMES = [
  { emoji: '🎴', bg: 'rgba(201,162,39,0.12)', hot: true, themeColor: '#c9a227', packColors: { c1: '#3a2a08', c2: '#1a0f00', border: 'rgba(201,162,39,0.7)', glow: 'rgba(201,162,39,0.5)' } },
  { emoji: '⭐', bg: 'rgba(201,162,39,0.15)', hot: true, themeColor: '#e8c547', packColors: { c1: '#2a1f08', c2: '#0f0b00', border: 'rgba(232,197,71,0.7)', glow: 'rgba(232,197,71,0.5)' } },
  { emoji: '🌟', bg: 'rgba(124,58,237,0.12)', hot: false, themeColor: '#7c3aed', packColors: { c1: '#1f1438', c2: '#0a0316', border: 'rgba(168,85,247,0.6)', glow: 'rgba(168,85,247,0.4)' } },
];

const ELEMENT_EMOJI_MAP: Record<string, string> = {
  Fire: '🔥', Water: '💧', Grass: '🌿', Lightning: '⚡', Psychic: '🔮',
  Fighting: '👊', Darkness: '🌙', Metal: '⚙️', Dragon: '🐲', Colorless: '⭐', Fairy: '🌸',
};

const ELEMENT_IMAGE_MAP: Record<string, string> = {
  Fire:      'assets/packshots/elemental/fire.jpeg',
  Water:     'assets/packshots/elemental/water.jpeg',
  Grass:     'assets/packshots/elemental/grass.jpg',
  Lightning: 'assets/packshots/elemental/electrico.jpeg',
  Darkness:  'assets/packshots/elemental/darkness.jpg',
  Fairy:     'assets/packshots/elemental/fairy.jpg',
  Fighting:  'assets/packshots/elemental/figther.jpg',
  Metal:     'assets/packshots/elemental/metal.jpg',
  Psychic:   'assets/packshots/elemental/phantom.jpg',
};

const CLASSIC_IMAGE_MAP: Record<string, string> = {
  'XY1 Basic Pack': 'assets/packshots/XY1_Booster_Blastoise.webp',
  'XY1 Holo Pack':  'assets/packshots/XY1_Booster_Venusaur.webp',
  'XY1 EX Pack':    'assets/packshots/XY1_Booster_Yveltal.webp',
};

const PACK_THEMES_CACHE: Record<number, PackTheme> = {};

@Injectable({ providedIn: 'root' })
export class ShopThemeService {
  getTheme(pack: BoosterPack, index: number): PackTheme {
    if (PACK_THEMES_CACHE[pack.id]) {
      return PACK_THEMES_CACHE[pack.id];
    }

    let theme: PackTheme;

    if (pack.elementType && ELEMENT_THEMES[pack.elementType]) {
      const t = ELEMENT_THEMES[pack.elementType];
      theme = {
        emoji: ELEMENT_EMOJI_MAP[pack.elementType] ?? '🃏',
        imageUrl: ELEMENT_IMAGE_MAP[pack.elementType],
        bg: t.bg,
        hot: t.hot,
        themeColor: t.themeColor,
        packColors: t.packColors,
      };
    } else {
      const defaultT = DEFAULT_THEMES[index % DEFAULT_THEMES.length];
      theme = {
        ...defaultT,
        imageUrl: CLASSIC_IMAGE_MAP[pack.name],
      } as PackTheme;
    }

    PACK_THEMES_CACHE[pack.id] = theme;
    return theme;
  }

  getEmojiForType(types: string[] | undefined): string {
    return ELEMENT_EMOJI_MAP[types?.[0] ?? ''] ?? '🃏';
  }

  getTypeIcon(types: string[] | undefined): string {
    return this.getEmojiForType(types);
  }
}
