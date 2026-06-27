import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface WeeklyActivePokemonResponse {
  weekStart: string | number[];
  weekEnd: string | number[];
  cardId: string;
  name: string;
  imageSmallUrl: string;
  imageLargeUrl: string;
  supertype: string;
  types: string[];
  uses: number;
}

@Injectable({ providedIn: 'root' })
export class HomeService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/home`;

  getWeeklyActivePokemon(): Observable<WeeklyActivePokemonResponse | null> {
    return this.http.get<WeeklyActivePokemonResponse | null>(
      `${this.apiUrl}/weekly-active-pokemon`
    );
  }
}
