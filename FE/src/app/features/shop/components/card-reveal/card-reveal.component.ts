import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { Card } from '../../../../shared/models/card.models';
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
  styleUrl: './card-reveal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CardRevealComponent {
  readonly card = input.required<RevealedCard>();
  readonly isEpic = input<boolean>(false);

  readonly flipped = signal(false);
  readonly particles = signal<Particle[]>([]);

  private readonly rarityService: RarityService;

  constructor(rarityService: RarityService) {
    this.rarityService = rarityService;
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

  flip(): void {
    this.flipped.update(f => !f);
    if (this.flipped() && this.isEpic()) {
      this.spawnParticles();
    }
  }

  private spawnParticles(): void {
    const colors = ['#ff0080', '#ffd700', '#00ff80', '#00d4ff', '#a855f7'];
    const count = 30;
    const particles: Particle[] = Array.from({ length: count }, (_, i) => {
      const angle = Math.random() * Math.PI * 2;
      const dist = 80 + Math.random() * 180;
      return {
        id: i + Date.now(),
        tx: Math.cos(angle) * dist + 'px',
        ty: Math.sin(angle) * dist + 'px',
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 4 + Math.random() * 6,
        delay: Math.random() * 0.2,
      };
    });
    this.particles.set(particles);
    setTimeout(() => this.particles.set([]), 1500);
  }
}
