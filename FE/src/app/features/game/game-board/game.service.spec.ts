import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { GameService } from './game.service';
import { environment } from '../../../../environments/environment';

const BASE = `${environment.apiUrl}/games`;

describe('GameService', () => {
  let service: GameService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(GameService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('activeGame signal is null initially', () => {
    expect(service.activeGame()).toBeNull();
  });

  it('loadActiveGame() sets activeGame on success', () => {
    service.loadActiveGame();
    http.expectOne(`${BASE}/me/active`).flush({ gameId: 42, matchType: 'PVP', roomCode: null, botDifficulty: null, opponentId: null, turnNumber: 1 });
    expect(service.activeGame()?.gameId).toBe(42);
  });

  it('loadActiveGame() sets null on error', () => {
    service.loadActiveGame();
    http.expectOne(`${BASE}/me/active`).error(new ErrorEvent('Network error'));
    expect(service.activeGame()).toBeNull();
  });

  it('clearActiveGame() sets activeGame to null', () => {
    service.activeGame.set({ gameId: 1 } as any);
    service.clearActiveGame();
    expect(service.activeGame()).toBeNull();
  });

  it('createGame() POSTs to games endpoint', () => {
    service.createGame({ deckId: 5 } as any).subscribe();
    const req = http.expectOne(BASE);
    expect(req.request.method).toBe('POST');
    req.flush({ gameId: 99 });
  });

  it('getMyActiveGame() GETs active game', () => {
    service.getMyActiveGame().subscribe(g => expect((g as any)?.gameId).toBe(10));
    http.expectOne(`${BASE}/me/active`).flush({ gameId: 10 });
  });

  it('getState() GETs game state', () => {
    service.getState(7).subscribe();
    http.expectOne(`${BASE}/7/state`).flush({ phase: 'MAIN_PHASE' });
  });

  it('processAction() POSTs action to game', () => {
    const action = { type: 'PLAY_BASIC_POKEMON' } as any;
    service.processAction(7, action).subscribe();
    const req = http.expectOne(`${BASE}/7/action`);
    expect(req.request.body).toEqual(action);
    req.flush({ success: true });
  });
});
