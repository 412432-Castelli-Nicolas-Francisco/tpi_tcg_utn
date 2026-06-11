import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { MatchmakingService } from './matchmaking.service';
import { GameService } from '../../game/game-board/game.service';
import { environment } from '../../../../environments/environment';
import { of } from 'rxjs';

describe('MatchmakingService', () => {
  let service: MatchmakingService;
  let gameServiceSpy: jasmine.SpyObj<GameService>;
  let originalUseMocks: boolean;

  beforeEach(() => {
    originalUseMocks = environment.useMocks;

    gameServiceSpy = jasmine.createSpyObj<GameService>('GameService', [
      'createGame',
      'getState',
      'processAction',
    ]);
    gameServiceSpy.createGame.and.returnValue(
      of({ gameId: 42, matchType: 'PVE', status: 'ACTIVE' })
    );

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        MatchmakingService,
        { provide: GameService, useValue: gameServiceSpy },
      ],
    });

    service = TestBed.inject(MatchmakingService);
  });

  afterEach(() => {
    environment.useMocks = originalUseMocks;
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('startPve should delegate to GameService.createGame()', (done) => {
    service.startPve(1, 'EASY').subscribe((res) => {
      expect(gameServiceSpy.createGame).toHaveBeenCalledWith({
        deckId: 1,
        matchType: 'PVE',
        botDifficulty: 'EASY',
      });
      expect(res.gameId).toBe(42);
      done();
    });
  });

  it('events signal starts as null', () => {
    expect(service.events()).toBeNull();
  });

  it('mock findMatch emits queue_position_update after 1s', fakeAsync(() => {
    environment.useMocks = true;
    service.findMatch(1).subscribe();
    tick(1000);
    expect(service.events()?.eventType).toBe('QUEUE_POSITION_UPDATE');
  }));

  it('mock findMatch emits match_found after 4s', fakeAsync(() => {
    environment.useMocks = true;
    service.findMatch(1).subscribe();
    tick(4000);
    expect(service.events()?.eventType).toBe('MATCH_FOUND');
  }));
});
