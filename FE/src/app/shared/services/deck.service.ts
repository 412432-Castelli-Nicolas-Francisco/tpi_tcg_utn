import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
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

  getMyDecks(): Observable<DeckListItem[]> {
    return this.http.get<DeckListItem[]>(this.apiUrl);
  }

  getDeckById(id: number): Observable<DeckDetailResponse> {
    return this.http.get<DeckDetailResponse>(`${this.apiUrl}/${id}`);
  }

  createDeck(payload: DeckPayload): Observable<Deck> {
    return this.http.post<Deck>(this.apiUrl, payload);
  }

  updateDeck(id: number, payload: DeckPayload): Observable<Deck> {
    return this.http.put<Deck>(`${this.apiUrl}/${id}`, payload);
  }

  toggleFavorite(id: number): Observable<boolean> {
    return this.http.put<boolean>(`${this.apiUrl}/${id}/favorite`, {});
  }

  deleteDeck(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  validateDeck(cards: { cardId: string; quantity: number }[]): Observable<ValidationResult> {
    return this.http.post<ValidationResult>(`${this.apiUrl}/validate`, { cards });
  }
}
