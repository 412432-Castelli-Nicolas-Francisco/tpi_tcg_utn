import { TestBed } from '@angular/core/testing';
import { EvolutionOverlayService } from './evolution-overlay.service';

describe('EvolutionOverlayService', () => {
  let service: EvolutionOverlayService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(EvolutionOverlayService);
  });

  afterEach(() => service.ngOnDestroy());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('start() returns noopController when no layer element', () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'getBoundingClientRect', {
      value: () => ({ left: 10, top: 10, width: 80, height: 120 } as DOMRect),
    });
    const ctrl = service.start(el, '/base.png', '/evo.png');
    expect(ctrl).toBeTruthy();
    expect(typeof ctrl.commit).toBe('function');
    expect(typeof ctrl.reject).toBe('function');
    expect(typeof ctrl.dispose).toBe('function');
  });

  it('start() returns noopController when slotRect has zero width', () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'getBoundingClientRect', {
      value: () => ({ left: 0, top: 0, width: 0, height: 0 } as DOMRect),
    });
    const layer = document.createElement('div');
    layer.id = 'card-flight-layer';
    document.body.appendChild(layer);
    const ctrl = service.start(el, '/base.png', '/evo.png');
    expect(ctrl).toBeTruthy();
    document.body.removeChild(layer);
  });

  it('start() returns controller when layer exists and rect is valid', () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'getBoundingClientRect', {
      value: () => ({ left: 100, top: 100, width: 80, height: 120 } as DOMRect),
    });
    const layer = document.createElement('div');
    layer.id = 'card-flight-layer';
    document.body.appendChild(layer);

    const ctrl = service.start(el, '/base.png', '/evo.png', 'Charizard');
    expect(ctrl).toBeTruthy();
    ctrl.dispose();
    document.body.removeChild(layer);
  });

  it('start() returns controller without pokemonName', () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'getBoundingClientRect', {
      value: () => ({ left: 100, top: 100, width: 80, height: 120 } as DOMRect),
    });
    const layer = document.createElement('div');
    layer.id = 'card-flight-layer';
    document.body.appendChild(layer);

    const ctrl = service.start(el, '/base.png', '/evo.png');
    expect(ctrl).toBeTruthy();
    ctrl.dispose();
    document.body.removeChild(layer);
  });

  it('noopController commit resolves', async () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'getBoundingClientRect', {
      value: () => ({ left: 0, top: 0, width: 0, height: 0 } as DOMRect),
    });
    const layer = document.createElement('div');
    layer.id = 'card-flight-layer';
    document.body.appendChild(layer);

    const ctrl = service.start(el, '/base.png', '/evo.png');
    const result = await ctrl.commit();
    expect(result).toBeUndefined();
    document.body.removeChild(layer);
  });

  it('noopController reject resolves', async () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'getBoundingClientRect', {
      value: () => ({ left: 0, top: 0, width: 0, height: 0 } as DOMRect),
    });
    const layer = document.createElement('div');
    layer.id = 'card-flight-layer';
    document.body.appendChild(layer);

    const ctrl = service.start(el, '/base.png', '/evo.png');
    const result = await ctrl.reject();
    expect(result).toBeUndefined();
    document.body.removeChild(layer);
  });

  it('dispose() on real controller is idempotent', () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'getBoundingClientRect', {
      value: () => ({ left: 100, top: 100, width: 80, height: 120 } as DOMRect),
    });
    const layer = document.createElement('div');
    layer.id = 'card-flight-layer';
    document.body.appendChild(layer);

    const ctrl = service.start(el, '/base.png', '/evo.png');
    expect(() => ctrl.dispose()).not.toThrow();
    expect(() => ctrl.dispose()).not.toThrow();
    document.body.removeChild(layer);
  });

  it('ngOnDestroy() does not throw', () => {
    expect(() => service.ngOnDestroy()).not.toThrow();
  });

  it('start() with reducedMotion=true returns noop', () => {
    (service as any).reducedMotion = true;
    const el = document.createElement('div');
    Object.defineProperty(el, 'getBoundingClientRect', {
      value: () => ({ left: 100, top: 100, width: 80, height: 120 } as DOMRect),
    });
    const ctrl = service.start(el, '/base.png', '/evo.png');
    expect(typeof ctrl.commit).toBe('function');
    (service as any).reducedMotion = false;
  });
});
