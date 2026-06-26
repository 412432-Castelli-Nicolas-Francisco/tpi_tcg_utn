import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { EventSequencerService } from './event-sequencer.service';
import { GameEvent } from '../game-board/game.models';

function makeEvent(type: string): GameEvent {
  return { eventType: type } as unknown as GameEvent;
}

describe('EventSequencerService', () => {
  let service: EventSequencerService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(EventSequencerService);
  });

  afterEach(() => service.reset());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('sequencedEvents() starts empty', () => {
    expect(service.sequencedEvents()).toEqual([]);
  });

  it('lastSequencedEvent() starts null', () => {
    expect(service.lastSequencedEvent()).toBeNull();
  });

  it('reset() clears sequenced events', fakeAsync(async () => {
    const dispatcher = jasmine.createSpy().and.resolveTo(undefined);
    service.setDispatcher(dispatcher);
    service.enqueue(makeEvent('TEST'));
    await Promise.resolve();
    tick(7000);
    service.reset();
    expect(service.sequencedEvents()).toEqual([]);
    expect(service.lastSequencedEvent()).toBeNull();
  }));

  it('setDispatcher(null) prevents draining', fakeAsync(async () => {
    service.setDispatcher(null);
    service.enqueue(makeEvent('NO_DISPATCH'));
    await Promise.resolve();
    expect(service.sequencedEvents()).toEqual([]);
  }));

  it('enqueue() with dispatcher processes event', fakeAsync(async () => {
    const dispatcher = jasmine.createSpy().and.resolveTo(undefined);
    service.setDispatcher(dispatcher);
    service.enqueue(makeEvent('CARD_PLAYED'));
    await Promise.resolve();
    tick(100);
    expect(dispatcher).toHaveBeenCalled();
  }));

  it('ngOnDestroy() does not throw', () => {
    expect(() => service.ngOnDestroy()).not.toThrow();
  });

  // ── ramas adicionales ─────────────────────────────────────────────────────

  it('dispatcher void (no Promise) procesa el evento normalmente', fakeAsync(async () => {
    const dispatcher = jasmine.createSpy().and.returnValue(undefined);
    service.setDispatcher(dispatcher);
    service.enqueue(makeEvent('VOID_DISPATCH'));
    await Promise.resolve();
    tick(100);
    expect(service.sequencedEvents().length).toBe(1);
  }));

  it('dispatcher que lanza excepción publica el evento igualmente', fakeAsync(async () => {
    const dispatcher = jasmine.createSpy().and.throwError('boom');
    service.setDispatcher(dispatcher);
    service.enqueue(makeEvent('THROW_EVENT'));
    await Promise.resolve();
    tick(100);
    expect(service.sequencedEvents()[0]).toBeTruthy();
  }));

  it('context.peekNext() devuelve null cuando no hay más eventos', fakeAsync(async () => {
    let peeked: any = 'NOT_NULL';
    service.setDispatcher((event, ctx) => {
      peeked = ctx.peekNext();
      return Promise.resolve();
    });
    service.enqueue(makeEvent('ONLY'));
    await Promise.resolve();
    tick(100);
    expect(peeked).toBeNull();
  }));

  it('context.consumeNext() cuando no hay siguiente devuelve null', fakeAsync(async () => {
    let consumed: any = 'NOT_NULL';
    service.setDispatcher((event, ctx) => {
      consumed = ctx.consumeNext();
      return Promise.resolve();
    });
    service.enqueue(makeEvent('ONLY'));
    await Promise.resolve();
    tick(100);
    expect(consumed).toBeNull();
  }));

  it('enqueue multiple eventos los procesa todos en orden', fakeAsync(async () => {
    const processed: string[] = [];
    service.setDispatcher((event) => {
      processed.push(event.eventType as string);
      return Promise.resolve();
    });
    service.enqueue(makeEvent('A'));
    service.enqueue(makeEvent('B'));
    service.enqueue(makeEvent('C'));
    await Promise.resolve();
    tick(500);
    expect(processed).toEqual(['A', 'B', 'C']);
  }));
});
