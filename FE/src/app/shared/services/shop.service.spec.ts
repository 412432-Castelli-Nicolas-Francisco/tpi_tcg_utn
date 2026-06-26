import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { ShopService } from './shop.service';
import { environment } from '../../../environments/environment';

const BASE = environment.apiUrl;

describe('ShopService', () => {
  let service: ShopService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ShopService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('initialises balance and coinDelta as null', () => {
    expect(service.balance()).toBeNull();
    expect(service.coinDelta()).toBeNull();
  });

  it('getPacks() fetches booster packs', () => {
    service.getPacks().subscribe(p => expect(p).toEqual([]));
    http.expectOne(`${BASE}/shop/packs`).flush([]);
  });

  it('openPacks() POSTs with quantity and updates balance', () => {
    service.openPacks(1, 2).subscribe(packs => expect(packs.length).toBe(2));
    const req = http.expectOne(`${BASE}/shop/packs/1/open`);
    expect(req.request.body).toEqual({ quantity: 2 });
    req.flush({ newBalance: 500, packs: [{ cards: [] }, { cards: [] }] });
    expect(service.balance()).toBe(500);
  });

  it('openPacks() sets coinDelta when previous balance exists', fakeAsync(() => {
    service.getBalance().subscribe();
    http.expectOne(`${BASE}/users/me/balance`).flush({ balance: 1000 });
    service.openPacks(1, 1).subscribe();
    http.expectOne(`${BASE}/shop/packs/1/open`).flush({ newBalance: 900, packs: [{ cards: [] }] });
    expect(service.coinDelta()).toBe(-100);
    tick(1600);
    expect(service.coinDelta()).toBeNull();
  }));

  it('getBalance() fetches and sets balance (initial load, no delta)', () => {
    service.getBalance().subscribe(b => expect(b).toBe(1000));
    http.expectOne(`${BASE}/users/me/balance`).flush({ balance: 1000 });
    expect(service.balance()).toBe(1000);
    expect(service.coinDelta()).toBeNull();
  });

  it('getCoinPackages() fetches coin packages', () => {
    service.getCoinPackages().subscribe(p => expect(p).toEqual([]));
    http.expectOne(`${BASE}/payments/coin-packages`).flush([]);
  });

  it('createPreference() POSTs to preference endpoint', () => {
    service.createPreference('pkg-1').subscribe();
    const req = http.expectOne(`${BASE}/payments/preference`);
    expect(req.request.body).toEqual({ coinPackageId: 'pkg-1' });
    req.flush({ checkoutUrl: 'https://mp.com', localPaymentId: 99 });
  });

  it('confirmPayment() POSTs to confirm endpoint with paymentId param', () => {
    service.confirmPayment('pay-123').subscribe();
    const req = http.expectOne(r => r.url.includes('/payments/confirm') && !r.url.includes('pending'));
    expect(req.request.params.get('paymentId')).toBe('pay-123');
    req.flush(null);
  });

  it('confirmPending() POSTs with localPaymentId param', () => {
    service.confirmPending(42).subscribe();
    const req = http.expectOne(r => r.url.includes('confirm-pending'));
    expect(req.request.params.get('localPaymentId')).toBe('42');
    req.flush(null);
  });

  it('getPaymentHistory() fetches paginated history', () => {
    service.getPaymentHistory(0, 10).subscribe();
    const req = http.expectOne(r => r.url.includes('/payments?'));
    expect(req.request.url).toContain('page=0');
    req.flush({ content: [], totalElements: 0, totalPages: 0 });
  });
});
