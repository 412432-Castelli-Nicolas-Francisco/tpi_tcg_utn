import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { PendingActionService } from './pending-action.service';
import { ActionType } from '../game-board/game.models';

describe('PendingActionService', () => {
  let service: PendingActionService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PendingActionService);
  });

  afterEach(() => service.cancel());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('pending() and isLocked() are null/false initially', () => {
    expect(service.pending()).toBeNull();
    expect(service.isLocked()).toBe(false);
  });

  it('begin() sets pending action and returns txId', () => {
    const txId = service.begin(ActionType.PLAY_BASIC_POKEMON);
    expect(service.pending()!.txId).toBe(txId);
    expect(service.pending()!.actionType).toBe(ActionType.PLAY_BASIC_POKEMON);
    expect(service.isLocked()).toBe(true);
  });

  it('resolve() clears pending when txId matches', fakeAsync(() => {
    const txId = service.begin(ActionType.PLAY_BASIC_POKEMON);
    service.resolve(txId);
    expect(service.pending()).toBeNull();
    expect(service.isLocked()).toBe(false);
    tick(10000);
  }));

  it('resolve() does nothing when txId does not match', fakeAsync(() => {
    service.begin(ActionType.PLAY_BASIC_POKEMON);
    service.resolve('wrong-id');
    expect(service.pending()).not.toBeNull();
    service.cancel();
    tick(10000);
  }));

  it('commit() resolves and signals committed outcome', fakeAsync(async () => {
    const txId = service.begin(ActionType.PLAY_BASIC_POKEMON);
    const outcomePromise = service.awaitOutcome(txId, 500);
    service.commit(txId);
    const outcome = await outcomePromise;
    expect(outcome).toBe('committed');
    expect(service.isLocked()).toBe(false);
    tick(500);
  }));

  it('reject() resolves and signals rejected outcome', fakeAsync(async () => {
    const txId = service.begin(ActionType.PLAY_BASIC_POKEMON);
    const outcomePromise = service.awaitOutcome(txId, 500);
    service.reject(txId);
    const outcome = await outcomePromise;
    expect(outcome).toBe('rejected');
    tick(500);
  }));

  it('cancel() clears lock', fakeAsync(() => {
    service.begin(ActionType.PLAY_BASIC_POKEMON);
    service.cancel();
    expect(service.pending()).toBeNull();
    expect(service.isLocked()).toBe(false);
    tick(10000);
  }));

  it('warnSlowNetwork triggers after 3s', fakeAsync(() => {
    service.begin(ActionType.PLAY_BASIC_POKEMON);
    expect(service.warnSlowNetwork()).toBe(false);
    tick(3000);
    expect(service.warnSlowNetwork()).toBe(true);
    service.cancel();
    tick(7000);
  }));

  it('auto-cancels after 10s', fakeAsync(() => {
    service.begin(ActionType.PLAY_BASIC_POKEMON);
    tick(10000);
    expect(service.isLocked()).toBe(false);
    expect(service.autoCancelled()).toBeTruthy();
  }));

  it('awaitOutcome times out if no commit/reject', fakeAsync(async () => {
    const txId = service.begin(ActionType.PLAY_BASIC_POKEMON);
    const outcomePromise = service.awaitOutcome(txId, 100);
    tick(200);
    const outcome = await outcomePromise;
    expect(outcome).toBe('timeout');
    service.cancel();
    tick(10000);
  }));
});
