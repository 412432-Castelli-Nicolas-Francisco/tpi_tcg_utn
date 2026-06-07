import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, output, signal, DestroyRef } from '@angular/core';
import { AnimationService } from '../../../../core/services/animation.service';
import { RarityService } from '../../services/rarity.service';

interface RevealedCard {
  id: string; name: string; emoji: string; type: string; typeIcon: string;
  rarity: string; hp: string | number; isNew: boolean; imageUrl: string;
}

interface Particle {
  id: number; tx: string; ty: string; color: string; size: number; delay: number;
}

@Component({
  selector: 'app-card-reveal',
  standalone: true,
  templateUrl: './card-reveal.component.html',
  styleUrl: './card-reveal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CardRevealComponent {
  readonly card = input.required<RevealedCard>();
  readonly isEpic = input<boolean>(false);
  readonly flipped = input<boolean>(false);

  readonly flip = output<void>();

  readonly particles = signal<Particle[]>([]);

  private readonly rarityService = inject(RarityService);
  private readonly anim = inject(AnimationService);
  private readonly elementRef = inject(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  private _flipTL: gsap.core.Timeline | null = null;
  private _epicParticlesSpawned = false;

  constructor() {
    this.destroyRef.onDestroy(() => this.anim.kill(this._flipTL));

    effect(() => {
      const isFlipped = this.flipped();
      const el = this.elementRef.nativeElement.querySelector('.reveal-card-3d') as HTMLElement;
      if (!el) return;

      this.anim.kill(this._flipTL);

      if (isFlipped) {
        const tl = this.anim.timeline();
        tl.to(el, { scale: 1.04, duration: 0.12, ease: 'power1.out' }, 0);
        tl.to(el, {
          rotationY: 180, scale: 1, duration: 0.4,
          ease: 'power2.inOut', transformPerspective: 1200,
        }, 0.1);
        tl.call(() => {
          const face = this.elementRef.nativeElement.querySelector('.reveal-face') as HTMLElement;
          face?.classList.add('shimmer-active');
          if (this.isEpic() && !this._epicParticlesSpawned) {
            this._epicParticlesSpawned = true;
            this.spawnParticles();
          }
        }, [], 0.55);
        this._flipTL = tl;
      } else {
        this.anim.set(el, { rotationY: 0, scale: 1 });
        const face = this.elementRef.nativeElement.querySelector('.reveal-face') as HTMLElement;
        face?.classList.remove('shimmer-active');
        this._epicParticlesSpawned = false;
      }
    });
  }

  get normalizedRarity(): string {
    return this.rarityService.toNormalizedRarity(this.card().rarity);
  }

  get isHighRarity(): boolean {
    return this.rarityService.isHighRarity(this.card().rarity);
  }

  get rarityColor(): string {
    return this.rarityService.getColor(this.card().rarity);
  }

  get rarityGlow(): string {
    return this.rarityService.getGlow(this.card().rarity);
  }

  get rarityLabel(): string {
    return this.rarityService.getLabel(this.card().rarity);
  }

  onFlip(): void {
    this.flip.emit();
  }

  private spawnParticles(): void {
    const colors = ['#ff0080', '#ffd700', '#00ff80', '#00d4ff', '#a855f7', '#c9a227'];
    const count = 36;
    const particles: Particle[] = Array.from({ length: count }, (_, i) => {
      const angle = Math.random() * Math.PI * 2;
      const dist = 80 + Math.random() * 200;
      return {
        id: i + Date.now(),
        tx: Math.cos(angle) * dist + 'px',
        ty: Math.sin(angle) * dist + 'px',
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 3 + Math.random() * 8,
        delay: Math.random() * 0.25,
      };
    });
    this.particles.set(particles);
    setTimeout(() => this.particles.set([]), 1500);
  }
}
