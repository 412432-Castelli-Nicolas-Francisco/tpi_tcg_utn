import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { HttpParams } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BatchPackOpenResult, BoosterPack, CoinPackage, PackOpenResult, PageResponse, PaymentHistory } from '../models/shop.models';

@Injectable({ providedIn: 'root' })
export class ShopService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  readonly balance = signal<number | null>(null);
  readonly coinDelta = signal<number | null>(null);

  private updateBalance(newBalance: number, isInitialLoad = false): void {
    const prev = this.balance();
    if (!isInitialLoad && prev !== null) {
      this.coinDelta.set(newBalance - prev);
      setTimeout(() => this.coinDelta.set(null), 1600);
    }
    this.balance.set(newBalance);
  }

  /** Clears the cached per-user balance. Call on logout. */
  reset(): void {
    this.balance.set(null);
    this.coinDelta.set(null);
  }

  getPacks(): Observable<BoosterPack[]> {
    return this.http.get<BoosterPack[]>(`${this.baseUrl}/shop/packs`);
  }

  openPacks(id: number, quantity: number): Observable<PackOpenResult[]> {
    return this.http.post<BatchPackOpenResult>(`${this.baseUrl}/shop/packs/${id}/open`, { quantity })
      .pipe(tap(r => this.updateBalance(r.newBalance)), map(r => r.packs));
  }

  getBalance(): Observable<number> {
    return this.http.get<{ balance: number }>(`${this.baseUrl}/users/me/balance`)
      .pipe(map(r => r.balance), tap(b => this.updateBalance(b, true)));
  }

  getCoinPackages(): Observable<CoinPackage[]> {
    return this.http.get<CoinPackage[]>(`${this.baseUrl}/payments/coin-packages`);
  }

  createPreference(coinPackageId: string): Observable<{ checkoutUrl: string; localPaymentId: number }> {
    return this.http.post<{ checkoutUrl: string; localPaymentId: number }>(`${this.baseUrl}/payments/preference`, { coinPackageId });
  }

  confirmPayment(paymentId: string): Observable<void> {
    const params = new HttpParams().set('paymentId', paymentId);
    return this.http.post<void>(`${this.baseUrl}/payments/confirm`, {}, { params });
  }

  confirmPending(localPaymentId: number): Observable<void> {
    const params = new HttpParams().set('localPaymentId', String(localPaymentId));
    return this.http.post<void>(`${this.baseUrl}/payments/confirm-pending`, {}, { params });
  }

  getPaymentHistory(page = 0, size = 10): Observable<PageResponse<PaymentHistory>> {
    return this.http.get<PageResponse<PaymentHistory>>(
      `${this.baseUrl}/users/me/payments?page=${page}&size=${size}`
    );
  }
}
