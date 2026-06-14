import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';

interface RankTier {
  name: string;
  minElo: number;
  gapKey: string;
  color: string;
  glow: string;
  imagePath: string | null;
  symbol: string;
}

@Component({
  selector: 'app-ranked-details',
  imports: [NgOptimizedImage, TranslatePipe],
  templateUrl: './ranked-details.component.html',
  styleUrl: './ranked-details.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RankedDetailsComponent {
  readonly isOpen = input(false);
  readonly closed = output<void>();

  readonly ranks: RankTier[] = [
    { name: 'Bronze',     minElo: 0,    gapKey: 'RANKED_GUIDE.RANK_GAP_BRONZE',     color: '#b87333', glow: 'rgba(184,115,51,0.35)',  imagePath: '/ranks/bronze-rank.png',     symbol: '🥉' },
    { name: 'Silver',     minElo: 1100, gapKey: 'RANKED_GUIDE.RANK_GAP_SILVER',     color: '#c0c0c0', glow: 'rgba(192,192,192,0.35)', imagePath: '/ranks/silver-rank.png',     symbol: '🥈' },
    { name: 'Gold',       minElo: 1250, gapKey: 'RANKED_GUIDE.RANK_GAP_GOLD',       color: '#c9a227', glow: 'rgba(201,162,39,0.4)',  imagePath: '/ranks/gold-rank.png',       symbol: '🥇' },
    { name: 'Diamond',    minElo: 1450, gapKey: 'RANKED_GUIDE.RANK_GAP_DIAMOND',    color: '#5b9bd5', glow: 'rgba(91,155,213,0.4)',  imagePath: '/ranks/diamond-rank.png',    symbol: '💎' },
    { name: 'Crimson',    minElo: 1700, gapKey: 'RANKED_GUIDE.RANK_GAP_CRIMSON',    color: '#dc2626', glow: 'rgba(220,38,38,0.4)',   imagePath: '/ranks/crimson-rank.png',    symbol: '🔴' },
    { name: 'Iridescent', minElo: 2000, gapKey: 'RANKED_GUIDE.RANK_GAP_IRIDESCENT', color: '#a855f7', glow: 'rgba(168,85,247,0.45)', imagePath: '/ranks/iridescent-rank.png', symbol: '✨' },
  ];

  readonly xpRewards = [
    { modeKey: 'RANKED_GUIDE.MODE_RANKED',  result: 'Win',  resultKey: 'RANKED_GUIDE.RESULT_WIN',     xp: 100 },
    { modeKey: 'RANKED_GUIDE.MODE_RANKED',  result: 'Loss', resultKey: 'RANKED_GUIDE.RESULT_LOSS',    xp: 40  },
    { modeKey: 'RANKED_GUIDE.MODE_ROOM',    result: 'Win',  resultKey: 'RANKED_GUIDE.RESULT_WIN',     xp: 50  },
    { modeKey: 'RANKED_GUIDE.MODE_ROOM',    result: 'Loss', resultKey: 'RANKED_GUIDE.RESULT_LOSS',    xp: 20  },
    { modeKey: 'RANKED_GUIDE.MODE_PVE',     result: 'Win',  resultKey: 'RANKED_GUIDE.RESULT_WIN',     xp: 30  },
    { modeKey: 'RANKED_GUIDE.MODE_PVE',     result: 'Loss', resultKey: 'RANKED_GUIDE.RESULT_LOSS',    xp: 15  },
    { modeKey: 'RANKED_GUIDE.MODE_ABANDON', result: '—',    resultKey: 'RANKED_GUIDE.RESULT_NEUTRAL', xp: 0   },
  ];

  readonly koRewards = [
    { typeKey: 'RANKED_GUIDE.KO_TYPE_REGULAR', xp: 2, prizes: 1, tag: 'regular', noteKey: 'RANKED_GUIDE.KO_NOTE_REGULAR' },
    { typeKey: 'RANKED_GUIDE.KO_TYPE_EX',      xp: 2, prizes: 2, tag: 'ex',      noteKey: 'RANKED_GUIDE.KO_NOTE_EX'      },
    { typeKey: 'RANKED_GUIDE.KO_TYPE_MEGA',    xp: 5, prizes: 2, tag: 'mega',    noteKey: 'RANKED_GUIDE.KO_NOTE_MEGA'    },
  ];

  // ── Zoom state ──────────────────────────────────────
  readonly zoomedRank = signal<RankTier | null>(null);
  private readonly tiltX = signal(0);
  private readonly tiltY = signal(0);

  readonly zoomTransform = computed(() =>
    `perspective(900px) rotateX(${this.tiltX()}deg) rotateY(${this.tiltY()}deg)`
  );

  onClose(): void {
    this.closed.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('rd-backdrop')) {
      this.closed.emit();
    }
  }

  onRankClick(rank: RankTier): void {
    if (!rank.imagePath) return;
    this.zoomedRank.set(rank);
    this.tiltX.set(0);
    this.tiltY.set(0);
  }

  onZoomClose(): void {
    this.zoomedRank.set(null);
  }

  onZoomMouseMove(event: MouseEvent): void {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const dx = (event.clientX - (rect.left + rect.width  / 2)) / (rect.width  / 2);
    const dy = (event.clientY - (rect.top  + rect.height / 2)) / (rect.height / 2);
    // Round to 1 decimal to avoid micro-jitter
    this.tiltY.set(Math.round(dx * 180) / 10);
    this.tiltX.set(Math.round(-dy * 120) / 10);
  }

  onZoomMouseLeave(): void {
    this.tiltX.set(0);
    this.tiltY.set(0);
  }
}
