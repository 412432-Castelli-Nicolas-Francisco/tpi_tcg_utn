import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { shareReplay, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  Deck,
  DeckDetailResponse,
  DeckListItem,
  DeckPayload,
  ValidationResult
} from '../models/card.models';

@Injectable({ providedIn: 'root' })
export class DeckService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/decks`;

  private myDecks$?: Observable<DeckListItem[]>;
  private deckById$ = new Map<number, Observable<DeckDetailResponse>>();

  getMyDecks(): Observable<DeckListItem[]> {
    if (!this.myDecks$) {
      this.myDecks$ = this.http.get<DeckListItem[]>(this.apiUrl).pipe(
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }
    return this.myDecks$;
  }

  getDeckById(id: number): Observable<DeckDetailResponse> {
    if (!this.deckById$.has(id)) {
      const deck$ = this.http.get<DeckDetailResponse>(`${this.apiUrl}/${id}`).pipe(
        shareReplay({ bufferSize: 1, refCount: false })
      );
      this.deckById$.set(id, deck$);
    }
    return this.deckById$.get(id)!;
  }

  createDeck(payload: DeckPayload): Observable<Deck> {
    return this.http.post<Deck>(this.apiUrl, payload).pipe(
      tap(() => this.invalidateList())
    );
  }

  updateDeck(id: number, payload: DeckPayload): Observable<Deck> {
    return this.http.put<Deck>(`${this.apiUrl}/${id}`, payload).pipe(
      tap(() => { this.invalidateList(); this.deckById$.delete(id); })
    );
  }

  toggleFavorite(id: number): Observable<boolean> {
    return this.http.put<boolean>(`${this.apiUrl}/${id}/favorite`, {}).pipe(
      tap(() => this.invalidateList())
    );
  }

  deleteDeck(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(
      tap(() => { this.invalidateList(); this.deckById$.delete(id); })
    );
  }

  validateDeck(cards: { cardId: string; quantity: number }[]): Observable<ValidationResult> {
    return this.http.post<ValidationResult>(`${this.apiUrl}/validate`, { cards });
  }

  invalidateList(): void {
    this.myDecks$ = undefined;
  }

  /** Clears all cached deck data. Call on logout so a new user does not see the previous user's decks. */
  invalidateAll(): void {
    this.myDecks$ = undefined;
    this.deckById$.clear();
  }
}
