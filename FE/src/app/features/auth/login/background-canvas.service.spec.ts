import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BackgroundCanvasService } from './background-canvas.service';

function makeCanvas(withCtx = true): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 600;
  if (!withCtx) {
    spyOn(canvas, 'getContext').and.returnValue(null);
  }
  return canvas;
}

describe('BackgroundCanvasService', () => {
  let service: BackgroundCanvasService;
  let rafSpy: jasmine.Spy;

  beforeEach(() => {
    // Prevent animation loop from running in headless
    rafSpy = spyOn(window, 'requestAnimationFrame').and.returnValue(0 as any);
    TestBed.configureTestingModule({});
    service = TestBed.inject(BackgroundCanvasService);
  });

  afterEach(() => {
    service.destroy();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('init() early-returns when canvas has no ctx', () => {
    const canvas = makeCanvas(false);
    expect(() => service.init(canvas)).not.toThrow();
  });

  it('init() initializes and adds resize listener', fakeAsync(() => {
    const spy = spyOn(window, 'addEventListener').and.callThrough();
    const canvas = makeCanvas();
    service.init(canvas);
    tick(200);
    expect(spy).toHaveBeenCalledWith('resize', jasmine.any(Function));
  }));

  it('init() with reducedMotion draws one frame and returns', () => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: true } as MediaQueryList);
    const canvas = makeCanvas();
    expect(() => service.init(canvas)).not.toThrow();
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it('init() without reducedMotion starts loop', fakeAsync(() => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
    const canvas = makeCanvas();
    service.init(canvas);
    tick(200);
    // rAF was attempted (via the setTimeout in loop())
    expect(rafSpy).toHaveBeenCalled();
  }));

  it('init() double call does not throw', fakeAsync(() => {
    const canvas = makeCanvas();
    service.init(canvas);
    tick(200);
    service.destroy();
    expect(() => service.init(canvas)).not.toThrow();
    tick(200);
  }));

  it('destroy() removes resize listener and clears timers', fakeAsync(() => {
    const canvas = makeCanvas();
    service.init(canvas);
    tick(10);
    const spy = spyOn(window, 'removeEventListener').and.callThrough();
    service.destroy();
    expect(spy).toHaveBeenCalledWith('resize', jasmine.any(Function));
  }));

  it('destroy() without init does not throw', () => {
    expect(() => service.destroy()).not.toThrow();
  });

  it('destroy() double call does not throw', fakeAsync(() => {
    const canvas = makeCanvas();
    service.init(canvas);
    tick(10);
    service.destroy();
    expect(() => service.destroy()).not.toThrow();
  }));

  it('onResize() does not throw', fakeAsync(() => {
    const canvas = makeCanvas();
    service.init(canvas);
    tick(10);
    expect(() => service.onResize()).not.toThrow();
  }));

  it('computeQuality returns 0.7 for <= 4 cores', () => {
    spyOnProperty(navigator, 'hardwareConcurrency', 'get').and.returnValue(4);
    const result = (service as any).computeQuality();
    expect(result).toBe(0.7);
  });

  it('computeQuality returns 0.85 for <= 8 cores', () => {
    spyOnProperty(navigator, 'hardwareConcurrency', 'get').and.returnValue(8);
    const result = (service as any).computeQuality();
    expect(result).toBe(0.85);
  });

  it('computeQuality returns 1 for > 8 cores', () => {
    spyOnProperty(navigator, 'hardwareConcurrency', 'get').and.returnValue(16);
    const result = (service as any).computeQuality();
    expect(result).toBe(1);
  });

  it('getGlowSprite caches result for same key', fakeAsync(() => {
    const canvas = makeCanvas();
    service.init(canvas);
    tick(10);
    const r1 = (service as any).getGlowSprite([255, 0, 0], 20, 'orb');
    const r2 = (service as any).getGlowSprite([255, 0, 0], 20, 'orb');
    expect(r1).toBe(r2);
  }));

  it('getGlowSprite soft variant does not throw', fakeAsync(() => {
    const canvas = makeCanvas();
    service.init(canvas);
    tick(10);
    expect(() => (service as any).getGlowSprite([0, 255, 0], 10, 'soft')).not.toThrow();
  }));

  it('resize() without canvas does not throw', () => {
    expect(() => (service as any).resize()).not.toThrow();
  });
});
