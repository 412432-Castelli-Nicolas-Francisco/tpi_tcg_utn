package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class StatusEffectManagerTest {

    private static final Long PLAYER_1 = 1L;
    private static final Long PLAYER_2 = 2L;

    @Test
    void apply_poisoned_adds_condition() {
        InPlayPokemon target = pokemon("target");

        manager().applyStatus(target, StatusCondition.POISONED, context(target));

        assertThat(target.getStatusConditions()).contains(StatusCondition.POISONED);
    }

    @Test
    void apply_burned_adds_condition() {
        InPlayPokemon target = pokemon("target");

        manager().applyStatus(target, StatusCondition.BURNED, context(target));

        assertThat(target.getStatusConditions()).contains(StatusCondition.BURNED);
    }

    @Test
    void poisoned_and_burned_coexist() {
        InPlayPokemon target = pokemon("target");
        StatusEffectManager manager = manager();
        GameContext ctx = context(target);

        manager.applyStatus(target, StatusCondition.POISONED, ctx);
        manager.applyStatus(target, StatusCondition.BURNED, ctx);

        assertThat(target.getStatusConditions())
            .contains(StatusCondition.POISONED, StatusCondition.BURNED);
    }

    @Test
    void reapplied_poisoned_accumulates_poison_damage() {
        InPlayPokemon target = pokemon("target");
        StatusEffectManager manager = manager();
        GameContext ctx = context(target);

        manager.applyStatus(target, StatusCondition.POISONED, ctx);
        manager.applyStatus(target, StatusCondition.POISONED, ctx);

        assertThat(target.getPoisonDamage()).isEqualTo(20);
    }

    @Test
    void reapplied_burned_accumulates_burn_damage() {
        InPlayPokemon target = pokemon("target");
        StatusEffectManager manager = manager();
        GameContext ctx = context(target);

        manager.applyStatus(target, StatusCondition.BURNED, ctx);
        manager.applyStatus(target, StatusCondition.BURNED, ctx);

        assertThat(target.getBurnDamage()).isEqualTo(40);
    }

    @Test
    void asleep_replaces_confused() {
        InPlayPokemon target = pokemon("target");
        StatusEffectManager manager = manager();
        GameContext ctx = context(target);

        manager.applyStatus(target, StatusCondition.CONFUSED, ctx);
        manager.applyStatus(target, StatusCondition.ASLEEP, ctx);

        assertThat(target.getStatusConditions())
            .containsExactly(StatusCondition.ASLEEP);
    }

    @Test
    void paralyzed_replaces_asleep() {
        InPlayPokemon target = pokemon("target");
        StatusEffectManager manager = manager();
        GameContext ctx = context(target);

        manager.applyStatus(target, StatusCondition.ASLEEP, ctx);
        manager.applyStatus(target, StatusCondition.PARALYZED, ctx);

        assertThat(target.getStatusConditions())
            .containsExactly(StatusCondition.PARALYZED);
    }

    @Test
    void confused_replaces_paralyzed() {
        InPlayPokemon target = pokemon("target");
        StatusEffectManager manager = manager();
        GameContext ctx = context(target);

        manager.applyStatus(target, StatusCondition.PARALYZED, ctx);
        manager.applyStatus(target, StatusCondition.CONFUSED, ctx);

        assertThat(target.getStatusConditions())
            .containsExactly(StatusCondition.CONFUSED);
    }

    @Test
    void process_between_turns_poisoned_adds_ten_damage() {
        InPlayPokemon active = pokemon("target");
        active.getStatusConditions().add(StatusCondition.POISONED);

        manager().processBetweenTurns(context(active));

        assertThat(active.getDamage()).isEqualTo(10);
        assertThat(active.getCurrentHp()).isEqualTo(90);
    }

    @Test
    void process_between_turns_burned_tails_adds_twenty_damage() {
        InPlayPokemon active = pokemon("target");
        active.getStatusConditions().add(StatusCondition.BURNED);

        manager(CoinResult.TAILS).processBetweenTurns(context(active));

        assertThat(active.getDamage()).isEqualTo(20);
    }

    @Test
    void process_between_turns_burned_heads_adds_no_damage() {
        InPlayPokemon active = pokemon("target");
        active.getStatusConditions().add(StatusCondition.BURNED);

        manager(CoinResult.HEADS).processBetweenTurns(context(active));

        assertThat(active.getDamage()).isZero();
    }

    @Test
    void process_between_turns_asleep_heads_removes_condition() {
        InPlayPokemon active = pokemon("target");
        active.getStatusConditions().add(StatusCondition.ASLEEP);

        manager(CoinResult.HEADS).processBetweenTurns(context(active));

        assertThat(active.getStatusConditions()).doesNotContain(StatusCondition.ASLEEP);
    }

    @Test
    void process_between_turns_asleep_tails_keeps_condition() {
        InPlayPokemon active = pokemon("target");
        active.getStatusConditions().add(StatusCondition.ASLEEP);

        manager(CoinResult.TAILS).processBetweenTurns(context(active));

        assertThat(active.getStatusConditions()).contains(StatusCondition.ASLEEP);
    }

    @Test
    void process_between_turns_paralyzed_same_turn_removes_condition() {
        InPlayPokemon active = pokemon("target");
        GameContext ctx = context(active);
        ctx.setTurnNumber(4);
        StatusEffectManager manager = manager();
        manager.applyStatus(active, StatusCondition.PARALYZED, ctx);

        manager.processBetweenTurns(ctx);

        assertThat(active.getStatusConditions()).doesNotContain(StatusCondition.PARALYZED);
        assertThat(ctx.getParalyzedOnTurn()).doesNotContainKey(active.getInstanceId());
    }

    @Test
    void process_between_turns_condition_damage_knocks_out_active_and_takes_prize() {
        InPlayPokemon active = pokemon("target");
        active.setDamage(90);
        active.setCurrentHp(10);
        active.getStatusConditions().add(StatusCondition.POISONED);
        GameContext ctx = context(active);
        PlayerBoard prizeTaker = ctx.getPlayerBoard(PLAYER_2);
        prizeTaker.setPrizes(new ArrayList<>(List.of("prize-1")));
        prizeTaker.setPrizesCount(1);

        manager().processBetweenTurns(ctx);

        assertThat(ctx.getPlayerBoard(PLAYER_1).getActive()).isNull();
        assertThat(ctx.getPlayerBoard(PLAYER_1).getDiscardPile()).contains("target-card");
        assertThat(prizeTaker.getHand()).contains("prize-1");
        assertThat(prizeTaker.getPrizesCount()).isZero();
        assertThat(ctx.isFinished()).isTrue();
        assertThat(ctx.getWinnerId()).isEqualTo(PLAYER_2);
    }

    @Test
    void process_between_turns_condition_ko_with_bench_waits_for_replacement() {
        InPlayPokemon active = pokemon("target");
        active.setDamage(90);
        active.setCurrentHp(10);
        active.getStatusConditions().add(StatusCondition.POISONED);
        GameContext ctx = context(active);
        ctx.getPlayerBoard(PLAYER_1).getBench().add(pokemon("bench"));
        PlayerBoard prizeTaker = ctx.getPlayerBoard(PLAYER_2);
        prizeTaker.setPrizes(new ArrayList<>(List.of("prize-1", "prize-2")));
        prizeTaker.setPrizesCount(2);

        manager().processBetweenTurns(ctx);

        assertThat(ctx.isFinished()).isFalse();
        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getAwaitingReplacementPlayerId()).isEqualTo(PLAYER_1);
        assertThat(ctx.getPlayerBoard(PLAYER_1).getActive()).isNull();
        assertThat(prizeTaker.getPrizesCount()).isEqualTo(1);
    }

    @Test
    void before_apply_status_handler_can_block_condition() {
        InPlayPokemon active = pokemon("target");
        StatusEffectManager manager = new StatusEffectManager(
            new DeterministicRandomizer(),
            new CardHandlerRegistry(List.of(blockingHandler()))
        );

        manager.applyStatus(active, StatusCondition.POISONED, context(active));

        assertThat(active.getStatusConditions()).doesNotContain(StatusCondition.POISONED);
    }

    @Test
    void processBetweenTurns_null_context_does_not_throw() {
        manager().processBetweenTurns(null);
    }

    @Test
    void applyStatus_null_ctx_does_not_enqueue_event() {
        InPlayPokemon target = pokemon("t");
        manager().applyStatus(target, StatusCondition.POISONED, null);
        assertThat(target.getStatusConditions()).contains(StatusCondition.POISONED);
    }

    @Test
    void applyStatus_paralyzed_with_null_ctx_does_not_throw() {
        InPlayPokemon target = pokemon("t");
        manager().applyStatus(target, StatusCondition.PARALYZED, null);
        assertThat(target.getStatusConditions()).contains(StatusCondition.PARALYZED);
    }

    @Test
    void applyStatus_with_null_ctx_skips_handler_invocation_and_applies_status() {
        // ctx == null → handler loop is skipped, status is applied directly (not blocked)
        InPlayPokemon target = pokemon("t");
        StatusEffectManager mgr = new StatusEffectManager(
            new DeterministicRandomizer(),
            new CardHandlerRegistry(List.of(blockingHandler()))
        );
        mgr.applyStatus(target, StatusCondition.POISONED, null);
        // no handler runs → not blocked → status IS applied
        assertThat(target.getStatusConditions()).contains(StatusCondition.POISONED);
    }

    @Test
    void processBetweenTurns_paralyzed_not_current_turn_keeps_condition() {
        InPlayPokemon active = pokemon("p");
        active.getStatusConditions().add(StatusCondition.PARALYZED);
        GameContext ctx = context(active);
        ctx.setTurnNumber(5);
        // paralyzed was applied on turn 3 (not current turn 5) → keep
        ctx.getParalyzedOnTurn().put(active.getInstanceId(), 3);
        manager().processBetweenTurns(ctx);
        assertThat(active.getStatusConditions()).contains(StatusCondition.PARALYZED);
    }

    @Test
    void processBetweenTurns_paralyzed_not_tracked_in_map_keeps_condition() {
        InPlayPokemon active = pokemon("p");
        active.getStatusConditions().add(StatusCondition.PARALYZED);
        GameContext ctx = context(active);
        ctx.setTurnNumber(5);
        // NOT in paralyzedOnTurn map → appliedTurn is null → keeps condition
        manager().processBetweenTurns(ctx);
        assertThat(active.getStatusConditions()).contains(StatusCondition.PARALYZED);
    }

    private StatusEffectManager manager(CoinResult... results) {
        return new StatusEffectManager(
            new DeterministicRandomizer(results),
            new CardHandlerRegistry(List.of())
        );
    }

    private CardHandler blockingHandler() {
        return new CardHandler() {
            @Override
            public String getCardId() {
                return "target-card";
            }

            @Override
            public void onBeforeApplyStatus(
                ar.edu.utn.frc.tup.piii.game.engine.cards.context.ApplyStatusContext statusCtx,
                GameContext ctx
            ) {
                statusCtx.setBlocked(true);
            }
        };
    }

    private GameContext context(InPlayPokemon active) {
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .active(active)
            .deck(new ArrayList<>(List.of("p1-deck")))
            .prizes(new ArrayList<>(List.of("p1-prize")))
            .prizesCount(1)
            .build();
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .active(pokemon("opponent"))
            .deck(new ArrayList<>(List.of("p2-deck")))
            .prizes(new ArrayList<>(List.of("p2-prize")))
            .prizesCount(1)
            .build();
        return GameContext.builder()
            .gameId(10L)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();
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
}
