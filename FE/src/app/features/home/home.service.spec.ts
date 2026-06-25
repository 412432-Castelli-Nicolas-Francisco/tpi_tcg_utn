import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { HomeService } from './home.service';
import { environment } from '../../../environments/environment';

describe('HomeService', () => {
  let service: HomeService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(HomeService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('getWeeklyActivePokemon() GETs from home endpoint', () => {
    service.getWeeklyActivePokemon().subscribe();
    const req = http.expectOne(`${environment.apiUrl}/home/weekly-active-pokemon`);
    req.flush({ name: 'Pikachu', uses: 42 });
  });

  it('handles null response', () => {
    service.getWeeklyActivePokemon().subscribe(v => expect(v).toBeNull());
    http.expectOne(`${environment.apiUrl}/home/weekly-active-pokemon`).flush(null);
  });
});
