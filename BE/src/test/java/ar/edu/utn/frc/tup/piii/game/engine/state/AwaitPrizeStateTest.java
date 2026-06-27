package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class AwaitPrizeStateTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    // ── happy path ────────────────────────────────────────────────────────────

    @Test
    void take_prize_moves_card_to_hand_and_clears_flags() {
        GameContext ctx = context(1);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(P1);
        ctx.setPendingPrizesCount(1);
        ctx.getPlayerBoard(P1).getPrizes().add("p1-prize");
        ctx.getPlayerBoard(P1).setPrizesCount(1);

        state().handleAction(ctx, takePrize(P1));

        assertThat(ctx.getPlayerBoard(P1).getHand()).containsExactly("p1-prize");
        assertThat(ctx.getPlayerBoard(P1).getPrizesCount()).isZero();
        assertThat(ctx.isAwaitingPrize()).isFalse();
        assertThat(ctx.getAwaitingPrizePlayerId()).isNull();
        assertThat(ctx.getPendingPrizesCount()).isZero();
        assertThat(ctx.getLastResult().success()).isTrue();
    }

    @Test
    void prize_taken_event_is_emitted_with_correct_payload() {
        GameContext ctx = context(2);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(P1);
        ctx.setPendingPrizesCount(1);
        ctx.getPlayerBoard(P1).getPrizes().addAll(List.of("p1-prize-1", "p1-prize-2"));
        ctx.getPlayerBoard(P1).setPrizesCount(2);

        state().handleAction(ctx, takePrize(P1));

        List<GameEvent> prizeTakenEvents = events(ctx, "PRIZE_TAKEN");
        assertThat(prizeTakenEvents).hasSize(1);
        assertThat(prizeTakenEvents.get(0).getPayload())
            .containsEntry("playerId", P1)
            .containsEntry("count", 1)
            .containsEntry("prizesRemaining", 1);
    }

    @Test
    void ex_ko_takes_two_prizes_at_once() {
        GameContext ctx = context(3);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(P1);
        ctx.setPendingPrizesCount(2);
        ctx.getPlayerBoard(P1).getPrizes().addAll(List.of("p1-prize-1", "p1-prize-2", "p1-prize-3"));
        ctx.getPlayerBoard(P1).setPrizesCount(3);

        state().handleAction(ctx, takePrize(P1));

        assertThat(ctx.getPlayerBoard(P1).getHand()).containsExactly("p1-prize-1", "p1-prize-2");
        assertThat(ctx.getPlayerBoard(P1).getPrizesCount()).isEqualTo(1);
        GameEvent event = events(ctx, "PRIZE_TAKEN").get(0);
        assertThat(event.getPayload()).containsEntry("count", 2).containsEntry("prizesRemaining", 1);
    }

    @Test
    void last_prize_wins_game_and_does_not_transition_to_end_phase() {
        GameContext ctx = context(4);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(P1);
        ctx.setPendingPrizesCount(1);
        ctx.getPlayerBoard(P1).getPrizes().add("last-prize");
        ctx.getPlayerBoard(P1).setPrizesCount(1);

        state().handleAction(ctx, takePrize(P1));

        assertThat(ctx.isFinished()).isTrue();
        assertThat(ctx.getWinnerId()).isEqualTo(P1);
        assertThat(ctx.getCurrentState().getName()).isEqualTo("AWAIT_PRIZE");
    }

    @Test
    void normal_flow_transitions_through_end_phase_to_next_turn() {
        GameContext ctx = context(5);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(P1);
        ctx.setPendingPrizesCount(1);
        ctx.getPlayerBoard(P1).getPrizes().addAll(List.of("p1-prize-1", "p1-prize-2"));
        ctx.getPlayerBoard(P1).setPrizesCount(2);

        state().handleAction(ctx, takePrize(P1));

        // EndPhaseState.onEnter() is synchronous — it flips turn and reaches MAIN_PHASE
        assertThat(ctx.isFinished()).isFalse();
        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void double_ko_resolves_both_prizes_then_both_active_replacements() {
        GameContext ctx = context(50);
        InPlayPokemon p1Replacement = pokemon("p1-replacement");
        InPlayPokemon p2Replacement = pokemon("p2-replacement");
        ctx.getPlayerBoard(P1).getBench().add(p1Replacement);
        ctx.getPlayerBoard(P2).getBench().add(p2Replacement);
        ctx.getPlayerBoard(P1).getPrizes().addAll(List.of("p1-prize-1", "p1-prize-2"));
        ctx.getPlayerBoard(P1).setPrizesCount(2);
        ctx.getPlayerBoard(P2).getPrizes().addAll(List.of("p2-prize-1", "p2-prize-2"));
        ctx.getPlayerBoard(P2).setPrizesCount(2);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(P2);
        ctx.setPendingPrizesCount(1);
        ctx.queuePrizeTaking(P1, 1);
        ctx.queuePendingReplacement(P2);
        ctx.queuePendingReplacement(P1);

        AwaitPrizeState awaitPrize = state();
        ctx.setCurrentState(awaitPrize);
        ctx.setCurrentStateName(awaitPrize.getName());

        awaitPrize.handleAction(ctx, takePrize(P2));

        assertThat(ctx.isAwaitingPrize()).isTrue();
        assertThat(ctx.getAwaitingPrizePlayerId()).isEqualTo(P1);
        assertThat(ctx.isAwaitingReplacement()).isFalse();

        awaitPrize.handleAction(ctx, takePrize(P1));

        assertThat(ctx.isAwaitingPrize()).isFalse();
        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getAwaitingReplacementPlayerId()).isEqualTo(P2);

        ctx.getCurrentState().handleAction(ctx, replace(P2, p2Replacement));

        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getAwaitingReplacementPlayerId()).isEqualTo(P1);
        assertThat(ctx.getPlayerBoard(P2).getActive()).isEqualTo(p2Replacement);

        ctx.getCurrentState().handleAction(ctx, replace(P1, p1Replacement));

        assertThat(ctx.isAwaitingReplacement()).isFalse();
        assertThat(ctx.getPlayerBoard(P1).getActive()).isEqualTo(p1Replacement);
    }

    // ── rejection cases ───────────────────────────────────────────────────────

    @Test
    void wrong_action_type_is_rejected() {
        GameContext ctx = context(6);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(P1);
        ctx.setPendingPrizesCount(1);

        GameAction wrongAction = new GameAction(ActionType.END_TURN, P1, null, null, null, null);
        state().handleAction(ctx, wrongAction);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Must take your prize first");
    }

    @Test
    void wrong_player_is_rejected() {
        GameContext ctx = context(7);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(P1);
        ctx.setPendingPrizesCount(1);

        state().handleAction(ctx, takePrize(P2));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Only the prize-taking player");
    }

    // ── helpers ───────────────────────────────────────────────────────────────

    private AwaitPrizeState state() {
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of());
        StatusEffectManager sem = new StatusEffectManager(new DeterministicRandomizer(CoinResult.HEADS), registry);
        AwaitPrizeState s = new AwaitPrizeState(sem, registry);
        return s;
    }

    private GameAction takePrize(Long playerId) {
        return new GameAction(ActionType.TAKE_PRIZE, playerId, null, null, null, null);
    }

    private GameAction replace(Long playerId, InPlayPokemon replacement) {
        return new GameAction(
            ActionType.REPLACE_ACTIVE_AFTER_KO,
            playerId,
            null,
            replacement.getInstanceId(),
            null,
            null
        );
    }

    private GameContext context(int seed) {
        PlayerBoard p1 = PlayerBoard.builder()
            .userId(P1)
            .active(pokemon("p1-active"))
            .hand(new ArrayList<>())
            .prizes(new ArrayList<>())
            .prizesCount(0)
            .deck(new ArrayList<>(List.of("p1-draw")))
            .build();
        PlayerBoard p2 = PlayerBoard.builder()
            .userId(P2)
            .active(pokemon("p2-active"))
            .hand(new ArrayList<>())
            .prizes(new ArrayList<>(List.of("p2-prize-1", "p2-prize-2")))
            .prizesCount(2)
            .deck(new ArrayList<>(List.of("p2-draw")))
            .build();

        AwaitPrizeState stateInstance = state();
        GameContext ctx = GameContext.builder()
            .gameId((long) seed)
            .player1Id(P1)
            .player2Id(P2)
            .currentTurnPlayerId(P1)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();
        ctx.setCurrentState(stateInstance);
        return ctx;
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

    private List<GameEvent> events(GameContext ctx, String eventType) {
        return ctx.getPendingEvents().stream()
            .filter(e -> eventType.equals(e.getEventType()))
            .toList();
    }

    @Test
    void take_prize_with_zero_prizes_count_skips_loop_and_emits_event() {
        // Covers line 106: while condition false from the start (board.getPrizesCount() == 0)
        // → loop body never entered
        GameContext ctx = context(10);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(P1);
        ctx.setPendingPrizesCount(1);
        // prizesCount is already 0 (set by context factory), prizes list also empty
        ctx.getPlayerBoard(P1).setPrizesCount(0);

        state().handleAction(ctx, takePrize(P1));

        // taken == 0, prizesRemaining == 0 → PRIZE_TAKEN emitted with count=0
        assertThat(ctx.getLastResult().success()).isTrue();
        List<GameEvent> events = events(ctx, "PRIZE_TAKEN");
        assertThat(events).hasSize(1);
        assertThat(events.get(0).getPayload()).containsEntry("count", 0);
        // hand unchanged
        assertThat(ctx.getPlayerBoard(P1).getHand()).isEmpty();
    }

    @Test
    void take_prize_with_empty_prizes_list_but_nonzero_count_still_decrements_count() {
        // Covers line 107: board.getPrizes().isEmpty() == true → if-body skipped,
        // but loop still decrements prizesCount
        GameContext ctx = context(11);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(P1);
        ctx.setPendingPrizesCount(1);
        // prizesCount > 0 but prizes list is empty (out-of-sync state)
        ctx.getPlayerBoard(P1).setPrizesCount(1);
        ctx.getPlayerBoard(P1).getPrizes().clear(); // ensure empty

        state().handleAction(ctx, takePrize(P1));

        // Loop body runs: prizes.isEmpty() so no card added to hand, but count decremented
        assertThat(ctx.getPlayerBoard(P1).getHand()).isEmpty();
        assertThat(ctx.getPlayerBoard(P1).getPrizesCount()).isZero();
        assertThat(ctx.getLastResult().success()).isTrue();
    }
}
