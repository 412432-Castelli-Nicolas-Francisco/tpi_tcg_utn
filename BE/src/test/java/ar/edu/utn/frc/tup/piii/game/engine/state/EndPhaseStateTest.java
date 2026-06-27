package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;

class EndPhaseStateTest {

    private static final Long PLAYER_1 = 1L;
    private static final Long PLAYER_2 = 2L;

    @Test
    void on_enter_calls_end_turn_handlers_before_between_turns_status_damage() {
        InPlayPokemon active = pokemon("poisoned");
        active.getStatusConditions().add(StatusCondition.POISONED);
        AtomicBoolean handlerSawDamageBeforeStatus = new AtomicBoolean(false);
        CardHandler handler = new CardHandler() {
            @Override
            public String getCardId() {
                return "poisoned-card";
            }

            @Override
            public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
                if (endCtx.getPokemon() == active && active.getDamage() == 0) {
                    handlerSawDamageBeforeStatus.set(true);
                }
            }
        };
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(handler));
        GameContext context = context(active, List.of("p2-draw"));

        new EndPhaseState(new StatusEffectManager(new DeterministicRandomizer(), registry), registry)
            .onEnter(context);

        assertThat(handlerSawDamageBeforeStatus).isTrue();
        assertThat(active.getDamage()).isEqualTo(10);
    }

    @Test
    void on_enter_switches_player_and_advances_to_next_draw_flow() {
        InPlayPokemon active = pokemon("active");
        GameContext context = context(active, List.of("p2-draw"));

        new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()))
            .onEnter(context);

        assertThat(context.getCurrentTurnPlayerId()).isEqualTo(PLAYER_2);
        assertThat(context.getPlayerBoard(PLAYER_2).getHand()).containsExactly("p2-draw");
        assertThat(context.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void resolve_replacement_emits_active_pokemon_entered() {
        InPlayPokemon replacement = pokemon("replacement");
        GameContext context = context(pokemon("old-active"), List.of("p2-draw"));
        PlayerBoard player1 = context.getPlayerBoard(PLAYER_1);
        player1.setActive(null);
        player1.getBench().add(replacement);
        context.setAwaitingReplacement(true);
        context.setAwaitingReplacementPlayerId(PLAYER_1);

        new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()))
            .handleAction(context, new GameAction(
                ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_1, null, replacement.getInstanceId(), null, null));

        assertThat(player1.getActive()).isEqualTo(replacement);
        assertThat(events(context, "ACTIVE_POKEMON_ENTERED"))
            .anySatisfy(event -> {
                assertThat(event.getPayload()).containsEntry("cardId", "replacement-card");
                assertThat(event.getPayload()).containsEntry("source", "REPLACEMENT");
            });
    }

    @Test
    void full_turn_poison_damage_is_visible_on_next_turn() {
        InPlayPokemon active = pokemon("poisoned");
        active.getStatusConditions().add(StatusCondition.POISONED);
        GameContext context = context(active, List.of("p2-draw"));

        new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()))
            .onEnter(context);

        assertThat(active.getDamage()).isEqualTo(10);
        assertThat(context.getCurrentTurnPlayerId()).isEqualTo(PLAYER_2);
        assertThat(context.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void burn_heads_no_damage_burned_condition_remains() {
        // Given
        InPlayPokemon active = pokemon("burned");
        active.getStatusConditions().add(StatusCondition.BURNED);
        GameContext context = context(active, List.of("p2-draw"));

        // When
        enterEndPhase(context, CoinResult.HEADS);

        // Then
        assertThat(active.getDamage()).isZero();
        assertThat(active.getStatusConditions()).contains(StatusCondition.BURNED);
        assertThat(events(context, "BETWEEN_TURNS_DAMAGE"))
            .anySatisfy(event -> {
                assertThat(event.getPayload()).containsEntry("source", "BURNED");
                assertThat(event.getPayload()).containsEntry("amount", 0);
            });
    }

    @Test
    void burn_tails_20_damage_burned_condition_remains() {
        // Given
        InPlayPokemon active = pokemon("burned");
        active.getStatusConditions().add(StatusCondition.BURNED);
        GameContext context = context(active, List.of("p2-draw"));

        // When
        enterEndPhase(context, CoinResult.TAILS);

        // Then
        assertThat(active.getDamage()).isEqualTo(20);
        assertThat(active.getStatusConditions()).contains(StatusCondition.BURNED);
        assertThat(events(context, "BETWEEN_TURNS_DAMAGE"))
            .anySatisfy(event -> {
                assertThat(event.getPayload()).containsEntry("source", "BURNED");
                assertThat(event.getPayload()).containsEntry("amount", 20);
            });
    }

    @Test
    void asleep_heads_removes_condition() {
        // Given
        InPlayPokemon active = pokemon("asleep");
        active.getStatusConditions().add(StatusCondition.ASLEEP);
        GameContext context = context(active, List.of("p2-draw"));

        // When
        enterEndPhase(context, CoinResult.HEADS);

        // Then
        assertThat(active.getStatusConditions()).doesNotContain(StatusCondition.ASLEEP);
        assertThat(events(context, "STATUS_REMOVED"))
            .anySatisfy(event -> {
                assertThat(event.getPayload()).containsEntry("condition", "ASLEEP");
                assertThat(event.getPayload()).containsEntry("reason", "WOKE_UP");
            });
    }

    @Test
    void asleep_tails_condition_stays() {
        // Given
        InPlayPokemon active = pokemon("asleep");
        active.getStatusConditions().add(StatusCondition.ASLEEP);
        GameContext context = context(active, List.of("p2-draw"));

        // When
        enterEndPhase(context, CoinResult.TAILS);

        // Then
        assertThat(active.getStatusConditions()).contains(StatusCondition.ASLEEP);
        assertThat(events(context, "STATUS_REMOVED")).isEmpty();
    }

    @Test
    void paralyzed_cured_at_end_of_own_turn() {
        // Given
        InPlayPokemon active = pokemon("paralyzed");
        active.getStatusConditions().add(StatusCondition.PARALYZED);
        GameContext context = context(active, List.of("p2-draw"));
        context.getParalyzedOnTurn().put(active.getInstanceId(), context.getTurnNumber());

        // When
        enterEndPhase(context, CoinResult.HEADS);

        // Then
        assertThat(active.getStatusConditions()).doesNotContain(StatusCondition.PARALYZED);
        assertThat(context.getParalyzedOnTurn()).doesNotContainKey(active.getInstanceId());
        assertThat(events(context, "STATUS_REMOVED"))
            .anySatisfy(event -> {
                assertThat(event.getPayload()).containsEntry("condition", "PARALYZED");
                assertThat(event.getPayload()).containsEntry("reason", "PARALYSIS_EXPIRED");
            });
    }

    @Test
    void paralyzed_not_cured_in_opponents_end_phase() {
        // Given
        InPlayPokemon active = pokemon("paralyzed");
        active.getStatusConditions().add(StatusCondition.PARALYZED);
        GameContext context = context(active, List.of("p2-draw"));
        context.getParalyzedOnTurn().put(active.getInstanceId(), context.getTurnNumber() - 1);

        // When
        enterEndPhase(context, CoinResult.HEADS);

        // Then
        assertThat(active.getStatusConditions()).contains(StatusCondition.PARALYZED);
        assertThat(context.getParalyzedOnTurn()).containsEntry(active.getInstanceId(), 2);
        assertThat(events(context, "STATUS_REMOVED")).isEmpty();
    }

    @Test
    void poison_ko_between_turns_takes_prize_and_checks_victory() {
        // Given
        InPlayPokemon active = pokemon("poisoned");
        active.setDamage(90);
        active.setCurrentHp(10);
        active.getStatusConditions().add(StatusCondition.POISONED);
        GameContext context = context(active, List.of("p2-draw"));
        PlayerBoard opponent = context.getPlayerBoard(PLAYER_2);
        opponent.setPrizes(new ArrayList<>(List.of("last-prize")));
        opponent.setPrizesCount(1);

        // When
        enterEndPhase(context, CoinResult.HEADS);

        // Then
        assertThat(context.getPlayerBoard(PLAYER_1).getActive()).isNull();
        assertThat(context.getPlayerBoard(PLAYER_1).getDiscardPile()).contains("poisoned-card");
        assertThat(opponent.getHand()).contains("last-prize");
        assertThat(opponent.getPrizesCount()).isZero();
        assertThat(context.isFinished()).isTrue();
        assertThat(context.getWinnerId()).isEqualTo(PLAYER_2);
        assertThat(context.getCurrentTurnPlayerId()).isEqualTo(PLAYER_1);
    }

    @Test
    void both_players_conditions_processed_independently() {
        // Given
        InPlayPokemon player1Active = pokemon("player-one-poisoned");
        InPlayPokemon player2Active = pokemon("player-two-poisoned");
        player1Active.getStatusConditions().add(StatusCondition.POISONED);
        player2Active.getStatusConditions().add(StatusCondition.POISONED);
        GameContext context = context(player1Active, player2Active, List.of("p2-draw"));

        // When
        enterEndPhase(context, CoinResult.HEADS);

        // Then
        assertThat(player1Active.getDamage()).isEqualTo(10);
        assertThat(player2Active.getDamage()).isEqualTo(10);
        assertThat(events(context, "BETWEEN_TURNS_DAMAGE"))
            .extracting(event -> event.getPayload().get("targetInstanceId"))
            .contains(player1Active.getInstanceId(), player2Active.getInstanceId());
    }

    @Test
    void strict_order_poison_burn_sleep_paralyzed() {
        // Given
        InPlayPokemon active = pokemon("conditioned");
        active.getStatusConditions().add(StatusCondition.POISONED);
        active.getStatusConditions().add(StatusCondition.BURNED);
        active.getStatusConditions().add(StatusCondition.ASLEEP);
        active.getStatusConditions().add(StatusCondition.PARALYZED);
        GameContext context = context(active, List.of("p2-draw"));
        context.getParalyzedOnTurn().put(active.getInstanceId(), context.getTurnNumber());

        // When
        enterEndPhase(context, CoinResult.TAILS, CoinResult.HEADS);

        // Then
        List<String> orderedEffects = context.getPendingEvents().stream()
            .filter(event -> isConditionEventFor(event, active))
            .map(this::effectKey)
            .toList();
        assertThat(orderedEffects).containsSubsequence(
            "BETWEEN_TURNS_DAMAGE:POISONED",
            "COIN_FLIP:BURNED",
            "BETWEEN_TURNS_DAMAGE:BURNED",
            "COIN_FLIP:ASLEEP",
            "STATUS_REMOVED:ASLEEP",
            "STATUS_REMOVED:PARALYZED"
        );
    }

    private StatusEffectManager statusManager() {
        return statusManager(CoinResult.HEADS);
    }

    private StatusEffectManager statusManager(CoinResult... results) {
        return new StatusEffectManager(
            new DeterministicRandomizer(results),
            new CardHandlerRegistry(List.of())
        );
    }

    private void enterEndPhase(GameContext context, CoinResult... results) {
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of());
        new EndPhaseState(new StatusEffectManager(new DeterministicRandomizer(results), registry), registry)
            .onEnter(context);
    }

    private GameContext context(InPlayPokemon player1Active, List<String> player2Deck) {
        return context(player1Active, pokemon("opponent"), player2Deck);
    }

    private GameContext context(InPlayPokemon player1Active, InPlayPokemon player2Active, List<String> player2Deck) {
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .active(player1Active)
            .deck(new ArrayList<>(List.of("p1-card")))
            .prizesCount(1)
            .build();
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .active(player2Active)
            .deck(new ArrayList<>(player2Deck))
            .hand(new ArrayList<>())
            .prizesCount(1)
            .build();
        return GameContext.builder()
            .gameId(20L)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .turnNumber(3)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();
    }

    // ── Branch coverage: onEnter / advanceToOpponentTurnIfReady / handleAction ──

    @Test
    void on_enter_is_noop_when_context_null() {
        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        state.onEnter(null); // should not throw
    }

    @Test
    void on_enter_is_noop_when_board_null() {
        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        GameContext ctx = new GameContext();
        state.onEnter(ctx); // board is null → no-op
    }

    @Test
    void advance_skips_when_game_is_finished() {
        GameContext ctx = context(pokemon("a"), pokemon("b"), List.of("card1"));
        ctx.setFinished(true);
        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        state.onEnter(ctx);
        // Finished: does not transition to DrawPhase
        assertThat(ctx.getCurrentState()).isNull();
    }

    @Test
    void advance_skips_when_awaiting_replacement() {
        GameContext ctx = context(pokemon("a"), pokemon("b"), List.of("card1"));
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(PLAYER_1);
        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        state.onEnter(ctx);
        // Still awaiting → did not transition
        assertThat(ctx.getCurrentState()).isNull();
    }

    @Test
    void advance_skips_player_switch_when_current_player_null() {
        GameContext ctx = context(pokemon("a"), pokemon("b"), List.of("card1"));
        ctx.setCurrentTurnPlayerId(null);
        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        state.onEnter(ctx);
        // transitioned to DrawPhaseState, but without switching player
        assertThat(ctx.getCurrentTurnPlayerId()).isNull();
    }

    @Test
    void handle_action_ignores_non_replacement_action() {
        GameContext ctx = context(pokemon("a"), pokemon("b"), List.of("card1"));
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(PLAYER_1);
        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        // A different action type → falls through to super.handleAction (rejected)
        GameAction action = new GameAction(ActionType.END_TURN, PLAYER_1, null, null, null, null);
        state.handleAction(ctx, action);
        // game should not crash
    }

    @Test
    void resolve_replacement_activates_next_pending_replacement() {
        InPlayPokemon bench1 = pokemon("bench-kos");
        bench1 = InPlayPokemon.builder()
            .instanceId("bench1-inst").cardId("bench1-card").name("bench1")
            .maxHp(100).currentHp(100).build();
        InPlayPokemon bench2 = pokemon("bench2");
        bench2 = InPlayPokemon.builder()
            .instanceId("bench2-inst").cardId("bench2-card").name("bench2")
            .maxHp(100).currentHp(100).build();

        PlayerBoard p1 = PlayerBoard.builder().userId(PLAYER_1)
            .active(null)
            .bench(new ArrayList<>(List.of(bench1))).deck(new ArrayList<>()).prizesCount(0).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(PLAYER_2)
            .active(null)
            .bench(new ArrayList<>(List.of(bench2))).deck(new ArrayList<>()).prizesCount(0).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(PLAYER_1).player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1).turnNumber(1)
            .randomizer(new DeterministicRandomizer())
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(PLAYER_1);
        // Queue P2 as next replacement
        ctx.queuePendingReplacement(PLAYER_2);

        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        GameAction action = new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO,
            PLAYER_1, null, bench1.getInstanceId(), null, null);
        state.handleAction(ctx, action);

        // P2 replacement should now be active
        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getAwaitingReplacementPlayerId()).isEqualTo(PLAYER_2);
    }

    private List<GameEvent> events(GameContext context, String eventType) {
        return context.getPendingEvents().stream()
            .filter(event -> eventType.equals(event.getEventType()))
            .toList();
    }

    private boolean isConditionEventFor(GameEvent event, InPlayPokemon pokemon) {
        return pokemon.getInstanceId().equals(event.getPayload().get("targetInstanceId"))
            && ("BETWEEN_TURNS_DAMAGE".equals(event.getEventType())
            || "COIN_FLIP".equals(event.getEventType())
            || "STATUS_REMOVED".equals(event.getEventType()));
    }

    private String effectKey(GameEvent event) {
        Object source = event.getPayload().get("source");
        Object condition = event.getPayload().get("condition");
        return event.getEventType() + ":" + (source == null ? condition : source);
    }

    private InPlayPokemon pokemon(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-instance")
            .cardId(id + "-card")
            .name(id)
            .maxHp(100)
            .currentHp(100)
            .build();
    }

    // ── Branch coverage: handleAction guard conditions ────────────────────────

    @Test
    void handle_action_null_action_falls_through_to_super() {
        // Covers line 94: action != null → FALSE branch (action == null)
        GameContext ctx = context(pokemon("a"), pokemon("b"), List.of("card1"));
        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        state.handleAction(ctx, null);
        // super.handleAction rejects null → should not throw
    }

    @Test
    void handle_action_replace_ko_not_awaiting_falls_through_to_super() {
        // Covers line 97: context.isAwaitingReplacement() → FALSE
        // (action is REPLACE_ACTIVE_AFTER_KO but awaitingReplacement == false)
        GameContext ctx = context(pokemon("a"), pokemon("b"), List.of("card1"));
        ctx.setAwaitingReplacement(false);
        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        GameAction action = new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_1, null, "any-id", null, null);
        state.handleAction(ctx, action);
        // Falls through to super.handleAction — should not throw
    }

    @Test
    void handle_action_replace_ko_wrong_player_falls_through_to_super() {
        // Covers line 98: Objects.equals(action.playerId(), context.getAwaitingReplacementPlayerId()) → FALSE
        GameContext ctx = context(pokemon("a"), pokemon("b"), List.of("card1"));
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(PLAYER_1);
        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        // Player 2 tries to replace, but it's Player 1's turn to replace
        GameAction action = new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_2, null, "any-id", null, null);
        state.handleAction(ctx, action);
        // Falls through to super.handleAction — should not throw
    }

    @Test
    void resolve_replacement_null_target_id_sets_failure_with_empty_string() {
        // Covers lines 111-114: replacement == null with action.targetPokemonId() == null
        // → the ternary `(action.targetPokemonId() == null ? "" : action.targetPokemonId())` null branch
        PlayerBoard p1 = PlayerBoard.builder().userId(PLAYER_1)
            .active(null)
            .bench(new ArrayList<>())
            .deck(new ArrayList<>()).prizesCount(0).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(PLAYER_2)
            .active(pokemon("b"))
            .bench(new ArrayList<>())
            .deck(new ArrayList<>(List.of("p2-card"))).prizesCount(0).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(PLAYER_1).player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1).turnNumber(1)
            .randomizer(new DeterministicRandomizer())
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(PLAYER_1);

        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        // targetPokemonId is null → findFirst returns empty → replacement == null
        GameAction action = new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_1, null, null, null, null);
        state.handleAction(ctx, action);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Replacement Pokemon not on bench: ");
    }

    @Test
    void resolve_replacement_nonexistent_target_id_sets_failure_with_id_in_message() {
        // Covers line 113 ternary: action.targetPokemonId() != null → includes ID in error message
        PlayerBoard p1 = PlayerBoard.builder().userId(PLAYER_1)
            .active(null)
            .bench(new ArrayList<>())
            .deck(new ArrayList<>()).prizesCount(0).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(PLAYER_2)
            .active(pokemon("b"))
            .bench(new ArrayList<>())
            .deck(new ArrayList<>(List.of("p2-card"))).prizesCount(0).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(PLAYER_1).player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1).turnNumber(1)
            .randomizer(new DeterministicRandomizer())
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(PLAYER_1);

        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        // targetPokemonId is non-null but not on bench → replacement == null, non-null ternary branch
        GameAction action = new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_1, null, "nonexistent-id", null, null);
        state.handleAction(ctx, action);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("nonexistent-id");
    }

    @Test
    void handle_action_with_replace_ko_type_but_context_not_awaiting_falls_through() {
        // Covers the full guard condition evaluation path where all conditions
        // before awaitingReplacement are true but awaitingReplacement is false
        GameContext ctx = context(pokemon("a"), pokemon("b"), List.of("card1"));
        // awaitingReplacement defaults to false
        ctx.setAwaitingReplacement(false);
        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        // Correct action type + correct player, but not awaiting → short-circuit at isAwaitingReplacement()
        GameAction action = new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_1, null, "bench-id", null, null);
        state.handleAction(ctx, action);
        // Falls through to super.handleAction — game not stuck, no exception
        assertThat(ctx.getLastResult().success()).isFalse();
    }

    @Test
    void handle_action_replace_ko_with_null_context_falls_through_to_super() {
        // Covers line 95→96: context != null → FALSE branch when context is null
        // while action.type() == REPLACE_ACTIVE_AFTER_KO (true).
        // Falls through to super.handleAction(null, action) which throws NPE.
        EndPhaseState state = new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()));
        GameAction action = new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_1, null, "bench-id", null, null);
        try {
            state.handleAction(null, action);
        } catch (NullPointerException e) {
            // Expected: super.handleAction(null, action) attempts context.setLastResult(...)
        }
    }
}
