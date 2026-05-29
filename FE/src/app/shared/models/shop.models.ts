import { Card } from './card.models';

export interface CoinPackage {
  id: string;
  name: string;
  coins: number;
  priceArs: number;
}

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

export interface PaymentHistory {
  id: number;
  packageName: string;
  coinsAmount: number;
  priceArs: number;
  createdAt: string;
}
