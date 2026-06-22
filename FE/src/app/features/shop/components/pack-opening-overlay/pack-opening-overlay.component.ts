import { ChangeDetectionStrategy, Component, ElementRef, input, output, signal, afterNextRender, inject } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { Card } from '../../../../shared/models/card.models';
import { PackTheme } from '../../services/shop-theme.service';
import { RarityService } from '../../services/rarity.service';
import { AudioService } from '../../../../shared/services/audio.service';
import { CardRevealComponent } from '../card-reveal/card-reveal.component';
import { PackSummaryComponent, SummaryCard } from '../pack-summary/pack-summary.component';
import { TranslatePipe } from '@ngx-translate/core';

export type OpeningPhase = 'intro' | 'opening' | 'reveal' | 'summary';

interface RevealedCard {
  id: string; name: string; emoji: string; type: string; typeIcon: string;
  rarity: string; hp: string | number; isNew: boolean; imageUrl: string;
}

@Component({
  selector: 'app-pack-opening-overlay',
  standalone: true,
  imports: [CardRevealComponent, PackSummaryComponent, TranslatePipe],
  templateUrl: './pack-opening-overlay.component.html',
  styleUrl: './pack-opening-overlay.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEsc()',
    '(keydown.tab)': 'onTab($event)',
  },
})
export class PackOpeningOverlayComponent {
  readonly pack = input.required<BoosterPack>();
  readonly theme = input.required<PackTheme>();
  readonly cards = input.required<RevealedCard[]>();
  readonly packIndex = input<number>(0);
  readonly totalPacks = input<number>(1);

  readonly close = output<void>();
  readonly goToCollection = output<void>();

  readonly phase = signal<OpeningPhase>('intro');
  readonly revealedCount = signal(0);
  readonly flipped = signal(false);
  /** Transición intro (sobre flotante) → opening (desfragmentación). */
  readonly introExiting = signal(false);

  private readonly audioService = inject(AudioService);

  constructor(
    private readonly rarityService: RarityService,
    private readonly elementRef: ElementRef<HTMLElement>,
  ) {
    afterNextRender(() => {
      const closeBtn = this.elementRef.nativeElement.querySelector('.pack-close') as HTMLElement | null;
      closeBtn?.focus();
    });
  }

  get currentCard(): RevealedCard | null {
    return this.cards()[this.revealedCount()] ?? null;
  }

  get isLast(): boolean {
    return this.revealedCount() === this.cards().length - 1;
  }

  get pendingCount(): number {
    return this.cards().length - this.revealedCount() - 1;
  }

  get currentCardIsEpic(): boolean {
    const card = this.currentCard;
    return card ? this.rarityService.isEpicRarity(card.rarity) : false;
  }

  startOpening(): void {
    if (this.introExiting()) return;
    this.audioService.playSfx('/audio/pack-open.mp3');

    // Resetea cualquier tilt activo para que el sobre quede plano antes de salir.
    const front = this.elementRef.nativeElement.querySelector('.pack-3d .pack-front') as HTMLElement | null;
    if (front) {
      front.classList.remove('tilting');
      front.style.transform = '';
    }

    // Fase de transición secuenciada: 1) fade out de textos, 2) el sobre sube
    // a su posición de desfragmentación, y recién entonces 3) se desfragmenta.
    this.introExiting.set(true);
    setTimeout(() => {
      this.phase.set('opening');
      setTimeout(() => this.phase.set('reveal'), 1500);
    }, 780);
  }

  private rarityTier(rarity: string): 'common' | 'rare' | 'epic' | 'legendary' {
    const r = rarity?.toLowerCase() ?? '';
    if (r === 'legendary' || r === 'rare holo ex') return 'legendary';
    if (this.rarityService.isEpicRarity(rarity)) return 'epic';
    if (r === 'rare' || r === 'rare holo') return 'rare';
    return 'common';
  }

  private sfxForRarity(rarity: string): string {
    const tier = this.rarityTier(rarity);
    if (tier === 'legendary') return '/audio/card-reveal-legendary.mp3';
    if (tier === 'epic')      return '/audio/card-reveal-rare.mp3';
    if (tier === 'rare')      return '/audio/card-reveal-rare-tier.mp3';
    return '/audio/card-flip.m4a';
  }

  flipCard(): void {
    if (this.flipped()) {
      if (this.isLast) {
        setTimeout(() => this.phase.set('summary'), 400);
      } else {
        this.flipped.set(false);
        this.revealedCount.update(c => c + 1);
      }
    } else {
      this.flipped.set(true);
      const card = this.currentCard;
      if (card) {
        const tier = this.rarityTier(card.rarity);
        this.audioService.playSfxRarity(this.sfxForRarity(card.rarity), tier);
      }
    }
  }

  /** 3D tilt siguiendo el mouse sobre el sobre sin abrir (mismo gesto que
   *  el spotlight de Collection). El tilt se aplica sobre `.pack-front`. */
  onPackTilt(event: MouseEvent): void {
    const wrap = event.currentTarget as HTMLElement;
    const front = wrap.querySelector('.pack-front') as HTMLElement | null;
    if (!front) return;
    const rect = wrap.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;

    front.classList.add('tilting');
    front.style.transform =
      `perspective(900px) rotateX(${((py - 0.5) * -17.6).toFixed(1)}deg) rotateY(${((px - 0.5) * 17.6).toFixed(1)}deg) scale(1.044)`;
  }

  onPackTiltLeave(event: MouseEvent): void {
    const wrap = event.currentTarget as HTMLElement;
    const front = wrap.querySelector('.pack-front') as HTMLElement | null;
    if (!front) return;
    front.classList.remove('tilting');
    front.style.transform = '';
  }

  onEsc(): void {
    if (this.phase() === 'summary') {
      this.close.emit();
    }
  }

  onOverlayClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('pack-overlay') && this.phase() === 'summary') {
      this.close.emit();
    }
  }

  onClose(): void {
    this.close.emit();
  }

  onGoToCollection(): void {
    this.goToCollection.emit();
  }

  toSummaryCards(): SummaryCard[] {
    return this.cards().map(c => ({
      id: c.id,
      name: c.name,
      emoji: c.emoji,
      rarity: c.rarity,
      hp: c.hp,
      isNew: c.isNew,
      imageUrl: c.imageUrl,
    }));
  }

  /** Focus trapping: cycle Tab inside the overlay */
  onTab(event: Event): void {
    const kbEvent = event as KeyboardEvent;
    const overlay = this.elementRef.nativeElement;
    const focusable = overlay.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (kbEvent.shiftKey) {
      if (document.activeElement === first) {
        last.focus();
        kbEvent.preventDefault();
      }
    } else {
      if (document.activeElement === last) {
        first.focus();
        kbEvent.preventDefault();
      }
    }
  }
}
