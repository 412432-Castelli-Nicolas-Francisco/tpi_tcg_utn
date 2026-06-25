import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { CollectionService } from './collection.service';
import { environment } from '../../../environments/environment';

const BASE = `${environment.apiUrl}/users/me/collection`;

describe('CollectionService', () => {
  let service: CollectionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CollectionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('getCollectionStats() fetches stats', () => {
    service.getCollectionStats().subscribe();
    http.expectOne(`${BASE}/stats`).flush({ total: 10, owned: 5 });
  });

  it('getCollectionStats() is cached', () => {
    service.getCollectionStats().subscribe();
    service.getCollectionStats().subscribe();
    http.expectOne(`${BASE}/stats`).flush({ total: 0, owned: 0 });
  });

  it('getMyCollection() fetches collection', () => {
    service.getMyCollection().subscribe(items => expect(items).toEqual([]));
    http.expectOne(BASE).flush([]);
  });

  it('getMyCollection() is cached', () => {
    service.getMyCollection().subscribe();
    service.getMyCollection().subscribe();
    http.expectOne(BASE).flush([]);
  });

  it('getCollectionView() fetches view', () => {
    service.getCollectionView().subscribe();
    http.expectOne(`${BASE}/view`).flush({ cards: [], owned: [], stats: {} });
  });

  it('getCollectionView() is cached', () => {
    service.getCollectionView().subscribe();
    service.getCollectionView().subscribe();
    http.expectOne(`${BASE}/view`).flush({ cards: [], owned: [], stats: {} });
  });

  it('getMyCollectionPage() builds paginated URL with type', () => {
    service.getMyCollectionPage(1, 20, 'owned', 'Pokémon').subscribe();
    const req = http.expectOne(r => r.url.includes('/paged'));
    expect(req.request.url).toContain('page=1');
    expect(req.request.url).toContain('filter=owned');
    req.flush({ content: [], totalElements: 0, totalPages: 0 });
  });

  it('getMyCollectionPage() without type omits type param', () => {
    service.getMyCollectionPage(0, 10).subscribe();
    const req = http.expectOne(r => r.url.includes('/paged'));
    expect(req.request.url).not.toContain('type=');
    req.flush({ content: [], totalElements: 0, totalPages: 0 });
  });

  it('invalidateMyCollection() clears collection cache', () => {
    service.getMyCollection().subscribe();
    http.expectOne(BASE).flush([]);
    service.invalidateMyCollection();
    service.getMyCollection().subscribe();
    http.expectOne(BASE).flush([]);
  });

  it('invalidateStats() clears stats cache', () => {
    service.getCollectionStats().subscribe();
    http.expectOne(`${BASE}/stats`).flush({});
    service.invalidateStats();
    service.getCollectionStats().subscribe();
    http.expectOne(`${BASE}/stats`).flush({});
  });

  it('invalidateView() clears view cache', () => {
    service.getCollectionView().subscribe();
    http.expectOne(`${BASE}/view`).flush({});
    service.invalidateView();
    service.getCollectionView().subscribe();
    http.expectOne(`${BASE}/view`).flush({});
  });

  it('invalidateAll() clears all caches', () => {
    service.getMyCollection().subscribe();
    http.expectOne(BASE).flush([]);
    service.getCollectionStats().subscribe();
    http.expectOne(`${BASE}/stats`).flush({});
    service.getCollectionView().subscribe();
    http.expectOne(`${BASE}/view`).flush({});
    service.invalidateAll();
    service.getMyCollection().subscribe();
    http.expectOne(BASE).flush([]);
    service.getCollectionStats().subscribe();
    http.expectOne(`${BASE}/stats`).flush({});
    service.getCollectionView().subscribe();
    http.expectOne(`${BASE}/view`).flush({});
  });
});
