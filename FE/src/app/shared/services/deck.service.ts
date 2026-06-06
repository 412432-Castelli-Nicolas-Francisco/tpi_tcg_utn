import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  Deck,
  DeckDetailResponse,
  DeckListItem,
  DeckPayload,
  ValidationResult
} from '../models/card.models';
import { MOCK_CARDS } from './card.service';

const MOCK_DECKS: DeckListItem[] = [
  {
    id: 1,
    name: 'Fire Blaze',
    description: 'Aggressive deck with Charizard-EX',
    isFavorite: true,
    isStarter: false,
    cardCount: 60,
    createdAt: '2025-01-15T10:00:00Z',
    updatedAt: '2025-01-20T15:00:00Z',
    previewImageUrls: [
      'https://images.pokemontcg.io/xy1/11.png',
      'https://images.pokemontcg.io/xy1/40.png',
      'https://images.pokemontcg.io/xy1/90.png',
      'https://images.pokemontcg.io/xy1/96.png',
    ]
  },
  {
    id: 2,
    name: 'Water Wave',
    description: 'Steady control with Blastoise-EX',
    isFavorite: false,
    isStarter: false,
    cardCount: 60,
    createdAt: '2025-01-18T08:00:00Z',
    updatedAt: '2025-01-22T12:00:00Z',
    previewImageUrls: [
      'https://images.pokemontcg.io/xy1/21.png',
      'https://images.pokemontcg.io/xy1/40.png',
      'https://images.pokemontcg.io/xy1/91.png',
      'https://images.pokemontcg.io/xy1/97.png',
    ]
  },
  {
    id: 3,
    name: 'Grass Starter Deck',
    description: 'A beginner deck featuring Grass-type Pokémon with Venusaur-EX',
    isFavorite: false,
    isStarter: true,
    cardCount: 60,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
    previewImageUrls: [
      'https://images.pokemontcg.io/xy1/1.png',
      'https://images.pokemontcg.io/xy1/2.png',
      'https://images.pokemontcg.io/xy1/50.png',
      'https://images.pokemontcg.io/xy1/98.png',
    ]
  },
  {
    id: 4,
    name: 'Fire Starter Deck',
    description: 'A beginner deck featuring Fire-type Pokémon with Charizard-EX',
    isFavorite: false,
    isStarter: true,
    cardCount: 60,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
    previewImageUrls: [
      'https://images.pokemontcg.io/xy1/11.png',
      'https://images.pokemontcg.io/xy1/40.png',
      'https://images.pokemontcg.io/xy1/90.png',
      'https://images.pokemontcg.io/xy1/96.png',
    ]
  },
  {
    id: 5,
    name: 'Water Starter Deck',
    description: 'A beginner deck featuring Water-type Pokémon with Blastoise-EX',
    isFavorite: false,
    isStarter: true,
    cardCount: 60,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
    previewImageUrls: [
      'https://images.pokemontcg.io/xy1/21.png',
      'https://images.pokemontcg.io/xy1/22.png',
      'https://images.pokemontcg.io/xy1/31.png',
      'https://images.pokemontcg.io/xy1/97.png',
    ]
  }
];

const fullMockDecks: Map<number, Deck> = new Map([
  [
    1,
    {
      id: 1,
      name: 'Fire Blaze',
      description: 'Aggressive deck with Charizard-EX',
      isFavorite: true,
      isStarter: false,
      cards: [
        { card: MOCK_CARDS.find(c => c.id === 'xy1-11')!, quantity: 2 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-12')!, quantity: 1 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-40')!, quantity: 3 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-31')!, quantity: 2 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-90')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-91')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-96')!, quantity: 14 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-99')!, quantity: 10 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-70')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-80')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-50')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-60')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-41')!, quantity: 4 }
      ],
      isValid: true,
      validationErrors: [],
      createdAt: '2025-01-15T10:00:00Z',
      updatedAt: '2025-01-20T15:00:00Z'
    }
  ],
  [
    2,
    {
      id: 2,
      name: 'Water Wave',
      description: 'Steady control with Blastoise-EX',
      isFavorite: false,
      isStarter: false,
      cards: [
        { card: MOCK_CARDS.find(c => c.id === 'xy1-21')!, quantity: 2 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-22')!, quantity: 1 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-40')!, quantity: 3 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-31')!, quantity: 2 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-90')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-91')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-97')!, quantity: 14 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-99')!, quantity: 10 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-70')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-80')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-50')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-60')!, quantity: 4 },
        { card: MOCK_CARDS.find(c => c.id === 'xy1-41')!, quantity: 4 }
      ],
      isValid: true,
      validationErrors: [],
      createdAt: '2025-01-18T08:00:00Z',
      updatedAt: '2025-01-22T12:00:00Z'
    }
  ]
]);

@Injectable({ providedIn: 'root' })
export class DeckService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/decks`;
  private nextId = 3;

  getMyDecks(): Observable<DeckListItem[]> {
    if (environment.useMocks) {
      return of([...MOCK_DECKS]).pipe(delay(environment.mockDelayMs));
    }
    return this.http.get<DeckListItem[]>(this.apiUrl);
  }

  getDeckById(id: number): Observable<DeckDetailResponse> {
    if (environment.useMocks) {
      const deck = fullMockDecks.get(id);
      const response = this.toDeckDetailResponse(deck ? { ...deck } : this.buildEmptyDeck());
      return of(response).pipe(delay(environment.mockDelayMs));
    }
    return this.http.get<DeckDetailResponse>(`${this.apiUrl}/${id}`);
  }

  createDeck(payload: DeckPayload): Observable<Deck> {
    if (environment.useMocks) {
      const cardCount = payload.cards.reduce((sum, c) => sum + c.quantity, 0);
      const newDeck: Deck = {
        id: this.nextId++,
        name: payload.name,
        description: payload.description,
        isFavorite: false,
        isStarter: false,
        cards: payload.cards.map(pc => ({
          card: MOCK_CARDS.find(c => c.id === pc.cardId)!,
          quantity: pc.quantity
        })),
        isValid: cardCount === 60,
        validationErrors: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      fullMockDecks.set(newDeck.id, newDeck);
      MOCK_DECKS.push({
        id: newDeck.id,
        name: newDeck.name,
        description: newDeck.description,
        isFavorite: false,
        isStarter: false,
        cardCount,
        createdAt: newDeck.createdAt,
        updatedAt: newDeck.updatedAt
      });
      return of(newDeck).pipe(delay(environment.mockDelayMs));
    }
    return this.http.post<Deck>(this.apiUrl, payload);
  }

  updateDeck(id: number, payload: DeckPayload): Observable<Deck> {
    if (environment.useMocks) {
      const existing = fullMockDecks.get(id);
      if (!existing) {
        throw new Error('Deck not found');
      }
      const cardCount = payload.cards.reduce((sum, c) => sum + c.quantity, 0);
      const updated: Deck = {
        ...existing,
        name: payload.name,
        description: payload.description,
        cards: payload.cards.map(pc => ({
          card: MOCK_CARDS.find(c => c.id === pc.cardId)!,
          quantity: pc.quantity
        })),
        isValid: cardCount === 60,
        updatedAt: new Date().toISOString()
      };
      fullMockDecks.set(id, updated);
      const listItem = MOCK_DECKS.find(d => d.id === id);
      if (listItem) {
        listItem.name = updated.name;
        listItem.description = updated.description;
        listItem.cardCount = cardCount;
        listItem.updatedAt = updated.updatedAt;
      }
      return of(updated).pipe(delay(environment.mockDelayMs));
    }
    return this.http.put<Deck>(`${this.apiUrl}/${id}`, payload);
  }

  toggleFavorite(id: number): Observable<boolean> {
    if (environment.useMocks) {
      const deck = fullMockDecks.get(id);
      if (!deck) return of(false);
      const newState = !deck.isFavorite;
      if (newState) {
        fullMockDecks.forEach(d => { d.isFavorite = false; });
        MOCK_DECKS.forEach(d => { d.isFavorite = false; });
      }
      deck.isFavorite = newState;
      const listItem = MOCK_DECKS.find(d => d.id === id);
      if (listItem) listItem.isFavorite = newState;
      return of(newState).pipe(delay(environment.mockDelayMs));
    }
    return this.http.put<boolean>(`${this.apiUrl}/${id}/favorite`, {});
  }

  deleteDeck(id: number): Observable<void> {
    if (environment.useMocks) {
      fullMockDecks.delete(id);
      const index = MOCK_DECKS.findIndex(d => d.id === id);
      if (index > -1) {
        MOCK_DECKS.splice(index, 1);
      }
      return of(undefined).pipe(delay(environment.mockDelayMs));
    }
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  validateDeck(cards: { cardId: string; quantity: number }[]): Observable<ValidationResult> {
    if (environment.useMocks) {
      const total = cards.reduce((sum, c) => sum + c.quantity, 0);
      const errors: string[] = [];
      if (total !== 60) {
        errors.push(`Deck must contain exactly 60 cards (has ${total})`);
      }
      for (const entry of cards) {
        const isBasicEnergy = entry.cardId === 'xy1-96' || entry.cardId === 'xy1-97' ||
          entry.cardId === 'xy1-98' || entry.cardId === 'xy1-99' ||
          entry.cardId === 'xy1-100' || entry.cardId === 'xy1-101';
        if (!isBasicEnergy && entry.quantity > 4) {
          const cardName = MOCK_CARDS.find(c => c.id === entry.cardId)?.name || entry.cardId;
          errors.push(`Card '${cardName}' exceeds the maximum of 4 copies (has ${entry.quantity})`);
        }
      }
      const hasBasicPokemon = cards.some(c => {
        const card = MOCK_CARDS.find(mc => mc.id === c.cardId);
        return card && card.supertype === 'Pokémon' && card.subtypes.includes('Basic');
      });
      if (!hasBasicPokemon) {
        errors.push('Deck must contain at least 1 Basic Pokémon');
      }
      return of({ valid: errors.length === 0, errors }).pipe(delay(environment.mockDelayMs));
    }
    return this.http.post<ValidationResult>(`${this.apiUrl}/validate`, { cards });
  }

  private buildEmptyDeck(): Deck {
    return {
      id: 0,
      name: 'Untitled Deck',
      description: '',
      isFavorite: false,
      isStarter: false,
      cards: [],
      isValid: false,
      validationErrors: ['Deck is empty'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  private toDeckDetailResponse(deck: Deck): DeckDetailResponse {
    return {
      id: deck.id,
      name: deck.name,
      description: deck.description,
      cardCount: deck.cards.reduce((sum, entry) => sum + entry.quantity, 0),
      isFavorite: deck.isFavorite,
      isStarter: deck.isStarter,
      isValid: deck.isValid,
      errors: deck.validationErrors,
      cards: deck.cards.map(entry => ({
        cardId: entry.card.id,
        name: entry.card.name,
        quantity: entry.quantity,
        rarity: entry.card.rarity,
        imageSmallUrl: entry.card.imageSmallUrl,
      }))
    };
  }
}
