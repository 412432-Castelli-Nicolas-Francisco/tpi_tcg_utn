package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;

import static org.assertj.core.api.Assertions.assertThat;

class DealDamageHandlerTest {

    private final DealDamageHandler handler = new DealDamageHandler();

    private InPlayPokemon pkmn(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id + "-card").maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>()).build();
    }

    private GameContext ctx() {
        return GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L).build();
    }

    private AttackRequest request(int currentDamage, int baseDamage, GameContext context) {
        return AttackRequest.builder()
            .attacker(pkmn("atk")).defender(pkmn("def"))
            .context(context)
            .attack(AttackDefinition.builder().name("Tackle").baseDamage(baseDamage).damageType(DamageType.FIXED).build())
            .baseDamage(baseDamage)
            .currentDamage(currentDamage)
            .build();
    }

    // ── damage application ────────────────────────────────────────────────────

    @Test
    void applies_damage_to_defender() {
        AttackRequest req = request(40, 40, ctx());

        handler.handle(req);

        assertThat(req.getDefender().getCurrentHp()).isEqualTo(60);
    }

    @Test
    void sets_final_damage_in_result() {
        AttackRequest req = request(40, 40, ctx());

        handler.handle(req);

        assertThat(req.getResult().getFinalDamage()).isEqualTo(40);
    }

    @Test
    void floors_negative_current_damage_to_zero() {
        AttackRequest req = request(-10, 0, ctx());

        handler.handle(req);

        assertThat(req.getResult().getFinalDamage()).isEqualTo(0);
        assertThat(req.getDefender().getCurrentHp()).isEqualTo(100);
    }

    @Test
    void marks_defender_as_damaged_target() {
        AttackRequest req = request(30, 30, ctx());

        handler.handle(req);

        assertThat(req.getDamagedTargets()).contains(req.getDefender());
    }

    @Test
    void does_not_mark_damaged_when_final_damage_is_zero() {
        AttackRequest req = request(0, 0, ctx());

        handler.handle(req);

        assertThat(req.getDamagedTargets()).isEmpty();
    }

    // ── event emission ────────────────────────────────────────────────────────

    @Test
    void emits_damage_dealt_event_when_final_damage_positive() {
        GameContext context = ctx();
        AttackRequest req = request(50, 50, context);

        handler.handle(req);

        assertThat(context.getPendingEvents())
            .extracting(GameEvent::getEventType)
            .containsExactly("DAMAGE_DEALT");
    }

    @Test
    void emits_damage_dealt_event_when_base_damage_positive_even_if_final_is_zero() {
        // Attack has printed damage (baseDamage=60) but reduced to 0 by effects
        GameContext context = ctx();
        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn("atk")).defender(pkmn("def"))
            .context(context)
            .baseDamage(60)
            .currentDamage(0)
            .attack(AttackDefinition.builder().name("Tackle").baseDamage(60).damageType(DamageType.FIXED).build())
            .build();

        handler.handle(req);

        assertThat(context.getPendingEvents())
            .extracting(GameEvent::getEventType)
            .containsExactly("DAMAGE_DEALT");
    }

    @Test
    void does_not_emit_event_when_both_base_and_final_damage_are_zero() {
        GameContext context = ctx();
        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn("atk")).defender(pkmn("def"))
            .context(context)
            .baseDamage(0).currentDamage(0)
            .attack(AttackDefinition.builder().name("StatusMove").baseDamage(0).damageType(DamageType.NONE).build())
            .build();

        handler.handle(req);

        assertThat(context.getPendingEvents()).isEmpty();
    }

    @Test
    void does_not_emit_event_when_context_is_null() {
        AttackRequest req = request(50, 50, null);

        // Should not throw
        handler.handle(req);
    }

    // ── chain ─────────────────────────────────────────────────────────────────

    @Test
    void proceeds_and_returns_result() {
        AttackRequest req = request(40, 40, ctx());

        var result = handler.handle(req);

        assertThat(result).isSameAs(req.getResult());
    }
}
