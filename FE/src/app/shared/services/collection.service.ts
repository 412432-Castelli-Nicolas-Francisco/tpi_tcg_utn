import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { shareReplay } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { CollectionStats, CollectionItem, CollectionItemPage } from '../models/collection.models';
import { Card } from '../models/card.models';

export interface CollectionView {
  cards: Card[];
  owned: CollectionItem[];
  stats: CollectionStats;
}

@Injectable({ providedIn: 'root' })
export class CollectionService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/users/me/collection`;

  private myCollection$?: Observable<CollectionItem[]>;
  private stats$?: Observable<CollectionStats>;
  private view$?: Observable<CollectionView>;

  getCollectionStats(): Observable<CollectionStats> {
    if (!this.stats$) {
      this.stats$ = this.http
        .get<CollectionStats>(`${this.apiUrl}/stats`)
        .pipe(shareReplay({ bufferSize: 1, refCount: false }));
    }
    return this.stats$;
  }

  getMyCollection(): Observable<CollectionItem[]> {
    if (!this.myCollection$) {
      this.myCollection$ = this.http
        .get<CollectionItem[]>(this.apiUrl)
        .pipe(shareReplay({ bufferSize: 1, refCount: false }));
    }
    return this.myCollection$;
  }

  /**
   * Aggregated endpoint: returns catalog summary + owned items + stats in a
   * single round-trip. Also primes the individual caches so other consumers
   * (e.g. deck-builder calling getMyCollection) hit a warm cache.
   */
  getCollectionView(): Observable<CollectionView> {
    if (!this.view$) {
      this.view$ = this.http.get<CollectionView>(`${this.apiUrl}/view`).pipe(
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.view$;
  }

  getMyCollectionPage(page: number, size: number, filter: string = 'all', type?: string): Observable<CollectionItemPage> {
    let url = `${this.apiUrl}/paged?page=${page}&size=${size}&filter=${filter}`;
    if (type) {
      url += `&type=${encodeURIComponent(type)}`;
    }
    return this.http.get<CollectionItemPage>(url);
  }

  invalidateMyCollection(): void {
    this.myCollection$ = undefined;
  }

  invalidateStats(): void {
    this.stats$ = undefined;
  }

  invalidateView(): void {
    this.view$ = undefined;
  }

  invalidateAll(): void {
    this.invalidateMyCollection();
    this.invalidateStats();
    this.invalidateView();
  }
}
