package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class SwitchSelfWithBenchStrategyTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void attacker_with_bench_force_opponent_with_bench_enqueues_two_emits_attacker_prompt_only() {
        InPlayPokemon p1Active = pkmn("blastoise");
        InPlayPokemon p1Bench = pkmn("squirtle");
        InPlayPokemon p2Active = pkmn("defender");
        InPlayPokemon p2Bench = pkmn("defender-bench");

        GameContext ctx = ctxWith(p1Active, p1Bench, p2Active, p2Bench);
        EffectContext ec = context(ctx, p1Active, p2Active, true);

        new SwitchSelfWithBenchStrategy().apply(ec);

        assertThat(ctx.getPendingSwitches()).hasSize(2);
        assertThat(ctx.getPendingSwitches().peek().getPlayerId()).isEqualTo(P1);
        assertThat(ctx.isAwaitingSwitchSelection()).isTrue();
        assertThat(ctx.getAwaitingSwitchPlayerId()).isEqualTo(P1);
        // Exactly one SWITCH_REQUESTED for the attacker — defender's is deferred.
        long prompts = ctx.getPendingEvents().stream()
            .filter(e -> "SWITCH_REQUESTED".equals(e.getEventType())).count();
        assertThat(prompts).isEqualTo(1L);
    }

    @Test
    void attacker_without_bench_only_force_opponent_with_bench_enqueues_one() {
        InPlayPokemon p1Active = pkmn("blastoise");
        InPlayPokemon p2Active = pkmn("defender");
        InPlayPokemon p2Bench = pkmn("defender-bench");
        GameContext ctx = ctxWith(p1Active, null, p2Active, p2Bench);
        EffectContext ec = context(ctx, p1Active, p2Active, true);

        new SwitchSelfWithBenchStrategy().apply(ec);

        assertThat(ctx.getPendingSwitches()).hasSize(1);
        assertThat(ctx.getPendingSwitches().peek().getPlayerId()).isEqualTo(P2);
        assertThat(ctx.getAwaitingSwitchPlayerId()).isEqualTo(P2);
    }

    @Test
    void neither_has_bench_no_op() {
        InPlayPokemon p1Active = pkmn("blastoise");
        InPlayPokemon p2Active = pkmn("defender");
        GameContext ctx = ctxWith(p1Active, null, p2Active, null);
        EffectContext ec = context(ctx, p1Active, p2Active, true);

        new SwitchSelfWithBenchStrategy().apply(ec);

        assertThat(ctx.getPendingSwitches()).isEmpty();
        assertThat(ctx.isAwaitingSwitchSelection()).isFalse();
        assertThat(ctx.getPendingEvents()).isEmpty();
    }

    @Test
    void force_opponent_false_only_enqueues_attacker() {
        InPlayPokemon p1Active = pkmn("blastoise");
        InPlayPokemon p1Bench = pkmn("squirtle");
        InPlayPokemon p2Active = pkmn("defender");
        InPlayPokemon p2Bench = pkmn("defender-bench");
        GameContext ctx = ctxWith(p1Active, p1Bench, p2Active, p2Bench);
        EffectContext ec = context(ctx, p1Active, p2Active, false);

        new SwitchSelfWithBenchStrategy().apply(ec);

        assertThat(ctx.getPendingSwitches()).hasSize(1);
        assertThat(ctx.getPendingSwitches().peek().getPlayerId()).isEqualTo(P1);
    }

    @Test
    void attacker_knocked_out_skipped_defender_still_queued() {
        // Attacker board has no Active (simulating KO by recoil between damage and effect)
        InPlayPokemon p2Active = pkmn("defender");
        InPlayPokemon p2Bench = pkmn("defender-bench");
        GameContext ctx = ctxWith(null, pkmn("dead-bench"), p2Active, p2Bench);
        // Note: attacker board active=null
        EffectContext ec = context(ctx, pkmn("ghost-attacker"), p2Active, true);

        new SwitchSelfWithBenchStrategy().apply(ec);

        // Attacker leg skipped (active null), defender leg queued.
        assertThat(ctx.getPendingSwitches()).hasSize(1);
        assertThat(ctx.getPendingSwitches().peek().getPlayerId()).isEqualTo(P2);
    }

    private GameContext ctxWith(InPlayPokemon p1Active, InPlayPokemon p1Bench,
                                InPlayPokemon p2Active, InPlayPokemon p2Bench) {
        PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(p1Active).build();
        if (p1Bench != null) b1.getBench().add(p1Bench);
        PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(p2Active).build();
        if (p2Bench != null) b2.getBench().add(p2Bench);
        return GameContext.builder()
            .gameId(99L)
            .player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(b1).player2Board(b2).build())
            .build();
    }

    private EffectContext context(GameContext ctx, InPlayPokemon attacker, InPlayPokemon defender, boolean forceOpponent) {
        ObjectNode params = mapper.createObjectNode().put("forceOpponentSwitch", forceOpponent);
        AttackRequest req = AttackRequest.builder()
            .context(ctx)
            .attackerPlayerId(P1)
            .attacker(attacker)
            .defender(defender)
            .attackerCardId("xy1-29")
            .attack(AttackDefinition.builder().name("Rapid Spin").build())
            .build();
        return new EffectContext(req, params, null, null);
    }

    @Test
    void apply_with_null_game_context_does_not_throw() {
        // ctx.game() == null → early return
        ObjectNode params = mapper.createObjectNode().put("forceOpponentSwitch", false);
        AttackRequest req = AttackRequest.builder()
            .context(null).attackerPlayerId(P1).attacker(pkmn("a")).defender(pkmn("d"))
            .attackerCardId("xy1-29")
            .attack(AttackDefinition.builder().name("Rapid Spin").build()).build();
        EffectContext ec = new EffectContext(req, params, null, null);
        new SwitchSelfWithBenchStrategy().apply(ec); // should not throw
    }

    @Test
    void skip_self_true_with_attacker_bench_only_defender_queued() {
        InPlayPokemon attacker = pkmn("attacker");
        InPlayPokemon atkBench = pkmn("atk-bench");
        InPlayPokemon defender = pkmn("defender");
        InPlayPokemon defBench = pkmn("def-bench");

        GameContext game = ctxWith(attacker, atkBench, defender, defBench);
        ObjectNode params = mapper.createObjectNode()
            .put("forceOpponentSwitch", true)
            .put("skipSelf", true);
        AttackRequest req = AttackRequest.builder()
            .context(game).attackerPlayerId(P1).attacker(attacker).defender(defender)
            .attackerCardId("xy1-29")
            .attack(AttackDefinition.builder().name("Rapid Spin").build()).build();
        EffectContext ec = new EffectContext(req, params, null, null);
        new SwitchSelfWithBenchStrategy().apply(ec);

        // skipSelf=true → attacker not queued; defenderCanSwitch=true → defender queued
        assertThat(game.getPendingSwitches()).hasSize(1);
        assertThat(game.getPendingSwitches().peek().getPlayerId()).isEqualTo(P2);
    }

    @Test
    void skip_self_true_and_defender_has_no_bench_is_noop() {
        InPlayPokemon attacker = pkmn("attacker");
        InPlayPokemon defender = pkmn("defender");
        InPlayPokemon bench = pkmn("bench");
        bench.setCurrentHp(0); // KO'd bench

        GameContext game = ctxWith(attacker, null, defender, null);
        ObjectNode params = mapper.createObjectNode()
            .put("forceOpponentSwitch", false)
            .put("skipSelf", true);
        AttackRequest req = AttackRequest.builder()
            .context(game).attackerPlayerId(P1).attacker(attacker).defender(defender)
            .attackerCardId("xy1-29")
            .attack(AttackDefinition.builder().name("Rapid Spin").build()).build();
        EffectContext ec = new EffectContext(req, params, null, null);
        new SwitchSelfWithBenchStrategy().apply(ec);
        assertThat(game.isAwaitingSwitchSelection()).isFalse();
    }

    @Test
    void bench_pokemon_with_zero_hp_not_counted_as_available() {
        InPlayPokemon attacker = pkmn("attacker");
        InPlayPokemon bench = pkmn("bench");
        bench.setCurrentHp(0);
        InPlayPokemon defender = pkmn("defender");

        GameContext game = ctxWith(attacker, null, defender, null);
        EffectContext ec = context(game, attacker, defender, false);
        new SwitchSelfWithBenchStrategy().apply(ec);
        assertThat(game.isAwaitingSwitchSelection()).isFalse();
    }

    private InPlayPokemon pkmn(String name) {
        return InPlayPokemon.builder()
            .instanceId(name + "-iid")
            .cardId(name + "-card")
            .name(name)
            .maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>(List.of()))
            .build();
    }
}
