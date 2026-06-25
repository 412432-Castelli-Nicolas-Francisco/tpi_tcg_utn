package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Random;

import static org.assertj.core.api.Assertions.assertThat;

class BotStrategyRouterTest {

    private static final Long BOT_ID = 2L;
    private static final Long HUMAN_ID = 1L;

    @Test
    void delegates_to_easy_strategy_when_difficulty_is_null() {
        BotStrategyRouter router = router();
        GameContext ctx = context(null);
        List<GameAction> actions = router.getAvailableActions(ctx);
        assertThat(actions).isNotEmpty();
        assertThat(actions).anyMatch(a -> a.type() == ActionType.END_TURN);
    }

    @Test
    void delegates_to_easy_strategy_when_difficulty_is_easy() {
        BotStrategyRouter router = router();
        GameContext ctx = context("EASY");
        List<GameAction> actions = router.getAvailableActions(ctx);
        assertThat(actions).isNotEmpty();
    }

    @Test
    void delegates_to_medium_strategy_when_difficulty_is_medium() {
        BotStrategyRouter router = router();
        GameContext ctx = context("MEDIUM");
        List<GameAction> actions = router.getAvailableActions(ctx);
        assertThat(actions).isNotEmpty();
    }

    @Test
    void delegates_to_hard_strategy_when_difficulty_is_hard() {
        BotStrategyRouter router = router();
        GameContext ctx = context("HARD");
        List<GameAction> actions = router.getAvailableActions(ctx);
        assertThat(actions).isNotEmpty();
    }

    @Test
    void difficulty_matching_is_case_insensitive() {
        BotStrategyRouter router = router();
        GameContext medium = context("medium");
        GameContext hard = context("hard");
        assertThat(router.getAvailableActions(medium)).isNotEmpty();
        assertThat(router.getAvailableActions(hard)).isNotEmpty();
    }

    @Test
    void delegates_to_easy_when_context_is_null() {
        BotStrategyRouter router = router();
        // null context falls back to easy via delegate()
        GameAction action = router.chooseAction(null);
        // easy strategy with null context returns endTurn(null)
        assertThat(action).isNotNull();
        assertThat(action.type()).isEqualTo(ActionType.END_TURN);
    }

    @Test
    void choose_action_with_actions_list_delegates_to_hard_tactical_when_hard() {
        BotStrategyRouter router = router();
        GameContext ctx = context("HARD");
        List<GameAction> actions = List.of(
            new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of())
        );
        GameAction chosen = router.chooseAction(ctx, actions);
        assertThat(chosen).isNotNull();
        assertThat(chosen.type()).isEqualTo(ActionType.END_TURN);
    }

    @Test
    void choose_action_with_actions_list_returns_null_for_easy_non_tactical() {
        BotStrategyRouter router = router();
        GameContext ctx = context("EASY");
        List<GameAction> actions = List.of(
            new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of())
        );
        // Easy doesn't implement BotTacticalStrategy, so returns null
        GameAction chosen = router.chooseAction(ctx, actions);
        assertThat(chosen).isNull();
    }

    @Test
    void choose_action_with_actions_list_returns_null_for_medium_non_tactical() {
        BotStrategyRouter router = router();
        GameContext ctx = context("MEDIUM");
        List<GameAction> actions = List.of(
            new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of())
        );
        GameAction chosen = router.chooseAction(ctx, actions);
        assertThat(chosen).isNull();
    }

    private BotStrategyRouter router() {
        return new BotStrategyRouter(
            new BotEasyStrategy(new Random(1)),
            new BotMediumStrategy(new Random(1)),
            new BotHardStrategy(new Random(1))
        );
    }

    private GameContext context(String difficulty) {
        InPlayPokemon botActive = InPlayPokemon.builder()
            .instanceId("bot-active")
            .cardId("bot-card")
            .name("Bot Pokemon")
            .maxHp(60)
            .currentHp(60)
            .build();
        InPlayPokemon humanActive = InPlayPokemon.builder()
            .instanceId("human-active")
            .cardId("human-card")
            .name("Human Pokemon")
            .maxHp(60)
            .currentHp(60)
            .build();
        return GameContext.builder()
            .gameId(1L)
            .player1Id(HUMAN_ID)
            .player2Id(BOT_ID)
            .currentTurnPlayerId(BOT_ID)
            .matchType("PVE")
            .botDifficulty(difficulty)
            .board(GameBoard.builder()
                .player1Board(PlayerBoard.builder().userId(HUMAN_ID).active(humanActive).build())
                .player2Board(PlayerBoard.builder().userId(BOT_ID).active(botActive).build())
                .build())
            .build();
    }
}
