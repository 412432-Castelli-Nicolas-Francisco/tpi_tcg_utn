import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TranslateModule } from '@ngx-translate/core';
import { CardService } from './card.service';
import { environment } from '../../../environments/environment';

const BASE = `${environment.apiUrl}/cards`;

const mockCard: any = {
  id: 'xy1-1', name: 'Bulbasaur', supertype: 'Pokémon', rarity: 'Common',
  imageSmallUrl: '', imageLargeUrl: '',
};

describe('CardService', () => {
  let service: CardService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()], providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CardService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('getAllCards() fetches and maps content', () => {
    service.getAllCards().subscribe(cards => expect(cards[0].name).toBe('Bulbasaur'));
    http.expectOne(`${BASE}?size=500`).flush({ content: [mockCard], totalElements: 1, totalPages: 1 });
  });

  it('getAllCards() returns cached observable on second call', () => {
    service.getAllCards().subscribe();
    service.getAllCards().subscribe();
    http.expectOne(`${BASE}?size=500`).flush({ content: [], totalElements: 0, totalPages: 0 });
  });

  it('invalidateAllCards() clears cache so next call re-fetches', () => {
    service.getAllCards().subscribe();
    http.expectOne(`${BASE}?size=500`).flush({ content: [], totalElements: 0, totalPages: 0 });
    service.invalidateAllCards();
    service.getAllCards().subscribe();
    http.expectOne(`${BASE}?size=500`).flush({ content: [], totalElements: 0, totalPages: 0 });
  });

  it('getAllCardsSummary() fetches summary', () => {
    service.getAllCardsSummary().subscribe(cards => expect(cards).toEqual([]));
    http.expectOne(`${BASE}/summary?size=500`).flush({ content: [], totalElements: 0, totalPages: 0 });
  });

  it('getAllCardsSummary() is cached', () => {
    service.getAllCardsSummary().subscribe();
    service.getAllCardsSummary().subscribe();
    http.expectOne(`${BASE}/summary?size=500`).flush({ content: [], totalElements: 0, totalPages: 0 });
  });

  it('getCardsPage() builds URL with all filters', () => {
    service.getCardsPage(0, 20, 'pikachu', 'Pokémon', 'Common').subscribe();
    const req = http.expectOne(r => r.url.includes('/cards') && r.url.includes('page=0'));
    expect(req.request.url).toContain('pikachu');
    expect(req.request.url).toContain('Common');
    req.flush({ content: [], totalElements: 0, totalPages: 0 });
  });

  it('getCardsPage() omits ALL filter params', () => {
    service.getCardsPage(0, 20, '', 'ALL', 'ALL').subscribe();
    const req = http.expectOne(r => r.url.includes('/cards?'));
    expect(req.request.url).not.toContain('supertype');
    expect(req.request.url).not.toContain('rarity');
    req.flush({ content: [], totalElements: 0, totalPages: 0 });
  });

  it('getCardsPageSummary() builds summary URL with pagination', () => {
    service.getCardsPageSummary(1, 10).subscribe();
    const req = http.expectOne(r => r.url.includes('/summary') && r.url.includes('page=1'));
    expect(req.request.url).toContain('size=10');
    req.flush({ content: [], totalElements: 0, totalPages: 0 });
  });

  it('getCardsPageSummary() includes name and supertype filters', () => {
    service.getCardsPageSummary(0, 10, 'char', 'Pokémon', 'Rare').subscribe();
    const req = http.expectOne(r => r.url.includes('/summary'));
    expect(req.request.url).toContain('char');
    req.flush({ content: [], totalElements: 0, totalPages: 0 });
  });

  it('getCardById() fetches a card', () => {
    service.getCardById('xy1-1').subscribe(c => expect(c.name).toBe('Bulbasaur'));
    http.expectOne(`${BASE}/xy1-1`).flush(mockCard);
  });

  it('getCardById() caches the result', () => {
    service.getCardById('xy1-1').subscribe();
    service.getCardById('xy1-1').subscribe();
    http.expectOne(`${BASE}/xy1-1`).flush(mockCard);
  });

  it('invalidateCardById() clears specific card cache', () => {
    service.getCardById('xy1-1').subscribe();
    http.expectOne(`${BASE}/xy1-1`).flush(mockCard);
    service.invalidateCardById('xy1-1');
    service.getCardById('xy1-1').subscribe();
    http.expectOne(`${BASE}/xy1-1`).flush(mockCard);
  });

  it('invalidateCardById() with no arg clears all card cache', () => {
    service.getCardById('xy1-1').subscribe();
    http.expectOne(`${BASE}/xy1-1`).flush(mockCard);
    service.invalidateCardById();
    service.getCardById('xy1-1').subscribe();
    http.expectOne(`${BASE}/xy1-1`).flush(mockCard);
  });
});
