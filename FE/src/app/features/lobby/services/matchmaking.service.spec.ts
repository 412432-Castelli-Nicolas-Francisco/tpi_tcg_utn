import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { MatchmakingService } from './matchmaking.service';
import { GameService } from '../../game/game-board/game.service';
import { environment } from '../../../../environments/environment';
import { of } from 'rxjs';

describe('MatchmakingService', () => {
  let service: MatchmakingService;
  let http: HttpTestingController;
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
      of({ gameId: 42, matchType: 'PVE', status: 'ACTIVE' } as any)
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
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    environment.useMocks = originalUseMocks;
    service.disconnectWs();
    http.verify();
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
        language: 'es',
      });
      expect(res.gameId).toBe(42);
      done();
    });
  });

  it('events signal starts as null', () => {
    expect(service.events()).toBeNull();
  });

  it('clearEvents() resets events to null', () => {
    service.clearEvents();
    expect(service.events()).toBeNull();
  });

  it('cancelSearch() sends DELETE when not mocking', () => {
    environment.useMocks = false;
    service.cancelSearch().subscribe();
    http.expectOne(`${environment.apiUrl}/matchmaking/queue`).flush(null);
  });

  it('cancelSearch() returns immediately when mocking', fakeAsync(() => {
    environment.useMocks = true;
    let done = false;
    service.cancelSearch().subscribe(() => done = true);
    tick(environment.mockDelayMs);
    expect(done).toBe(true);
  }));

  it('getRoom() GETs room by code', () => {
    service.getRoom('ABC').subscribe();
    http.expectOne(`${environment.apiUrl}/rooms/ABC`).flush({ code: 'ABC', status: 'WAITING' });
  });

  it('markRoomReady() POSTs to ready endpoint', () => {
    service.markRoomReady('XYZ').subscribe();
    http.expectOne(`${environment.apiUrl}/rooms/XYZ/ready`).flush({ code: 'XYZ', status: 'ACTIVE' });
  });

  it('disconnectWs() can be called safely before connecting', () => {
    expect(() => service.disconnectWs()).not.toThrow();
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
    expect((service.events()?.payload as any).opponent.league).toBe('SILVER');
  }));

  it('markRoomReady() returns mock when useMocks is true', fakeAsync(() => {
    environment.useMocks = true;
    let result: any;
    service.markRoomReady('CODE').subscribe(r => result = r);
    tick(environment.mockDelayMs);
    expect(result.status).toBe('ACTIVE');
    expect(result.gameId).toBe(998);
  }));

  it('joinRoom() returns mock when useMocks is true', fakeAsync(() => {
    environment.useMocks = true;
    let result: any;
    service.joinRoom('abc123', 1).subscribe(r => result = r);
    tick(environment.mockDelayMs);
    expect(result.code).toBe('ABC123');
    expect(result.status).toBe('WAITING');
  }));

  it('createRoom() returns mock when useMocks is true', fakeAsync(() => {
    environment.useMocks = true;
    let result: any;
    service.createRoom(2).subscribe(r => result = r);
    tick(environment.mockDelayMs);
    expect(result.status).toBe('WAITING');
  }));

  it('findMatch() returns mock when useMocks is true', fakeAsync(() => {
    environment.useMocks = true;
    let result: any;
    service.findMatch(1).subscribe(r => result = r);
    tick(environment.mockDelayMs);
    expect(result.queued).toBeTrue();
  }));

  it('recoverQueueStatus matched+gameId emite MATCH_FOUND', fakeAsync(() => {
    (service as any).recoverQueueStatus();
    http.expectOne(`${environment.apiUrl}/matchmaking/status`).flush({
      matched: true, gameId: 77, queued: false, position: 0, secondsWaiting: 0
    });
    tick();
    expect(service.events()?.eventType).toBe('MATCH_FOUND');
  }));

  it('recoverQueueStatus queued emite QUEUE_POSITION_UPDATE', fakeAsync(() => {
    (service as any).recoverQueueStatus();
    http.expectOne(`${environment.apiUrl}/matchmaking/status`).flush({
      matched: false, gameId: null, queued: true, position: 3, secondsWaiting: 10
    });
    tick();
    expect(service.events()?.eventType).toBe('QUEUE_POSITION_UPDATE');
  }));

  it('recoverQueueStatus sin cola ni match no emite evento', fakeAsync(() => {
    (service as any).recoverQueueStatus();
    http.expectOne(`${environment.apiUrl}/matchmaking/status`).flush({
      matched: false, gameId: null, queued: false, position: 0, secondsWaiting: 0
    });
    tick();
    expect(service.events()).toBeNull();
  }));

  it('recoverRoom emite ROOM_STATE_CHANGED cuando gameId es null', fakeAsync(() => {
    (service as any).recoverRoom('ROOMX');
    http.expectOne(`${environment.apiUrl}/rooms/ROOMX`).flush({
      code: 'ROOMX', status: 'WAITING', gameId: null,
      members: [], roomId: 1, expiresAt: new Date().toISOString()
    });
    tick();
    expect(service.events()?.eventType).toBe('ROOM_STATE_CHANGED');
  }));

  it('recoverRoom emite ROOM_READY cuando hay gameId', fakeAsync(() => {
    (service as any).recoverRoom('ROOMY');
    http.expectOne(`${environment.apiUrl}/rooms/ROOMY`).flush({
      code: 'ROOMY', status: 'ACTIVE', gameId: 42,
      members: [], roomId: 2, expiresAt: new Date().toISOString()
    });
    tick();
    expect(service.events()?.eventType).toBe('ROOM_READY');
  }));

  it('recoverRoom on error limpia la suscripción', fakeAsync(() => {
    (service as any).activeRoomCodes.add('ROOMZ');
    (service as any).recoverRoom('ROOMZ');
    http.expectOne(`${environment.apiUrl}/rooms/ROOMZ`).flush({}, { status: 500, statusText: 'err' });
    tick();
    expect((service as any).activeRoomCodes.has('ROOMZ')).toBeFalse();
  }));

  it('subscribeRoom no hace nada si wsClient no está conectado', () => {
    (service as any).wsClient = null;
    expect(() => (service as any).subscribeRoom('CODE')).not.toThrow();
  });
});
