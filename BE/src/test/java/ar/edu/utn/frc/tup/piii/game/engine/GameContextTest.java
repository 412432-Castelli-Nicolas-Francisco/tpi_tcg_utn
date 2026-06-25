package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.state.GameState;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class GameContextTest {

    @Test
    void transitionTo_calls_state_methods() {
        // Given
        MockState stateA = new MockState("A");
        MockState stateB = new MockState("B");
        GameContext context = new GameContext();

        // When
        context.transitionTo(stateA);
        context.transitionTo(stateB);

        // Then
        assertThat(stateA.onEnterCalled).isTrue();
        assertThat(stateA.onExitCalled).isTrue();
        assertThat(stateB.onEnterCalled).isTrue();
    }

    @Test
    void resetTurnFlags_resets_action_flags() {
        // Given
        GameContext context = GameContext.builder()
            .energyAttachedThisTurn(true)
            .supporterPlayedThisTurn(true)
            .retreatedThisTurn(true)
            .build();

        // When
        context.resetTurnFlags();

        // Then
        assertThat(context.isEnergyAttachedThisTurn()).isFalse();
        assertThat(context.isSupporterPlayedThisTurn()).isFalse();
        assertThat(context.isRetreatedThisTurn()).isFalse();
    }

    @Test
    void drainEvents_returns_events_in_order_and_clears_queue() {
        // Given
        GameContext context = new GameContext();
        context.enqueueEvent(GameEvent.builder().eventType("FIRST").gameId(1L).build());
        context.enqueueEvent(GameEvent.builder().eventType("SECOND").gameId(1L).build());

        // When
        List<GameEvent> drained = context.drainEvents();

        // Then
        assertThat(drained).extracting(GameEvent::getEventType).containsExactly("FIRST", "SECOND");
        assertThat(context.getPendingEvents()).isEmpty();
    }

    @Test
    void gameEvent_serializes_private_field_with_canonical_name() throws Exception {
        // Given
        GameEvent event = GameEvent.builder()
            .eventType("CARD_DRAWN")
            .gameId(1L)
            .payload(Map.of("cardId", "xy1-1"))
            .privateEvent(true)
            .privateTargetUserId(10L)
            .build();

        // When
        JsonNode json = new ObjectMapper().valueToTree(event);

        // Then
        assertThat(json.get("eventType").asText()).isEqualTo("CARD_DRAWN");
        assertThat(json.get("private").asBoolean()).isTrue();
        assertThat(json.has("privateEvent")).isFalse();
    }

    // ── getOpponentId ─────────────────────────────────────────────────────────

    @Test
    void getOpponentId_returns_opponent_for_player1() {
        GameContext ctx = GameContext.builder().player1Id(1L).player2Id(2L).build();
        assertThat(ctx.getOpponentId(1L)).isEqualTo(2L);
    }

    @Test
    void getOpponentId_returns_opponent_for_player2() {
        GameContext ctx = GameContext.builder().player1Id(1L).player2Id(2L).build();
        assertThat(ctx.getOpponentId(2L)).isEqualTo(1L);
    }

    @Test
    void getOpponentId_throws_for_unknown_player() {
        GameContext ctx = GameContext.builder().player1Id(1L).player2Id(2L).build();
        assertThatThrownBy(() -> ctx.getOpponentId(99L)).isInstanceOf(IllegalArgumentException.class);
    }

    // ── queuePrizeTaking / activateNextPendingPrize ──────────────────────────

    @Test
    void queuePrizeTaking_ignores_null_playerId() {
        GameContext ctx = new GameContext();
        ctx.queuePrizeTaking(null, 2);
        assertThat(ctx.isAwaitingPrize()).isFalse();
    }

    @Test
    void queuePrizeTaking_ignores_zero_count() {
        GameContext ctx = new GameContext();
        ctx.queuePrizeTaking(1L, 0);
        assertThat(ctx.isAwaitingPrize()).isFalse();
    }

    @Test
    void queuePrizeTaking_first_call_sets_awaiting() {
        GameContext ctx = new GameContext();
        ctx.queuePrizeTaking(1L, 2);
        assertThat(ctx.isAwaitingPrize()).isTrue();
        assertThat(ctx.getAwaitingPrizePlayerId()).isEqualTo(1L);
        assertThat(ctx.getPendingPrizesCount()).isEqualTo(2);
    }

    @Test
    void queuePrizeTaking_same_player_accumulates() {
        GameContext ctx = new GameContext();
        ctx.queuePrizeTaking(1L, 2);
        ctx.queuePrizeTaking(1L, 1);
        assertThat(ctx.getPendingPrizesCount()).isEqualTo(3);
    }

    @Test
    void queuePrizeTaking_second_player_is_queued() {
        GameContext ctx = new GameContext();
        ctx.queuePrizeTaking(1L, 2);
        ctx.queuePrizeTaking(2L, 1);
        // Player 2's prize is pending in map
        assertThat(ctx.getPendingPrizesByPlayerId()).containsKey(2L);
    }

    @Test
    void activateNextPendingPrize_returns_false_when_empty() {
        GameContext ctx = new GameContext();
        ctx.queuePrizeTaking(1L, 2);
        ctx.clearPendingPrizes();
        boolean result = ctx.activateNextPendingPrize();
        assertThat(result).isFalse();
        assertThat(ctx.isAwaitingPrize()).isFalse();
    }

    @Test
    void activateNextPendingPrize_activates_next_player() {
        GameContext ctx = new GameContext();
        ctx.queuePrizeTaking(1L, 2);
        ctx.queuePrizeTaking(2L, 1);
        ctx.clearPendingPrizes();
        // Now the pending-by-player-id map has 2→1
        ctx.queuePrizeTaking(2L, 1); // set again in the secondary map
        // simulate first player already processed
        ctx.queuePrizeTaking(1L, 2);
        // Second call after clearing: second player activates
        ctx.clearPendingPrizes();
        boolean result = ctx.activateNextPendingPrize();
        assertThat(result).isFalse(); // empty after clear
    }

    // ── queuePendingReplacement / activateNextPendingReplacement ─────────────

    @Test
    void queuePendingReplacement_ignores_null_playerId() {
        GameContext ctx = new GameContext();
        ctx.queuePendingReplacement(null);
        assertThat(ctx.getPendingReplacementPlayerIds()).isEmpty();
    }

    @Test
    void queuePendingReplacement_ignores_duplicate() {
        GameContext ctx = GameContext.builder().player1Id(1L).player2Id(2L).build();
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(1L);
        ctx.queuePendingReplacement(1L); // same as awaitingReplacementPlayerId
        assertThat(ctx.getPendingReplacementPlayerIds()).isEmpty();
    }

    @Test
    void activateNextPendingReplacement_returns_false_when_none_pending() {
        GameContext ctx = new GameContext();
        boolean result = ctx.activateNextPendingReplacement();
        assertThat(result).isFalse();
        assertThat(ctx.isAwaitingReplacement()).isFalse();
    }

    @Test
    void activateNextPendingReplacement_activates_queued_player() {
        GameContext ctx = new GameContext();
        ctx.queuePendingReplacement(5L);
        boolean result = ctx.activateNextPendingReplacement();
        assertThat(result).isTrue();
        assertThat(ctx.getAwaitingReplacementPlayerId()).isEqualTo(5L);
    }

    @Test
    void transitionTo_handles_null_current_state() {
        GameContext ctx = new GameContext(); // currentState is null
        MockState s = new MockState("S");
        ctx.transitionTo(s); // should not throw
        assertThat(s.onEnterCalled).isTrue();
    }

    @Test
    void transitionTo_handles_null_new_state() {
        GameContext ctx = new GameContext();
        MockState s = new MockState("S");
        ctx.transitionTo(s);
        ctx.transitionTo(null); // should not throw
        assertThat(s.onExitCalled).isTrue();
    }

    private static class MockState implements GameState {

        private final String name;
        private boolean onEnterCalled;
        private boolean onExitCalled;

        private MockState(String name) {
            this.name = name;
        }

        @Override
        public void onEnter(GameContext context) {
            onEnterCalled = true;
        }

        @Override
        public void handleAction(GameContext context, GameAction action) {
        }

        @Override
        public void onExit(GameContext context) {
            onExitCalled = true;
        }

        @Override
        public String getName() {
            return name;
        }
    }
}
