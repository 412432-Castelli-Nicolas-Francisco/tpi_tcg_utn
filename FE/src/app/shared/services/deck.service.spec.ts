import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { DeckService } from './deck.service';
import { environment } from '../../../environments/environment';

const BASE = `${environment.apiUrl}/decks`;

describe('DeckService', () => {
  let service: DeckService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DeckService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('getMyDecks() fetches deck list', () => {
    service.getMyDecks().subscribe(d => expect(d).toEqual([]));
    http.expectOne(BASE).flush([]);
  });

  it('getMyDecks() caches result', () => {
    service.getMyDecks().subscribe();
    service.getMyDecks().subscribe();
    http.expectOne(BASE).flush([]);
  });

  it('getDeckById() fetches specific deck', () => {
    service.getDeckById(5).subscribe();
    http.expectOne(`${BASE}/5`).flush({ id: 5, name: 'Test' });
  });

  it('getDeckById() caches result', () => {
    service.getDeckById(5).subscribe();
    service.getDeckById(5).subscribe();
    http.expectOne(`${BASE}/5`).flush({ id: 5 });
  });

  it('createDeck() POSTs payload and invalidates list', () => {
    service.createDeck({ name: 'New', description: '', cards: [] }).subscribe();
    http.expectOne(BASE).flush({ id: 10, name: 'New' });
    // After invalidation a new getMyDecks call should fetch again
    service.getMyDecks().subscribe();
    http.expectOne(BASE).flush([]);
  });

  it('updateDeck() PUTs and invalidates cache', () => {
    service.updateDeck(5, { name: 'Updated', description: '', cards: [] }).subscribe();
    http.expectOne(`${BASE}/5`).flush({ id: 5, name: 'Updated' });
    service.getMyDecks().subscribe();
    http.expectOne(BASE).flush([]);
  });

  it('toggleFavorite() PUTs to favorite endpoint', () => {
    service.toggleFavorite(3).subscribe(v => expect(v).toBe(true));
    http.expectOne(`${BASE}/3/favorite`).flush(true);
  });

  it('deleteDeck() DELETEs and invalidates', () => {
    service.deleteDeck(7).subscribe();
    http.expectOne(`${BASE}/7`).flush(null);
    service.getMyDecks().subscribe();
    http.expectOne(BASE).flush([]);
  });

  it('validateDeck() POSTs cards to validate endpoint', () => {
    const cards = [{ cardId: 'xy1-1', quantity: 2 }];
    service.validateDeck(cards).subscribe();
    const req = http.expectOne(`${BASE}/validate`);
    expect(req.request.body).toEqual({ cards });
    req.flush({ valid: true, errors: [] });
  });

  it('invalidateList() clears cache', () => {
    service.getMyDecks().subscribe();
    http.expectOne(BASE).flush([]);
    service.invalidateList();
    service.getMyDecks().subscribe();
    http.expectOne(BASE).flush([]);
  });
});
