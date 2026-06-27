package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageStep;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class DamageNarrationTest {

    @Test
    void explains_energy_bonus_weakness_resistance_and_prevention_in_order() {
        AttackRequest request = request(DamageType.PLUS, 20, 80);
        request.getExtra().put("narrationSourceKey", "ENERGY_BONUS_BOTH_ACTIVE");
        request.getExtra().put("narrationCount", 4);
        request.getExtra().put("narrationUnitAmount", 20);
        request.getExtra().put("weaknessDamageAdded", 100);
        request.getExtra().put("resistanceDamageReduced", 20);
        request.getExtra().put(DamageNarration.DEFENDER_STEPS, List.of(
            DamageStep.builder().kind("REDUCE").sourceKey("CARD_EFFECT").amount(-20)
                .valueBefore(180).valueAfter(160).cardId("xy1-119").build()));

        List<DamageStep> steps = DamageNarration.forAttack(request, 160);

        assertThat(steps).extracting(DamageStep::getKind)
            .containsExactly("BASE", "ADD", "MULTIPLY", "REDUCE", "REDUCE");
        assertThat(steps.get(1).getCount()).isEqualTo(4);
        assertThat(steps.get(1).getUnitAmount()).isEqualTo(20);
        assertThat(steps.get(steps.size() - 1).getValueAfter()).isEqualTo(160);
    }

    @Test
    void explains_times_formula_and_never_ends_below_zero() {
        AttackRequest request = request(DamageType.TIMES, 30, 3);
        request.getExtra().put("narrationSourceKey", "COIN_HEADS_DAMAGE");
        request.getExtra().put("narrationCount", 3);
        request.getExtra().put("narrationUnitAmount", 30);

        List<DamageStep> steps = DamageNarration.forAttack(request, 90);

        assertThat(steps).extracting(DamageStep::getKind).containsExactly("BASE", "MULTIPLY");
        assertThat(steps.get(1).getValueAfter()).isEqualTo(90);
    }

    @Test
    void emits_direct_damage_as_one_authoritative_step() {
        List<DamageStep> steps = DamageNarration.direct("POISONED", 10, "card", "");

        assertThat(steps).singleElement().satisfies(step -> {
            assertThat(step.getKind()).isEqualTo("DIRECT");
            assertThat(step.getValueAfter()).isEqualTo(10);
        });
    }

    @Test
    void explains_coin_failure_as_prevention_from_printed_damage() {
        AttackRequest request = request(DamageType.FIXED, 0, 0);
        request.getExtra().put("narrationBaseDamage", 50);
        request.getExtra().put("narrationPrevented", Boolean.TRUE);
        request.getExtra().put("narrationSourceKey", "COIN_TAILS_FAIL");

        List<DamageStep> steps = DamageNarration.forAttack(request, 0);

        assertThat(steps).extracting(DamageStep::getKind).containsExactly("BASE", "PREVENT");
        assertThat(steps.get(1).getValueBefore()).isEqualTo(50);
        assertThat(steps.get(1).getValueAfter()).isZero();
    }

    private AttackRequest request(DamageType type, int base, int bonus) {
        InPlayPokemon attacker = InPlayPokemon.builder().cardId("xy1-79").attachedEnergies(new java.util.ArrayList<>()).build();
        return AttackRequest.builder()
            .attacker(attacker)
            .attack(AttackDefinition.builder().name("Attack").baseDamage(base).damageType(type).build())
            .baseDamage(base).bonusDamage(bonus).currentDamage(base).build();
    }
}
