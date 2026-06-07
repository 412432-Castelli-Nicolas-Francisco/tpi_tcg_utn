import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CollectionStats, CollectionItem, CollectionItemPage } from '../models/collection.models';

@Injectable({ providedIn: 'root' })
export class CollectionService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/users/me/collection`;

  getCollectionStats(): Observable<CollectionStats> {
    return this.http.get<CollectionStats>(`${this.apiUrl}/stats`);
  }

  getMyCollection(): Observable<CollectionItem[]> {
    return this.http.get<CollectionItem[]>(this.apiUrl);
  }

  getMyCollectionPage(page: number, size: number, filter: string = 'all', type?: string): Observable<CollectionItemPage> {
    let url = `${this.apiUrl}/paged?page=${page}&size=${size}&filter=${filter}`;
    if (type) {
      url += `&type=${encodeURIComponent(type)}`;
    }
    return this.http.get<CollectionItemPage>(url);
  }
}
