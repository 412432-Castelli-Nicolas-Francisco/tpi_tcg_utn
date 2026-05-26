package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.WeaknessRule;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class DamageCalculatorTest {

    private static final Long ATTACKER_ID = 1L;
    private static final Long DEFENDER_ID = 2L;

    @Test
    void base_damage_without_modifiers_returns_base_value() {
        DamageCalculator calculator = calculator(List.of());

        int result = calculator.calculate(request("60", 0, false, defender()));

        assertThat(result).isEqualTo(60);
    }

    @Test
    void attacker_bonus_is_added_after_base_damage() {
        DamageCalculator calculator = calculator(List.of());

        int result = calculator.calculate(request("60+", 30, false, defender()));

        assertThat(result).isEqualTo(90);
    }

    @Test
    void weakness_doubles_damage_against_active_defender() {
        DamageCalculator calculator = calculator(List.of());
        InPlayPokemon defender = defender();
        defender.setWeaknesses(List.of(new WeaknessRule("Fire", 2)));

        int result = calculator.calculate(request("60", 0, false, defender));

        assertThat(result).isEqualTo(120);
    }

    @Test
    void weakness_with_missing_multiplier_uses_default_double_damage() {
        DamageCalculator calculator = calculator(List.of());
        InPlayPokemon defender = defender();
        defender.setWeaknesses(List.of(new WeaknessRule("Fire", 0)));

        int result = calculator.calculate(request("60", 0, false, defender));

        assertThat(result).isEqualTo(120);
    }

    @Test
    void resistance_reduces_damage_after_weakness_step() {
        DamageCalculator calculator = calculator(List.of());
        InPlayPokemon defender = defender();
        defender.setResistances(List.of(new WeaknessRule("Fire", -20)));

        int result = calculator.calculate(request("60", 0, false, defender));

        assertThat(result).isEqualTo(40);
    }

    @Test
    void resistance_accepts_positive_reduction_values() {
        DamageCalculator calculator = calculator(List.of());
        InPlayPokemon defender = defender();
        defender.setResistances(List.of(new WeaknessRule("Fire", 20)));

        int result = calculator.calculate(request("60", 0, false, defender));

        assertThat(result).isEqualTo(40);
    }

    @Test
    void direct_damage_calculates_counters_and_skips_weakness_and_resistance_without_mutating_defender() {
        DamageCalculator calculator = calculator(List.of());
        InPlayPokemon defender = defender();
        defender.setWeaknesses(List.of(new WeaknessRule("Fire", 2)));
        defender.setResistances(List.of(new WeaknessRule("Fire", -20)));

        AttackDefinition attack = AttackDefinition.builder()
            .name("Painful Memories")
            .damage("")
            .text("Put 3 damage counters on your opponent's Active Pokemon.")
            .build();

        int result = calculator.calculate(baseRequest(defender)
            .attack(attack)
            .direct(true)
            .baseDamage(30)
            .currentDamage(30)
            .build());

        assertThat(result).isEqualTo(30);
        assertThat(defender.getDamage()).isZero();
    }

    @Test
    void direct_damage_with_numeric_damage_field_uses_that_value() {
        DamageCalculator calculator = calculator(List.of());
        InPlayPokemon defender = defender();

        AttackDefinition attack = AttackDefinition.builder()
            .name("Needle")
            .baseDamage(20)
            .damageType(DamageType.FIXED)
            .text("Put 3 damage counters on your opponent's Active Pokemon.")
            .build();

        int result = calculator.calculate(baseRequest(defender)
            .attack(attack)
            .direct(true)
            .currentDamage(20)
            .build());

        assertThat(result).isEqualTo(20);
        assertThat(defender.getDamage()).isZero();
    }

    @Test
    void benched_target_ignores_weakness_and_resistance() {
        DamageCalculator calculator = calculator(List.of());
        InPlayPokemon defender = defender();
        defender.setWeaknesses(List.of(new WeaknessRule("Fire", 2)));
        defender.setResistances(List.of(new WeaknessRule("Fire", -20)));

        int result = calculator.calculate(baseRequest(defender)
            .attack(attack("60"))
            .targetBenched(true)
            .build());

        assertThat(result).isEqualTo(60);
    }

    @Test
    void combined_modifiers_run_in_base_bonus_weakness_resistance_reduction_order() {
        CardHandler reductionHandler = new CardHandler() {
            @Override
            public String getCardId() {
                return "defender-card";
            }

            @Override
            public void onBeforeDamageApplied(AttackRequest request, GameContext ctx) {
                request.setCurrentDamage(Math.max(0, request.getCurrentDamage() - 20));
            }
        };
        DamageCalculator calculator = calculator(List.of(reductionHandler));
        InPlayPokemon defender = defender();
        defender.setWeaknesses(List.of(new WeaknessRule("Fire", 2)));
        defender.setResistances(List.of(new WeaknessRule("Fire", -20)));

        int result = calculator.calculate(request("60+", 20, false, defender));

        assertThat(result).isEqualTo(120);
    }

    @Test
    void result_is_never_negative() {
        DamageCalculator calculator = calculator(List.of());
        InPlayPokemon defender = defender();
        defender.setResistances(List.of(new WeaknessRule("Fire", -20)));

        int result = calculator.calculate(request("10", 0, false, defender));

        assertThat(result).isZero();
    }

    @Test
    void blank_damage_uses_base_damage_without_context() {
        DamageCalculator calculator = calculator(List.of());
        AttackDefinition attack = AttackDefinition.builder()
            .name("Stored Power")
            .damage("")
            .baseDamage(50)
            .text("")
            .build();

        int result = calculator.calculate(AttackRequest.builder()
            .attacker(InPlayPokemon.builder().types(List.of("Fire")).build())
            .defender(defender())
            .attack(attack)
            .build());

        assertThat(result).isEqualTo(50);
    }

    private DamageCalculator calculator(List<CardHandler> handlers) {
        return new DamageCalculator(new CardHandlerRegistry(handlers));
    }

    private AttackRequest request(String damage, int bonusDamage, boolean targetBenched, InPlayPokemon defender) {
        return baseRequest(defender)
            .attack(attack(damage))
            .bonusDamage(bonusDamage)
            .targetBenched(targetBenched)
            .build();
    }

    private AttackRequest.AttackRequestBuilder baseRequest(InPlayPokemon defender) {
        InPlayPokemon attacker = InPlayPokemon.builder()
            .cardId("attacker-card")
            .name("Charmander")
            .types(new ArrayList<>(List.of("Fire")))
            .build();
        return AttackRequest.builder()
            .context(context(attacker, defender))
            .attackerPlayerId(ATTACKER_ID)
            .attacker(attacker)
            .defender(defender);
    }

    private GameContext context(InPlayPokemon attacker, InPlayPokemon defender) {
        PlayerBoard attackerBoard = PlayerBoard.builder()
            .userId(ATTACKER_ID)
            .active(attacker)
            .build();
        PlayerBoard defenderBoard = PlayerBoard.builder()
            .userId(DEFENDER_ID)
            .active(defender)
            .build();
        return GameContext.builder()
            .player1Id(ATTACKER_ID)
            .player2Id(DEFENDER_ID)
            .currentTurnPlayerId(ATTACKER_ID)
            .board(GameBoard.builder()
                .player1Board(attackerBoard)
                .player2Board(defenderBoard)
                .build())
            .build();
    }

    private AttackDefinition attack(String damage) {
        int base = Integer.parseInt(damage.replaceAll("[^0-9]", ""));
        DamageType damageType = damage.endsWith("+") ? DamageType.PLUS : DamageType.FIXED;
        return AttackDefinition.builder()
            .name("Ember")
            .damage(damage)
            .baseDamage(base)
            .damageType(damageType)
            .text("")
            .build();
    }

    private InPlayPokemon defender() {
        return InPlayPokemon.builder()
            .cardId("defender-card")
            .name("Bulbasaur")
            .maxHp(100)
            .currentHp(100)
            .build();
    }
}
