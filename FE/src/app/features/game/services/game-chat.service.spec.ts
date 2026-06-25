import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { GameChatService } from './game-chat.service';
import { environment } from '../../../../environments/environment';

const BASE = environment.apiUrl;

describe('GameChatService', () => {
  let service: GameChatService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(GameChatService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('getHistory() fetches chat history for gameId', () => {
    service.getHistory(42).subscribe();
    const req = http.expectOne(`${BASE}/games/42/chat?page=0&size=50`);
    req.flush({ messages: [], page: 0, size: 50, totalElements: 0, totalPages: 0 });
  });

  it('send() POSTs message for gameId', () => {
    service.send(42, 'hello').subscribe();
    const req = http.expectOne(`${BASE}/games/42/chat`);
    expect(req.request.body).toEqual({ message: 'hello' });
    req.flush({ id: 1, gameId: 42, message: 'hello', messageType: 'USER' });
  });
});
