package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AwaitFirstPlayerChoiceStateTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    // ── happy path ─────────────────────────────────────────────────────────────

    @Test
    void winner_chooses_first_sets_winner_as_current_turn_player() {
        GameContext ctx = context(1, P1);

        state().handleAction(ctx, chooseFirst(P1, true));

        // DrawPhaseState.onEnter() runs synchronously and increments turnNumber (0→1)
        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.getCurrentTurnPlayerId()).isEqualTo(P1);
        assertThat(ctx.getTurnNumber()).isEqualTo(1);
        assertThat(ctx.isFirstTurnAttackBlocked()).isTrue();
    }

    @Test
    void winner_chooses_second_sets_opponent_as_current_turn_player() {
        GameContext ctx = context(2, P1);

        state().handleAction(ctx, chooseFirst(P1, false));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.getCurrentTurnPlayerId()).isEqualTo(P2);
    }

    @Test
    void winner_chooses_first_transitions_past_draw_phase_into_main_phase() {
        GameContext ctx = context(3, P1);

        state().handleAction(ctx, chooseFirst(P1, true));

        // DrawPhaseState draws a card and transitions synchronously to MainPhaseState
        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void winner_chooses_second_transitions_past_draw_phase_into_main_phase() {
        GameContext ctx = context(4, P1);

        state().handleAction(ctx, chooseFirst(P1, false));

        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void game_start_event_is_emitted_with_correct_first_player() {
        GameContext ctx = context(5, P1);

        state().handleAction(ctx, chooseFirst(P1, false));

        List<GameEvent> gameStartEvents = events(ctx, "GAME_START");
        assertThat(gameStartEvents).hasSize(1);
        assertThat(gameStartEvents.get(0).getPayload().get("firstPlayerId")).isEqualTo(P2);
    }

    // ── rejection cases ────────────────────────────────────────────────────────

    @Test
    void loser_of_flip_is_rejected() {
        GameContext ctx = context(6, P1);

        state().handleAction(ctx, chooseFirst(P2, true));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).containsIgnoringCase("coin flip winner");
        assertThat(ctx.getCurrentStateName()).isEqualTo("AWAIT_FIRST_PLAYER_CHOICE");
    }

    @Test
    void wrong_action_type_is_rejected() {
        GameContext ctx = context(7, P1);

        GameAction wrong = new GameAction(ActionType.END_TURN, P1, null, null, null, null);
        state().handleAction(ctx, wrong);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).containsIgnoringCase("CHOOSE_FIRST_PLAYER");
        assertThat(ctx.getCurrentStateName()).isEqualTo("AWAIT_FIRST_PLAYER_CHOICE");
    }

    // ── helpers ────────────────────────────────────────────────────────────────

    private AwaitFirstPlayerChoiceState state() {
        return new AwaitFirstPlayerChoiceState();
    }

    private GameAction chooseFirst(Long playerId, boolean goesFirst) {
        return new GameAction(ActionType.CHOOSE_FIRST_PLAYER, playerId, null, null, null,
            Map.of("goesFirst", goesFirst));
    }

    private GameContext context(int seed, Long coinFlipWinnerId) {
        PlayerBoard p1 = PlayerBoard.builder()
            .userId(P1)
            .active(pokemon("p1-active"))
            .hand(new ArrayList<>())
            .prizes(new ArrayList<>())
            .prizesCount(0)
            .deck(new ArrayList<>(List.of("p1-draw")))
            .bench(new ArrayList<>())
            .discardPile(new ArrayList<>())
            .build();
        PlayerBoard p2 = PlayerBoard.builder()
            .userId(P2)
            .active(pokemon("p2-active"))
            .hand(new ArrayList<>())
            .prizes(new ArrayList<>())
            .prizesCount(0)
            .deck(new ArrayList<>(List.of("p2-draw")))
            .bench(new ArrayList<>())
            .discardPile(new ArrayList<>())
            .build();

        AwaitFirstPlayerChoiceState stateInstance = state();
        GameContext ctx = GameContext.builder()
            .gameId((long) seed)
            .player1Id(P1)
            .player2Id(P2)
            .coinFlipWinnerId(coinFlipWinnerId)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();
        ctx.setCurrentState(stateInstance);
        ctx.setCurrentStateName("AWAIT_FIRST_PLAYER_CHOICE");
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
    void null_extra_map_defaults_to_goes_first_false() {
        // Covers line 31: action.extra() == null → ternary takes the null branch
        // Boolean.TRUE.equals(null) == false → opponent goes first
        GameContext ctx = context(8, P1);

        // extra = null → goesFirst = false → opponent (P2) goes first
        GameAction action = new GameAction(ActionType.CHOOSE_FIRST_PLAYER, P1, null, null, null, null);
        state().handleAction(ctx, action);

        assertThat(ctx.getLastResult().success()).isTrue();
        // goesFirst==false → opponent of coinFlipWinner (P1) → P2 goes first
        assertThat(ctx.getCurrentTurnPlayerId()).isEqualTo(P2);
    }
}
