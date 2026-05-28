import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../auth/services/auth.service';
import { Card } from '../../../../shared/models/card.models';
import { CardService } from '../../../../shared/services/card.service';
import {
  ActionType,
  GameAction,
  GameStateDTO,
  InPlayPokemonDTO,
  PlayerBoardDTO,
} from '../../models/game.models';
import { GameService } from '../../services/game.service';
import { WebSocketService } from '../../services/websocket.service';
import { ActionButtonsComponent } from '../../components/action-buttons/action-buttons.component';
import { BenchZoneComponent } from '../../components/bench-zone/bench-zone.component';
import { ChatWindowComponent } from '../../components/chat-window/chat-window.component';
import { HandZoneComponent } from '../../components/hand-zone/hand-zone.component';
import { NotificationCenterComponent } from '../../components/notification-center/notification-center.component';
import { PokemonZoneComponent } from '../../components/pokemon-zone/pokemon-zone.component';

const ACTIVE_DROP_ID = 'active-drop';

@Component({
  selector: 'app-game-board',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActionButtonsComponent,
    BenchZoneComponent,
    ChatWindowComponent,
    HandZoneComponent,
    NotificationCenterComponent,
    PokemonZoneComponent,
  ],
  templateUrl: './game-board.component.html',
  styleUrl: './game-board.component.scss',
})
export class GameBoardComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly gameService = inject(GameService);
  private readonly wsService = inject(WebSocketService);
  private readonly authService = inject(AuthService);

  gameId = 0;

  readonly gameState = this.wsService.state;

  readonly myUserId = signal<number | null>(null);

  readonly myBoard = computed<PlayerBoardDTO | null>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    if (!state || uid === null) return null;
    return state.player1.userId === uid ? state.player1 : state.player2;
  });

  readonly opponentBoard = computed<PlayerBoardDTO | null>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    if (!state || uid === null) return null;
    return state.player1.userId === uid ? state.player2 : state.player1;
  });

  readonly isMyTurn = computed<boolean>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    return state !== null && uid !== null && state.currentTurnPlayerId === uid;
  });

  readonly currentState = computed<string>(() => this.gameState()?.currentStateName ?? '');
  readonly gameFinished = computed<boolean>(() => this.gameState()?.finished ?? false);
  readonly awaitingReplacement = computed<boolean>(() => this.gameState()?.awaitingReplacement ?? false);

  readonly selectedActivePokemon = signal<InPlayPokemonDTO | null>(null);
  readonly selectedBenchIndex = signal<number>(-1);

  readonly firstTurnAttackBlocked = computed<boolean>(
    () => this.gameState()?.turnNumber === 1 && this.isMyTurn()
  );

  readonly prizesArray = computed<null[]>(() =>
    Array(this.myBoard()?.prizesCount ?? 0).fill(null)
  );

  readonly opponentHandArray = computed<null[]>(() =>
    Array(this.opponentBoard()?.handCount ?? 0).fill(null)
  );

  readonly myHand = signal<Card[]>([]);

  readonly benchDropListIds = computed<string[]>(() => {
    const ids: string[] = [ACTIVE_DROP_ID];
    for (let i = 0; i < 5; i++) ids.push(`my-bench-${i}`);
    return ids;
  });

  readonly activeDropId = ACTIVE_DROP_ID;

  ngOnInit(): void {
    this.gameId = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.gameId) {
      this.router.navigate(['/launcher/play']);
      return;
    }

    this.authService.getMe().subscribe((user) => {
      this.myUserId.set(user.id);
    });

    this.gameService.getState(this.gameId).subscribe((state) => {
      this.wsService.setState(state);
      this.refreshHand(state);
    });

    this.wsService.connect(this.gameId);
  }

  ngOnDestroy(): void {
    this.wsService.disconnect();
  }

  onAction(action: GameAction): void {
    this.gameService.processAction(this.gameId, action).subscribe();
  }

  onHandAction(action: GameAction): void {
    this.onAction(action);
  }

  onActivePokemonSelected(pokemon: InPlayPokemonDTO): void {
    this.selectedActivePokemon.set(pokemon);
  }

  onBenchSlotSelected(event: { pokemon: InPlayPokemonDTO; index: number }): void {
    this.selectedBenchIndex.set(event.index);
    if (this.awaitingReplacement() && this.isMyTurn()) {
      this.onAction({
        type: ActionType.REPLACE_ACTIVE_AFTER_KO,
        targetInstanceId: event.pokemon.instanceId,
      });
    } else {
      this.selectedActivePokemon.set(event.pokemon);
    }
  }

  private refreshHand(state: GameStateDTO): void {
    const uid = this.myUserId();
    if (uid === null) return;
    const board = state.player1.userId === uid ? state.player1 : state.player2;
    const cardIds = board.hand ?? [];
    if (cardIds.length === 0) {
      this.myHand.set([]);
      return;
    }
    // Fetch card details for each cardId in hand
    // Reuse existing cards to avoid redundant requests
    const existing = this.myHand();
    const existingIds = new Set(existing.map((c) => c.id));
    const missing = cardIds.filter((id) => !existingIds.has(id));
    if (missing.length === 0) {
      this.myHand.set(cardIds.map((id) => existing.find((c) => c.id === id)!));
      return;
    }
    // Fetch missing cards one by one (CardService.getCard fetches by id)
    const fetched: Card[] = [...existing];
    let pending = missing.length;
    missing.forEach((id) => {
      this.cardService.getCardById(id).subscribe({
        next: (card) => {
          fetched.push(card);
          pending--;
          if (pending === 0) {
            this.myHand.set(cardIds.map((cid) => fetched.find((c) => c.id === cid)!).filter(Boolean));
          }
        },
        error: () => {
          pending--;
        },
      });
    });
  }

  // Injected after field declarations to avoid constructor ordering issues
  private readonly cardService = inject(CardService);
}
