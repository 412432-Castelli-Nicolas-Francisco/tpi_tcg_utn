import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, output, viewChild, DestroyRef } from '@angular/core';
import { AnimationService } from '../../../../core/services/animation.service';
import { RarityService } from '../../services/rarity.service';

interface RevealedCard {
  id: string; name: string; emoji: string; type: string; typeIcon: string;
  rarity: string; hp: string | number; isNew: boolean; imageUrl: string;
}

@Component({
  selector: 'app-card-reveal',
  standalone: true,
  templateUrl: './card-reveal.component.html',
  styleUrl: './card-reveal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CardRevealComponent {
  /** Contenido de cada cara. `null` ⇒ muestra el dorso de la carta. */
  readonly faceA = input<RevealedCard | null>(null);
  readonly faceB = input<RevealedCard | null>(null);
  /** Rotación acumulada en grados (múltiplos de -180). */
  readonly rotation = input<number>(0);

  readonly flip = output<void>();

  private readonly flipCardEl = viewChild<ElementRef<HTMLElement>>('flipCard');

  private readonly rarityService = inject(RarityService);
  private readonly anim = inject(AnimationService);
  private readonly destroyRef = inject(DestroyRef);

  private _flipTL: gsap.core.Timeline | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.anim.kill(this._flipTL));

    // Anima la rotación 3D de la carta cada vez que cambia `rotation`.
    effect(() => {
      const rot = this.rotation();
      const el = this.flipCardEl()?.nativeElement;
      if (!el) return;

      this.anim.kill(this._flipTL);

      if (this.anim.isMotionReduced()) {
        this.anim.set(el, { rotationY: rot });
        return;
      }

      const tl = this.anim.timeline();
      tl.to(el, { rotationY: rot, duration: 0.8, ease: 'power2.inOut' }, 0);
      // Pequeño "pop" de escala durante el giro.
      tl.to(el, { scale: 1.05, duration: 0.25, ease: 'power1.out', yoyo: true, repeat: 1 }, 0);
      this._flipTL = tl;
    });
  }

  glowFor(card: RevealedCard | null): string {
    return card ? this.rarityService.getGlow(card.rarity) : 'rgba(201, 162, 39, 0.25)';
  }

  isRareBorder(card: RevealedCard | null): boolean {
    return card?.rarity === 'Rare Holo EX' || card?.rarity === 'Rare Ultra';
  }

  onFlip(): void {
    this.flip.emit();
  }
}
