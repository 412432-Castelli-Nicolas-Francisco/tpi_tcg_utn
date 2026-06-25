import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { WorldLobbyStatusService } from './world-lobby-status.service';
import { environment } from '../../../environments/environment';

describe('WorldLobbyStatusService', () => {
  let service: WorldLobbyStatusService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(WorldLobbyStatusService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('getStatus() fetches lobby status', async () => {
    const statusPromise = service.getStatus('lobby-1');
    http.expectOne(`${environment.apiUrl}/world/lobby-1/status`).flush({
      lobbyId: 'lobby-1', activePlayers: 3, maxPlayers: 10, full: false,
    });
    const status = await statusPromise;
    expect(status.lobbyId).toBe('lobby-1');
    expect(status.activePlayers).toBe(3);
    expect(status.full).toBe(false);
  });
});
