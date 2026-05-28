import { Card } from './card.models';

export interface CollectionItem {
  card: Card;
  quantity: number;
  obtainedAt: string;
}

export interface CollectionItemPage {
  content: CollectionItem[];
  totalElements: number;
  totalPages: number;
}

export interface CollectionRarityStat {
  rarity: string;
  count: number;
  percentage: number;
}

export interface CollectionTypeStat {
  supertype: string;
  count: number;
  percentage: number;
}

export interface CollectionStats {
  totalUniqueCards: number;
  totalCardsInSet: number;
  completionPercentage: number;
  totalCardsWithQuantity: number;
  rarityDistribution: CollectionRarityStat[];
  typeDistribution: CollectionTypeStat[];
  recentlyObtained: CollectionItem[];
}
