import { TestBed } from '@angular/core/testing';
import { LauncherCanvasService } from './launcher-canvas.service';

function makeCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 600;
  return canvas;
}

function makeCanvasNoCtx(): HTMLCanvasElement {
  const canvas = makeCanvas();
  spyOn(canvas, 'getContext').and.returnValue(null);
  return canvas;
}

describe('LauncherCanvasService', () => {
  let service: LauncherCanvasService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [LauncherCanvasService] });
    service = TestBed.inject(LauncherCanvasService);
  });

  afterEach(() => service.destroy());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ── init ──────────────────────────────────────────────────────────────────

  it('init() inicia el canvas y registra el resize handler', () => {
    const canvas = makeCanvas();
    spyOn(window, 'addEventListener');
    service.init(canvas);
    expect(window.addEventListener).toHaveBeenCalledWith('resize', jasmine.any(Function));
  });

  it('init() no falla si el canvas no soporta 2d context', () => {
    expect(() => service.init(makeCanvasNoCtx())).not.toThrow();
  });

  it('init() destruye el loop previo antes de reiniciar', () => {
    const canvas = makeCanvas();
    service.init(canvas);
    spyOn(window, 'addEventListener');
    service.init(makeCanvas()); // segundo init
    expect(window.addEventListener).toHaveBeenCalled();
  });

  it('init() con reducedMotion renderiza un frame estático y no arranca el loop', () => {
    spyOn(window, 'matchMedia').and.returnValue({
      matches: true, media: '', onchange: null,
      addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    } as MediaQueryList);
    const canvas = makeCanvas();
    expect(() => service.init(canvas)).not.toThrow();
  });

  // ── pause / resume ────────────────────────────────────────────────────────

  it('pause() y resume() no fallan con canvas inicializado', () => {
    service.init(makeCanvas());
    expect(() => service.pause()).not.toThrow();
    expect(() => service.resume()).not.toThrow();
  });

  it('resume() con reducedMotion no arranca el loop', () => {
    (service as any).reducedMotion = true;
    (service as any).paused = true;
    expect(() => service.resume()).not.toThrow();
    expect((service as any).running).toBeFalse();
  });

  it('pause() detiene el loop', () => {
    service.init(makeCanvas());
    service.pause();
    expect((service as any).paused).toBeTrue();
    expect((service as any).running).toBeFalse();
  });

  // ── destroy ───────────────────────────────────────────────────────────────

  it('destroy() elimina el resize handler', () => {
    const canvas = makeCanvas();
    spyOn(window, 'removeEventListener');
    service.init(canvas);
    service.destroy();
    expect(window.removeEventListener).toHaveBeenCalledWith('resize', jasmine.any(Function));
  });

  it('destroy() puede llamarse varias veces sin errores', () => {
    expect(() => {
      service.destroy();
      service.destroy();
    }).not.toThrow();
  });

  it('destroy() cuando hay frameTimer lo cancela', () => {
    (service as any).frameTimer = setTimeout(() => {}, 10000);
    expect(() => service.destroy()).not.toThrow();
    expect((service as any).frameTimer).toBeNull();
  });

  // ── startLoop early-return branches ──────────────────────────────────────

  it('startLoop() no arranca si running ya es true', () => {
    service.init(makeCanvas());
    (service as any).running = true;
    const drawSpy = spyOn(service as any, 'draw');
    (service as any).startLoop();
    expect(drawSpy).not.toHaveBeenCalled();
  });

  it('startLoop() no arranca si canvas es undefined', () => {
    (service as any).canvas = undefined;
    (service as any).ctx = undefined;
    expect(() => (service as any).startLoop()).not.toThrow();
    expect((service as any).running).toBeFalse();
  });

  // ── computeQuality ────────────────────────────────────────────────────────

  it('computeQuality() retorna 0.7 para 4 o menos cores', () => {
    spyOnProperty(navigator, 'hardwareConcurrency', 'get').and.returnValue(4);
    expect((service as any).computeQuality()).toBe(0.7);
  });

  it('computeQuality() retorna 0.85 para 8 cores', () => {
    spyOnProperty(navigator, 'hardwareConcurrency', 'get').and.returnValue(8);
    expect((service as any).computeQuality()).toBe(0.85);
  });

  it('computeQuality() retorna 1 para más de 8 cores', () => {
    spyOnProperty(navigator, 'hardwareConcurrency', 'get').and.returnValue(16);
    expect((service as any).computeQuality()).toBe(1);
  });

  // ── resize / draw sin canvas ──────────────────────────────────────────────

  it('resize() no falla si no hay canvas', () => {
    expect(() => (service as any).resize()).not.toThrow();
  });

  it('draw() no falla si no está running', () => {
    (service as any).running = false;
    expect(() => (service as any).draw()).not.toThrow();
  });
});
