package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ApplyWeaknessHandlerTest {

    @Mock
    private DamageCalculator damageCalculator;

    private ApplyWeaknessHandler handler() {
        return new ApplyWeaknessHandler(damageCalculator);
    }

    private InPlayPokemon pkmn() {
        return InPlayPokemon.builder()
            .instanceId("p-iid").cardId("xy1-1").maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>()).build();
    }

    private AttackRequest baseRequest() {
        return AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn())
            .attack(AttackDefinition.builder().name("Tackle").baseDamage(60).damageType(DamageType.FIXED).build())
            .currentDamage(60).build();
    }

    // ── skips when flagged ────────────────────────────────────────────────────

    @Test
    void skips_when_direct_attack() {
        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn()).direct(true).currentDamage(60).build();

        handler().handle(req);

        verify(damageCalculator, never()).applyWeakness(anyInt(), any(), any());
        assertThat(req.getCurrentDamage()).isEqualTo(60);
    }

    @Test
    void skips_when_target_is_benched() {
        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn()).targetBenched(true).currentDamage(60).build();

        handler().handle(req);

        verify(damageCalculator, never()).applyWeakness(anyInt(), any(), any());
    }

    @Test
    void skips_when_ignore_weakness_flag_is_set() {
        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn()).ignoreWeakness(true).currentDamage(60).build();

        handler().handle(req);

        verify(damageCalculator, never()).applyWeakness(anyInt(), any(), any());
    }

    // ── applies weakness ──────────────────────────────────────────────────────

    @Test
    void applies_weakness_and_updates_current_damage() {
        AttackRequest req = baseRequest();
        when(damageCalculator.applyWeakness(60, req.getAttacker(), req.getDefender())).thenReturn(120);

        handler().handle(req);

        assertThat(req.getCurrentDamage()).isEqualTo(120);
    }

    @Test
    void sets_weakness_applied_true_when_damage_changes() {
        AttackRequest req = baseRequest();
        when(damageCalculator.applyWeakness(60, req.getAttacker(), req.getDefender())).thenReturn(120);

        handler().handle(req);

        assertThat(req.getResult().isWeaknessApplied()).isTrue();
    }

    @Test
    void sets_weakness_applied_false_when_damage_unchanged() {
        AttackRequest req = baseRequest();
        when(damageCalculator.applyWeakness(60, req.getAttacker(), req.getDefender())).thenReturn(60);

        handler().handle(req);

        assertThat(req.getResult().isWeaknessApplied()).isFalse();
    }

    @Test
    void proceeds_to_next_handler_and_returns_result() {
        AttackRequest req = baseRequest();
        when(damageCalculator.applyWeakness(anyInt(), any(), any())).thenReturn(60);

        var result = handler().handle(req);

        assertThat(result).isSameAs(req.getResult());
    }
}
