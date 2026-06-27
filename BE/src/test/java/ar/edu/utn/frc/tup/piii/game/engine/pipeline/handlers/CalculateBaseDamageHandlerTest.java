package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;

import static org.assertj.core.api.Assertions.assertThat;

class CalculateBaseDamageHandlerTest {

    private final CalculateBaseDamageHandler handler = new CalculateBaseDamageHandler();

    // ── helpers ───────────────────────────────────────────────────────────────

    private InPlayPokemon pkmn() {
        return InPlayPokemon.builder()
            .instanceId("p-iid").cardId("xy1-1").maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>()).build();
    }

    private AttackRequest request(int baseDamage, int bonusDamage, DamageType type) {
        AttackDefinition attack = AttackDefinition.builder()
            .name("Tackle").baseDamage(baseDamage).damageType(type).build();
        return AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn())
            .attack(attack).bonusDamage(bonusDamage).build();
    }

    // ── baseDamage recording ──────────────────────────────────────────────────

    @Test
    void sets_base_damage_from_attack() {
        AttackRequest req = request(60, 0, DamageType.FIXED);

        handler.handle(req);

        assertThat(req.getBaseDamage()).isEqualTo(60);
        assertThat(req.getResult().getBaseDamage()).isEqualTo(60);
    }

    @Test
    void sets_base_damage_to_zero_when_attack_is_null() {
        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn()).attack(null).build();

        handler.handle(req);

        assertThat(req.getBaseDamage()).isEqualTo(0);
    }

    @Test
    void records_bonus_damage_in_result() {
        AttackRequest req = request(40, 20, DamageType.PLUS);

        handler.handle(req);

        assertThat(req.getResult().getBonusDamage()).isEqualTo(20);
    }

    // ── currentDamage ─────────────────────────────────────────────────────────

    @Test
    void sets_current_damage_for_fixed_type() {
        AttackRequest req = request(50, 0, DamageType.FIXED);

        handler.handle(req);

        assertThat(req.getCurrentDamage()).isEqualTo(50);
    }

    @Test
    void sets_current_damage_for_plus_type_adds_bonus() {
        AttackRequest req = request(30, 20, DamageType.PLUS);

        handler.handle(req);

        assertThat(req.getCurrentDamage()).isEqualTo(50);
    }

    @Test
    void sets_current_damage_to_zero_for_none_type() {
        AttackRequest req = request(0, 0, DamageType.NONE);

        handler.handle(req);

        assertThat(req.getCurrentDamage()).isEqualTo(0);
    }

    // ── chain proceeds ────────────────────────────────────────────────────────

    @Test
    void proceeds_to_next_handler_and_returns_result() {
        AttackRequest req = request(60, 0, DamageType.FIXED);

        var result = handler.handle(req);

        assertThat(result).isSameAs(req.getResult());
    }
}
