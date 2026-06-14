import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';

interface RankTier {
  name: string;
  minElo: number;
  gap: string;
  color: string;
  glow: string;
  imagePath: string | null;
  symbol: string;
}

@Component({
  selector: 'app-ranked-details',
  imports: [NgOptimizedImage],
  templateUrl: './ranked-details.component.html',
  styleUrl: './ranked-details.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RankedDetailsComponent {
  readonly isOpen = input(false);
  readonly closed = output<void>();

  readonly ranks: RankTier[] = [
    { name: 'Bronze',      minElo: 0,    gap: '—',                    color: '#b87333', glow: 'rgba(184,115,51,0.35)',  imagePath: '/ranks/bronze-rank.png',     symbol: '🥉' },
    { name: 'Silver',      minElo: 1100, gap: '+100 from start',       color: '#c0c0c0', glow: 'rgba(192,192,192,0.35)', imagePath: '/ranks/silver-rank.png',     symbol: '🥈' },
    { name: 'Gold',        minElo: 1250, gap: '+150 from Silver',      color: '#c9a227', glow: 'rgba(201,162,39,0.4)',  imagePath: '/ranks/gold-rank.png',       symbol: '🥇' },
    { name: 'Diamond',     minElo: 1450, gap: '+200 from Gold',        color: '#5b9bd5', glow: 'rgba(91,155,213,0.4)',  imagePath: '/ranks/diamond-rank.png',    symbol: '💎' },
    { name: 'Crimson',     minElo: 1700, gap: '+250 from Diamond',     color: '#dc2626', glow: 'rgba(220,38,38,0.4)',   imagePath: '/ranks/crimson-rank.png',    symbol: '🔴' },
    { name: 'Iridescent',  minElo: 2000, gap: '+300 from Crimson',     color: '#a855f7', glow: 'rgba(168,85,247,0.45)', imagePath: '/ranks/iridescent-rank.png', symbol: '✨' },
  ];

  readonly xpRewards = [
    { mode: 'Ranked',    result: 'Win',  xp: 100 },
    { mode: 'Ranked',    result: 'Loss', xp: 40  },
    { mode: 'Room',      result: 'Win',  xp: 50  },
    { mode: 'Room',      result: 'Loss', xp: 20  },
    { mode: 'PvE',       result: 'Win',  xp: 30  },
    { mode: 'PvE',       result: 'Loss', xp: 15  },
    { mode: 'Abandon',   result: '—',    xp: 0   },
  ];

  readonly koRewards = [
    { type: 'Regular Pokémon', xp: 2,  prizes: 1, tag: 'regular', note: 'Any non-EX, non-Mega' },
    { type: 'EX Pokémon',      xp: 2,  prizes: 2, tag: 'ex',      note: 'Same XP, double prize cards' },
    { type: 'Mega Pokémon',    xp: 5,  prizes: 2, tag: 'mega',    note: 'Highest XP per KO' },
  ];

  onClose(): void {
    this.closed.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('rd-backdrop')) {
      this.closed.emit();
    }
  }
}
