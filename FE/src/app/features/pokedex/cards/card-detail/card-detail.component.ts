import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Card, Weakness, Resistance } from '../../../../shared/models/card.models';
import { CardService } from '../../../../shared/services/card.service';

const RARITY_COLORS: Record<string, string> = {
  common: '#9ca3af',
  uncommon: '#10b981',
  rare: '#0ea5e9',
  epic: '#a855f7',
  holo: '#c9a227',
  legendary: '#f59e0b',
};
const RARITY_GLOWS: Record<string, string> = {
  common: 'rgba(156,163,175,0.3)',
  uncommon: 'rgba(16,185,129,0.4)',
  rare: 'rgba(14,165,233,0.45)',
  epic: 'rgba(168,85,247,0.5)',
  holo: 'rgba(201,162,39,0.55)',
  legendary: 'rgba(245,158,11,0.7)',
};
const RARITY_LABELS: Record<string, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  epic: 'Epic',
  holo: 'Holo Rare',
  legendary: 'Legendary',
};

@Component({
  selector: 'app-card-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './card-detail.component.html',
  styleUrl: './card-detail.component.css',
})
export class CardDetailComponent implements OnChanges {
  private readonly cardService = inject(CardService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elRef = inject(ElementRef);

  @Input({ required: true }) cardId!: string;
  @Output() close = new EventEmitter<void>();

  card = signal<Card | null>(null);
  isLoading = signal(false);
  error = signal('');

  ngOnChanges(changes: SimpleChanges) {
    if (changes['cardId'] && this.cardId) {
      this.loadCard(this.cardId);
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    this.close.emit();
  }

  closePanel(event: Event) {
    event.stopPropagation();
    this.close.emit();
  }

  loadCard(cardId: string) {
    this.isLoading.set(true);
    this.error.set('');
    this.card.set(null);

    this.cardService.getCardById(cardId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: card => {
        this.card.set(card);
        this.isLoading.set(false);
      },
      error: error => {
        this.error.set(this.errorMessage(error));
        this.isLoading.set(false);
      },
    });
  }

  rarityKey(card: Card): string {
    const r = (card.rarity ?? '').toLowerCase();
    if (r.includes('legend') || r.includes('secret')) return 'legendary';
    if (r.includes('ultra') || r.includes('full art')) return 'holo';
    if (r.includes('rare holo') || r.includes('holo')) return 'holo';
    if (r.includes('rare')) return 'rare';
    if (r.includes('uncommon')) return 'uncommon';
    return 'common';
  }

  rarityColor(rk: string): string { return RARITY_COLORS[rk] ?? RARITY_COLORS['common']; }
  rarityGlow(rk: string): string  { return RARITY_GLOWS[rk]  ?? RARITY_GLOWS['common']; }
  rarityLabel(rk: string): string { return RARITY_LABELS[rk] ?? 'Common'; }
  hasShimmer(rk: string): boolean { return ['rare','epic','holo','legendary'].includes(rk); }
  hasCosmos(rk: string): boolean  { return ['epic','holo','legendary'].includes(rk); }

  formatList(values?: string[]): string {
    return values?.length ? values.join(', ') : 'None';
  }

  matchupKey(matchup: Weakness | Resistance): string {
    return `${matchup.type}:${matchup.value}`;
  }

  onTiltMove(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    el.style.transform = `perspective(1000px) rotateX(${(py - 0.5) * -16}deg) rotateY(${(px - 0.5) * 18}deg)`;
    el.style.setProperty('--mx', (px * 100) + '%');
    el.style.setProperty('--my', (py * 100) + '%');
  }

  onTiltLeave(event?: MouseEvent) {
    const el = event ? (event.currentTarget as HTMLElement)
      : this.elRef.nativeElement.querySelector('.spotlight-card');
    if (!el) return;
    el.style.transform = 'perspective(1000px) rotateX(0) rotateY(0)';
    el.style.setProperty('--mx', '50%');
    el.style.setProperty('--my', '50%');
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 404) {
      return 'Card not found';
    }
    return 'Unable to load card details';
  }
}
