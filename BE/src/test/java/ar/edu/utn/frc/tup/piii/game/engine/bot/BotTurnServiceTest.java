package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Random;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BotTurnServiceTest {

    private static final Long BOT_ID = 2L;

    @Mock private BotStrategy strategy;
    @Mock private BotActionExecutor executor;

    private final BotDelay noDelay = millis -> {};
    private final Random fixedRandom = new Random(42);

    private BotTurnService createService() {
        return new BotTurnService(strategy, executor, noDelay, fixedRandom);
    }

    private BotTurnService createServiceWithReloader(java.util.function.LongFunction<GameContext> reloader) {
        return new BotTurnService(strategy, executor, noDelay, fixedRandom, reloader);
    }

    // ── null context ────────────────────────────────────────────────────

    @Test
    void executeBotTurn_returnsFailure_whenContextIsNull() {
        BotTurnService service = createService();

        GameActionResult result = service.executeBotTurn(null);

        assertThat(result.success()).isFalse();
        assertThat(result.error()).contains("no context");
    }

    // ── finished context ────────────────────────────────────────────────

    @Test
    void executeBotTurn_returnsFailure_whenGameIsFinished() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
                .currentTurnPlayerId(BOT_ID).finished(true).build();

        GameActionResult result = service.executeBotTurn(context);

        assertThat(result.success()).isFalse();
    }

    // ── no available actions ────────────────────────────────────────────

    @Test
    void executeBotTurn_returnsFailure_whenNoActionsAvailable() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
                .currentTurnPlayerId(BOT_ID).finished(false).build();
        when(strategy.getAvailableActions(context)).thenReturn(List.of());

        GameActionResult result = service.executeBotTurn(context);

        assertThat(result.success()).isFalse();
        assertThat(result.error()).contains("no valid action");
    }

    // ── simple END_TURN ─────────────────────────────────────────────────

    @Test
    void executeBotTurn_executesEndTurnAndReturns() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
                .currentTurnPlayerId(BOT_ID).finished(false).build();

        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context)).thenReturn(List.of(endTurn));

        GameActionResult expected = GameActionResult.success(List.of());
        when(executor.execute(context, endTurn)).thenReturn(expected);

        GameActionResult result = service.executeBotTurn(context);

        assertThat(result.success()).isTrue();
        verify(executor).execute(context, endTurn);
    }

    // ── energy + attack + end turn sequence ──────────────────────────────

    @Test
    void executeBotTurn_playsMultipleActionsBeforeEndTurn() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
                .currentTurnPlayerId(BOT_ID).finished(false).build();

        GameAction energy = new GameAction(ActionType.ATTACH_ENERGY, BOT_ID, "e1", "poke1", null, null);
        GameAction attack = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "Tackle", null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);

        // First call: energy + attack + end turn; after energy, only attack + end; after attack, end
        when(strategy.getAvailableActions(context))
                .thenReturn(List.of(energy, attack, endTurn))
                .thenReturn(List.of(attack, endTurn))
                .thenReturn(List.of(endTurn));

        when(executor.execute(context, energy)).thenReturn(GameActionResult.success(List.of()));
        when(executor.execute(context, attack)).thenReturn(GameActionResult.success(List.of()));
        when(executor.execute(context, endTurn)).thenReturn(GameActionResult.success(List.of()));

        GameActionResult result = service.executeBotTurn(context);

        assertThat(result.success()).isTrue();
        verify(executor).execute(context, energy);
        verify(executor).execute(context, attack);
        verify(executor).execute(context, endTurn);
    }

    // ── failed action stops the loop ────────────────────────────────────

    @Test
    void executeBotTurn_stopsOnFailedAction() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
                .currentTurnPlayerId(BOT_ID).finished(false).build();

        GameAction energy = new GameAction(ActionType.ATTACH_ENERGY, BOT_ID, "e1", "poke1", null, null);
        when(strategy.getAvailableActions(context)).thenReturn(List.of(energy));

        GameActionResult failure = GameActionResult.failure("energy not available");
        when(executor.execute(context, energy)).thenReturn(failure);

        GameActionResult result = service.executeBotTurn(context);

        assertThat(result.success()).isFalse();
        assertThat(result.error()).contains("energy not available");
    }

    @Test
    void executeBotTurn_stopsWhenExecutorReturnsNull() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
                .currentTurnPlayerId(BOT_ID).finished(false).build();

        GameAction action = new GameAction(ActionType.ATTACH_ENERGY, BOT_ID, "e1", "poke1", null, null);
        when(strategy.getAvailableActions(context)).thenReturn(List.of(action));
        when(executor.execute(context, action)).thenReturn(null);

        GameActionResult result = service.executeBotTurn(context);

        assertThat(result.success()).isFalse();
        assertThat(result.error()).contains("no result");
    }

    // ── priority: SELECT_BENCH_TARGETS ──────────────────────────────────

    @Test
    void executeBotTurn_prioritizesBenchSelectionOverOtherActions() {
        BotTurnService service = createServiceWithReloader(gameId -> null);
        GameContext context = GameContext.builder()
                .gameId(1L)
                .currentTurnPlayerId(BOT_ID)
                .awaitingBenchSelection(true)
                .awaitingBenchSelectionPlayerId(BOT_ID)
                .finished(false).build();

        GameAction bench = new GameAction(ActionType.SELECT_BENCH_TARGETS, BOT_ID, null, null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context)).thenReturn(List.of(endTurn, bench));
        when(executor.execute(context, bench)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);

        verify(executor).execute(context, bench);
    }

    // ── priority: TAKE_PRIZE ────────────────────────────────────────────

    @Test
    void executeBotTurn_prioritizesTakePrize() {
        BotTurnService service = createServiceWithReloader(gameId -> null);
        GameContext context = GameContext.builder()
                .gameId(1L)
                .currentTurnPlayerId(BOT_ID)
                .awaitingPrize(true)
                .awaitingPrizePlayerId(BOT_ID)
                .finished(false).build();

        GameAction prize = new GameAction(ActionType.TAKE_PRIZE, BOT_ID, "prize-card", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context)).thenReturn(List.of(endTurn, prize));
        when(executor.execute(context, prize)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);

        verify(executor).execute(context, prize);
    }

    // ── priority: REPLACE_ACTIVE_AFTER_KO ───────────────────────────────

    @Test
    void executeBotTurn_prioritizesReplacementAfterKo() {
        BotTurnService service = createServiceWithReloader(gameId -> null);
        GameContext context = GameContext.builder()
                .gameId(1L)
                .currentTurnPlayerId(BOT_ID)
                .awaitingReplacement(true)
                .awaitingReplacementPlayerId(BOT_ID)
                .finished(false).build();

        GameAction replace = new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, BOT_ID, "bench-1", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context)).thenReturn(List.of(endTurn, replace));
        when(executor.execute(context, replace)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);

        verify(executor).execute(context, replace);
    }

    // ── priority: PLAY_BASIC_POKEMON before ATTACH_ENERGY ───────────────

    @Test
    void executeBotTurn_playsBasicBeforeEnergy() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
                .currentTurnPlayerId(BOT_ID).finished(false).build();

        GameAction basic = new GameAction(ActionType.PLAY_BASIC_POKEMON, BOT_ID, "basic-1", null, null, null);
        GameAction energy = new GameAction(ActionType.ATTACH_ENERGY, BOT_ID, "e1", "poke1", null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);

        when(strategy.getAvailableActions(context))
                .thenReturn(List.of(energy, basic, endTurn))
                .thenReturn(List.of(energy, endTurn))
                .thenReturn(List.of(endTurn));

        when(executor.execute(context, basic)).thenReturn(GameActionResult.success(List.of()));
        when(executor.execute(context, energy)).thenReturn(GameActionResult.success(List.of()));
        when(executor.execute(context, endTurn)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);

        verify(executor).execute(context, basic);
    }

    // ── context reloader ────────────────────────────────────────────────

    @Test
    void executeBotTurn_reloadsContextAfterEachAction() {
        GameContext initial = GameContext.builder()
                .gameId(1L).currentTurnPlayerId(BOT_ID).finished(false).build();
        GameContext reloaded = GameContext.builder()
                .gameId(1L).currentTurnPlayerId(BOT_ID).finished(false).build();

        BotTurnService service = createServiceWithReloader(gameId -> reloaded);

        GameAction energy = new GameAction(ActionType.ATTACH_ENERGY, BOT_ID, "e1", "poke1", null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);

        when(strategy.getAvailableActions(initial)).thenReturn(List.of(energy, endTurn));
        when(strategy.getAvailableActions(reloaded)).thenReturn(List.of(endTurn));
        when(executor.execute(initial, energy)).thenReturn(GameActionResult.success(List.of()));
        when(executor.execute(reloaded, endTurn)).thenReturn(GameActionResult.success(List.of()));

        GameActionResult result = service.executeBotTurn(initial);

        assertThat(result.success()).isTrue();
        verify(executor).execute(reloaded, endTurn);
    }

    @Test
    void executeBotTurn_stopsWhenReloaderReturnsNull() {
        GameContext initial = GameContext.builder()
                .gameId(1L).currentTurnPlayerId(BOT_ID).finished(false).build();

        BotTurnService service = createServiceWithReloader(gameId -> null);

        GameAction energy = new GameAction(ActionType.ATTACH_ENERGY, BOT_ID, "e1", "poke1", null, null);
        when(strategy.getAvailableActions(initial)).thenReturn(List.of(energy));
        GameActionResult success = GameActionResult.success(List.of());
        when(executor.execute(initial, energy)).thenReturn(success);

        GameActionResult result = service.executeBotTurn(initial);

        assertThat(result.success()).isTrue();
        verify(executor, times(1)).execute(any(), any());
    }

    // ── shouldContinue stops when turn passes to opponent ────────────────

    @Test
    void executeBotTurn_stopsWhenTurnPassesToOpponent() {
        GameContext initial = GameContext.builder()
                .gameId(1L).currentTurnPlayerId(BOT_ID).finished(false).build();

        // After the action, the turn passes to the opponent
        GameContext afterAction = GameContext.builder()
                .gameId(1L).currentTurnPlayerId(1L).finished(false).build();

        BotTurnService service = createServiceWithReloader(gameId -> afterAction);

        GameAction energy = new GameAction(ActionType.ATTACH_ENERGY, BOT_ID, "e1", "poke1", null, null);
        when(strategy.getAvailableActions(initial)).thenReturn(List.of(energy));
        when(executor.execute(initial, energy)).thenReturn(GameActionResult.success(List.of()));

        GameActionResult result = service.executeBotTurn(initial);

        assertThat(result.success()).isTrue();
        // Should only execute once since turn passed
        verify(executor, times(1)).execute(any(), any());
    }

    // ── awaitingSwitchSelection sets actingPlayerId ──────────────────────

    @Test
    void executeBotTurn_usesAwaitingSwitchPlayerId_whenAwaitingSwitch() {
        BotTurnService service = createServiceWithReloader(gameId -> null);
        GameContext context = GameContext.builder()
                .gameId(1L)
                .currentTurnPlayerId(1L)  // opponent's turn
                .awaitingSwitchSelection(true)
                .awaitingSwitchPlayerId(BOT_ID)
                .finished(false).build();

        GameAction switchAction = new GameAction(ActionType.SELECT_SWITCH_TARGET, BOT_ID, "bench-1", null, null, null);
        when(strategy.getAvailableActions(context)).thenReturn(List.of(switchAction));
        when(executor.execute(context, switchAction)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);

        verify(executor).execute(context, switchAction);
    }

    // ── awaitingAttachSelection sets actingPlayerId ──────────────────────

    @Test
    void executeBotTurn_usesAwaitingAttachPlayerId_whenAwaitingAttach() {
        BotTurnService service = createServiceWithReloader(gameId -> null);
        GameContext context = GameContext.builder()
                .gameId(1L)
                .currentTurnPlayerId(BOT_ID)
                .awaitingAttachSelection(true)
                .awaitingAttachSelectionPlayerId(BOT_ID)
                .finished(false).build();

        GameAction attach = new GameAction(ActionType.SELECT_ATTACH_TARGETS, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context)).thenReturn(List.of(attach));
        when(executor.execute(context, attach)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);

        verify(executor).execute(context, attach);
    }

    // ── awaitingEnergyMoveSelection sets actingPlayerId ──────────────────

    @Test
    void executeBotTurn_usesAwaitingEnergyMovePlayerId_whenAwaitingEnergyMove() {
        BotTurnService service = createServiceWithReloader(gameId -> null);
        GameContext context = GameContext.builder()
                .gameId(1L)
                .currentTurnPlayerId(BOT_ID)
                .awaitingEnergyMoveSelection(true)
                .awaitingEnergyMovePlayerId(BOT_ID)
                .finished(false).build();

        GameAction energyMove = new GameAction(ActionType.SELECT_ENERGY_MOVE, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context)).thenReturn(List.of(energyMove));
        when(executor.execute(context, energyMove)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);

        verify(executor).execute(context, energyMove);
    }

    // ── delay is called ─────────────────────────────────────────────────

    @Test
    void executeBotTurn_callsDelayBeforeEachAction() {
        BotDelay mockDelay = org.mockito.Mockito.mock(BotDelay.class);
        BotTurnService service = new BotTurnService(strategy, executor, mockDelay, fixedRandom);

        GameContext context = GameContext.builder()
                .currentTurnPlayerId(BOT_ID).finished(false).build();

        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context)).thenReturn(List.of(endTurn));
        when(executor.execute(context, endTurn)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);

        verify(mockDelay).delay(anyLong());
    }

    // ── deckSearch selection path ──────────────────────────────────────────

    @Test
    void executeBotTurn_prioritizesDeckSearchSelection() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
            .currentTurnPlayerId(BOT_ID).finished(false)
            .awaitingDeckSearchSelection(true).awaitingDeckSearchPlayerId(BOT_ID).build();

        GameAction deckSearch = new GameAction(ActionType.SELECT_DECK_SEARCH_TARGET, BOT_ID, "card1", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context))
            .thenReturn(List.of(deckSearch, endTurn))
            .thenReturn(List.of(endTurn));
        when(executor.execute(any(), any())).thenReturn(GameActionResult.success(List.of()));

        GameActionResult result = service.executeBotTurn(context);
        assertThat(result.success()).isTrue();
    }

    // ── selectNextAction: trainer/tool/stadium/attack paths ───────────────

    @Test
    void executeBotTurn_selectsPlayItemWhenNoHigherPriority() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
            .currentTurnPlayerId(BOT_ID).finished(false).build();

        GameAction item = new GameAction(ActionType.PLAY_ITEM, BOT_ID, "potion", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context))
            .thenReturn(List.of(item, endTurn))
            .thenReturn(List.of(endTurn));
        when(executor.execute(context, item)).thenReturn(GameActionResult.success(List.of()));
        when(executor.execute(context, endTurn)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);
        verify(executor).execute(context, item);
    }

    @Test
    void executeBotTurn_selectsPlaySupporterWhenNoHigherPriority() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
            .currentTurnPlayerId(BOT_ID).finished(false).build();

        GameAction supporter = new GameAction(ActionType.PLAY_SUPPORTER, BOT_ID, "syc", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context))
            .thenReturn(List.of(supporter, endTurn))
            .thenReturn(List.of(endTurn));
        when(executor.execute(context, supporter)).thenReturn(GameActionResult.success(List.of()));
        when(executor.execute(context, endTurn)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);
        verify(executor).execute(context, supporter);
    }

    @Test
    void executeBotTurn_selectsPlayToolWhenNoHigherPriority() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
            .currentTurnPlayerId(BOT_ID).finished(false).build();

        GameAction tool = new GameAction(ActionType.PLAY_TOOL, BOT_ID, "band", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context))
            .thenReturn(List.of(tool, endTurn))
            .thenReturn(List.of(endTurn));
        when(executor.execute(context, tool)).thenReturn(GameActionResult.success(List.of()));
        when(executor.execute(context, endTurn)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);
        verify(executor).execute(context, tool);
    }

    @Test
    void executeBotTurn_selectsPlayStadiumWhenNoHigherPriority() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
            .currentTurnPlayerId(BOT_ID).finished(false).build();

        GameAction stadium = new GameAction(ActionType.PLAY_STADIUM, BOT_ID, "sc", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context))
            .thenReturn(List.of(stadium, endTurn))
            .thenReturn(List.of(endTurn));
        when(executor.execute(context, stadium)).thenReturn(GameActionResult.success(List.of()));
        when(executor.execute(context, endTurn)).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);
        verify(executor).execute(context, stadium);
    }

    @Test
    void executeBotTurn_selectsAttackWhenOnlyAttackAndEndTurnAvailable() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
            .currentTurnPlayerId(BOT_ID).finished(false).build();

        GameAction attack = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "Tackle", null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, null);
        when(strategy.getAvailableActions(context))
            .thenReturn(List.of(attack, endTurn))
            .thenReturn(List.of(endTurn));
        when(executor.execute(any(), any())).thenReturn(GameActionResult.success(List.of()));

        service.executeBotTurn(context);
        verify(executor, times(2)).execute(any(), any());
    }

    // ── isBotsTurn: awaitingDeckSearch branch ─────────────────────────────

    @Test
    void executeBotTurn_stopsWhenDeckSearchTurnPassesToOpponent() {
        BotTurnService service = createService();
        GameContext context = GameContext.builder()
            .currentTurnPlayerId(BOT_ID).finished(false)
            .awaitingDeckSearchSelection(true).awaitingDeckSearchPlayerId(1L) // opponent's deck search
            .build();

        when(strategy.getAvailableActions(context)).thenReturn(List.of());

        GameActionResult result = service.executeBotTurn(context);
        assertThat(result.success()).isFalse();
    }
}
