import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';

import { DeckListItem } from '../../../shared/models/card.models';
import { DeckService } from '../../../shared/services/deck.service';
import { FriendService } from '../../../shared/services/friend.service';
import { Tab, TabService } from '../../services/tab.service';

export type PanelId = 'decks' | 'friends' | 'play' | 'collection' | 'shop';

const PLAY_MODES = [
  { id: 'pve', fileName: 'pve-mode.ts', title: 'Play vs AI', icon: 'AI' },
  { id: 'ranked', fileName: 'ranked-pvp.ts', title: 'Ranked PVP', icon: 'RP' },
  { id: 'private', fileName: 'private-room.ts', title: 'Private Room', icon: 'PR' },
];

const FRIEND_STATUS_LABEL: Record<string, string> = {
  online: 'Online',
  'in-game': 'In Game',
  away: 'Away',
  offline: 'Offline',
};

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent {
  private readonly router = inject(Router);
  private readonly tabService = inject(TabService);
  private readonly friendService = inject(FriendService);
  private readonly deckService = inject(DeckService);

  readonly activePanel = signal<PanelId | null>(null);

  readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => e.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );

  // ── Decks ──
  readonly decks = toSignal(this.deckService.getMyDecks(), { initialValue: [] as DeckListItem[] });
  readonly showMyDecks = signal(true);

  // ── Friends ──
  readonly friends = computed(() => this.friendService.friends());
  readonly pendingRequests = computed(() => this.friendService.requests());
  readonly onlineFriends = computed(() => this.friends().filter(f => f.status === 'online'));
  readonly inGameFriends = computed(() => this.friends().filter(f => f.status === 'in-game'));
  readonly awayFriends = computed(() => this.friends().filter(f => f.status === 'away'));
  readonly offlineFriends = computed(() => this.friends().filter(f => f.status === 'offline'));
  readonly showRequests = signal(true);
  readonly showOnline = signal(true);
  readonly showInGame = signal(true);
  readonly showAway = signal(false);
  readonly showOffline = signal(false);
  readonly statusLabel = FRIEND_STATUS_LABEL;

  // ── Play ──
  readonly playModes = PLAY_MODES;
  readonly showModes = signal(true);

  // ── Collection / Shop ──
  readonly showCollection = signal(true);
  readonly showShop = signal(true);

  togglePanel(id: PanelId): void {
    this.activePanel.update(p => p === id ? null : id);
  }

  isActive(route: string): boolean {
    return this.currentUrl().startsWith(route);
  }

  isActiveModeRoute(mode: string): boolean {
    const url = this.currentUrl();
    return url.includes('/launcher/play') && url.includes(`mode=${mode}`);
  }

  deckFileName(name: string): string {
    return name.toLowerCase().replace(/\s+/g, '-') + '.json';
  }

  openDeck(deck: DeckListItem): void {
    const tab: Tab = {
      id: `deck-${deck.id}`,
      fileName: this.deckFileName(deck.name),
      route: `/launcher/decks/builder/${deck.id}`,
      closeable: true,
    };
    this.tabService.open(tab);
    this.router.navigate([tab.route]);
  }

  openNewDeck(event: MouseEvent): void {
    event.stopPropagation();
    this.router.navigate(['/launcher/decks']);
  }

  openPlayMode(mode: string): void {
    if (!this.tabService.isOpen('play')) {
      this.tabService.open({
        id: 'play',
        fileName: 'play.ts',
        route: '/launcher/play',
        closeable: true,
        prominent: true,
      });
    }
    this.router.navigate(['/launcher/play'], { queryParams: { mode } });
  }

  openCollection(): void {
    this.tabService.open({
      id: 'collection',
      fileName: 'collection.db',
      route: '/launcher/collection',
      closeable: true,
    });
    this.router.navigate(['/launcher/collection']);
  }

  openShop(): void {
    this.tabService.open({
      id: 'shop',
      fileName: 'shop.ts',
      route: '/launcher/shop',
      closeable: true,
    });
    this.router.navigate(['/launcher/shop']);
  }

  acceptRequest(id: number): void { this.friendService.acceptRequest(id); }
  declineRequest(id: number): void { this.friendService.declineRequest(id); }
}
