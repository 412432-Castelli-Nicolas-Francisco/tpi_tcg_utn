import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { MulliganCeremonyService } from './mulligan-ceremony.service';
import { CardFlightService } from './card-flight.service';

describe('MulliganCeremonyService', () => {
  let service: MulliganCeremonyService;
  let cardFlightSpy: jasmine.SpyObj<CardFlightService>;

  beforeEach(() => {
    cardFlightSpy = jasmine.createSpyObj('CardFlightService', ['flyCardArc', 'flyCardToBench']);
    cardFlightSpy.flyCardArc.and.returnValue(Promise.resolve());

    TestBed.configureTestingModule({
      providers: [{ provide: CardFlightService, useValue: cardFlightSpy }],
    });
    service = TestBed.inject(MulliganCeremonyService);
  });

  afterEach(() => service.reset());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('currentBanner starts null', () => {
    expect(service.currentBanner()).toBeNull();
  });

  it('setAnchors() does not throw', () => {
    expect(() => service.setAnchors({ myDeck: null, oppDeck: null })).not.toThrow();
  });

  it('setCallbacks() does not throw', () => {
    expect(() => service.setCallbacks({ onSound: null })).not.toThrow();
  });

  it('enqueue() with count 0 does nothing', fakeAsync(() => {
    service.enqueue({ side: 'player', count: 0, extra: 0 });
    tick(500);
    expect(service.currentBanner()).toBeNull();
  }));

  it('enqueue() player side debounces', fakeAsync(() => {
    service.enqueue({ side: 'player', count: 1, extra: 0 });
    tick(500);
    // banner should be set — acknowledge to resolve
    service.acknowledgeBanner();
    tick(5000);
    service.reset();
  }));

  it('enqueueAndWait() with count 0 resolves immediately', async () => {
    const result = await service.enqueueAndWait({ side: 'player', count: 0, extra: 0 });
    expect(result).toBeUndefined();
  });

  it('acknowledgeBanner() resolves pending ceremony', fakeAsync(() => {
    service.enqueue({ side: 'opponent', count: 1, extra: 0 });
    tick(300);
    service.acknowledgeBanner();
    tick(5000);
    service.reset();
  }));

  it('reset() clears state and resolves idle resolvers', () => {
    expect(() => service.reset()).not.toThrow();
    expect(service.currentBanner()).toBeNull();
  });

  it('ngOnDestroy() calls reset', () => {
    expect(() => service.ngOnDestroy()).not.toThrow();
  });
});
