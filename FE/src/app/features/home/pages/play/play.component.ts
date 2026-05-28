import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DeckListItem } from '../../../../shared/models/card.models';
import { DeckService } from '../../../../shared/services/deck.service';
import { GameService } from '../../../game/services/game.service';

interface StatCard { icon: string; value: string; label: string; }
interface NewsItem  { tag: string; tagClass: string; title: string; date: string; emoji: string; bg: string; }
interface MiniCard  { emoji: string; name: string; color: string; rarity: string; }
interface RankPlayer { name: string; pts: string; badge: string; badgeColor: string; avatarBg: string; emoji: string; }
interface Friend     { name: string; status: string; dot: 'online' | 'away' | 'offline'; emoji: string; }

@Component({
  selector: 'app-play',
  imports: [RouterLink],
  templateUrl: './play.component.html',
  styleUrl: './play.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayComponent {
  private readonly deckService = inject(DeckService);
  private readonly gameService = inject(GameService);
  private readonly router = inject(Router);

  readonly showDeckPicker = signal(false);
  readonly decks = signal<DeckListItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  openDeckPicker(): void {
    this.error.set(null);
    this.showDeckPicker.set(true);
    this.loading.set(true);
    this.deckService.getMyDecks().subscribe({
      next: (list) => {
        this.decks.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar tus mazos.');
        this.loading.set(false);
      },
    });
  }

  closePicker(): void {
    this.showDeckPicker.set(false);
  }

  startGame(deckId: number): void {
    this.loading.set(true);
    this.gameService.createGame({ deckId, matchType: 'PVE', botDifficulty: 'EASY' }).subscribe({
      next: (res) => this.router.navigate(['/game', res.gameId]),
      error: (err) => {
        const msg = err?.error?.message ?? 'No se pudo iniciar la partida.';
        this.error.set(msg);
        this.loading.set(false);
      },
    });
  }

  readonly stats: StatCard[] = [
    { icon: '🎴', value: '247',  label: 'Cartas en colección' },
    { icon: '🏆', value: '38',   label: 'Victorias esta semana' },
    { icon: '⭐', value: '#12',  label: 'Posición en ranking' },
  ];

  readonly newsData: NewsItem[] = [
    { tag: 'Evento',        tagClass: 'tag-event',  title: 'Torneo Regional — Mayo 2026',     date: 'Hace 2 horas', emoji: '🏆', bg: 'rgba(244,63,94,0.08)' },
    { tag: 'Actualización', tagClass: 'tag-update', title: 'Nueva expansión: Sombras del Tiempo', date: 'Hace 1 día',   emoji: '🃏', bg: 'rgba(201,162,39,0.08)' },
    { tag: 'Nuevo',         tagClass: 'tag-new',    title: 'Cartas Ex disponibles en la tienda', date: 'Hace 3 días',   emoji: '⭐', bg: 'rgba(16,185,129,0.08)' },
    { tag: 'Meta',          tagClass: 'tag-meta',   title: 'Top 10 mazos del momento',        date: 'Hace 1 semana', emoji: '📊', bg: 'rgba(14,165,233,0.08)' },
  ];

  readonly collectionPreview: MiniCard[] = [
    { emoji: '🔥', name: 'Charizard',  color: 'rgba(244,63,94,0.25)',   rarity: '#ffd700' },
    { emoji: '💧', name: 'Blastoise',  color: 'rgba(14,165,233,0.25)',  rarity: '#c0c0c0' },
    { emoji: '🌿', name: 'Venusaur',   color: 'rgba(16,185,129,0.25)',  rarity: '#10b981' },
    { emoji: '⚡', name: 'Pikachu',    color: 'rgba(234,179,8,0.25)',   rarity: '#ffd700' },
    { emoji: '🌙', name: 'Gengar',     color: 'rgba(124,58,237,0.25)',  rarity: '#7c3aed' },
    { emoji: '🧊', name: 'Mewtwo',     color: 'rgba(99,102,241,0.25)',  rarity: '#ffd700' },
    { emoji: '🌊', name: 'Gyarados',   color: 'rgba(14,165,233,0.3)',   rarity: '#c0c0c0' },
    { emoji: '💥', name: 'Arcanine',   color: 'rgba(251,146,60,0.25)',  rarity: '#cd7f32' },
  ];

  readonly rankData: RankPlayer[] = [
    { name: 'AshMaster99',  pts: '12,450 pts', badge: 'Maestro', badgeColor: '#ffd700', avatarBg: 'rgba(255,215,0,0.15)',  emoji: '🌟' },
    { name: 'MistyWave',    pts: '11,230 pts', badge: 'Experto', badgeColor: '#c0c0c0', avatarBg: 'rgba(192,192,192,0.15)', emoji: '💧' },
    { name: 'BrockStone',   pts: '10,780 pts', badge: 'Experto', badgeColor: '#cd7f32', avatarBg: 'rgba(205,127,50,0.15)',  emoji: '🪨' },
    { name: 'GaryOak_',     pts: '9,900 pts',  badge: 'Avanzado', badgeColor: '#10b981', avatarBg: 'rgba(16,185,129,0.1)', emoji: '🏅' },
    { name: 'Puchamon_Fan', pts: '8,640 pts',  badge: 'Avanzado', badgeColor: '#10b981', avatarBg: 'rgba(16,185,129,0.1)', emoji: '🎴' },
  ];

  readonly friendsData: Friend[] = [
    { name: 'MistyWave',   status: 'Jugando Torneo',  dot: 'online',  emoji: '💧' },
    { name: 'GaryOak_',    status: 'En la tienda',     dot: 'online',  emoji: '🌿' },
    { name: 'TrainerRed',  status: 'Hace 5 min',       dot: 'away',    emoji: '🔥' },
    { name: 'ProfOak',     status: 'Desconectado',     dot: 'offline', emoji: '📚' },
  ];
}
