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

export interface BatchPackOpenResult {
  packs: PackOpenResult[];
  newBalance: number;
}

export interface PaymentHistory {
  paymentId: number;
  amount: number;
  currency: string;
  status: string;
  createdAt: string | number[];
  mpEventId: string | null;
  description: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}
