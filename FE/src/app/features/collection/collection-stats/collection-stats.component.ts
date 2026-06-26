import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  ViewChild,
  computed,
  inject,
  signal,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { finalize, forkJoin } from 'rxjs';
import { CardItemComponent } from '../../../shared/components/card-item/card-item.component';
import { CardDetailComponent } from '../../pokedex/cards/card-detail/card-detail.component';
import { AnimationService } from '../../../core/services/animation.service';
import { CardService, CollectibleCard } from '../../../shared/services/card.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { Card, ENERGY_TYPES } from '../../../shared/models/card.models';
import { CollectionItem, CollectionStats } from '../../../shared/models/collection.models';
import { AudioService } from '../../../shared/services/audio.service';

interface CollCard { card: Card; count: number; typeKey: string; }

@Component({
  selector: 'app-collection-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardItemComponent, CardDetailComponent, NgIconComponent, TranslatePipe],
  templateUrl: './collection-stats.component.html',
  styleUrl: './collection-stats.component.css',
})
export class CollectionStatsComponent implements OnInit {
  private readonly collectionService = inject(CollectionService);
  private readonly cardService = inject(CardService);
  private readonly anim = inject(AnimationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly audioService = inject(AudioService);

  private flyoutTL: gsap.core.Timeline | null = null;

  protected collectionStats = signal<CollectionStats | null>(null);

  private allCards = signal<Card[]>([]);
  private ownedMap = signal<Map<string, CollectionItem>>(new Map());

  protected combinedItems = computed<CollCard[]>(() => {
    return this.allCards().map(card => {
      const owned = this.ownedMap().get(card.id);
      return {
        card,
        count: owned?.quantity ?? 0,
        typeKey: card.types?.[0] ?? card.supertype,
      };
    });
  });

  protected filteredItems = computed<CollCard[]>(() => {
    const typeFilter = this.activeFilterType();
    const energyType = this.activeEnergyType();
    const showAll = this.showAllCards();
    const query = this.searchQuery().trim().toLowerCase();
    let items = this.combinedItems();

    if (!showAll) {
      items = items.filter(i => i.count > 0);
    }

    if (typeFilter !== 'all') {
      items = items.filter(i => {
        const st = (i.card.supertype ?? '').toLowerCase().replace('é', 'e');
        return st === typeFilter;
      });
    }

    if (energyType) {
      items = items.filter(i => {
        if (i.card.types?.includes(energyType)) return true;
        if (i.card.energyProfile?.provides?.includes(energyType)) return true;
        if (i.card.supertype === 'Energy') {
          return i.card.name.startsWith(energyType + ' ') || i.card.name === energyType;
        }
        return false;
      });
    }

    if (query) {
      items = items.filter(i => i.card.name.toLowerCase().includes(query));
    }

    return items;
  });

  protected ownedCount = computed(() => 
    this.combinedItems().filter(i => i.count > 0).length
  );
  protected missingCount = computed(() => this.totalCards() - this.ownedCount());
  protected totalCards = computed(() => 146);
  protected totalCopies = computed(() => 
    this.combinedItems().reduce((s, i) => s + i.count, 0)
  );
  protected completionPct = computed(() =>
    Math.round(this.ownedCount() / this.totalCards() * 100)
  );

  activeFilterType = signal<'all' | 'pokemon' | 'trainer' | 'energy'>('all');
  showAllCards = signal(false);
  activeEnergyType = signal<string | null>(null);
  showEnergyDropdown = signal(false);

  // Non-playable collectible cards: shown ONLY here when this view is active,
  // never mixed with the owned/playable collection nor available for deck building.
  showCollectible = signal(false);
  collectibleCards = signal<CollectibleCard[]>([]);
  collectibleLoaded = signal(false);

  readonly energyTypes = ENERGY_TYPES;
  searchQuery = signal('');
  spotlightCardId = signal<string | null>(null);
  spotlightCount = signal(0);
  isLoading = signal(true);

  constructor() {
    this.destroyRef.onDestroy(() => this.anim.kill(this.flyoutTL));
  }

  typeKeys: string[] = [];
  readonly skeletonSlots = Array.from({ length: 18 }, (_, i) => i);

  ngOnInit() {
    this.loadData();
  }

  private loadData() {
    this.collectionService.getCollectionView()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: ({ cards, owned, stats }) => {
          this.allCards.set(cards);
          this.ownedMap.set(new Map(owned.map(i => [i.card.id, i])));
          this.typeKeys = stats.typeDistribution.map(t => t.supertype);
          this.collectionStats.set(stats);
        },
        error: (err) => {
          console.error('Error loading collection view', err);
        },
      });
  }

  toggleEnergyDropdown(e: Event) {
    e.stopPropagation();
    this.showEnergyDropdown.update(v => !v);
  }

  @HostListener('document:click')
  onDocumentClick() {
    this.showEnergyDropdown.set(false);
  }

  setFilter(type: 'all' | 'pokemon' | 'trainer' | 'energy') {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.activeFilterType.update(current => current === type ? 'all' : type);
  }

  toggleShowAll() {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.showAllCards.update(v => !v);
  }

  setEnergyType(type: string) {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.activeEnergyType.update(current => current === type ? null : type);
  }

  setSearch(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
  }

  toggleCollectible() {
    this.audioService.playSfx('/audio/button-click.m4a');
    const next = !this.showCollectible();
    this.showCollectible.set(next);
    this.showEnergyDropdown.set(false);
    if (next && !this.collectibleLoaded()) {
      this.cardService
        .getCollectibleCards()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(cards => {
          this.collectibleCards.set(cards);
          this.collectibleLoaded.set(true);
        });
    }
  }

  /**
   * Efecto holo foil por carta coleccionable. Clave = nombre del archivo de imagen
   * (sin extensión). Cada carta puede llevar VARIAS capas; cada capa tiene su propio
   * efecto (`fx` → .card__shine[data-fx]) y su máscara (blanco = donde se ve el holo).
   * Las capas se apilan en orden (la última pinta encima). Sólo las cartas listadas aquí
   * reciben efecto; el resto se rinde como <img> plana.
   */
  // Marco/sujeto: rare ultra (full-art) en TODAS. Las máscaras extra (texto LEGEND/ULTRA RARE)
  // llevan otro efecto distinto: rainbow vívido (rare rainbow).
  private static readonly COLLECTIBLE_HOLO: Record<string, { fx: string; mask: string }[]> = {
    'sr-hernan': [
      { fx: 'rare ultra',   mask: '/custom-cards/collectible/sr-hernan_mask.png' },
      { fx: 'rare rainbow', mask: '/custom-cards/collectible/sr-hernan_mask-rainbow.png' },
    ],
    'torosan': [
      { fx: 'rare ultra',   mask: '/custom-cards/collectible/torosan_mask.png' },
      { fx: 'rare rainbow', mask: '/custom-cards/collectible/torosan_mask-rainbow.png' },
    ],
    'rami-dev': [
      { fx: 'rare ultra',   mask: '/custom-cards/collectible/rami-dev_mask.png' },
      { fx: 'rare rainbow', mask: '/custom-cards/collectible/rami-dev_mask-ultrarare.png' },
    ],
    'prof-fabio': [
      { fx: 'rare ultra',   mask: '/custom-cards/collectible/prof-fabio_mask.png' },
    ],
    'prof-joaco': [
      { fx: 'rare ultra',   mask: '/custom-cards/collectible/prof-joaco_mask.png' },
      { fx: 'rare rainbow', mask: '/custom-cards/collectible/prof-joaco_mask-rainbow.png' },
    ],
    'juanse': [
      { fx: 'rare ultra',   mask: '/custom-cards/collectible/juanse_mask.png' },
      { fx: 'rare rainbow', mask: '/custom-cards/collectible/juanse_mask-rainbow.png' },
    ],
    'prof-tincho': [
      { fx: 'rare ultra',   mask: '/custom-cards/collectible/prof-tincho_mask.png' },
      { fx: 'rare rainbow', mask: '/custom-cards/collectible/prof-tincho_mask-rainbow.png' },
    ],
  };

  holoLayersFor(cc: CollectibleCard): { fx: string; mask: string }[] | null {
    const key = (cc.imageUrl || '').split('/').pop()?.replace(/\.(png|jpe?g|webp)$/i, '') ?? '';
    return CollectionStatsComponent.COLLECTIBLE_HOLO[key] ?? null;
  }

  /** Clave i18n de la rareza impresa en cada carta (no hay dato en el back). */
  private static readonly COLLECTIBLE_RARITY: Record<string, string> = {
    'sr-hernan':   'COLLECTION.COLLECTIBLE.RARITY_SECRET',
    'rami-dev':    'COLLECTION.COLLECTIBLE.RARITY_ULTRA',
    'juanse':      'COLLECTION.COLLECTIBLE.RARITY_ULTRA',
    'prof-fabio':  'COLLECTION.COLLECTIBLE.RARITY_MEGA',
    'prof-joaco':  'COLLECTION.COLLECTIBLE.RARITY_ULTRA',
    'prof-tincho': 'COLLECTION.COLLECTIBLE.RARITY_ULTRA',
    'torosan':     'COLLECTION.COLLECTIBLE.RARITY_LEGEND',
  };

  inspectRarity(key: string): string {
    return CollectionStatsComponent.COLLECTIBLE_RARITY[key] ?? 'COLLECTION.COLLECTIBLE.RARITY_SECRET';
  }

  /**
   * Ataques de cada carta coleccionable. Las coleccionables no tienen datos en el back
   * (sólo name + imageUrl), así que el texto de los ataques (impreso en la imagen) se
   * transcribe acá referenciando claves i18n (es/en). `damage` es el número impreso (no se traduce).
   */
  private static readonly COLLECTIBLE_ATTACKS: Record<string, { nameKey: string; textKey: string; damage: string }[]> = {
    'sr-hernan': [
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.SR_HERNAN.A1_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.SR_HERNAN.A1_TEXT', damage: '999' },
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.SR_HERNAN.A2_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.SR_HERNAN.A2_TEXT', damage: '450' },
    ],
    'rami-dev': [
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.RAMI_DEV.A1_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.RAMI_DEV.A1_TEXT', damage: '350' },
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.RAMI_DEV.A2_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.RAMI_DEV.A2_TEXT', damage: '220' },
    ],
    'juanse': [
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.JUANSE.A1_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.JUANSE.A1_TEXT', damage: '250' },
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.JUANSE.A2_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.JUANSE.A2_TEXT', damage: '50' },
    ],
    'prof-fabio': [
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_FABIO.A1_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_FABIO.A1_TEXT', damage: '700' },
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_FABIO.A2_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_FABIO.A2_TEXT', damage: '000' },
    ],
    'prof-joaco': [
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_JOACO.A1_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_JOACO.A1_TEXT', damage: '190' },
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_JOACO.A2_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_JOACO.A2_TEXT', damage: '300' },
    ],
    'prof-tincho': [
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_TINCHO.A1_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_TINCHO.A1_TEXT', damage: '300' },
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_TINCHO.A2_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.PROF_TINCHO.A2_TEXT', damage: '100' },
    ],
    'torosan': [
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.TOROSAN.A1_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.TOROSAN.A1_TEXT', damage: '999' },
      { nameKey: 'COLLECTION.COLLECTIBLE.CARDS.TOROSAN.A2_NAME', textKey: 'COLLECTION.COLLECTIBLE.CARDS.TOROSAN.A2_TEXT', damage: '300' },
    ],
  };

  attacksFor(key: string): { nameKey: string; textKey: string; damage: string }[] {
    return CollectionStatsComponent.COLLECTIBLE_ATTACKS[key] ?? [];
  }

  /** Mueve las custom properties del motor holo y el tilt 3D según el puntero. */
  onHoloMove(event: PointerEvent) {
    const card = (event.currentTarget as HTMLElement).closest('.card') as HTMLElement | null;
    if (!card) return;
    card.style.animation = 'none'; // el puntero toma el control (pausa el shimmer en reposo)
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const pxPct = Math.min(Math.max(px * 100, 0), 100);
    const pyPct = Math.min(Math.max(py * 100, 0), 100);
    const fromCenter = Math.min(Math.hypot(px - 0.5, py - 0.5) / 0.5, 1);
    card.style.setProperty('--pointer-x', `${pxPct.toFixed(1)}%`);
    card.style.setProperty('--pointer-y', `${pyPct.toFixed(1)}%`);
    card.style.setProperty('--pointer-from-left', Math.min(Math.max(px, 0), 1).toFixed(2));
    card.style.setProperty('--pointer-from-top', Math.min(Math.max(py, 0), 1).toFixed(2));
    card.style.setProperty('--pointer-from-center', fromCenter.toFixed(2));
    card.style.setProperty('--background-x', `${(37 + (pxPct / 100) * 26).toFixed(1)}%`);
    card.style.setProperty('--background-y', `${(33 + (pyPct / 100) * 34).toFixed(1)}%`);
    card.style.setProperty('--card-opacity', '1');
    card.style.setProperty('--rotate-x', `${((px - 0.5) * 22).toFixed(1)}deg`);
    card.style.setProperty('--rotate-y', `${((py - 0.5) * -22).toFixed(1)}deg`);
  }

  /** Apaga el holo y devuelve la carta a su posición de reposo al salir el puntero. */
  onHoloLeave(event: PointerEvent) {
    const card = (event.currentTarget as HTMLElement).closest('.card') as HTMLElement | null;
    if (!card) return;
    card.style.setProperty('--pointer-x', '50%');
    card.style.setProperty('--pointer-y', '50%');
    card.style.setProperty('--rotate-x', '0deg');
    card.style.setProperty('--rotate-y', '0deg');
    card.style.animation = ''; // reanuda el shimmer en reposo (retoma el control de los vars)
  }

  // ── Inspección 360° (igual que en colecciones: arrastrar para girar, dorso, dblclick reset) ──
  @ViewChild('inspectCard') private inspectCardEl?: ElementRef<HTMLElement>;
  inspecting = signal<{ key: string; layers: { fx: string; mask: string }[]; imageUrl: string; name: string } | null>(null);
  private insRotY = 0;        // rotación acumulada eje Y (arrastre horizontal) → --rotate-x
  private insRotX = 0;        // rotación acumulada eje X (arrastre vertical)   → --rotate-y
  private insDragging = false;
  private insHovering = false;
  private insHx = 0.5;        // posición de hover normalizada (para tilt + shine)
  private insHy = 0.5;
  private insPrevX = 0;
  private insPrevY = 0;
  private insRaf = 0;
  private insMoved = false;  // hubo arrastre real → no cerrar con el click posterior

  /** Abre la inspección 360° de una coleccionable con holo. */
  openInspect(cc: CollectibleCard, layers: { fx: string; mask: string }[] | null) {
    if (!layers?.length) return;
    this.insRotX = 0;
    this.insRotY = 0;
    this.insDragging = false;
    this.insHovering = false;
    this.insHx = 0.5;
    this.insHy = 0.5;
    const key = (cc.imageUrl || '').split('/').pop()?.replace(/\.(png|jpe?g|webp)$/i, '') ?? '';
    const specialSfx: Record<string, string> = {
      'torosan':   '/audio/miau-triste.mp3',
      'prof-fabio': '/audio/special_card-aguante-talleres.mp3',
      'prof-joaco': '/audio/special_card-what_is_lovee.mp3',
      'sr-hernan':  '/audio/special_card-bombon-asesino.mp3',
    };
    if (specialSfx[key]) {
      this.audioService.playSfxWithMute(specialSfx[key]);
    } else {
      this.audioService.playSfx('/audio/card-flip.m4a');
    }
    this.inspecting.set({ key, layers, imageUrl: cc.imageUrl, name: cc.name });
  }

  closeInspect() {
    this.audioService.cancelMutedSfx();
    this.audioService.playSfx('/audio/button-click.m4a');
    if (this.insRaf) cancelAnimationFrame(this.insRaf);
    this.insRaf = 0;
    this.inspecting.set(null);
  }

  /** Click en el fondo: cierra, salvo que venga de soltar un arrastre. */
  onInspectBackdrop() {
    if (this.insMoved) { this.insMoved = false; return; }
    this.closeInspect();
  }

  /** Inicio del arrastre (sobre el .card__rotator). */
  onInspectDown(event: MouseEvent) {
    const rot = this.inspectCardEl?.nativeElement.querySelector('.card__rotator') as HTMLElement | null;
    if (rot) rot.style.transition = '';
    this.insDragging = true;
    this.insHovering = false;
    this.insMoved = false;
    this.insPrevX = event.clientX;
    this.insPrevY = event.clientY;
    event.preventDefault();
  }

  /** Movimiento de arrastre (sobre el backdrop, para no perder el giro al salir de la carta). */
  onInspectDrag(event: MouseEvent) {
    if (!this.insDragging) return;
    this.insMoved = true;
    this.insRotY += (event.clientX - this.insPrevX) * 0.5;
    this.insRotX -= (event.clientY - this.insPrevY) * 0.5;
    this.insPrevX = event.clientX;
    this.insPrevY = event.clientY;
    this.scheduleInspect();
  }

  onInspectUp() {
    if (!this.insDragging) return;
    this.insDragging = false;
    // Al soltar, la carta vuelve suavemente a su frente (rotación 360 acumulada → 0).
    const rot = this.inspectCardEl?.nativeElement.querySelector('.card__rotator') as HTMLElement | null;
    this.insRotX = 0;
    this.insRotY = 0;
    if (rot) {
      rot.style.transition = 'transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1)';
      setTimeout(() => { if (rot) rot.style.transition = ''; }, 520);
    }
    this.scheduleInspect();
  }

  /** Hover sobre el rotador: tilt suave + holo sigue al puntero. */
  onInspectHover(event: MouseEvent) {
    if (this.insDragging) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.insHx = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
    this.insHy = Math.min(Math.max((event.clientY - rect.top) / rect.height, 0), 1);
    this.insHovering = true;
    this.scheduleInspect();
  }

  onInspectHoverEnd() {
    if (this.insDragging) return;
    this.insHovering = false;
    this.scheduleInspect();
  }

  /** Doble click: vuelve al frente con transición suave. */
  onInspectReset() {
    const rot = this.inspectCardEl?.nativeElement.querySelector('.card__rotator') as HTMLElement | null;
    this.insRotX = 0;
    this.insRotY = 0;
    this.insHovering = false;
    if (rot) {
      rot.style.transition = 'transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1)';
      setTimeout(() => { if (rot) rot.style.transition = ''; }, 480);
    }
    this.scheduleInspect();
  }

  private scheduleInspect() {
    if (!this.insRaf) this.insRaf = requestAnimationFrame(() => this.applyInspect());
  }

  private applyInspect() {
    this.insRaf = 0;
    const card = this.inspectCardEl?.nativeElement;
    if (!card) return;
    const active = this.insHovering || this.insDragging;
    // Durante la interacción el puntero controla el holo; en reposo vuelve el shimmer.
    card.style.animation = active ? 'none' : '';
    // Tilt de hover (±16°) sumado a la rotación acumulada por arrastre.
    const tiltX = this.insHovering ? (this.insHx - 0.5) * 16 : 0;
    const tiltY = this.insHovering ? (this.insHy - 0.5) * -16 : 0;
    card.style.setProperty('--rotate-x', `${(this.insRotY + tiltX).toFixed(1)}deg`);
    card.style.setProperty('--rotate-y', `${(this.insRotX + tiltY).toFixed(1)}deg`);
    if (active) {
      const pxPct = this.insHx * 100;
      const pyPct = this.insHy * 100;
      const fromCenter = Math.min(Math.hypot(this.insHx - 0.5, this.insHy - 0.5) / 0.5, 1);
      card.style.setProperty('--pointer-x', `${pxPct.toFixed(1)}%`);
      card.style.setProperty('--pointer-y', `${pyPct.toFixed(1)}%`);
      card.style.setProperty('--pointer-from-left', this.insHx.toFixed(2));
      card.style.setProperty('--pointer-from-top', this.insHy.toFixed(2));
      card.style.setProperty('--pointer-from-center', fromCenter.toFixed(2));
      card.style.setProperty('--background-x', `${(37 + this.insHx * 26).toFixed(1)}%`);
      card.style.setProperty('--background-y', `${(33 + this.insHy * 34).toFixed(1)}%`);
      card.style.setProperty('--card-opacity', '1');
    } else {
      card.style.setProperty('--card-opacity', '0');
      card.style.setProperty('--pointer-from-center', '0');
      card.style.setProperty('--background-x', '50%');
      card.style.setProperty('--background-y', '50%');
    }
  }

  openSpotlight(card: Card, count: number, event: MouseEvent) {
    this.audioService.playSfx('/audio/card-flip.m4a');
    const cardEl = event.currentTarget as HTMLElement;
    const rect = cardEl?.getBoundingClientRect();

    this.spotlightCardId.set(card.id);
    this.spotlightCount.set(count);

    if (!rect) return;

    this.anim.kill(this.flyoutTL);

    const flyout = document.createElement('img');
    flyout.className = 'card-flyout';
    flyout.src = card.imageLargeUrl || card.imageSmallUrl;
    flyout.alt = card.name;
    flyout.draggable = false;
    document.body.appendChild(flyout);

    this.anim.set(flyout, {
      left: rect.left, top: rect.top,
      width: rect.width, height: rect.height,
      borderRadius: 6, opacity: 1,
    });

    const targetW = Math.min(300, window.innerWidth * 0.74);
    const targetH = targetW * (342 / 245);
    const cx = (window.innerWidth - targetW) / 2;
    const cy = (window.innerHeight - targetH) / 2;

    this.flyoutTL = this.anim.timeline({
      onComplete: () => {
        flyout.remove();
        this.flyoutTL = null;
      },
    });

    this.flyoutTL.to(flyout, {
      left: cx, top: cy,
      width: targetW, height: targetH,
      borderRadius: 18,
      duration: 0.45,
      ease: 'power2.out',
    }, 0);

    this.flyoutTL.to(flyout, {
      opacity: 0,
      duration: 0.25,
    }, 0.5);
  }

  closeSpotlight() {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.anim.kill(this.flyoutTL);
    const existing = document.querySelector('.card-flyout');
    if (existing) existing.remove();
    this.spotlightCardId.set(null);
    this.spotlightCount.set(0);
  }
}
