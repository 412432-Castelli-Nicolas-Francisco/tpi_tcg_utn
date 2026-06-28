package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BenchDamageHandlerTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    @Mock
    private AttackEffectRepositoryPort effectRepository;

    @Mock
    private DamageCalculator damageCalculator;

    private BenchDamageHandler handler() {
        return new BenchDamageHandler(effectRepository, damageCalculator);
    }

    @Test
    void no_bench_damage_effect_proceeds_to_next_handler() {
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.empty());

        AttackRequest req = request(ctx(pkmn("a"), pkmn("d")), pkmn("a"), pkmn("d"));
        // Should not throw; proceeds (next handler is null so result is untouched)
        handler().handle(req);
    }

    @Test
    void bench_damage_all_hits_all_bench_when_count_null() {
        AttackEffect effect = effectWithParams("{\"amount\":20}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));

        InPlayPokemon bench1 = pkmn("b1");
        InPlayPokemon bench2 = pkmn("b2");
        GameContext ctx = ctxWithBench(pkmn("atk"), pkmn("def"), List.of(bench1, bench2));
        AttackRequest req = request(ctx, pkmn("atk"), pkmn("def"));
        handler().handle(req);

        assertThat(bench1.getCurrentHp()).isEqualTo(80);
        assertThat(bench2.getCurrentHp()).isEqualTo(80);
    }

    @Test
    void bench_damage_zero_amount_is_noop() {
        AttackEffect effect = effectWithParams("{\"amount\":0}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));

        InPlayPokemon bench1 = pkmn("b1");
        GameContext ctx = ctxWithBench(pkmn("atk"), pkmn("def"), List.of(bench1));
        AttackRequest req = request(ctx, pkmn("atk"), pkmn("def"));
        handler().handle(req);

        assertThat(bench1.getCurrentHp()).isEqualTo(100);
    }

    @Test
    void bench_damage_empty_bench_is_noop() {
        AttackEffect effect = effectWithParams("{\"amount\":30}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));

        GameContext ctx = ctxWithBench(pkmn("atk"), pkmn("def"), List.of());
        AttackRequest req = request(ctx, pkmn("atk"), pkmn("def"));
        handler().handle(req);
        // no throw, no bench hit
    }

    @Test
    void bench_damage_count_hits_exactly_count_pokemon_when_bench_larger() {
        AttackEffect effect = effectWithParams("{\"amount\":10,\"count\":1}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));

        InPlayPokemon bench1 = pkmn("b1");
        InPlayPokemon bench2 = pkmn("b2");
        GameContext ctx = ctxWithBench(pkmn("atk"), pkmn("def"), List.of(bench1, bench2));
        AttackRequest req = request(ctx, pkmn("atk"), pkmn("def"));
        // count=1, bench has 2 → pause for selection
        handler().handle(req);

        assertThat(ctx.isAwaitingBenchSelection()).isTrue();
    }

    @Test
    void bench_damage_count_hits_all_when_bench_size_equals_count() {
        AttackEffect effect = effectWithParams("{\"amount\":10,\"count\":2}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));

        InPlayPokemon bench1 = pkmn("b1");
        InPlayPokemon bench2 = pkmn("b2");
        GameContext ctx = ctxWithBench(pkmn("atk"), pkmn("def"), List.of(bench1, bench2));
        AttackRequest req = request(ctx, pkmn("atk"), pkmn("def"));
        handler().handle(req);

        // bench.size() == count → hits all, no pause
        assertThat(bench1.getCurrentHp()).isEqualTo(90);
        assertThat(bench2.getCurrentHp()).isEqualTo(90);
        assertThat(ctx.isAwaitingBenchSelection()).isFalse();
    }

    @Test
    void bench_damage_random_picks_subset() {
        AttackEffect effect = effectWithParams("{\"amount\":10,\"count\":1,\"random\":true}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));

        InPlayPokemon bench1 = pkmn("b1");
        InPlayPokemon bench2 = pkmn("b2");
        InPlayPokemon bench3 = pkmn("b3");
        GameContext ctx = ctxWithBench(pkmn("atk"), pkmn("def"), List.of(bench1, bench2, bench3));
        AttackRequest req = request(ctx, pkmn("atk"), pkmn("def"));
        handler().handle(req);

        // exactly 1 bench hit (random=true, count=1)
        int hits = (bench1.getCurrentHp() < 100 ? 1 : 0)
            + (bench2.getCurrentHp() < 100 ? 1 : 0)
            + (bench3.getCurrentHp() < 100 ? 1 : 0);
        assertThat(hits).isEqualTo(1);
        assertThat(ctx.isAwaitingBenchSelection()).isFalse();
    }

    @Test
    void bench_damage_null_params_amount_defaults_to_zero_noop() {
        AttackEffect effect = new AttackEffect();
        effect.setParams(null);
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));

        InPlayPokemon bench1 = pkmn("b1");
        GameContext ctx = ctxWithBench(pkmn("atk"), pkmn("def"), List.of(bench1));
        handler().handle(request(ctx, pkmn("atk"), pkmn("def")));

        assertThat(bench1.getCurrentHp()).isEqualTo(100);
    }

    @Test
    void null_context_in_request_returns_without_error() {
        AttackEffect effect = effectWithParams("{\"amount\":20}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));

        AttackRequest req = AttackRequest.builder()
            .context(null).attackerPlayerId(P1)
            .attacker(pkmn("a")).defender(pkmn("d"))
            .attackerCardId("xy1-test")
            .attack(AttackDefinition.builder().name("Smash").baseDamage(50).damageType(DamageType.FIXED).build())
            .build();
        // should not throw
        handler().handle(req);
    }

    @Test
    void null_attacker_player_id_returns_without_error() {
        AttackEffect effect = effectWithParams("{\"amount\":20}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));

        InPlayPokemon bench1 = pkmn("b1");
        GameContext ctx = ctxWithBench(pkmn("atk"), pkmn("def"), List.of(bench1));
        AttackRequest req = AttackRequest.builder()
            .context(ctx).attackerPlayerId(null)
            .attacker(pkmn("a")).defender(pkmn("d"))
            .attackerCardId("xy1-test")
            .attack(AttackDefinition.builder().name("Smash").baseDamage(50).damageType(DamageType.FIXED).build())
            .build();
        handler().handle(req);
        // bench should not be hit
        assertThat(bench1.getCurrentHp()).isEqualTo(100);
    }

    @Test
    void apply_wr_via_applyWeaknessResistance_field_calls_damage_calculator() {
        AttackEffect effect = effectWithParams("{\"amount\":20,\"applyWeaknessResistance\":true}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));
        when(damageCalculator.calculate(any())).thenReturn(40);

        InPlayPokemon bench1 = pkmn("b1");
        GameContext ctx = ctxWithBench(pkmn("atk"), pkmn("def"), List.of(bench1));
        AttackRequest req = request(ctx, pkmn("atk"), pkmn("def"));
        handler().handle(req);

        // damageCalculator was called and applied modified damage
        assertThat(bench1.getCurrentHp()).isEqualTo(60); // 100 - 40
    }

    @Test
    void apply_wr_via_applyWR_alias_field_calls_damage_calculator() {
        AttackEffect effect = effectWithParams("{\"amount\":20,\"applyWR\":true}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));
        when(damageCalculator.calculate(any())).thenReturn(30);

        InPlayPokemon bench1 = pkmn("b1");
        GameContext ctx = ctxWithBench(pkmn("atk"), pkmn("def"), List.of(bench1));
        AttackRequest req = request(ctx, pkmn("atk"), pkmn("def"));
        handler().handle(req);

        assertThat(bench1.getCurrentHp()).isEqualTo(70); // 100 - 30
    }

    @Test
    void null_randomizer_still_picks_first_n_bench_pokemon() {
        AttackEffect effect = effectWithParams("{\"amount\":10,\"count\":1,\"random\":true}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));

        InPlayPokemon bench1 = pkmn("b1");
        InPlayPokemon bench2 = pkmn("b2");
        // Build context without randomizer (null)
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("def"))
            .bench(new ArrayList<>(List.of(bench1, bench2))).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard.builder()
                .player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(null).build();

        AttackRequest req = request(ctx, pkmn("atk"), pkmn("def"));
        handler().handle(req);

        int hits = (bench1.getCurrentHp() < 100 ? 1 : 0) + (bench2.getCurrentHp() < 100 ? 1 : 0);
        assertThat(hits).isEqualTo(1);
    }

    @Test
    void json_null_count_is_treated_as_hit_all() {
        AttackEffect effect = effectWithParams("{\"amount\":10,\"count\":null}");
        when(effectRepository.findByCardIdAndAttackNameAndEffectType(anyString(), anyString(), anyString()))
            .thenReturn(Optional.of(effect));

        InPlayPokemon bench1 = pkmn("b1");
        InPlayPokemon bench2 = pkmn("b2");
        GameContext ctx = ctxWithBench(pkmn("atk"), pkmn("def"), List.of(bench1, bench2));
        AttackRequest req = request(ctx, pkmn("atk"), pkmn("def"));
        handler().handle(req);

        // null count means "hit all" — both bench pokemon take damage
        assertThat(bench1.getCurrentHp()).isEqualTo(90);
        assertThat(bench2.getCurrentHp()).isEqualTo(90);
    }

    // ── helpers ───────────────────────────────────────────────────────────────

    private AttackEffect effectWithParams(String json) {
        try {
            AttackEffect e = new AttackEffect();
            e.setParams(new ObjectMapper().readTree(json));
            return e;
        } catch (Exception ex) {
            throw new RuntimeException(ex);
        }
    }

    private InPlayPokemon pkmn(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id + "-card").name(id)
            .maxHp(100).currentHp(100).attachedEnergies(new ArrayList<>()).build();
    }

    private GameContext ctx(InPlayPokemon p1Active, InPlayPokemon p2Active) {
        return ctxWithBench(p1Active, p2Active, List.of());
    }

    private GameContext ctxWithBench(InPlayPokemon p1Active, InPlayPokemon p2Active, List<InPlayPokemon> p2Bench) {
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(p1Active).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(p2Active)
            .bench(new ArrayList<>(p2Bench)).build();
        return GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();
    }

    private AttackRequest request(GameContext ctx, InPlayPokemon attacker, InPlayPokemon defender) {
        return AttackRequest.builder()
            .context(ctx).attackerPlayerId(P1)
            .attacker(attacker).defender(defender)
            .attackerCardId("xy1-test")
            .attack(AttackDefinition.builder().name("Smash").baseDamage(50).damageType(DamageType.FIXED).build())
            .build();
    }
}
