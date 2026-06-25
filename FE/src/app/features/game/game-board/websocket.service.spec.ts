import { TestBed } from '@angular/core/testing';
import { WebSocketService } from './websocket.service';
import { GameService } from './game.service';
import { PendingActionService } from '../services/pending-action.service';
import { OptimisticGameStore } from '../services/optimistic-game-store.service';
import { EventSequencerService } from '../services/event-sequencer.service';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('WebSocketService', () => {
  let service: WebSocketService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        WebSocketService,
        GameService,
        PendingActionService,
        OptimisticGameStore,
        EventSequencerService,
      ],
    });
    service = TestBed.inject(WebSocketService);
  });

  afterEach(() => service.disconnect());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('state() delegates to OptimisticGameStore', () => {
    expect(service.state()).toBeNull();
  });

  it('lastEvent() starts null', () => {
    expect(service.lastEvent()).toBeNull();
  });

  it('events() starts empty', () => {
    expect(service.events()).toEqual([]);
  });

  it('lastDamage() starts null', () => {
    expect(service.lastDamage()).toBeNull();
  });

  it('lastKO() starts null', () => {
    expect(service.lastKO()).toBeNull();
  });

  it('disconnect() does not throw when not connected', () => {
    expect(() => service.disconnect()).not.toThrow();
  });
});
