import { TestBed } from '@angular/core/testing';
import { OptimisticGameStore } from './optimistic-game-store.service';
import { GameStateDTO } from '../game-board/game.models';

const BASE_STATE = { id: 1, phase: 'MAIN_PHASE' } as unknown as GameStateDTO;

describe('OptimisticGameStore', () => {
  let store: OptimisticGameStore;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    store = TestBed.inject(OptimisticGameStore);
  });

  it('should be created', () => { expect(store).toBeTruthy(); });

  it('state() is null initially', () => {
    expect(store.state()).toBeNull();
    expect(store.serverState()).toBeNull();
  });

  it('pendingCount() is 0 initially', () => {
    expect(store.pendingCount()).toBe(0);
  });

  it('setServerState() updates serverState and state', () => {
    store.setServerState(BASE_STATE);
    expect(store.serverState()).toBe(BASE_STATE);
    expect(store.state()).toBe(BASE_STATE);
  });

  it('setServerState(null) resets state to null', () => {
    store.setServerState(BASE_STATE);
    store.setServerState(null);
    expect(store.state()).toBeNull();
  });

  it('applyOptimistic() pushes overlay and applies predictor', () => {
    store.setServerState({ ...BASE_STATE, phase: 'SETUP' } as any);
    store.applyOptimistic('tx1', s => ({ ...s, phase: 'MAIN_PHASE' } as any));
    expect((store.state() as any).phase).toBe('MAIN_PHASE');
    expect(store.pendingCount()).toBe(1);
  });

  it('multiple overlays are applied in order', () => {
    store.setServerState({ value: 0 } as any);
    store.applyOptimistic('tx1', s => ({ ...s, value: (s as any).value + 1 }));
    store.applyOptimistic('tx2', s => ({ ...s, value: (s as any).value + 10 }));
    expect((store.state() as any).value).toBe(11);
    expect(store.pendingCount()).toBe(2);
  });

  it('commit() removes matching overlay', () => {
    store.setServerState(BASE_STATE);
    store.applyOptimistic('tx1', s => s);
    store.commit('tx1');
    expect(store.pendingCount()).toBe(0);
  });

  it('rollback() removes matching overlay', () => {
    store.setServerState(BASE_STATE);
    store.applyOptimistic('tx1', s => s);
    store.rollback('tx1');
    expect(store.pendingCount()).toBe(0);
  });

  it('clearAllOverlays() removes all overlays', () => {
    store.setServerState(BASE_STATE);
    store.applyOptimistic('tx1', s => s);
    store.applyOptimistic('tx2', s => s);
    store.clearAllOverlays();
    expect(store.pendingCount()).toBe(0);
  });

  it('buggy predictor is skipped without crashing', () => {
    store.setServerState(BASE_STATE);
    store.applyOptimistic('bad', () => { throw new Error('boom'); });
    expect(() => store.state()).not.toThrow();
  });
});
