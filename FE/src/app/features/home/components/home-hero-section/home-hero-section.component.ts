import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../../auth/shared/auth.service';
import { CardService } from '../../../../shared/services/card.service';

interface CatalogCardSlot {
  readonly id: string;
  readonly imageUrl: string;
}

interface CatalogFace {
  front: CatalogCardSlot | null;
  back: CatalogCardSlot | null;
  flipped: boolean;
}

@Component({
  selector: 'app-home-hero-section',
  imports: [RouterLink, NgIconComponent, TranslatePipe],
  templateUrl: './home-hero-section.component.html',
  styleUrl: './home-hero-section.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'home-hero-section' },
})
export class HomeHeroSectionComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly cardService = inject(CardService);
  private readonly destroyRef = inject(DestroyRef);

  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: null });
  readonly displayName = computed(() => this.currentUser()?.username ?? 'Trainer');

  readonly particleArray = Array.from({ length: 25 }, (_, i) => i);
  readonly deckLayers = Array.from({ length: 60 }, (_, i) => i + 1);

  readonly catalogFaces = signal<readonly [CatalogFace, CatalogFace]>([
    { front: null, back: null, flipped: false },
    { front: null, back: null, flipped: false },
  ]);
  private catalogTick = 0;

  readonly shopCard = signal<CatalogCardSlot | null>(null);
  private shopPool: CatalogCardSlot[] = [];
  private shopInterval?: ReturnType<typeof setInterval>;

  private cardPool: CatalogCardSlot[] = [];
  private rotationInterval?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.cardService
      .getAllCardsSummary()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(cards => {
        const valid = cards.filter(c => !!c?.id);
        const toSlot = (c: typeof valid[number]): CatalogCardSlot => ({
          id: c.id,
          imageUrl: (c as { imageSmallUrl?: string }).imageSmallUrl || `/api/cards/${c.id}/image/small`,
        });
        const pool = valid.map(toSlot);
        if (pool.length >= 2) {
          this.cardPool = pool;
          const first = this.pickRandom();
          const second = this.pickRandom(first.id);
          this.catalogFaces.set([
            { front: first, back: null, flipped: false },
            { front: second, back: null, flipped: false },
          ]);
          this.startRotation();
        }

        const shopPool = valid
          .filter(c => this.isShopFeatured(c))
          .map(toSlot);
        if (shopPool.length > 0) {
          this.shopPool = shopPool;
          this.shopCard.set(this.pickShop());
          this.startShopRotation();
        }
      });

    this.destroyRef.onDestroy(() => {
      if (this.rotationInterval) clearInterval(this.rotationInterval);
      if (this.shopInterval) clearInterval(this.shopInterval);
    });
  }

  private startRotation(): void {
    if (this.rotationInterval) clearInterval(this.rotationInterval);
    this.rotationInterval = setInterval(() => {
      if (document.hidden) return; // no rotar (ni disparar CD) con la pestaña oculta
      this.catalogTick++;
      const sideIdx = this.catalogTick % 2 === 1 ? 1 : 0;
      const faces = this.catalogFaces();
      const left = faces[0];
      const right = faces[1];
      const current = faces[sideIdx];
      const other = faces[sideIdx === 0 ? 1 : 0];
      const visibleId = current.flipped ? current.back?.id : current.front?.id;
      const otherVisibleId = other.flipped ? other.back?.id : other.front?.id;
      const next = this.pickRandom(visibleId, otherVisibleId);
      const updated: CatalogFace = current.flipped
        ? { front: next, back: current.back, flipped: false }
        : { front: current.front, back: next, flipped: true };
      this.catalogFaces.set(sideIdx === 0 ? [updated, right] : [left, updated]);
    }, 2000);
  }

  private pickRandom(...exclude: (string | undefined)[]): CatalogCardSlot {
    const excluded = new Set(exclude.filter((x): x is string => !!x));
    const candidates = this.cardPool.filter(c => !excluded.has(c.id));
    const list = candidates.length ? candidates : this.cardPool;
    return list[Math.floor(Math.random() * list.length)];
  }

  private isShopFeatured(c: { rarity?: string }): boolean {
    const rarity = (c.rarity ?? '').toLowerCase();
    if (!rarity) return false;
    return (
      rarity.includes('holo') ||
      rarity.includes('ultra') ||
      rarity.includes('secret') ||
      rarity.includes('rainbow') ||
      rarity.includes('shiny') ||
      rarity.includes('full art') ||
      rarity.includes('hyper')
    );
  }

  private pickShop(): CatalogCardSlot {
    const current = this.shopCard()?.id;
    const candidates = current ? this.shopPool.filter(c => c.id !== current) : this.shopPool;
    const list = candidates.length ? candidates : this.shopPool;
    return list[Math.floor(Math.random() * list.length)];
  }

  private startShopRotation(): void {
    if (this.shopInterval) clearInterval(this.shopInterval);
    this.shopInterval = setInterval(() => {
      if (document.hidden) return; // no rotar (ni disparar CD) con la pestaña oculta
      this.shopCard.set(this.pickShop());
    }, 2000);
  }
}
