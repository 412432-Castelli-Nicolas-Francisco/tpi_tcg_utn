import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { LeaderboardService } from './leaderboard.service';
import { environment } from '../../../environments/environment';

const BASE = environment.apiUrl;

describe('LeaderboardService', () => {
  let service: LeaderboardService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(LeaderboardService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('getLeaderboard() fetches with filter/page/size', () => {
    service.getLeaderboard('pvp', 0, 10).subscribe();
    const req = http.expectOne(r => r.url.includes('/leaderboard?'));
    expect(req.request.url).toContain('filter=pvp');
    expect(req.request.url).toContain('page=0');
    req.flush({ content: [], totalElements: 0 });
  });

  it('getMyEntry() maps 204 to null', () => {
    service.getMyEntry('pvp').subscribe(e => expect(e).toBeNull());
    http.expectOne(r => r.url.includes('/leaderboard/me')).flush(null, { status: 204, statusText: 'No Content' });
  });

  it('getMyEntry() returns entry on 200', () => {
    const entry = { rank: 1 };
    service.getMyEntry('all').subscribe(e => expect(e).toEqual(entry as any));
    http.expectOne(r => r.url.includes('/leaderboard/me')).flush(entry);
  });

  it('getUserStats() fetches stats for user', () => {
    service.getUserStats(42).subscribe();
    http.expectOne(`${BASE}/users/42/stats`).flush({ wins: 10, losses: 5 });
  });

  it('getRecentGames() fetches recent games for user', () => {
    service.getRecentGames(42).subscribe(games => expect(games).toEqual([]));
    http.expectOne(`${BASE}/users/42/recent-games`).flush([]);
  });
});
