import { Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { Card } from '../models/card.models';

export interface CardPage {
  content: Card[];
  totalElements: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class CardService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/cards`;

  getAllCards(): Observable<Card[]> {
    return this.http
      .get<CardPage>(`${this.apiUrl}?size=500`)
      .pipe(map(page => page.content));
  }

  getCardsPage(page: number, size: number, name?: string, supertype?: string, rarity?: string): Observable<CardPage> {
    let url = `${this.apiUrl}?page=${page}&size=${size}`;
    if (name) url += `&name=${encodeURIComponent(name)}`;
    if (supertype && supertype !== 'ALL') url += `&supertype=${encodeURIComponent(supertype)}`;
    if (rarity && rarity !== 'ALL') url += `&rarity=${encodeURIComponent(rarity)}`;
    return this.http.get<CardPage>(url);
  }

  getCardById(id: string): Observable<Card> {
    return this.http.get<Card>(`${this.apiUrl}/${id}`);
  }
}
