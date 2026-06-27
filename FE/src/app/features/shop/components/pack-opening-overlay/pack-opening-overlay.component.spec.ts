import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { signal } from '@angular/core';
import { PackOpeningOverlayComponent, OpeningBatchItem } from './pack-opening-overlay.component';
import { AudioService } from '../../../../shared/services/audio.service';
import { AnimationService } from '../../../../core/services/animation.service';
import { RarityService } from '../../services/rarity.service';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';

// ── Fixtures ───────────────────────────────────────────────────────────────

const THEME: PackTheme = {
  bg: 'rgba(239,68,68,0.12)', hot: false, emoji: '🔥', themeColor: '#ef4444',
  imageUrl: 'https://example.com/pack.png',
  packColors: { c1: '#3b0f0f', c2: '#1a0000', border: 'rgba(239,68,68,0.7)', glow: 'rgba(239,68,68,0.5)' },
};
const THEME_NO_IMAGE: PackTheme = {
  bg: 'rgba(239,68,68,0.12)', hot: false, emoji: '🔥', themeColor: '#ef4444',
  packColors: { c1: '#3b0f0f', c2: '#1a0000', border: 'rgba(239,68,68,0.7)', glow: 'rgba(239,68,68,0.5)' },
};
const PACK: BoosterPack = { id: 1, name: 'Fire Pack', elementType: 'Fire', priceCoins: 100, imageUrl: '' } as any;

const makeCard = (id: string, rarity = 'Common') => ({
  id, name: `Card ${id}`, emoji: '🔥', type: 'Fire', typeIcon: 'fire.png',
  rarity, hp: 50, isNew: false, imageUrl: `img/${id}.png`,
});

const BATCH_SINGLE: OpeningBatchItem[] = [{ pack: PACK, theme: THEME, cards: [] }];
const BATCH_WITH_CARDS: OpeningBatchItem[] = [{
  pack: PACK, theme: THEME,
  cards: [makeCard('c1'), makeCard('c2', 'Rare'), makeCard('c3', 'Rare Holo')],
}];
const BATCH_MULTI: OpeningBatchItem[] = [
  { pack: PACK, theme: THEME, cards: [makeCard('c1')] },
  { pack: PACK, theme: THEME, cards: [makeCard('c2')] },
  { pack: PACK, theme: THEME, cards: [makeCard('c3')] },
];

// ── Helpers ────────────────────────────────────────────────────────────────

function buildProviders(animMotionReduced = false) {
  const audioSpy = jasmine.createSpyObj('AudioService', ['playSfx', 'playSfxRarity', 'play', 'stop']);
  const animSpy = jasmine.createSpyObj('AnimationService', ['to', 'timeline', 'fromTo', 'set', 'kill', 'killTweensOf']);
  (animSpy as any).isMotionReduced = signal(animMotionReduced);
  const tl = jasmine.createSpyObj('Timeline', ['to', 'kill']);
  animSpy.timeline.and.returnValue(tl);
  animSpy.to.and.returnValue(jasmine.createSpyObj('Tween', ['kill']));

  return { audioSpy, animSpy, providers: [
    provideTranslateService(),
    RarityService,
    ShopThemeService,
    { provide: AudioService, useValue: audioSpy },
    { provide: AnimationService, useValue: animSpy },
  ]};
}

async function createComponent(batch: OpeningBatchItem[], animMotionReduced = false) {
  const { providers, audioSpy, animSpy } = buildProviders(animMotionReduced);

  await TestBed.configureTestingModule({
    imports: [PackOpeningOverlayComponent],
    providers,
  }).compileComponents();

  const fixture: ComponentFixture<PackOpeningOverlayComponent> = TestBed.createComponent(PackOpeningOverlayComponent);
  const ref: ComponentRef<PackOpeningOverlayComponent> = fixture.componentRef;
  ref.setInput('batch', batch);
  const component = fixture.componentInstance;
  fixture.detectChanges();
  return { fixture, component, ref, audioSpy, animSpy };
}

// ── Suite ──────────────────────────────────────────────────────────────────

describe('PackOpeningOverlayComponent', () => {

  // ── Inicialización ────────────────────────────────────────────────────────

  describe('inicialización', () => {
    it('debe crearse', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      expect(component).toBeTruthy();
    });

    it('batch único → fase intro', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      expect(component.phase()).toBe('intro');
    });

    it('batch múltiple → fase selector', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      expect(component.phase()).toBe('selector');
    });

    it('isMulti es false con un sobre', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      expect(component.isMulti()).toBeFalse();
    });

    it('isMulti es true con múltiples sobres', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      expect(component.isMulti()).toBeTrue();
    });

    it('seqTotal refleja el tamaño del batch', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      expect(component.seqTotal()).toBe(3);
    });

    it('currentIndex null en fase selector', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      expect(component.currentIndex()).toBeNull();
    });

    it('remaining contiene todos los índices en batch múltiple', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      expect(component.remaining()).toEqual([0, 1, 2]);
    });
  });

  // ── Computed ──────────────────────────────────────────────────────────────

  describe('computed values', () => {
    it('pack() retorna el pack del item actual', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      expect(component.pack().name).toBe('Fire Pack');
    });

    it('theme() retorna el tema del item actual', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      expect(component.theme().themeColor).toBe('#ef4444');
    });

    it('cards() retorna las cartas del item actual', async () => {
      const { component } = await createComponent(BATCH_WITH_CARDS);
      expect(component.cards().length).toBe(3);
    });

    it('allCards() aplana todas las cartas del batch', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      expect(component.allCards().length).toBe(3);
    });

    it('seqCurrent aumenta al avanzar en el batch', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      const initial = component.seqCurrent();
      component.remaining.set([1, 2]);
      expect(component.seqCurrent()).toBe(initial + 1);
    });
  });

  // ── Selector 3D ───────────────────────────────────────────────────────────

  describe('selector multi-sobre', () => {
    it('selectorPrev hace wrap circular', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      expect(component.selectedRingIndex()).toBe(0);
      component.selectorPrev();
      expect(component.selectedRingIndex()).toBe(2); // wrap a último
    });

    it('selectorNext avanza al siguiente', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      component.selectorNext();
      expect(component.selectedRingIndex()).toBe(1);
    });

    it('selectorNext hace wrap circular al final', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      component.selectedRingIndex.set(2);
      component.selectorNext();
      expect(component.selectedRingIndex()).toBe(0);
    });

    it('selectorOpacity devuelve 1 para los vecinos cercanos', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      expect(component.selectorOpacity(0)).toBe(1);
      expect(component.selectorOpacity(1)).toBe(1);
    });

    it('selectorZ da mayor z-index al elemento central', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      const zCentral = component.selectorZ(0);
      const zLateral = component.selectorZ(1);
      expect(zCentral).toBeGreaterThan(zLateral);
    });

    it('selectorTransform genera un string de transform', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      const t = component.selectorTransform(0);
      expect(t).toContain('translateX');
      expect(t).toContain('rotateY');
    });

    it('onSelectorPackClick trae al frente un sobre lateral', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      expect(component.selectedRingIndex()).toBe(0);
      component.onSelectorPackClick(1);
      expect(component.selectedRingIndex()).toBe(1);
    });

    it('onSelectorPackClick en el sobre frontal inicia la transición', fakeAsync(async () => {
      const { component } = await createComponent(BATCH_MULTI);
      expect(component.phase()).toBe('selector');
      component.onSelectorPackClick(0);
      tick(400); // SELECTOR_FADE_MS = 350
      expect(component.phase()).toBe('intro');
    }));

    it('onSelectorPackClick no hace nada si ya está saliendo', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      component.selectorExiting.set(true);
      component.onSelectorPackClick(0);
      expect(component.phase()).toBe('selector'); // sin cambio
    });
  });

  // ── selectPack / skipAll ──────────────────────────────────────────────────

  describe('selectPack y skipAll', () => {
    it('selectPack establece currentIndex y fase intro', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      component.selectPack(1);
      expect(component.currentIndex()).toBe(1);
      expect(component.phase()).toBe('intro');
    });

    it('skipAll va directo a total-summary', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      component.skipAll();
      expect(component.phase()).toBe('total-summary');
    });
  });

  // ── startOpening ──────────────────────────────────────────────────────────

  describe('startOpening', () => {
    it('no hace nada si ya está saliendo', async () => {
      const { component, audioSpy } = await createComponent(BATCH_SINGLE);
      component.introExiting.set(true);
      component.startOpening();
      expect(audioSpy.playSfx).not.toHaveBeenCalled();
    });

    it('reproduce sonido y marca introExiting', async () => {
      const { component, audioSpy } = await createComponent(BATCH_SINGLE);
      expect(component.introExiting()).toBeFalse();
      component.startOpening();
      expect(audioSpy.playSfx).toHaveBeenCalledWith('/audio/opening_pack.mp3');
      expect(component.introExiting()).toBeTrue();
    });

    it('cambia a fase opening después del timeout', fakeAsync(async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      component.startOpening();
      tick(800);
      expect(component.phase()).toBe('opening');
    }));
  });

  // ── advance ───────────────────────────────────────────────────────────────

  describe('advance', () => {
    it('no hace nada si isFlipping está activo', async () => {
      const { component } = await createComponent(BATCH_WITH_CARDS);
      (component as any).isFlipping = true;
      const before = component.flips();
      component.advance();
      expect(component.flips()).toBe(before);
    });

    it('va al resumen cuando se revelaron todas las cartas', fakeAsync(async () => {
      const { component } = await createComponent(BATCH_WITH_CARDS);
      // Simula fase reveal con todas las cartas ya reveladas
      component.phase.set('reveal');
      component.flips.set(3); // igual a cards.length
      component.advance();
      tick(500);
      expect(component.phase()).toBe('total-summary'); // single batch → total-summary
    }));

    it('incrementa flips al avanzar una carta', fakeAsync(async () => {
      const { component, audioSpy } = await createComponent(BATCH_WITH_CARDS);
      component.phase.set('reveal');
      // Avanza sobre la carta 'Rare' (cards[1]) para disparar playSfxRarity.
      component.flips.set(1);
      (component as any).isFlipping = false;
      component.advance();
      expect(component.flips()).toBe(2);
      expect(audioSpy.playSfxRarity).toHaveBeenCalled();
      tick(1000); // deja terminar los timeouts internos
    }));

    it('precarga cara B en flip par', fakeAsync(async () => {
      const { component } = await createComponent(BATCH_WITH_CARDS);
      component.phase.set('reveal');
      component.flips.set(0);
      component.faceA.set(null);
      component.faceB.set(BATCH_WITH_CARDS[0].cards[0] as any);
      (component as any).isFlipping = false;
      component.advance();
      tick(500);
      // Cara A (outgoing) debe recibir la próxima carta (cards[1])
      expect(component.faceA()?.id).toBe('c2');
      tick(500);
    }));
  });

  // ── skipToSummary ─────────────────────────────────────────────────────────

  describe('skipToSummary', () => {
    it('skip en sobre único → total-summary', async () => {
      const { component } = await createComponent(BATCH_WITH_CARDS);
      component.phase.set('reveal');
      component.skipToSummary();
      expect(component.phase()).toBe('total-summary');
    });

    it('skip en batch múltiple → pack-summary', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      component.selectPack(0);
      component.phase.set('reveal');
      component.skipToSummary();
      expect(component.phase()).toBe('pack-summary');
    });
  });

  // ── onPackContinue ────────────────────────────────────────────────────────

  describe('onPackContinue', () => {
    it('sin remaining → total-summary', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      component.currentIndex.set(0);
      component.remaining.set([0]);
      component.onPackContinue();
      expect(component.phase()).toBe('total-summary');
    });

    it('un sobre restante → intro del último', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      component.currentIndex.set(0);
      component.remaining.set([0, 2]);
      component.onPackContinue();
      expect(component.phase()).toBe('intro');
      expect(component.currentIndex()).toBe(2);
    });

    it('más de un sobre restante → selector', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      component.currentIndex.set(0);
      component.remaining.set([0, 1, 2]);
      component.onPackContinue();
      expect(component.phase()).toBe('selector');
    });

    it('currentIndex null no lanza error', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      component.currentIndex.set(null);
      component.remaining.set([]);
      expect(() => component.onPackContinue()).not.toThrow();
      expect(component.phase()).toBe('total-summary');
    });
  });

  // ── onEsc ─────────────────────────────────────────────────────────────────

  describe('onEsc', () => {
    it('en total-summary emite close', fakeAsync(async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      let closed = false;
      component.close.subscribe(() => closed = true);
      component.phase.set('total-summary');
      component.onEsc();
      tick(400);
      expect(closed).toBeTrue();
    }));

    it('en otras fases no emite close', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      let closed = false;
      component.close.subscribe(() => closed = true);
      component.phase.set('reveal');
      component.onEsc();
      expect(closed).toBeFalse();
    });
  });

  // ── onClose / onGoToCollection ─────────────────────────────────────────────

  describe('onClose / onGoToCollection', () => {
    it('onClose emite close después de la animación', fakeAsync(async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      let closed = false;
      component.close.subscribe(() => closed = true);
      component.onClose();
      expect(component.closing()).toBeTrue();
      tick(400);
      expect(closed).toBeTrue();
    }));

    it('onClose no emite dos veces si ya está cerrando', fakeAsync(async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      let count = 0;
      component.close.subscribe(() => count++);
      component.closing.set(true);
      component.onClose();
      tick(400);
      expect(count).toBe(0);
    }));

    it('onGoToCollection emite goToCollection', fakeAsync(async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      let emitted = false;
      component.goToCollection.subscribe(() => emitted = true);
      component.onGoToCollection();
      tick(400);
      expect(emitted).toBeTrue();
    }));
  });

  // ── onPackTilt / onPackTiltLeave ──────────────────────────────────────────

  describe('onPackTilt / onPackTiltLeave', () => {
    it('onPackTilt agrega clase tilting a .pack-front', async () => {
      const { component, fixture } = await createComponent(BATCH_SINGLE);
      fixture.detectChanges();
      // Crear un DOM mínimo simulado
      const wrap = document.createElement('div');
      const front = document.createElement('div');
      front.className = 'pack-front';
      wrap.appendChild(front);
      Object.defineProperty(wrap, 'getBoundingClientRect', { value: () => ({ left: 0, top: 0, width: 200, height: 300 }) });
      const event = new MouseEvent('mousemove', { clientX: 100, clientY: 150 });
      Object.defineProperty(event, 'currentTarget', { value: wrap });
      component.onPackTilt(event);
      expect(front.classList.contains('tilting')).toBeTrue();
      expect(front.style.transform).toContain('perspective');
    });

    it('onPackTilt no lanza error si no hay .pack-front', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      const wrap = document.createElement('div');
      Object.defineProperty(wrap, 'getBoundingClientRect', { value: () => ({ left: 0, top: 0, width: 200, height: 300 }) });
      const event = new MouseEvent('mousemove', { clientX: 100, clientY: 150 });
      Object.defineProperty(event, 'currentTarget', { value: wrap });
      expect(() => component.onPackTilt(event)).not.toThrow();
    });

    it('onPackTiltLeave quita clase tilting', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      const wrap = document.createElement('div');
      const front = document.createElement('div');
      front.className = 'pack-front';
      front.classList.add('tilting');
      wrap.appendChild(front);
      const event = new MouseEvent('mouseleave');
      Object.defineProperty(event, 'currentTarget', { value: wrap });
      component.onPackTiltLeave(event);
      expect(front.classList.contains('tilting')).toBeFalse();
    });

    it('onPackTiltLeave no lanza error sin .pack-front', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      const wrap = document.createElement('div');
      const event = new MouseEvent('mouseleave');
      Object.defineProperty(event, 'currentTarget', { value: wrap });
      expect(() => component.onPackTiltLeave(event)).not.toThrow();
    });
  });

  // ── onTab ─────────────────────────────────────────────────────────────────

  describe('onTab', () => {
    it('sin elementos focusables no lanza error', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      const event = new KeyboardEvent('keydown', { key: 'Tab' });
      expect(() => component.onTab(event)).not.toThrow();
    });

    it('Tab en el último elemento hace foco en el primero', async () => {
      const { component, fixture } = await createComponent(BATCH_SINGLE);
      const overlay = (component as any).elementRef.nativeElement as HTMLElement;
      const btn1 = document.createElement('button');
      const btn2 = document.createElement('button');
      overlay.appendChild(btn1);
      overlay.appendChild(btn2);
      btn2.focus();
      const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true });
      const preventSpy = spyOn(event, 'preventDefault');
      component.onTab(event);
      expect(preventSpy).toHaveBeenCalled();
      overlay.removeChild(btn1);
      overlay.removeChild(btn2);
    });

  });

  // ── toSummaryCards ────────────────────────────────────────────────────────

  describe('toSummaryCards', () => {
    it('mapea correctamente las cartas al formato SummaryCard', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      const cards = [makeCard('x1', 'Rare Holo EX')] as any[];
      const result = component.toSummaryCards(cards);
      expect(result.length).toBe(1);
      expect(result[0].id).toBe('x1');
      expect(result[0].rarity).toBe('Rare Holo EX');
      expect(result[0].isNew).toBeFalse();
    });

    it('lista vacía devuelve array vacío', async () => {
      const { component } = await createComponent(BATCH_SINGLE);
      expect(component.toSummaryCards([])).toEqual([]);
    });
  });

  // ── revealRarity / showFireworks ──────────────────────────────────────────

  describe('revealRarity y showFireworks', () => {
    it('revealRarity es common cuando no se reveló ninguna carta', async () => {
      const { component } = await createComponent(BATCH_WITH_CARDS);
      component.phase.set('reveal');
      component.flips.set(0);
      expect(component.revealRarity()).toBe('common');
    });

    it('showFireworks es false fuera de la fase reveal', async () => {
      const { component } = await createComponent(BATCH_WITH_CARDS);
      component.phase.set('intro');
      expect(component.showFireworks()).toBeFalse();
    });

    it('showFireworks es false para carta no holo ex', async () => {
      const { component } = await createComponent(BATCH_WITH_CARDS);
      component.phase.set('reveal');
      component.flips.set(1);
      // cards[0] es 'Common'
      expect(component.showFireworks()).toBeFalse();
    });
  });

  // ── remainingItems ────────────────────────────────────────────────────────

  describe('remainingItems', () => {
    it('devuelve los items pendientes según remaining', async () => {
      const { component } = await createComponent(BATCH_MULTI);
      component.remaining.set([0, 2]);
      expect(component.remainingItems().length).toBe(2);
      expect(component.remainingItems()[0].cards[0].id).toBe('c1');
    });
  });
});
