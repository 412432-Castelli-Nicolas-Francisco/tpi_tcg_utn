import { TestBed } from '@angular/core/testing';
import { CardFlightService } from './card-flight.service';

function makeRect(w = 100, h = 140, left = 0, top = 0): DOMRect {
  return { width: w, height: h, left, top, right: left + w, bottom: top + h, x: left, y: top, toJSON: () => ({}) } as DOMRect;
}

describe('CardFlightService', () => {
  let service: CardFlightService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [CardFlightService] });
    service = TestBed.inject(CardFlightService);
  });

  afterEach(() => service.ngOnDestroy());

  it('should be created', () => { expect(service).toBeTruthy(); });

  // ── flyCardToBench — early exits ─────────────────────────────────────────

  it('flyCardToBench_resuelve_inmediatamente_si_destino_tiene_ancho_cero', async () => {
    const toEl = document.createElement('div');
    spyOn(toEl, 'getBoundingClientRect').and.returnValue(makeRect(0, 0));
    await expectAsync(
      service.flyCardToBench({ fromRect: makeRect(), toElement: toEl, cardImageUrl: 'a.png' })
    ).toBeResolved();
  });

  it('flyCardToBench_resuelve_inmediatamente_si_destino_tiene_alto_cero', async () => {
    const toEl = document.createElement('div');
    spyOn(toEl, 'getBoundingClientRect').and.returnValue(makeRect(100, 0));
    await expectAsync(
      service.flyCardToBench({ fromRect: makeRect(), toElement: toEl, cardImageUrl: 'a.png' })
    ).toBeResolved();
  });

  // ── flyCardToRect — early exits ──────────────────────────────────────────

  it('flyCardToRect_resuelve_si_no_hay_layer_en_el_DOM', async () => {
    spyOn(document, 'getElementById').and.returnValue(null);
    await expectAsync(
      service.flyCardToRect({ fromRect: makeRect(), toRect: makeRect(80, 112), cardImageUrl: 'b.png' })
    ).toBeResolved();
  });

  it('flyCardToRect_resuelve_si_toRect_tiene_ancho_cero', async () => {
    const layer = document.createElement('div');
    spyOn(document, 'getElementById').and.returnValue(layer);
    await expectAsync(
      service.flyCardToRect({ fromRect: makeRect(), toRect: makeRect(0, 0), cardImageUrl: 'c.png' })
    ).toBeResolved();
  });

  it('flyCardToRect_resuelve_si_toRect_tiene_alto_cero', async () => {
    const layer = document.createElement('div');
    spyOn(document, 'getElementById').and.returnValue(layer);
    await expectAsync(
      service.flyCardToRect({ fromRect: makeRect(), toRect: makeRect(80, 0), cardImageUrl: 'c.png' })
    ).toBeResolved();
  });

  // ── flyCardArc — early exits ─────────────────────────────────────────────

  it('flyCardArc_resuelve_si_no_hay_layer', async () => {
    spyOn(document, 'getElementById').and.returnValue(null);
    await expectAsync(
      service.flyCardArc({ fromRect: makeRect(), toRect: makeRect(80, 112), cardImageUrl: 'e.png' })
    ).toBeResolved();
  });

  it('flyCardArc_resuelve_si_toRect_tiene_dimensiones_cero', async () => {
    const layer = document.createElement('div');
    spyOn(document, 'getElementById').and.returnValue(layer);
    await expectAsync(
      service.flyCardArc({ fromRect: makeRect(), toRect: makeRect(0, 0), cardImageUrl: 'f.png' })
    ).toBeResolved();
  });

  it('flyCardArc_resuelve_si_fromRect_tiene_ancho_cero', async () => {
    const layer = document.createElement('div');
    spyOn(document, 'getElementById').and.returnValue(layer);
    await expectAsync(
      service.flyCardArc({ fromRect: makeRect(0, 0), toRect: makeRect(80, 112), cardImageUrl: 'g.png' })
    ).toBeResolved();
  });

  // ── reducedMotion guard ──────────────────────────────────────────────────

  it('flyCardToRect resuelve inmediatamente con reducedMotion', async () => {
    (service as any).reducedMotion = true;
    await expectAsync(
      service.flyCardToRect({ fromRect: makeRect(), toRect: makeRect(80, 112), cardImageUrl: 'r.png' })
    ).toBeResolved();
    (service as any).reducedMotion = false;
  });

  it('flyCardArc resuelve inmediatamente con reducedMotion', async () => {
    (service as any).reducedMotion = true;
    await expectAsync(
      service.flyCardArc({ fromRect: makeRect(), toRect: makeRect(80, 112), cardImageUrl: 's.png' })
    ).toBeResolved();
    (service as any).reducedMotion = false;
  });

  it('ngOnDestroy no lanza error', () => {
    expect(() => service.ngOnDestroy()).not.toThrow();
  });
});
