export interface Attack {
  name: string;
  cost: string[];
  convertedEnergyCost: number;
  damage: string;
  text: string;
}

export interface Weakness {
  type: string;
  value: string;
}

export interface Resistance {
  type: string;
  value: string;
}

export interface Ability {
  name: string;
  text: string;
  type: string;
}

export interface EnergyProfile {
  kind: 'BASIC' | 'SPECIAL';
  provides: string[];
  units: number;
  attachToAny: boolean;
  providesAny: boolean;
  onAttachDamage: number;
}

export interface Card {
  id: string;
  cardId?: string;
  name: string;
  number?: string;
  supertype: 'Pokémon' | 'Pokemon' | 'Trainer' | 'Energy';
  subtypes?: string[];
  rarity: string;
  hp?: string | number;
  types?: string[];
  evolvesFrom?: string;
  attacks?: Attack[];
  weaknesses?: Weakness[];
  resistances?: Resistance[];
  abilities?: Ability[];
  retreatCost?: string[];
  convertedRetreatCost?: number;
  imageSmallUrl: string;
  imageLargeUrl: string;
  energyProfile?: EnergyProfile;
  rules?: string[];
  legalities?: Record<string, string>;
  artist?: string;
  flavorText?: string;
  nationalPokedexNumbers?: number[];
}

export const SUPERTYPE_ORDER: Card['supertype'][] = ['Pokémon', 'Pokemon', 'Trainer', 'Energy'];

export const ENERGY_TYPES: { type: string; icon: string }[] = [
  { type: 'Fire',      icon: 'fire_energy_card_vector_symbol_by_biochao_dezrx2m'      },
  { type: 'Water',     icon: 'water_energy_card_vector_symbol_by_biochao_dezrx5f'     },
  { type: 'Grass',     icon: 'grass_energy_card_vector_symbol_by_biochao_dezrx3b'     },
  { type: 'Lightning', icon: 'electric_energy_card_vector_symbol_by_biochao_dezrx16'  },
  { type: 'Psychic',   icon: 'psychic_energy_card_vector_symbol_by_biochao_dezrx4c'   },
  { type: 'Fighting',  icon: 'fighting_energy_card_vector_symbol_by_biochao_dezrx1z'  },
  { type: 'Darkness',  icon: 'dark_energy_card_vector_symbol_by_biochao_dezrx06'      },
  { type: 'Metal',     icon: 'steel_energy_card_vector_symbol_by_biochao_dezrx4z'     },
  { type: 'Fairy',     icon: 'fairy_energy_card_vector_symbol_by_biochao_dezrx1n'     },
  { type: 'Colorless', icon: 'colorless_energy_card_vector_symbol_by_biochao_dezrwzj' },
];

export function isPokemonSupertype(s: string): boolean {
  return s === 'Pokémon' || s === 'Pokemon';
}

export interface DeckCardEntry {
  card: Card;
  quantity: number;
}

export interface DeckCardApiEntry {
  cardId: string;
  name: string;
  quantity: number;
  rarity: string | null;
  imageSmallUrl?: string;
}

export interface DeckListItem {
  id: number;
  name: string;
  description: string;
  isFavorite: boolean;
  isStarter: boolean;
  cardCount: number;
  createdAt: string;
  updatedAt: string;
  previewImageUrls?: string[];
}

export interface Deck {
  id: number;
  name: string;
  description: string;
  isFavorite: boolean;
  isStarter: boolean;
  cards: DeckCardEntry[];
  isValid: boolean;
  validationErrors: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DeckDetailResponse {
  id: number;
  name: string;
  description?: string | null;
  cardCount: number;
  isFavorite: boolean;
  isStarter: boolean;
  isValid: boolean;
  errors: string[];
  cards: DeckCardApiEntry[];
}

export interface DeckPayload {
  name: string;
  description: string;
  cards: { cardId: string; quantity: number }[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}
