import { Card } from './card.models';

export interface BoosterPack {
  id: number;
  name: string;
  description: string;
  priceCoins: number;
  cardsPerPack: number;
  elementType?: string;
}

export interface PackOpenResult {
  cards: Card[];
  newBalance: number;
}
