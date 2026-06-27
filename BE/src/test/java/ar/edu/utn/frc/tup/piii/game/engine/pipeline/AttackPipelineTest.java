package ar.edu.utn.frc.tup.piii.game.engine.pipeline;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.MuscleBandHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.YveltalEvilBallHandler;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.model.WeaknessRule;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.game.engine.state.AttackPhaseState;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AttackPipelineTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;
    private static final String FIRE_ENERGY = "energy-fire";
    private static final ObjectMapper MAPPER = new ObjectMapper();

    @Test
    void asleep_attacker_is_rejected() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attacker.getStatusConditions().add(StatusCondition.ASLEEP);

        assertThatThrownBy(() -> fixture.pipeline.process(fixture.request()))
            .isInstanceOf(GameActionBlockedException.class)
            .hasMessageContaining("Asleep");
    }

    @Test
    void paralyzed_attacker_is_rejected() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attacker.getStatusConditions().add(StatusCondition.PARALYZED);

        assertThatThrownBy(() -> fixture.pipeline.process(fixture.request()))
            .isInstanceOf(GameActionBlockedException.class)
            .hasMessageContaining("Paralyzed");
    }

    @Test
    void first_turn_attack_is_rejected() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.context.setFirstTurnAttackBlocked(true);

        assertThatThrownBy(() -> fixture.pipeline.process(fixture.request()))
            .isInstanceOf(GameActionBlockedException.class)
            .hasMessageContaining("first turn");
    }

    @Test
    void insufficient_energy_is_rejected() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attack.setCost(List.of("Fire"));

        assertThatThrownBy(() -> fixture.pipeline.process(fixture.request()))
            .isInstanceOf(GameActionBlockedException.class)
            .hasMessageContaining("Insufficient energy");
    }

    @Test
    void colorless_cost_accepts_any_basic_energy() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attack.setCost(List.of("Colorless"));
        fixture.attachEnergy(FIRE_ENERGY, "Fire");

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(10);
    }

    @Test
    void colorless_energy_does_not_satisfy_specific_type() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attack.setCost(List.of("Fire"));
        fixture.attacker.getAttachedEnergies().add(EnergyRequirementValidator.DOUBLE_COLORLESS_ENERGY_ID);

        assertThatThrownBy(() -> fixture.pipeline.process(fixture.request()))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void double_colorless_pays_two_colorless_costs() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attack.setCost(List.of("Colorless", "Colorless"));
        fixture.attacker.getAttachedEnergies().add(EnergyRequirementValidator.DOUBLE_COLORLESS_ENERGY_ID);

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(10);
    }

    @Test
    void rainbow_energy_pays_specific_type() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attack.setCost(List.of("Fire"));
        fixture.attacker.getAttachedEnergies().add(EnergyRequirementValidator.RAINBOW_ENERGY_ID);

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(10);
    }

    @Test
    void weakness_and_resistance_are_applied_in_order() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attack.setBaseDamage(30);
        fixture.defender.setWeaknesses(List.of(new WeaknessRule("Fire", 2)));
        fixture.defender.setResistances(List.of(new WeaknessRule("Fire", -20)));

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(40);
    }

    @Test
    void attacker_bonus_is_applied_before_weakness_and_resistance() {
        CardHandler bonusHandler = new CardHandler() {
            @Override public String getCardId() { return "attacker-card"; }
            @Override public void onBeforeWeaknessCalculation(AttackRequest request, GameContext ctx) {
                request.setBonusDamage(10);
            }
        };
        Fixture fixture = fixture(List.of(bonusHandler), new DeterministicRandomizer());
        fixture.attack.setBaseDamage(20);
        fixture.attack.setDamageType(DamageType.PLUS);
        fixture.defender.setWeaknesses(List.of(new WeaknessRule("Fire", 2)));
        fixture.defender.setResistances(List.of(new WeaknessRule("Fire", -20)));

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(40);
    }

    @Test
    void evil_ball_uses_both_active_energy_units_then_tool_and_weakness_once() {
        Fixture fixture = fixture(List.of(
            new YveltalEvilBallHandler("xy1-79"),
            new MuscleBandHandler()
        ), new DeterministicRandomizer());
        fixture.attacker.setCardId("xy1-79");
        fixture.attacker.setAttachedTool("xy1-121");
        fixture.attack.setName("Evil Ball");
        fixture.attack.setBaseDamage(20);
        fixture.attack.setDamageType(DamageType.PLUS);
        fixture.attacker.getAttachedEnergies().add(EnergyRequirementValidator.DOUBLE_COLORLESS_ENERGY_ID);
        fixture.defender.getAttachedEnergies().add(EnergyRequirementValidator.RAINBOW_ENERGY_ID);
        fixture.defender.setWeaknesses(List.of(new WeaknessRule("Fire", 2)));
        fixture.context.getPlayerBoard(P1).getBench().add(pokemon("second-yveltal", "Darkness", 170));
        fixture.context.getPlayerBoard(P1).getBench().get(0).setCardId("xy1-79");

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(200);
    }

    @Test
    void muscle_band_adds_twenty_damage_before_weakness() {
        Fixture fixture = fixture(List.of(new MuscleBandHandler()), new DeterministicRandomizer());
        fixture.attacker.setAttachedTool("xy1-121");
        fixture.attack.setBaseDamage(30);
        fixture.attack.setDamageType(DamageType.FIXED);
        fixture.defender.setWeaknesses(List.of(new WeaknessRule("Fire", 2)));

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(100);
    }

    @Test
    void oblivion_wing_deals_damage_and_requests_darkness_attach_target() {
        ObjectNode params = MAPPER.createObjectNode()
            .put("count", 1)
            .put("energyType", "Darkness");
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer(),
            effect("xy1-78", "Oblivion Wing", "ATTACH_DISCARD_ENERGY", params));
        fixture.attacker.setCardId("xy1-78");
        fixture.attack.setName("Oblivion Wing");
        fixture.attack.setBaseDamage(30);
        InPlayPokemon bench = pokemon("yveltal-bench", "Darkness", 100);
        fixture.context.getPlayerBoard(P1).getBench().add(bench);
        fixture.context.getPlayerBoard(P1).getDiscardPile().add("darkness-discard");
        fixture.context.getEnergyProfileLookup().put("darkness-discard",
            new EnergyProfile(EnergyKind.BASIC, List.of("Darkness"), 1, false, false, 0));

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(30);
        assertThat(fixture.context.isAwaitingAttachSelection()).isTrue();
        assertThat(fixture.context.getPendingDiscardEnergyAttach().getEnergyCardIds())
            .containsExactly("darkness-discard");
        assertThat(fixture.context.getPendingEvents())
            .anyMatch(event -> "ATTACH_ENERGY_TARGETS_REQUESTED".equals(event.getEventType()));
        var reconnectState = ar.edu.utn.frc.tup.piii.game.engine.GameStateDTO.fromContext(fixture.context);
        assertThat(reconnectState.isAwaitingAttachSelection()).isTrue();
        assertThat(reconnectState.getAwaitingAttachSelectionPlayerId()).isEqualTo(P1);
        assertThat(reconnectState.getPendingDiscardEnergyAttach().getSelectionMode()).isEqualTo("FIXED");
        assertThat(reconnectState.getPendingDiscardEnergyAttach().getEnergyType()).isEqualTo("Darkness");
    }

    @Test
    void muscle_band_is_applied_once_when_another_copy_is_in_play() {
        Fixture fixture = fixture(List.of(new MuscleBandHandler()), new DeterministicRandomizer());
        fixture.attacker.setAttachedTool("xy1-121");
        InPlayPokemon benched = pokemon("bench", "Fire", 100);
        benched.setAttachedTool("xy1-121");
        fixture.context.getPlayerBoard(P1).getBench().add(benched);
        fixture.attack.setBaseDamage(20);
        fixture.attack.setDamageType(DamageType.FIXED);

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(40);
    }

    @Test
    void muscle_band_adds_after_times_attack_formula() {
        Fixture fixture = fixture(List.of(new MuscleBandHandler()), new DeterministicRandomizer());
        fixture.attacker.setAttachedTool("xy1-121");
        fixture.attack.setBaseDamage(20);
        fixture.attack.setDamageType(DamageType.TIMES);
        AttackRequest request = fixture.request();
        request.setBonusDamage(3);

        fixture.pipeline.process(request);

        assertThat(fixture.defender.getDamage()).isEqualTo(80);
    }

    @Test
    void ignore_weakness_and_resistance_flags_skip_modifiers() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer(),
            effect("attacker-card", "Hit", "IGNORE_WEAKNESS", emptyParams()),
            effect("attacker-card", "Hit", "IGNORE_RESISTANCE", emptyParams()));
        fixture.attack.setBaseDamage(30);
        fixture.defender.setWeaknesses(List.of(new WeaknessRule("Fire", 2)));
        fixture.defender.setResistances(List.of(new WeaknessRule("Fire", -20)));

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(30);
    }

    @Test
    void defender_effect_reduces_damage_unless_ignored() {
        CardHandler reducer = new CardHandler() {
            @Override public String getCardId() { return "defender-card"; }
            @Override public void onBeforeDamageApplied(AttackRequest request, GameContext ctx) {
                request.setCurrentDamage(request.getCurrentDamage() - 20);
            }
        };
        Fixture fixture = fixture(List.of(reducer), new DeterministicRandomizer());
        fixture.attack.setBaseDamage(50);

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(30);
    }

    @Test
    void ignore_defender_effects_skips_defender_reduction() {
        CardHandler reducer = new CardHandler() {
            @Override public String getCardId() { return "defender-card"; }
            @Override public void onBeforeDamageApplied(AttackRequest request, GameContext ctx) {
                request.setCurrentDamage(request.getCurrentDamage() - 20);
            }
        };
        Fixture fixture = fixture(List.of(reducer), new DeterministicRandomizer(),
            effect("attacker-card", "Hit", "IGNORE_DEFENDER_EFFECTS", emptyParams()));
        fixture.attack.setBaseDamage(50);

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(50);
    }

    @Test
    void direct_damage_counters_skip_weakness_and_resistance() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer(),
            effect("attacker-card", "Hit", "DIRECT_DAMAGE_COUNTERS", params("amount", 30)));
        fixture.attack.setBaseDamage(0);
        fixture.attack.setDamageType(DamageType.NONE);
        fixture.defender.setWeaknesses(List.of(new WeaknessRule("Fire", 2)));

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getDamage()).isEqualTo(30);
    }

    @Test
    void status_effect_is_applied_from_structured_effects() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer(),
            effect("attacker-card", "Hit", "APPLY_POISONED", emptyParams()));
        fixture.attack.setBaseDamage(0);
        fixture.attack.setDamageType(DamageType.NONE);

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.defender.getStatusConditions()).contains(StatusCondition.POISONED);
    }

    @Test
    void bench_damage_applies_to_all_opponent_benched_pokemon() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer(),
            effect("attacker-card", "Hit", "BENCH_DAMAGE", params("amount", 20)));
        fixture.attack.setBaseDamage(0);
        fixture.attack.setDamageType(DamageType.NONE);
        InPlayPokemon bench1 = pokemon("bench-1", "Water", 100);
        InPlayPokemon bench2 = pokemon("bench-2", "Grass", 100);
        fixture.context.getPlayerBoard(P2).getBench().addAll(List.of(bench1, bench2));

        fixture.pipeline.process(fixture.request());

        assertThat(bench1.getDamage()).isEqualTo(20);
        assertThat(bench2.getDamage()).isEqualTo(20);
    }

    @Test
    void bench_damage_with_count_smaller_than_bench_pauses_for_selection() {
        ObjectNode p = MAPPER.createObjectNode().put("amount", 30).put("count", 2);
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer(),
            effect("attacker-card", "Hit", "BENCH_DAMAGE", p));
        fixture.attack.setBaseDamage(0);
        fixture.attack.setDamageType(DamageType.NONE);
        InPlayPokemon b1 = pokemon("b-1", "Water", 100);
        InPlayPokemon b2 = pokemon("b-2", "Grass", 100);
        InPlayPokemon b3 = pokemon("b-3", "Fire", 100);
        fixture.context.getPlayerBoard(P2).getBench().addAll(List.of(b1, b2, b3));

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.context.isAwaitingBenchSelection()).isTrue();
        assertThat(fixture.context.getAwaitingBenchSelectionPlayerId()).isEqualTo(P1);
        assertThat(fixture.context.getPendingBenchDamage().getCount()).isEqualTo(2);
        // No bench damage applied yet — waiting for selection.
        assertThat(b1.getDamage()).isZero();
        assertThat(b2.getDamage()).isZero();
        assertThat(b3.getDamage()).isZero();
        assertThat(fixture.context.getPendingEvents())
            .anyMatch(e -> "BENCH_TARGETS_REQUESTED".equals(e.getEventType()));
    }

    @Test
    void bench_damage_with_random_skips_pause_and_picks_n() {
        ObjectNode p = MAPPER.createObjectNode().put("amount", 20).put("count", 1).put("random", true);
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer(),
            effect("attacker-card", "Hit", "BENCH_DAMAGE", p));
        fixture.attack.setBaseDamage(0);
        fixture.attack.setDamageType(DamageType.NONE);
        InPlayPokemon b1 = pokemon("b-1", "Water", 100);
        InPlayPokemon b2 = pokemon("b-2", "Grass", 100);
        InPlayPokemon b3 = pokemon("b-3", "Fire", 100);
        fixture.context.getPlayerBoard(P2).getBench().addAll(List.of(b1, b2, b3));

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.context.isAwaitingBenchSelection()).isFalse();
        int totalDmg = b1.getDamage() + b2.getDamage() + b3.getDamage();
        assertThat(totalDmg).isEqualTo(20); // exactly one target took 20.
    }

    @Test
    void bench_damage_with_count_geq_bench_hits_all_without_pause() {
        ObjectNode p = MAPPER.createObjectNode().put("amount", 20).put("count", 3);
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer(),
            effect("attacker-card", "Hit", "BENCH_DAMAGE", p));
        fixture.attack.setBaseDamage(0);
        fixture.attack.setDamageType(DamageType.NONE);
        InPlayPokemon b1 = pokemon("b-1", "Water", 100);
        InPlayPokemon b2 = pokemon("b-2", "Grass", 100);
        fixture.context.getPlayerBoard(P2).getBench().addAll(List.of(b1, b2));

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.context.isAwaitingBenchSelection()).isFalse();
        assertThat(b1.getDamage()).isEqualTo(20);
        assertThat(b2.getDamage()).isEqualTo(20);
    }

    @Test
    void knockout_discards_attachments_and_takes_prize_from_attackers_prizes() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attack.setBaseDamage(100);
        fixture.defender.getAttachedEnergies().add(FIRE_ENERGY);
        fixture.defender.setAttachedTool("tool-card");
        // Add a bench so explicit prize flow triggers (no-bench → auto-take path)
        fixture.context.getPlayerBoard(P2).getBench().add(pokemon("p2-bench", "Water", 60));

        fixture.pipeline.process(fixture.request());

        PlayerBoard defenderBoard = fixture.context.getPlayerBoard(P2);
        assertThat(defenderBoard.getActive()).isNull();
        assertThat(defenderBoard.getDiscardPile()).containsExactly(FIRE_ENERGY, "tool-card", "defender-card");
        // Prize is now pending explicit TAKE_PRIZE action — not yet in hand
        assertThat(fixture.context.isAwaitingPrize()).isTrue();
        assertThat(fixture.context.getAwaitingPrizePlayerId()).isEqualTo(P1);
        assertThat(fixture.context.getPendingPrizesCount()).isEqualTo(1);
    }

    @Test
    void ex_knockout_takes_two_prizes() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attack.setBaseDamage(100);
        fixture.defender.setEx(true);
        // Add a bench so explicit prize flow triggers (no-bench → auto-take path)
        fixture.context.getPlayerBoard(P2).getBench().add(pokemon("p2-bench", "Water", 60));

        fixture.pipeline.process(fixture.request());

        // EX KO schedules 2 prizes — game pauses for explicit TAKE_PRIZE
        assertThat(fixture.context.isAwaitingPrize()).isTrue();
        assertThat(fixture.context.getAwaitingPrizePlayerId()).isEqualTo(P1);
        assertThat(fixture.context.getPendingPrizesCount()).isEqualTo(2);
        assertThat(fixture.context.isFinished()).isFalse();
    }

    @Test
    void active_knockout_with_bench_waits_for_prize_before_replacement() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attack.setBaseDamage(100);
        InPlayPokemon bench = pokemon("replacement", "Water", 100);
        fixture.context.getPlayerBoard(P2).getBench().add(bench);

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.context.isAwaitingPrize()).isTrue();
        assertThat(fixture.context.getAwaitingPrizePlayerId()).isEqualTo(P1);
        assertThat(fixture.context.isAwaitingReplacement()).isFalse();
        assertThat(fixture.context.isFinished()).isFalse();
    }

    @Test
    void active_knockout_without_bench_ends_game_after_prize_if_prizes_remain() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.context.getPlayerBoard(P1).setPrizes(new ArrayList<>(List.of("p1-prize-1", "p1-prize-2")));
        fixture.context.getPlayerBoard(P1).setPrizesCount(2);
        fixture.attack.setBaseDamage(100);

        fixture.pipeline.process(fixture.request());

        assertThat(fixture.context.isFinished()).isTrue();
        assertThat(fixture.context.getWinnerId()).isEqualTo(P1);
        assertThat(fixture.context.getEndReason()).isEqualTo("NO_POKEMON");
    }

    @Test
    void confusion_heads_allows_attack_to_continue() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer(CoinResult.HEADS));
        fixture.attacker.getStatusConditions().add(StatusCondition.CONFUSED);
        AttackPhaseState state = new AttackPhaseState(
            declareAttack(),
            fixture.pipeline,
            fixture.registry,
            fixture.statusEffectManager
        );
        fixture.context.setCurrentState(state);

        state.onEnter(fixture.context);

        assertThat(fixture.defender.getDamage()).isEqualTo(10);
    }

    @Test
    void confusion_tails_damages_attacker_and_cancels_attack() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer(CoinResult.TAILS));
        fixture.attacker.getStatusConditions().add(StatusCondition.CONFUSED);
        AttackPhaseState state = new AttackPhaseState(
            declareAttack(),
            fixture.pipeline,
            fixture.registry,
            fixture.statusEffectManager
        );
        fixture.context.setCurrentState(state);

        state.onEnter(fixture.context);

        assertThat(fixture.attacker.getDamage()).isEqualTo(30);
        assertThat(fixture.defender.getDamage()).isZero();
    }

    @Test
    void active_knockout_waits_for_prize_before_replacement_prompt() {
        Fixture fixture = fixture(List.of(), new DeterministicRandomizer());
        fixture.attack.setBaseDamage(100);
        InPlayPokemon replacement = pokemon("replacement", "Water", 100);
        fixture.context.getPlayerBoard(P2).getBench().add(replacement);
        AttackPhaseState state = new AttackPhaseState(
            declareAttack(),
            fixture.pipeline,
            fixture.registry,
            fixture.statusEffectManager
        );
        fixture.context.setCurrentState(state);
        state.onEnter(fixture.context);

        assertThat(fixture.context.isAwaitingReplacement()).isFalse();
        assertThat(fixture.context.isAwaitingPrize()).isTrue();
        assertThat(fixture.context.getCurrentStateName()).isEqualTo("AWAIT_PRIZE");

        fixture.context.getCurrentState().handleAction(fixture.context, new GameAction(
            ActionType.TAKE_PRIZE, P1, null, null, null, null));

        assertThat(fixture.context.isAwaitingPrize()).isFalse();
        assertThat(fixture.context.isAwaitingReplacement()).isTrue();
        assertThat(fixture.context.getAwaitingReplacementPlayerId()).isEqualTo(P2);

        fixture.context.getCurrentState().handleAction(fixture.context, new GameAction(
            ActionType.REPLACE_ACTIVE_AFTER_KO, P2, null, replacement.getInstanceId(), null, null));

        assertThat(fixture.context.isAwaitingReplacement()).isFalse();
        assertThat(fixture.context.getPlayerBoard(P2).getActive().getInstanceId())
            .isEqualTo(replacement.getInstanceId());
    }

    private static Fixture fixture(
        List<CardHandler> handlers,
        DeterministicRandomizer randomizer,
        AttackEffect... effects
    ) {
        CardHandlerRegistry registry = new CardHandlerRegistry(handlers);
        InMemoryAttackEffectRepository repository = new InMemoryAttackEffectRepository(List.of(effects));
        StatusEffectManager statusEffectManager = new StatusEffectManager(randomizer, registry, new VictoryConditionChecker());
        AttackPipeline pipeline = new AttackPipeline(
            new DamageCalculator(registry),
            registry,
            new VictoryConditionChecker(),
            repository,
            randomizer,
            new EnergyRequirementValidator()
        );

        InPlayPokemon attacker = pokemon("attacker", "Fire", 100);
        AttackDefinition attack = attack("Hit", 10, DamageType.FIXED);
        attacker.getAttacks().add(attack);
        InPlayPokemon defender = pokemon("defender", "Grass", 100);

        PlayerBoard player1 = PlayerBoard.builder()
            .userId(P1)
            .active(attacker)
            .hand(new ArrayList<>())
            .deck(new ArrayList<>(List.of("p1-draw")))
            .prizes(new ArrayList<>(List.of("p1-prize-1", "p1-prize-2")))
            .prizesCount(2)
            .build();
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(P2)
            .active(defender)
            .hand(new ArrayList<>())
            .deck(new ArrayList<>(List.of("p2-draw")))
            .prizes(new ArrayList<>(List.of("p2-prize-1", "p2-prize-2")))
            .prizesCount(2)
            .build();
        GameContext context = GameContext.builder()
            .gameId(100L)
            .player1Id(P1)
            .player2Id(P2)
            .currentTurnPlayerId(P1)
            .randomizer(randomizer)
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();
        context.getCardLookup().put(FIRE_ENERGY, energy(FIRE_ENERGY, "Fire"));
        context.getEnergyProfileLookup().put(FIRE_ENERGY,
            new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0));
        context.getEnergyProfileLookup().put(EnergyRequirementValidator.DOUBLE_COLORLESS_ENERGY_ID,
            new EnergyProfile(EnergyKind.SPECIAL, List.of("Colorless"), 2, true, false, 0));
        context.getEnergyProfileLookup().put(EnergyRequirementValidator.RAINBOW_ENERGY_ID,
            new EnergyProfile(EnergyKind.SPECIAL, List.of(), 1, true, true, 10));

        return new Fixture(context, pipeline, registry, statusEffectManager, attacker, defender, attack);
    }

    private static GameAction declareAttack() {
        return new GameAction(ActionType.DECLARE_ATTACK, P1, null, null, "Hit", null);
    }

    private static InPlayPokemon pokemon(String id, String type, int hp) {
        return InPlayPokemon.builder()
            .instanceId(id + "-instance")
            .cardId(id + "-card")
            .name(id)
            .maxHp(hp)
            .currentHp(hp)
            .types(new ArrayList<>(List.of(type)))
            .build();
    }

    private static AttackDefinition attack(String name, int damage, DamageType damageType) {
        return AttackDefinition.builder()
            .name(name)
            .cost(new ArrayList<>())
            .baseDamage(damage)
            .damageType(damageType)
            .build();
    }

    private static Card energy(String id, String type) {
        return Card.builder()
            .id(id)
            .name(type + " Energy")
            .supertype("Energy")
            .types(List.of(type))
            .build();
    }

    private static AttackEffect effect(String cardId, String attackName, String effectType, JsonNode params) {
        return AttackEffect.builder()
            .cardId(cardId)
            .attackName(attackName)
            .effectType(effectType)
            .params(params)
            .build();
    }

    private static ObjectNode emptyParams() {
        return MAPPER.createObjectNode();
    }

    private static ObjectNode params(String key, int value) {
        return MAPPER.createObjectNode().put(key, value);
    }

    private record Fixture(
        GameContext context,
        AttackPipeline pipeline,
        CardHandlerRegistry registry,
        StatusEffectManager statusEffectManager,
        InPlayPokemon attacker,
        InPlayPokemon defender,
        AttackDefinition attack
    ) {
        AttackRequest request() {
            return AttackRequest.builder()
                .context(context)
                .attackerPlayerId(P1)
                .attacker(attacker)
                .defender(defender)
                .attack(attack)
                .attackerCardId(attacker.getCardId())
                .build();
        }

        void attachEnergy(String energyCardId, String type) {
            context.getCardLookup().put(energyCardId, energy(energyCardId, type));
            context.getEnergyProfileLookup().put(energyCardId,
                new EnergyProfile(EnergyKind.BASIC, List.of(type), 1, false, false, 0));
            attacker.getAttachedEnergies().add(energyCardId);
        }
    }

    private static final class InMemoryAttackEffectRepository implements AttackEffectRepositoryPort {

        private final List<AttackEffect> effects;

        private InMemoryAttackEffectRepository(List<AttackEffect> effects) {
            this.effects = effects;
        }

        @Override
        public Optional<AttackEffect> findByCardIdAndAttackNameAndEffectType(
            String cardId,
            String attackName,
            String effectType
        ) {
            return effects.stream()
                .filter(effect -> cardId.equals(effect.getCardId()))
                .filter(effect -> attackName.equals(effect.getAttackName()))
                .filter(effect -> effectType.equals(effect.getEffectType()))
                .findFirst();
        }

        @Override
        public List<AttackEffect> findByCardId(String cardId) {
            return effects.stream()
                .filter(effect -> cardId.equals(effect.getCardId()))
                .toList();
        }
    }
}
