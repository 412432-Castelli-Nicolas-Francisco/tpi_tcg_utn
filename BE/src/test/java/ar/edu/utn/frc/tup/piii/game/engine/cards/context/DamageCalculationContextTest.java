package ar.edu.utn.frc.tup.piii.game.engine.cards.context;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class DamageCalculationContextTest {

    private InPlayPokemon attacker;
    private InPlayPokemon defender;
    private AttackDefinition attack;

    @BeforeEach
    void setUp() {
        attacker = InPlayPokemon.builder().cardId("xy1-1").name("Attacker").maxHp(100).currentHp(100).build();
        defender = InPlayPokemon.builder().cardId("xy1-2").name("Defender").maxHp(120).currentHp(120).build();
        attack = AttackDefinition.builder().name("Thunder Shock").baseDamage(50).build();
    }

    private DamageCalculationContext ctx(int damage) {
        return new DamageCalculationContext(attacker, defender, attack, damage, true, false);
    }

    // ── constructor / getters ─────────────────────────────────────────────────

    @Test
    void constructor_sets_all_fields() {
        DamageCalculationContext ctx = new DamageCalculationContext(attacker, defender, attack, 80, true, true);

        assertThat(ctx.getAttacker()).isSameAs(attacker);
        assertThat(ctx.getDefender()).isSameAs(defender);
        assertThat(ctx.getAttack()).isSameAs(attack);
        assertThat(ctx.getDamage()).isEqualTo(80);
        assertThat(ctx.isDirect()).isTrue();
        assertThat(ctx.isTargetBenched()).isTrue();
    }

    @Test
    void constructor_with_direct_false_and_benched_false() {
        DamageCalculationContext ctx = new DamageCalculationContext(attacker, defender, attack, 30, false, false);

        assertThat(ctx.isDirect()).isFalse();
        assertThat(ctx.isTargetBenched()).isFalse();
    }

    // ── reduceDamage ──────────────────────────────────────────────────────────

    @Test
    void reduceDamage_normal_case_subtracts_amount() {
        DamageCalculationContext ctx = ctx(100);
        ctx.reduceDamage(30);
        assertThat(ctx.getDamage()).isEqualTo(70);
    }

    @Test
    void reduceDamage_amount_greater_than_damage_clamps_to_zero() {
        DamageCalculationContext ctx = ctx(30);
        ctx.reduceDamage(100);
        assertThat(ctx.getDamage()).isEqualTo(0);
    }

    @Test
    void reduceDamage_exact_amount_results_in_zero() {
        DamageCalculationContext ctx = ctx(50);
        ctx.reduceDamage(50);
        assertThat(ctx.getDamage()).isEqualTo(0);
    }

    @Test
    void reduceDamage_negative_amount_is_ignored() {
        DamageCalculationContext ctx = ctx(100);
        ctx.reduceDamage(-30);
        assertThat(ctx.getDamage()).isEqualTo(100);
    }

    @Test
    void reduceDamage_zero_amount_leaves_damage_unchanged() {
        DamageCalculationContext ctx = ctx(80);
        ctx.reduceDamage(0);
        assertThat(ctx.getDamage()).isEqualTo(80);
    }

    // ── increaseDamage ────────────────────────────────────────────────────────

    @Test
    void increaseDamage_normal_case_adds_amount() {
        DamageCalculationContext ctx = ctx(50);
        ctx.increaseDamage(30);
        assertThat(ctx.getDamage()).isEqualTo(80);
    }

    @Test
    void increaseDamage_negative_amount_is_ignored() {
        DamageCalculationContext ctx = ctx(50);
        ctx.increaseDamage(-20);
        assertThat(ctx.getDamage()).isEqualTo(50);
    }

    @Test
    void increaseDamage_zero_amount_leaves_damage_unchanged() {
        DamageCalculationContext ctx = ctx(50);
        ctx.increaseDamage(0);
        assertThat(ctx.getDamage()).isEqualTo(50);
    }

    // ── setDamage ─────────────────────────────────────────────────────────────

    @Test
    void setDamage_sets_positive_value() {
        DamageCalculationContext ctx = ctx(50);
        ctx.setDamage(120);
        assertThat(ctx.getDamage()).isEqualTo(120);
    }

    @Test
    void setDamage_negative_value_clamps_to_zero() {
        DamageCalculationContext ctx = ctx(50);
        ctx.setDamage(-10);
        assertThat(ctx.getDamage()).isEqualTo(0);
    }

    @Test
    void setDamage_zero_is_allowed() {
        DamageCalculationContext ctx = ctx(50);
        ctx.setDamage(0);
        assertThat(ctx.getDamage()).isEqualTo(0);
    }
}
