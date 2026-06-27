package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class DrawPhaseStateTest {

    private static final Long GAME_ID = 200L;
    private static final Long PLAYER_1 = 1L;
    private static final Long PLAYER_2 = 2L;

    @Test
    void draw_phase_increments_turn_and_resets_turn_flags() {
        // Given
        GameContext context = context(List.of("p1-card-1", "p1-card-2"), List.of("p2-card-1"));
        context.setTurnNumber(4);
        context.setEnergyAttachedThisTurn(true);
        context.setSupporterPlayedThisTurn(true);
        context.setRetreatedThisTurn(true);

        // When
        enterDrawPhase(context);

        // Then
        assertThat(context.getTurnNumber()).isEqualTo(5);
        assertThat(context.isEnergyAttachedThisTurn()).isFalse();
        assertThat(context.isSupporterPlayedThisTurn()).isFalse();
        assertThat(context.isRetreatedThisTurn()).isFalse();
    }

    @Test
    void turn_start_event_is_public_and_before_card_drawn() {
        // Given
        GameContext context = context(List.of("p1-card-1", "p1-card-2"), List.of("p2-card-1"));

        // When
        enterDrawPhase(context);

        // Then
        List<GameEvent> events = context.getPendingEvents();
        assertThat(events).extracting(GameEvent::getEventType)
            .containsSubsequence("TURN_START", "CARD_DRAWN");
        GameEvent turnStart = events.get(0);
        assertThat(turnStart.getEventType()).isEqualTo("TURN_START");
        assertThat(turnStart.isPrivate()).isFalse();
        assertThat(turnStart.getPrivateTargetUserId()).isNull();
        assertThat(turnStart.getPayload())
            .containsEntry("playerId", PLAYER_1)
            .containsEntry("turnNumber", 1);
    }

    @Test
    void draw_reduces_deck_by_one_and_adds_card_to_hand() {
        // Given
        GameContext context = context(List.of("p1-card-1", "p1-card-2"), List.of("p2-card-1"));
        PlayerBoard player1 = context.getPlayerBoard(PLAYER_1);

        // When
        enterDrawPhase(context);

        // Then
        assertThat(player1.getDeck()).containsExactly("p1-card-2");
        assertThat(player1.getHand()).containsExactly("p1-card-1");
    }

    @Test
    void card_drawn_event_is_private_to_owner_with_deck_remaining() {
        // Given
        GameContext context = context(List.of("p1-card-1", "p1-card-2"), List.of("p2-card-1"));

        // When
        enterDrawPhase(context);

        // Then
        GameEvent cardDrawn = event(context, "CARD_DRAWN");
        assertThat(cardDrawn.isPrivate()).isTrue();
        assertThat(cardDrawn.getPrivateTargetUserId()).isEqualTo(PLAYER_1);
        assertThat(cardDrawn.getPayload())
            .containsEntry("playerId", PLAYER_1)
            .containsEntry("cardId", "p1-card-1")
            .containsEntry("deckRemaining", 1);
    }

    @Test
    void empty_deck_before_draw_declares_current_player_loser_without_removing_card() {
        // Given
        GameContext context = context(List.of(), List.of("p2-card-1"));

        // When
        enterDrawPhase(context);

        // Then
        assertThat(context.isFinished()).isTrue();
        assertThat(context.getWinnerId()).isEqualTo(PLAYER_2);
        assertThat(context.getLoserId()).isEqualTo(PLAYER_1);
        assertThat(context.getEndReason()).isEqualTo("DECK_EMPTY");
        assertThat(context.getPlayerBoard(PLAYER_1).getDeck()).isEmpty();
        assertThat(context.getPlayerBoard(PLAYER_1).getHand()).isEmpty();
        assertThat(context.getCurrentState().getName()).isEqualTo("DRAW_PHASE");
        assertThat(context.getPendingEvents()).extracting(GameEvent::getEventType)
            .contains("TURN_START", "GAME_OVER")
            .doesNotContain("CARD_DRAWN");
    }

    @Test
    void one_card_deck_becomes_empty_after_draw_without_deck_empty_loss() {
        // Given
        GameContext context = context(List.of("p1-last-card"), List.of("p2-card-1"));

        // When
        enterDrawPhase(context);

        // Then
        assertThat(context.isFinished()).isFalse();
        assertThat(context.getEndReason()).isNull();
        assertThat(context.getPlayerBoard(PLAYER_1).getDeck()).isEmpty();
        assertThat(context.getPlayerBoard(PLAYER_1).getHand()).containsExactly("p1-last-card");
        assertThat(context.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void turns_in_play_increment_only_for_active_player_pokemon() {
        // Given
        GameContext context = context(List.of("p1-card-1"), List.of("p2-card-1"));
        InPlayPokemon player1Active = activePokemon("p1-active", 2, true);
        InPlayPokemon player1Bench = activePokemon("p1-bench", 0, true);
        InPlayPokemon player2Active = activePokemon("p2-active", 7, true);
        InPlayPokemon player2Bench = activePokemon("p2-bench", 3, true);
        context.getPlayerBoard(PLAYER_1).setActive(player1Active);
        context.getPlayerBoard(PLAYER_1).setBench(new ArrayList<>(List.of(player1Bench)));
        context.getPlayerBoard(PLAYER_2).setActive(player2Active);
        context.getPlayerBoard(PLAYER_2).setBench(new ArrayList<>(List.of(player2Bench)));

        // When
        enterDrawPhase(context);

        // Then
        assertThat(player1Active.getTurnsInPlay()).isEqualTo(3);
        assertThat(player1Bench.getTurnsInPlay()).isEqualTo(1);
        assertThat(player2Active.getTurnsInPlay()).isEqualTo(7);
        assertThat(player2Bench.getTurnsInPlay()).isEqualTo(3);
    }

    @Test
    void evolved_this_turn_resets_for_active_player_pokemon() {
        // Given
        GameContext context = context(List.of("p1-card-1"), List.of("p2-card-1"));
        InPlayPokemon player1Active = activePokemon("p1-active", 1, true);
        InPlayPokemon player1Bench = activePokemon("p1-bench", 1, true);
        InPlayPokemon player2Active = activePokemon("p2-active", 1, true);
        context.getPlayerBoard(PLAYER_1).setActive(player1Active);
        context.getPlayerBoard(PLAYER_1).setBench(new ArrayList<>(List.of(player1Bench)));
        context.getPlayerBoard(PLAYER_2).setActive(player2Active);

        // When
        enterDrawPhase(context);

        // Then
        assertThat(player1Active.isEvolvedThisTurn()).isFalse();
        assertThat(player1Bench.isEvolvedThisTurn()).isFalse();
        assertThat(player2Active.isEvolvedThisTurn()).isTrue();
    }

    @Test
    void first_turn_does_not_draw_a_card() {
        // Given
        GameContext context = context(List.of("p1-card-1", "p1-card-2"), List.of("p2-card-1"));
        context.setFirstTurn(true);
        PlayerBoard player1 = context.getPlayerBoard(PLAYER_1);

        // When
        enterDrawPhase(context);

        // Then - hand stays empty, deck unchanged, no CARD_DRAWN event (RF-01b)
        assertThat(player1.getHand()).isEmpty();
        assertThat(player1.getDeck()).containsExactly("p1-card-1", "p1-card-2");
        assertThat(context.getPendingEvents()).extracting(GameEvent::getEventType)
            .doesNotContain("CARD_DRAWN");
    }

    @Test
    void first_turn_does_not_increment_turns_in_play() {
        // Given — setup pokemon start at turnsInPlay=0; first turn must leave them at 0
        // so the existing turnsInPlay<1 guard in handleEvolvePokemon blocks evolution,
        // the same way a pokemon played mid-turn is blocked.
        GameContext context = context(List.of("p1-card-1"), List.of("p2-card-1"));
        context.setFirstTurn(true);
        InPlayPokemon active = activePokemon("p1-active", 0, false);
        InPlayPokemon bench = activePokemon("p1-bench", 0, false);
        context.getPlayerBoard(PLAYER_1).setActive(active);
        context.getPlayerBoard(PLAYER_1).setBench(new ArrayList<>(List.of(bench)));

        // When
        enterDrawPhase(context);

        // Then
        assertThat(active.getTurnsInPlay()).isEqualTo(0);
        assertThat(bench.getTurnsInPlay()).isEqualTo(0);
    }

    @Test
    void first_turn_sets_attack_blocked_regardless_of_prior_flag() {
        // Given
        GameContext context = context(List.of("p1-card-1"), List.of("p2-card-1"));
        context.setFirstTurn(true);
        context.setFirstTurnAttackBlocked(false);

        // When
        enterDrawPhase(context);

        // Then
        assertThat(context.isFirstTurnAttackBlocked()).isTrue();
    }

    @Test
    void successful_draw_transitions_to_main_phase() {
        // Given
        GameContext context = context(List.of("p1-card-1"), List.of("p2-card-1"));

        // When
        enterDrawPhase(context);

        // Then
        assertThat(context.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
        assertThat(context.getLastResult().success()).isTrue();
    }

    @Test
    void handleAction_confirmDraw_wrongPlayer_returnsFailure() {
        GameContext ctx = context(List.of("card-1"), List.of("card-2"));
        DrawPhaseState state = new DrawPhaseState();
        ctx.setCurrentState(state);

        GameAction action = new GameAction(ActionType.CONFIRM_DRAW, PLAYER_2, null, null, null, null);
        state.handleAction(ctx, action);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Not your turn");
    }

    @Test
    void handleAction_confirmDraw_activePlayer_returnsSuccess() {
        GameContext ctx = context(List.of("card-1"), List.of("card-2"));
        DrawPhaseState state = new DrawPhaseState();
        ctx.setCurrentState(state);

        GameAction action = new GameAction(ActionType.CONFIRM_DRAW, PLAYER_1, null, null, null, null);
        state.handleAction(ctx, action);

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.getCurrentState()).isInstanceOf(DrawPhaseState.class);
    }

    private void enterDrawPhase(GameContext context) {
        DrawPhaseState state = new DrawPhaseState();
        context.setCurrentState(state);
        state.onEnter(context);
    }

    private GameContext context(List<String> player1Deck, List<String> player2Deck) {
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .deck(new ArrayList<>(player1Deck))
            .hand(new ArrayList<>())
            .build();
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .deck(new ArrayList<>(player2Deck))
            .hand(new ArrayList<>())
            .build();
        return GameContext.builder()
            .gameId(GAME_ID)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();
    }

    private InPlayPokemon activePokemon(String cardId, int turnsInPlay, boolean evolvedThisTurn) {
        return InPlayPokemon.builder()
            .cardId(cardId)
            .turnsInPlay(turnsInPlay)
            .evolvedThisTurn(evolvedThisTurn)
            .build();
    }

    private GameEvent event(GameContext context, String eventType) {
        return context.getPendingEvents().stream()
            .filter(event -> eventType.equals(event.getEventType()))
            .findFirst()
            .orElseThrow();
    }

    // ── Branch/instruction coverage gaps ────────────────────────────────────

    @Test
    void constructor_with_single_victory_checker_arg_creates_valid_state() {
        // Covers the DrawPhaseState(VictoryConditionChecker) constructor (lines 34-36)
        VictoryConditionChecker checker = new VictoryConditionChecker();
        DrawPhaseState state = new DrawPhaseState(checker);
        assertThat(state.getName()).isEqualTo("DRAW_PHASE");
    }

    @Test
    void onEnter_null_context_is_noop() {
        // Covers validateContext: context == null branch (lines 113-114)
        DrawPhaseState state = new DrawPhaseState();
        state.onEnter(null); // must not throw
    }

    @Test
    void onEnter_null_board_sets_failure_result() {
        // Covers validateContext: context.getBoard() == null branch (lines 120-122)
        GameContext ctx = new GameContext();
        ctx.setPlayer1Id(PLAYER_1);
        ctx.setPlayer2Id(PLAYER_2);
        ctx.setCurrentTurnPlayerId(PLAYER_1);
        // board is null by default on GameContext

        DrawPhaseState state = new DrawPhaseState();
        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("board");
    }

    @Test
    void onEnter_null_deck_sets_failure_result() {
        // Covers validateContext: board.getDeck() == null branch (lines 127-129)
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .deck(new ArrayList<>(List.of("card-1")))
            .hand(new ArrayList<>())
            .build();
        player1.setDeck(null);  // force null deck

        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .deck(new ArrayList<>(List.of("p2-card")))
            .hand(new ArrayList<>())
            .build();

        GameContext ctx = GameContext.builder()
            .gameId(GAME_ID)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();

        DrawPhaseState state = new DrawPhaseState();
        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("deck");
    }

    @Test
    void onEnter_null_hand_sets_failure_result() {
        // Covers validateContext: board.getHand() == null branch (lines 131-133)
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .deck(new ArrayList<>(List.of("card-1")))
            .hand(new ArrayList<>())
            .build();
        player1.setHand(null);  // force null hand

        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .deck(new ArrayList<>(List.of("p2-card")))
            .hand(new ArrayList<>())
            .build();

        GameContext ctx = GameContext.builder()
            .gameId(GAME_ID)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();

        DrawPhaseState state = new DrawPhaseState();
        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("hand");
    }

    @Test
    void onEnter_unknown_player_id_catches_exception_and_sets_failure() {
        // Covers validateContext catch(IllegalArgumentException) (lines 136-138):
        // currentTurnPlayerId does not match either player on the board → getPlayerBoard throws
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .deck(new ArrayList<>(List.of("card-1")))
            .hand(new ArrayList<>())
            .build();
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .deck(new ArrayList<>(List.of("p2-card")))
            .hand(new ArrayList<>())
            .build();

        Long unknownPlayer = 99L;
        GameContext ctx = GameContext.builder()
            .gameId(GAME_ID)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(unknownPlayer)
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();

        DrawPhaseState state = new DrawPhaseState();
        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
    }

    @Test
    void onEnter_with_full_handler_registry_transitions_to_full_main_phase() {
        // Covers the else-branch (handlerRegistry != null && statusEffectManager != null)
        // on line 84 — the path that calls new MainPhaseState(cardMapper, handlerRegistry, statusEffectManager)
        GameContext ctx = context(List.of("card-1"), List.of("p2-card"));
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of());
        StatusEffectManager statusMgr = new StatusEffectManager(new DeterministicRandomizer(), registry);
        DrawPhaseState state = new DrawPhaseState(
            new VictoryConditionChecker(),
            new CardMapper(),
            registry,
            statusMgr
        );
        ctx.setCurrentState(state);
        state.onEnter(ctx);

        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
        assertThat(ctx.getLastResult().success()).isTrue();
    }

    @Test
    void onEnter_with_registry_but_null_status_manager_transitions_to_simple_main_phase() {
        // Covers the right-hand side of `handlerRegistry == null || statusEffectManager == null`
        // where handlerRegistry != null but statusEffectManager IS null → takes the if-true branch
        GameContext ctx = context(List.of("card-1"), List.of("p2-card"));
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of());
        DrawPhaseState state = new DrawPhaseState(
            new VictoryConditionChecker(),
            new CardMapper(),
            registry,
            null  // statusEffectManager is null
        );
        ctx.setCurrentState(state);
        state.onEnter(ctx);

        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
        assertThat(ctx.getLastResult().success()).isTrue();
    }
}
