import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map, shareReplay } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { Card } from '../models/card.models';

export interface CardPage {
  content: Card[];
  totalElements: number;
  totalPages: number;
}

export interface CardSummaryPage {
  content: Card[];
  totalElements: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class CardService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/cards`;

  private allCards$?: Observable<Card[]>;
  private allCardsSummary$?: Observable<Card[]>;
  private cardById$ = new Map<string, Observable<Card>>();

  getAllCards(): Observable<Card[]> {
    if (!this.allCards$) {
      this.allCards$ = this.http
        .get<CardPage>(`${this.apiUrl}?size=500`)
        .pipe(
          map(page => page.content),
          shareReplay({ bufferSize: 1, refCount: false }),
        );
    }
    return this.allCards$;
  }

  getAllCardsSummary(): Observable<Card[]> {
    if (!this.allCardsSummary$) {
      this.allCardsSummary$ = this.http
        .get<CardSummaryPage>(`${this.apiUrl}/summary?size=500`)
        .pipe(
          map(page => page.content),
          shareReplay({ bufferSize: 1, refCount: false }),
        );
    }
    return this.allCardsSummary$;
  }

  getCardsPage(page: number, size: number, name?: string, supertype?: string, rarity?: string): Observable<CardPage> {
    let url = `${this.apiUrl}?page=${page}&size=${size}`;
    if (name) url += `&name=${encodeURIComponent(name)}`;
    if (supertype && supertype !== 'ALL') url += `&supertype=${encodeURIComponent(supertype)}`;
    if (rarity && rarity !== 'ALL') url += `&rarity=${encodeURIComponent(rarity)}`;
    return this.http.get<CardPage>(url);
  }

  /**
   * Lightweight paginated catalog query — same filters as {@link #getCardsPage}
   * but returns the summary projection. Use for grid/list rendering where
   * attacks, weaknesses, abilities, etc. are not needed.
   */
  getCardsPageSummary(page: number, size: number, name?: string, supertype?: string, rarity?: string): Observable<CardSummaryPage> {
    let url = `${this.apiUrl}/summary?page=${page}&size=${size}`;
    if (name) url += `&name=${encodeURIComponent(name)}`;
    if (supertype && supertype !== 'ALL') url += `&supertype=${encodeURIComponent(supertype)}`;
    if (rarity && rarity !== 'ALL') url += `&rarity=${encodeURIComponent(rarity)}`;
    return this.http.get<CardSummaryPage>(url);
  }

  getCardById(id: string): Observable<Card> {
    let cached = this.cardById$.get(id);
    if (!cached) {
      cached = this.http.get<Card>(`${this.apiUrl}/${id}`).pipe(
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.cardById$.set(id, cached);
    }
    return cached;
  }

  invalidateAllCards(): void {
    this.allCards$ = undefined;
    this.allCardsSummary$ = undefined;
  }

  invalidateCardById(id?: string): void {
    if (id) {
      this.cardById$.delete(id);
    } else {
      this.cardById$.clear();
    }
  }
}
