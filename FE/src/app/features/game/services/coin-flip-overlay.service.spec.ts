import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CoinFlipOverlayService } from './coin-flip-overlay.service';

describe('CoinFlipOverlayService', () => {
  let service: CoinFlipOverlayService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(CoinFlipOverlayService);
  });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('currentFlip() is null initially', () => {
    expect(service.currentFlip()).toBeNull();
  });

  it('showAndWait() sets currentFlip signal', fakeAsync(() => {
    service.showAndWait({ variant: 'large', result: 'HEADS' });
    expect(service.currentFlip()).toEqual({ variant: 'large', result: 'HEADS' });
    service.dismiss();
    tick();
  }));

  it('dismiss() clears currentFlip and resolves promise', fakeAsync(() => {
    let resolved = false;
    service.showAndWait({ variant: 'small', result: 'TAILS' }).then(() => resolved = true);
    service.dismiss();
    tick();
    expect(service.currentFlip()).toBeNull();
    expect(resolved).toBe(true);
  }));

  it('reset() clears currentFlip and resolves promise', fakeAsync(() => {
    let resolved = false;
    service.showAndWait({ variant: 'large', result: 'HEADS' }).then(() => resolved = true);
    service.reset();
    tick();
    expect(service.currentFlip()).toBeNull();
    expect(resolved).toBe(true);
  }));

  it('showAndWait() auto-resolves after timeout', fakeAsync(() => {
    let resolved = false;
    service.showAndWait({ variant: 'small', results: ['HEADS', 'TAILS'] }).then(() => resolved = true);
    tick(5800);
    expect(resolved).toBe(true);
    expect(service.currentFlip()).toBeNull();
  }));

  it('second showAndWait() resolves first promise', fakeAsync(() => {
    let first = false;
    service.showAndWait({ variant: 'large', result: 'HEADS' }).then(() => first = true);
    service.showAndWait({ variant: 'small', result: 'TAILS' });
    tick();
    expect(first).toBe(true);
    service.dismiss();
    tick();
  }));

  it('ngOnDestroy() cleans up', fakeAsync(() => {
    service.showAndWait({ variant: 'large', result: 'HEADS' });
    service.ngOnDestroy();
    tick();
    expect(service.currentFlip()).toBeNull();
  }));
});
