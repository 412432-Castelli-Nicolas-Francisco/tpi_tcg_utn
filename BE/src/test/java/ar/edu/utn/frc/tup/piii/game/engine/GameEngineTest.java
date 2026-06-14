package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.Marker;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingEnergyMove;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.EventPublisherPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.MatchClosurePort;
import ar.edu.utn.frc.tup.piii.game.engine.port.SnapshotRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.GameSnapshotService;
import ar.edu.utn.frc.tup.piii.game.engine.state.PendingMulliganReveal;
import ar.edu.utn.frc.tup.piii.game.engine.state.SetupSubPhase;
import ar.edu.utn.frc.tup.piii.shared.exception.NotYourTurnException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.integration.support.locks.LockRegistry;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.locks.Lock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.fail;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Unit tests for GameEngine — privacy rules, turn validation, event flags,
 * and GameContext serialization roundtrip.
 */
class GameEngineTest {

    private SnapshotRepositoryPort snapshotRepo;
    private EventPublisherPort eventPublisher;
    private LockRegistry lockRegistry;
    private GameEngine engine;

    @BeforeEach
    void setUp() {
        snapshotRepo  = mock(SnapshotRepositoryPort.class);
        eventPublisher = mock(EventPublisherPort.class);
        lockRegistry   = mock(LockRegistry.class);
        Lock mockLock  = mock(Lock.class);
        // lock()/unlock() are void — default doNothing() applies
        when(lockRegistry.obtain(anyString())).thenReturn(mockLock);

        engine = new GameEngine(
            new CardHandlerRegistry(List.of()),
            snapshotRepo,
            eventPublisher,
            lockRegistry,
            mock(AttackEffectRepositoryPort.class),
            mock(MatchClosurePort.class),
            mock(ar.edu.utn.frc.tup.piii.game.repository.GameRepository.class),
            "test"
        );
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    /** Build a minimal two-player context with given hands. */
    private GameContext ctxWithHands(List<String> p1Hand, List<String> p2Hand) {
        return GameContext.builder()
            .gameId(1L)
            .player1Id(1L)
            .player2Id(2L)
            .matchType("PVP")
            .currentTurnPlayerId(1L)
            .turnNumber(1)
            .currentStateName("MAIN_PHASE")
            .board(GameBoard.builder()
                .player1Board(PlayerBoard.builder()
                    .userId(1L)
                    .hand(p1Hand)
                    .deck(List.of("d1"))
                    .prizes(List.of("prize1"))
                    .build())
                .player2Board(PlayerBoard.builder()
                    .userId(2L)
                    .hand(p2Hand)
                    .deck(List.of("d2"))
                    .prizes(List.of("prize2"))
                    .build())
                .build())
            .build();
    }

    // -------------------------------------------------------------------------
    // getState — privacy
    // -------------------------------------------------------------------------

    @Test
    void getState_player1SeesOwnHand_player2HandIsNull() {
        GameContext ctx = ctxWithHands(List.of("card-A", "card-B"), List.of("card-C"));
        when(snapshotRepo.loadLatest(1L)).thenReturn(Optional.of(ctx));

        GameStateDTO dto = engine.getState(1L, 1L);   // viewer = player 1

        assertThat(dto.getPlayer1().getHand()).containsExactly("card-A", "card-B");
        assertThat(dto.getPlayer2().getHand()).isNull();
        assertThat(dto.getPlayer2().getHandCount()).isEqualTo(1);
    }

    @Test
    void getState_exposesPendingMulliganRevealOnlyToExpectedOpponent() {
        GameContext ctx = ctxWithHands(List.of("p1-basic"), List.of("p2-trainer-a", "p2-trainer-b"));
        ctx.setCurrentStateName("SETUP");
        ctx.setTurnNumber(0);
        ctx.setSetupSubPhase(SetupSubPhase.MULLIGAN_REVEAL_PENDING);
        ctx.getPendingMulliganReveals().put(2L, PendingMulliganReveal.builder()
            .revealId("reveal-p2")
            .playerId(2L)
            .mulliganCount(1)
            .handCards(List.of("p2-trainer-a", "p2-trainer-b"))
            .acknowledged(false)
            .build());
        when(snapshotRepo.loadLatest(1L)).thenReturn(Optional.of(ctx));

        GameStateDTO player1View = engine.getState(1L, 1L);
        GameStateDTO player2View = engine.getState(1L, 2L);

        assertThat(player1View.getSetupSubPhase()).isEqualTo(SetupSubPhase.MULLIGAN_REVEAL_PENDING);
        assertThat(player1View.getPendingMulliganReveal().getRevealId()).isEqualTo("reveal-p2");
        assertThat(player1View.getPendingMulliganReveal().getHandCards())
            .containsExactly("p2-trainer-a", "p2-trainer-b");
        assertThat(player2View.getPendingMulliganReveal()).isNull();
    }

    @Test
    void getState_ownerSeesOwnDeck_opponentDeckIsNull() {
        // Owner sees their own deck (required by Evosoda / Great Ball / Professor's
        // Letter browsers). Opponent still only sees deckSize.
        GameContext ctx = ctxWithHands(List.of("card-A"), List.of("card-C"));
        when(snapshotRepo.loadLatest(1L)).thenReturn(Optional.of(ctx));

        GameStateDTO dto = engine.getState(1L, 1L);

        assertThat(dto.getPlayer1().getDeck()).containsExactly("d1");
        assertThat(dto.getPlayer1().getDeckSize()).isEqualTo(1);
        assertThat(dto.getPlayer2().getDeck()).isNull();
        assertThat(dto.getPlayer2().getDeckSize()).isEqualTo(1);
    }

    @Test
    void getState_prizesAreNullForBothPlayers_onlyPrizesCountVisible() {
        GameContext ctx = ctxWithHands(List.of("card-A"), List.of("card-C"));
        when(snapshotRepo.loadLatest(1L)).thenReturn(Optional.of(ctx));

        GameStateDTO dto = engine.getState(1L, 1L);

        assertThat(dto.getPlayer1().getPrizes()).isNull();
        assertThat(dto.getPlayer1().getPrizesCount()).isEqualTo(1);
        assertThat(dto.getPlayer2().getPrizes()).isNull();
        assertThat(dto.getPlayer2().getPrizesCount()).isEqualTo(1);
    }

    // -------------------------------------------------------------------------
    // processAction — turn validation
    // -------------------------------------------------------------------------

    @Test
    void processAction_wrongPlayer_throwsNotYourTurnException() {
        GameContext ctx = ctxWithHands(List.of("card-A"), List.of("card-C"));
        // currentTurnPlayerId = 1L — player 2 sending action should be rejected
        when(snapshotRepo.loadLatest(1L)).thenReturn(Optional.of(ctx));

        GameAction action = new GameAction(ActionType.END_TURN, 2L, null, null, null, null);

        assertThrows(NotYourTurnException.class, () -> engine.processAction(1L, 2L, action));
    }

    @Test
    void processAction_replaceAfterKO_allowedOutOfTurn() {
        // Player 2's turn normally, but player 1 must replace a KO'd active Pokemon
        GameContext ctx = GameContext.builder()
            .gameId(1L)
            .player1Id(1L)
            .player2Id(2L)
            .matchType("PVP")
            .currentTurnPlayerId(2L)
            .awaitingReplacement(true)
            .awaitingReplacementPlayerId(1L)
            .turnNumber(2)
            .currentStateName("MAIN_PHASE")
            .board(GameBoard.builder()
                .player1Board(PlayerBoard.builder()
                    .userId(1L).hand(List.of("card-A"))
                    .deck(List.of()).prizes(List.of()).build())
                .player2Board(PlayerBoard.builder()
                    .userId(2L).hand(List.of("card-C"))
                    .deck(List.of()).prizes(List.of()).build())
                .build())
            .build();
        when(snapshotRepo.loadLatest(1L)).thenReturn(Optional.of(ctx));

        GameAction replaceAction = new GameAction(
            ActionType.REPLACE_ACTIVE_AFTER_KO, 1L, "card-A", null, null, null);

        // Validation must NOT reject this — player 1 is the awaiting-replacement player
        try {
            engine.processAction(1L, 1L, replaceAction);
        } catch (NotYourTurnException e) {
            fail("Should not throw NotYourTurnException when player has pending KO replacement");
        } catch (Exception ignored) {
            // State-level errors are acceptable — validation passed
        }
    }

    @Test
    void processAction_pveBotReplacesActiveAfterBetweenTurnsKo() {
        InPlayPokemon humanActive = pokemon("human-active", 100);
        InPlayPokemon botActive = pokemon("bot-active", 100);
        botActive.applyDamage(90);
        botActive.getStatusConditions().add(StatusCondition.POISONED);
        InPlayPokemon botReplacement = pokemon("bot-replacement", 80);

        GameContext ctx = GameContext.builder()
            .gameId(1L)
            .player1Id(1L)
            .player2Id(2L)
            .matchType("PVE")
            .currentTurnPlayerId(1L)
            .turnNumber(3)
            .currentStateName("MAIN_PHASE")
            .board(GameBoard.builder()
                .player1Board(PlayerBoard.builder()
                    .userId(1L)
                    .active(humanActive)
                    .deck(new java.util.ArrayList<>(List.of("p1-deck")))
                    .prizes(new java.util.ArrayList<>(List.of("p1-prize-1", "p1-prize-2")))
                    .prizesCount(2)
                    .build())
                .player2Board(PlayerBoard.builder()
                    .userId(2L)
                    .active(botActive)
                    .bench(new java.util.ArrayList<>(List.of(botReplacement)))
                    .deck(new java.util.ArrayList<>(List.of("p2-draw")))
                    .prizes(new java.util.ArrayList<>(List.of("p2-prize")))
                    .prizesCount(1)
                    .build())
                .build())
            .build();
        when(snapshotRepo.loadLatest(1L)).thenReturn(Optional.of(ctx));

        GameAction endTurn = new GameAction(ActionType.END_TURN, 1L, null, null, null, null);

        GameActionResult result = engine.processAction(1L, 1L, endTurn);

        assertThat(result.success()).isTrue();
        assertThat(ctx.isAwaitingReplacement()).isFalse();
        assertThat(ctx.getPlayerBoard(2L).getActive()).isEqualTo(botReplacement);
        assertThat(ctx.getPlayerBoard(2L).getBench()).doesNotContain(botReplacement);
        assertThat(ctx.getCurrentTurnPlayerId()).isEqualTo(2L);
        assertThat(ctx.getCurrentStateName()).isEqualTo("MAIN_PHASE");
    }

    // -------------------------------------------------------------------------
    // GameEvent — privacy flags
    // -------------------------------------------------------------------------

    @Test
    void cardDrawnEvent_isPrivate_true() {
        GameEvent event = GameEvent.builder()
            .eventType("CARD_DRAWN")
            .gameId(1L)
            .privateEvent(true)
            .privateTargetUserId(1L)
            .build();

        assertThat(event.isPrivate()).isTrue();
        assertThat(event.getPrivateTargetUserId()).isEqualTo(1L);
    }

    @Test
    void damageDealtEvent_isPublic_true() {
        GameEvent event = GameEvent.builder()
            .eventType("DAMAGE_DEALT")
            .gameId(1L)
            .build();

        assertThat(event.isPrivate()).isFalse();
    }

    // -------------------------------------------------------------------------
    // Serialization roundtrip
    // -------------------------------------------------------------------------

    @Test
    void markerSurvivesSnapshotRoundtrip() {
        Marker marker = new Marker();
        marker.addMarker("PARALYZED", "xy1-007");

        PlayerBoard p1Board = PlayerBoard.builder()
            .userId(1L)
            .hand(List.of("card-A"))
            .deck(List.of("d1"))
            .prizes(List.of("p1"))
            .marker(marker)
            .build();

        GameContext original = GameContext.builder()
            .gameId(42L)
            .player1Id(1L)
            .player2Id(2L)
            .matchType("PVP")
            .currentTurnPlayerId(1L)
            .turnNumber(3)
            .currentStateName("MAIN_PHASE")
            .board(GameBoard.builder()
                .player1Board(p1Board)
                .player2Board(PlayerBoard.builder().userId(2L).build())
                .build())
            .build();

        GameSnapshotService service = new GameSnapshotService();
        String json = service.serialize(original);
        GameContext restored = service.deserialize(json);

        PlayerBoard restoredBoard = restored.getBoard().getBoard(1L);
        assertThat(restoredBoard.getMarker().hasMarker("PARALYZED", "xy1-007")).isTrue();
        assertThat(restored.getGameId()).isEqualTo(42L);
        assertThat(restored.getCurrentStateName()).isEqualTo("MAIN_PHASE");
        // @JsonIgnore fields must be null after roundtrip — GameEngine re-injects them on load
        assertThat(restored.getRandomizer()).isNull();
        assertThat(restored.getCurrentState()).isNull();
    }

    @Test
    void pendingEnergyMoveSurvivesSnapshotAndIsExposedInStateDto() {
        PendingEnergyMove pending = PendingEnergyMove.builder()
            .attackerInstanceId("attacker-instance")
            .attackerCardId("xy1-79")
            .defenderInstanceId("defender-instance")
            .attackName("Y Cyclone")
            .availableEnergyIndices(List.of(0, 2))
            .availableTargetInstanceIds(List.of("bench-a", "bench-b"))
            .build();
        GameContext original = GameContext.builder()
            .gameId(42L)
            .player1Id(1L)
            .player2Id(2L)
            .currentStateName("ATTACK_PHASE")
            .awaitingEnergyMoveSelection(true)
            .awaitingEnergyMovePlayerId(1L)
            .pendingEnergyMove(pending)
            .board(GameBoard.builder()
                .player1Board(PlayerBoard.builder().userId(1L).build())
                .player2Board(PlayerBoard.builder().userId(2L).build())
                .build())
            .build();

        GameContext restored = new GameSnapshotService().deserialize(
            new GameSnapshotService().serialize(original));
        GameStateDTO dto = GameStateDTO.fromContext(restored);

        assertThat(restored.isAwaitingEnergyMoveSelection()).isTrue();
        assertThat(restored.getPendingEnergyMove().getAvailableEnergyIndices()).containsExactly(0, 2);
        assertThat(dto.isAwaitingEnergyMoveSelection()).isTrue();
        assertThat(dto.getAwaitingEnergyMovePlayerId()).isEqualTo(1L);
        assertThat(dto.getPendingEnergyMove().getAvailableTargetInstanceIds())
            .containsExactly("bench-a", "bench-b");
    }

    private static InPlayPokemon pokemon(String cardId, int hp) {
        return InPlayPokemon.builder()
            .cardId(cardId)
            .name(cardId)
            .maxHp(hp)
            .currentHp(hp)
            .build();
    }
}
