import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { MatchStartOverlayService } from './match-start-overlay.service';

describe('MatchStartOverlayService', () => {
  let service: MatchStartOverlayService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MatchStartOverlayService);
  });

  afterEach(() => { service.ngOnDestroy(); });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('currentBanner() is null initially', () => {
    expect(service.currentBanner()).toBeNull();
  });

  it('show() sets currentBanner', () => {
    service.show({ firstSide: 'me', turnNumber: 1 });
    expect(service.currentBanner()).toEqual({ firstSide: 'me', turnNumber: 1 });
  });

  it('show() only fires once (alreadyShown guard)', fakeAsync(() => {
    service.show({ firstSide: 'me', turnNumber: 1 });
    service.show({ firstSide: 'opponent', turnNumber: 2 });
    expect(service.currentBanner()?.firstSide).toBe('me');
    tick(4500);
  }));

  it('auto-dismisses after timeout', fakeAsync(() => {
    service.show({ firstSide: 'opponent', turnNumber: 1 });
    tick(4500);
    expect(service.currentBanner()).toBeNull();
  }));

  it('acknowledge() clears banner and resolves showAndWait promise', fakeAsync(() => {
    let resolved = false;
    service.showAndWait({ firstSide: 'me', turnNumber: 1 }).then(() => resolved = true);
    service.acknowledge();
    tick();
    expect(resolved).toBe(true);
    expect(service.currentBanner()).toBeNull();
  }));

  it('showAndWait() resolves immediately if alreadyShown', fakeAsync(() => {
    service.show({ firstSide: 'me', turnNumber: 1 });
    let resolved = false;
    service.showAndWait({ firstSide: 'opponent', turnNumber: 2 }).then(() => resolved = true);
    tick();
    expect(resolved).toBe(true);
    tick(4500);
  }));

  it('ngOnDestroy() clears banner', fakeAsync(() => {
    service.show({ firstSide: 'me', turnNumber: 1 });
    service.ngOnDestroy();
    tick();
    expect(service.currentBanner()).toBeNull();
  }));
});
