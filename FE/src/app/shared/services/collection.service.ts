import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { delay, map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { CollectionStats, CollectionItem, CollectionItemPage } from '../models/collection.models';
import { MOCK_CARDS } from './card.service';

const MOCK_COLLECTION_ITEMS: CollectionItem[] = [
  { card: MOCK_CARDS.find(c => c.id === 'xy1-1')!, quantity: 1, obtainedAt: '2025-05-20T10:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-11')!, quantity: 2, obtainedAt: '2025-05-20T10:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-21')!, quantity: 1, obtainedAt: '2025-05-21T14:30:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-31')!, quantity: 3, obtainedAt: '2025-05-21T14:30:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-40')!, quantity: 4, obtainedAt: '2025-05-18T09:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-42')!, quantity: 2, obtainedAt: '2025-05-22T16:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-50')!, quantity: 3, obtainedAt: '2025-05-19T11:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-60')!, quantity: 2, obtainedAt: '2025-05-19T11:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-70')!, quantity: 4, obtainedAt: '2025-05-18T09:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-80')!, quantity: 3, obtainedAt: '2025-05-17T08:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-90')!, quantity: 2, obtainedAt: '2025-05-22T16:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-91')!, quantity: 3, obtainedAt: '2025-05-21T14:30:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-96')!, quantity: 14, obtainedAt: '2025-05-15T10:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-97')!, quantity: 10, obtainedAt: '2025-05-15T10:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-98')!, quantity: 8, obtainedAt: '2025-05-16T12:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-99')!, quantity: 12, obtainedAt: '2025-05-16T12:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-100')!, quantity: 6, obtainedAt: '2025-05-17T08:00:00Z' },
  { card: MOCK_CARDS.find(c => c.id === 'xy1-101')!, quantity: 5, obtainedAt: '2025-05-20T10:00:00Z' }
];

const TOTAL_CARDS_IN_SET = 146;

function buildMockStats(): CollectionStats {
  const items = MOCK_COLLECTION_ITEMS;
  const totalUnique = items.length;
  const totalWithQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const completion = Math.round((totalUnique / TOTAL_CARDS_IN_SET) * 100 * 100) / 100;

  const rarityMap = new Map<string, number>();
  const typeMap = new Map<string, number>();

  for (const item of items) {
    const rarity = item.card.rarity || 'Unknown';
    rarityMap.set(rarity, (rarityMap.get(rarity) || 0) + item.quantity);

    const supertype = item.card.supertype || 'Unknown';
    typeMap.set(supertype, (typeMap.get(supertype) || 0) + item.quantity);
  }

  const rarityDistribution = Array.from(rarityMap.entries()).map(([rarity, count]) => ({
    rarity,
    count,
    percentage: Math.round((count / totalWithQuantity) * 100 * 10) / 10
  }));

  const typeDistribution = Array.from(typeMap.entries()).map(([supertype, count]) => ({
    supertype,
    count,
    percentage: Math.round((count / totalWithQuantity) * 100 * 10) / 10
  }));

  const recentlyObtained = [...items]
    .sort((a, b) => new Date(b.obtainedAt).getTime() - new Date(a.obtainedAt).getTime())
    .slice(0, 6);

  return {
    totalUniqueCards: totalUnique,
    totalCardsInSet: TOTAL_CARDS_IN_SET,
    completionPercentage: completion,
    totalCardsWithQuantity: totalWithQuantity,
    rarityDistribution,
    typeDistribution,
    recentlyObtained
  };
}

@Injectable({ providedIn: 'root' })
export class CollectionService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/users/me/collection`;

  getCollectionStats(): Observable<CollectionStats> {
    if (environment.useMocks) {
      return of(buildMockStats()).pipe(delay(environment.mockDelayMs));
    }
    return this.http.get<CollectionStats>(`${this.apiUrl}/stats`);
  }

  getMyCollection(): Observable<CollectionItem[]> {
    if (environment.useMocks) {
      return of([...MOCK_COLLECTION_ITEMS]).pipe(delay(environment.mockDelayMs));
    }
    return this.http.get<CollectionItem[]>(this.apiUrl);
  }

  getMyCollectionPage(page: number, size: number, filter: string = 'all', type?: string): Observable<CollectionItemPage> {
    if (environment.useMocks) {
      const start = page * size;
      const end = start + size;
      const content = MOCK_COLLECTION_ITEMS.slice(start, end);
      return of({
        content,
        totalElements: MOCK_COLLECTION_ITEMS.length,
        totalPages: Math.ceil(MOCK_COLLECTION_ITEMS.length / size)
      }).pipe(delay(environment.mockDelayMs));
    }
    let url = `${this.apiUrl}/paged?page=${page}&size=${size}&filter=${filter}`;
    if (type) {
      url += `&type=${encodeURIComponent(type)}`;
    }
    return this.http.get<CollectionItemPage>(url);
  }
}
