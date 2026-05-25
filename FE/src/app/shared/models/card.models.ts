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

export interface Card {
  id: string;
  name: string;
  supertype: 'Pokémon' | 'Trainer' | 'Energy';
  subtypes: string[];
  rarity: string;
  hp?: number;
  types?: string[];
  evolvesFrom?: string;
  attacks?: Attack[];
  weaknesses?: Weakness[];
  resistances?: Resistance[];
  abilities?: Ability[];
  imageSmallUrl: string;
  imageLargeUrl: string;
}

export interface CardPage {
  content: Card[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface DeckCardEntry {
  card: Card;
  quantity: number;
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

export interface DeckPayload {
  name: string;
  description: string;
  cards: { cardId: string; quantity: number }[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}
