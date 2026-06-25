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
});
