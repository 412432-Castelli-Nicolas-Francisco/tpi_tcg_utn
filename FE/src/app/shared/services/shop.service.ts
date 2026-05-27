import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BoosterPack, PackOpenResult } from '../models/shop.models';

@Injectable({ providedIn: 'root' })
export class ShopService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  readonly balance = signal<number | null>(null);

  getPacks(): Observable<BoosterPack[]> {
    return this.http.get<BoosterPack[]>(`${this.baseUrl}/shop/packs`);
  }

  openPack(id: number): Observable<PackOpenResult> {
    return this.http.post<PackOpenResult>(`${this.baseUrl}/shop/packs/${id}/open`, {})
      .pipe(tap(r => this.balance.set(r.newBalance)));
  }

  getBalance(): Observable<number> {
    return this.http.get<{ balance: number }>(`${this.baseUrl}/users/me/balance`)
      .pipe(map(r => r.balance), tap(b => this.balance.set(b)));
  }

  addFreeCoins(amount: number): Observable<number> {
    return this.http.post<{ balance: number }>(`${this.baseUrl}/users/me/coins`, { amount })
      .pipe(map(r => r.balance), tap(b => this.balance.set(b)));
  }
}
