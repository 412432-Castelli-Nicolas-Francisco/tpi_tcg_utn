import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { delay, map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  CollectionStats,
  CollectionStatsResponse,
  CollectionItem,
} from '../models/collection.models';

const TOTAL_CARDS_IN_SET = 146;

const MOCK_STATS_RESPONSE: CollectionStatsResponse = {
  uniqueCards: 38,
  totalCards: 87,
  commonCount: 15,
  uncommonCount: 10,
  rareCount: 8,
  ultraRareCount: 5,
  secretRareCount: 0,
  completionPercentage: 26.03,
};

function mapResponseToCollectionStats(
  response: CollectionStatsResponse,
  recentlyObtained: CollectionItem[] = []
): CollectionStats {
  const totalByRarity: Record<string, number> = {
    Common: 40,
    Uncommon: 30,
    Rare: 35,
    'Ultra Rare': 25,
    'Rare Holo': 10,
    'Rare Holo EX': 4,
    'Secret Rare': 2,
  };

  const rarityDistribution = [
    { rarity: 'Common', count: response.commonCount, percentage: 0 },
    { rarity: 'Uncommon', count: response.uncommonCount, percentage: 0 },
    { rarity: 'Rare', count: response.rareCount, percentage: 0 },
    { rarity: 'Ultra Rare', count: response.ultraRareCount, percentage: 0 },
    { rarity: 'Secret Rare', count: response.secretRareCount, percentage: 0 },
  ]
    .map(item => ({
      ...item,
      percentage:
        response.totalCards > 0
          ? Math.round((item.count / response.totalCards) * 100 * 10) / 10
          : 0,
    }))
    .filter(item => item.count > 0 || totalByRarity[item.rarity] > 0);

  const missingByRarity: Record<string, number> = {};
  const counts: Record<string, number> = {
    Common: response.commonCount,
    Uncommon: response.uncommonCount,
    Rare: response.rareCount,
    'Ultra Rare': response.ultraRareCount,
    'Secret Rare': response.secretRareCount,
  };

  for (const [rarity, total] of Object.entries(totalByRarity)) {
    const owned = counts[rarity] || 0;
    const missing = total - owned;
    if (missing > 0) {
      missingByRarity[rarity] = missing;
    }
  }

  return {
    totalUniqueCards: response.uniqueCards,
    totalCardsInSet: TOTAL_CARDS_IN_SET,
    completionPercentage: response.completionPercentage,
    totalCardsWithQuantity: response.totalCards,
    rarityDistribution,
    typeDistribution: [],
    recentlyObtained,
    missingByRarity,
  };
}

@Injectable({ providedIn: 'root' })
export class CollectionService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/users/me/collection`;

  getCollectionStats(): Observable<CollectionStats> {
    if (environment.useMocks) {
      return of(mapResponseToCollectionStats(MOCK_STATS_RESPONSE)).pipe(
        delay(environment.mockDelayMs)
      );
    }
    return this.http
      .get<CollectionStatsResponse>(`${this.apiUrl}/stats`)
      .pipe(
        map(response => mapResponseToCollectionStats(response)),
        delay(environment.mockDelayMs)
      );
  }

  getMyCollection(): Observable<CollectionItem[]> {
    if (environment.useMocks) {
      return of([]).pipe(delay(environment.mockDelayMs));
    }
    let params = new HttpParams();
    params = params.set('size', '500');
    return this.http.get<CollectionItem[]>(this.apiUrl, { params });
  }
}
