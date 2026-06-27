import { TestBed } from '@angular/core/testing';
import { WebSocketService } from './websocket.service';
import { GameService } from './game.service';
import { PendingActionService } from '../services/pending-action.service';
import { OptimisticGameStore } from '../services/optimistic-game-store.service';
import { EventSequencerService } from '../services/event-sequencer.service';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';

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

  // ── handleEvent ramas ─────────────────────────────────────────────────────

  it('handleEvent() STATE_SYNC actualiza lastEvent', () => {
    (service as any).activeGameId = 42;
    const event: any = { eventType: 'STATE_SYNC', gameId: 42, payload: { state: { gameId: 42 } } };
    (service as any).handleEvent(event);
    expect(service.lastEvent()).toEqual(event);
  });

  it('handleEvent() descarta evento de partida distinta', () => {
    (service as any).activeGameId = 42;
    const event: any = { eventType: 'STATE_SYNC', gameId: 99 };
    (service as any).handleEvent(event);
    expect(service.lastEvent()).toBeNull();
  });

  it('handleEvent() STATE_SYNC con payload.state.gameId diferente se descarta', () => {
    (service as any).activeGameId = 42;
    const event: any = { eventType: 'STATE_SYNC', gameId: 42, payload: { state: { gameId: 77 } } };
    (service as any).handleEvent(event);
    expect(service.lastEvent()).toBeNull();
  });

  it('handleEvent() ACTION_REJECTED con txId hace rollback', () => {
    const optimistic = TestBed.inject(OptimisticGameStore);
    spyOn(optimistic, 'rollback');
    (service as any).activeGameId = 1;
    const event: any = { eventType: 'ACTION_REJECTED', payload: { txId: 'tx-1' } };
    (service as any).handleEvent(event);
    expect(optimistic.rollback).toHaveBeenCalledWith('tx-1');
  });

  it('handleEvent() ACTION_REJECTED sin txId no hace rollback', () => {
    const optimistic = TestBed.inject(OptimisticGameStore);
    spyOn(optimistic, 'rollback');
    const event: any = { eventType: 'ACTION_REJECTED', payload: {} };
    (service as any).handleEvent(event);
    expect(optimistic.rollback).not.toHaveBeenCalled();
  });

  // ── applyStateSync ────────────────────────────────────────────────────────

  it('applyStateSync() sin state en payload no llama setServerState', () => {
    const optimistic = TestBed.inject(OptimisticGameStore);
    spyOn(optimistic, 'setServerState');
    (service as any).applyStateSync({ payload: {} });
    expect(optimistic.setServerState).not.toHaveBeenCalled();
  });

  it('applyStateSync() sin txId no llama commit', () => {
    const optimistic = TestBed.inject(OptimisticGameStore);
    spyOn(optimistic, 'commit');
    (service as any).applyStateSync({ payload: { state: { gameId: 1 } } });
    expect(optimistic.commit).not.toHaveBeenCalled();
  });

  it('applyStateSync() con txId llama commit y pendingAction.commit', () => {
    const optimistic = TestBed.inject(OptimisticGameStore);
    const pending = TestBed.inject(PendingActionService);
    spyOn(optimistic, 'commit');
    spyOn(pending, 'commit');
    (service as any).applyStateSync({ payload: { txId: 'tx-abc' } });
    expect(optimistic.commit).toHaveBeenCalledWith('tx-abc');
    expect(pending.commit).toHaveBeenCalledWith('tx-abc');
  });

  // ── applyDamage / applyKO / applyStatusTick / applyStatusApplied / applyHeal ──

  it('applyDamage() actualiza lastDamage', () => {
    (service as any).applyDamage({ payload: { attackerId: 'a1', defenderId: 'd1', finalDamage: 30 } });
    expect(service.lastDamage()?.finalDamage).toBe(30);
  });

  it('applyKO() actualiza lastKO', () => {
    (service as any).applyKO({ payload: { targetInstanceId: 'p1', ownerId: 1, prizesToTake: 2 } });
    expect(service.lastKO()?.prizesToTake).toBe(2);
  });

  it('applyStatusTick() actualiza lastStatusTick', () => {
    (service as any).applyStatusTick({ payload: { targetInstanceId: 'p1', source: 'poison', amount: 10 } });
    expect(service.lastStatusTick()?.amount).toBe(10);
  });

  it('applyStatusApplied() actualiza lastStatusApplied', () => {
    (service as any).applyStatusApplied({ payload: { targetInstanceId: 'p1', condition: 'POISONED' } });
    expect(service.lastStatusApplied()?.condition).toBe('POISONED');
  });

  it('applyHeal() actualiza lastHeal', () => {
    (service as any).applyHeal({ payload: { pokemonInstanceId: 'p1', amount: 20 } });
    expect(service.lastHeal()?.amount).toBe(20);
  });

  it('setState() llama setServerState en el store', () => {
    const optimistic = TestBed.inject(OptimisticGameStore);
    spyOn(optimistic, 'setServerState');
    (service as any).setState({ gameId: 1 } as any);
    expect(optimistic.setServerState).toHaveBeenCalled();
  });

  // ── handleEvent ramas adicionales ─────────────────────────────────────────

  it('handleEvent() sin activeGameId permite el evento', () => {
    (service as any).activeGameId = null;
    const event: any = { eventType: 'STATE_SYNC', gameId: 42, payload: { state: { gameId: 42 } } };
    (service as any).handleEvent(event);
    expect(service.lastEvent()).toEqual(event);
  });

  it('handleEvent() STATE_SYNC sin event.gameId pasa el guard', () => {
    (service as any).activeGameId = 42;
    const event: any = { eventType: 'STATE_SYNC', payload: { state: { gameId: 42 } } };
    (service as any).handleEvent(event);
    expect(service.lastEvent()).toEqual(event);
  });

  it('handleEvent() STATE_SYNC con event.gameId null pasa el guard', () => {
    (service as any).activeGameId = 42;
    const event: any = { eventType: 'STATE_SYNC', gameId: null, payload: { state: { gameId: 42 } } };
    (service as any).handleEvent(event);
    expect(service.lastEvent()).toEqual(event);
  });

  it('handleEvent() STATE_SYNC sin payload.state pasa y actualiza lastEvent', () => {
    (service as any).activeGameId = 42;
    const event: any = { eventType: 'STATE_SYNC', payload: {} };
    (service as any).handleEvent(event);
    expect(service.lastEvent()).toEqual(event);
  });

  it('handleEvent() ACTION_REJECTED llama reject en pendingAction', () => {
    const pending = TestBed.inject(PendingActionService);
    spyOn(pending, 'reject');
    (service as any).activeGameId = 1;
    const event: any = { eventType: 'ACTION_REJECTED', payload: { txId: 'tx-rej' } };
    (service as any).handleEvent(event);
    expect(pending.reject).toHaveBeenCalledWith('tx-rej');
  });

  it('handleEvent() evento desconocido actualiza lastEvent', () => {
    (service as any).activeGameId = 42;
    const event: any = { eventType: 'TURN_START', gameId: 42, payload: {} };
    (service as any).handleEvent(event);
    expect(service.lastEvent()).toEqual(event);
  });

  // ── applyStateSync ramas adicionales ──────────────────────────────────────

  it('applyStateSync() sin payload no falla', () => {
    const optimistic = TestBed.inject(OptimisticGameStore);
    spyOn(optimistic, 'setServerState');
    spyOn(optimistic, 'commit');
    (service as any).applyStateSync({ payload: null });
    expect(optimistic.setServerState).not.toHaveBeenCalled();
    expect(optimistic.commit).not.toHaveBeenCalled();
  });

  it('applyStateSync() con state elimina payload.state tras aplicar', () => {
    const optimistic = TestBed.inject(OptimisticGameStore);
    (service as any).activeGameId = 1;
    const event: any = { payload: { state: { gameId: 1 } } };
    (service as any).applyStateSync(event);
    expect(event.payload['state']).toBeUndefined();
  });

  // ── applyAttackDeclared ───────────────────────────────────────────────────

  it('applyAttackDeclared() actualiza lastAttackDeclared', () => {
    (service as any).applyAttackDeclared({ payload: { attackerId: 'a', defenderId: 'd', attackName: 'Scratch' } });
    expect(service.lastAttackDeclared()?.attackName).toBe('Scratch');
  });

  it('applyAttackDeclared() con payload undefined usa defaults', () => {
    (service as any).applyAttackDeclared({ payload: undefined });
    expect(service.lastAttackDeclared()?.attackName).toBe('');
  });

  // ── ramas de autoCancelled effect ────────────────────────────────────────

  it('autoCancelled effect hace rollback cuando txId es truthy con activeGameId', () => {
    const gameService = TestBed.inject(GameService);
    const optimistic = TestBed.inject(OptimisticGameStore);
    spyOn(optimistic, 'rollback');
    spyOn(gameService, 'getState').and.returnValue(of({ gameId: 5 } as any));
    (service as any).activeGameId = 5;
    // Trigger autoCancelled signal
    const pending = TestBed.inject(PendingActionService);
    (pending as any)._autoCancelled.set('tx-auto');
    TestBed.flushEffects();
    expect(optimistic.rollback).toHaveBeenCalledWith('tx-auto');
    expect(gameService.getState).toHaveBeenCalledWith(5);
  });

  it('autoCancelled effect hace rollback sin getState cuando activeGameId es null', () => {
    const gameService = TestBed.inject(GameService);
    const optimistic = TestBed.inject(OptimisticGameStore);
    spyOn(optimistic, 'rollback');
    spyOn(gameService, 'getState');
    (service as any).activeGameId = null;
    const pending = TestBed.inject(PendingActionService);
    (pending as any)._autoCancelled.set('tx-null');
    TestBed.flushEffects();
    expect(optimistic.rollback).toHaveBeenCalledWith('tx-null');
    expect(gameService.getState).not.toHaveBeenCalled();
  });

  // ── connect() ramas ───────────────────────────────────────────────────────

  it('connect() llama disconnect cuando el cliente ya está activo', () => {
    (service as any).client = { active: true, deactivate: jasmine.createSpy('deactivate') };
    spyOn(service, 'disconnect').and.callThrough();
    const optimistic = TestBed.inject(OptimisticGameStore);
    spyOn(optimistic, 'setServerState');
    spyOn(optimistic, 'clearAllOverlays');
    service.connect(99);
    expect(service.disconnect).toHaveBeenCalled();
  });

  // ── applyDamage / applyKO / applyStatusTick / applyStatusApplied / applyHeal con payload undefined ─

  it('applyDamage() con payload undefined usa defaults', () => {
    (service as any).applyDamage({ payload: undefined });
    expect(service.lastDamage()?.finalDamage).toBe(0);
  });

  it('applyKO() con payload undefined usa defaults', () => {
    (service as any).applyKO({ payload: undefined });
    expect(service.lastKO()?.targetInstanceId).toBe('');
  });

  it('applyStatusTick() con payload undefined usa defaults', () => {
    (service as any).applyStatusTick({ payload: undefined });
    expect(service.lastStatusTick()?.targetInstanceId).toBe('');
  });

  it('applyStatusApplied() con payload undefined usa defaults', () => {
    (service as any).applyStatusApplied({ payload: undefined });
    expect(service.lastStatusApplied()?.targetInstanceId).toBe('');
  });

  it('applyHeal() con payload undefined usa defaults', () => {
    (service as any).applyHeal({ payload: undefined });
    expect(service.lastHeal()?.pokemonInstanceId).toBe('');
  });
});
