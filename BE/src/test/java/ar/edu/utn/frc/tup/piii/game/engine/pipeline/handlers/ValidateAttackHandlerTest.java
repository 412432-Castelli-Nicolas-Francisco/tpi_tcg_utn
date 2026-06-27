package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ValidateAttackHandlerTest {

    @Test
    void rejects_missing_attacker() {
        ValidateAttackHandler handler = handler();

        assertThatThrownBy(() -> handler.handle(validRequest().attacker(null).build()))
            .isInstanceOf(GameActionBlockedException.class)
            .hasMessageContaining("No active Pokemon");
    }

    @Test
    void rejects_missing_defender() {
        ValidateAttackHandler handler = handler();

        assertThatThrownBy(() -> handler.handle(validRequest().defender(null).build()))
            .isInstanceOf(GameActionBlockedException.class)
            .hasMessageContaining("No defending Pokemon");
    }

    @Test
    void rejects_missing_attack() {
        ValidateAttackHandler handler = handler();

        assertThatThrownBy(() -> handler.handle(validRequest().attack(null).build()))
            .isInstanceOf(GameActionBlockedException.class)
            .hasMessageContaining("Attack not found");
    }

    @Test
    void rejects_asleep_attacker() {
        InPlayPokemon attacker = attacker();
        attacker.getStatusConditions().add(StatusCondition.ASLEEP);

        assertThatThrownBy(() -> handler().handle(validRequest().attacker(attacker).build()))
            .isInstanceOf(GameActionBlockedException.class)
            .hasMessageContaining("Asleep");
    }

    @Test
    void rejects_paralyzed_attacker() {
        InPlayPokemon attacker = attacker();
        attacker.getStatusConditions().add(StatusCondition.PARALYZED);

        assertThatThrownBy(() -> handler().handle(validRequest().attacker(attacker).build()))
            .isInstanceOf(GameActionBlockedException.class)
            .hasMessageContaining("Paralyzed");
    }

    @Test
    void rejects_first_turn_attack_blocked() {
        GameContext context = context();
        context.setFirstTurnAttackBlocked(true);

        assertThatThrownBy(() -> handler().handle(validRequest().context(context).build()))
            .isInstanceOf(GameActionBlockedException.class)
            .hasMessageContaining("first turn");
    }

    @Test
    void rejects_insufficient_energy() {
        InPlayPokemon attacker = attacker();
        attacker.setAttachedEnergies(new ArrayList<>());

        assertThatThrownBy(() -> handler().handle(validRequest().attacker(attacker).build()))
            .isInstanceOf(GameActionBlockedException.class)
            .hasMessageContaining("Insufficient energy");
    }

    @Test
    void accepts_without_context_when_attack_has_no_cost() {
        AttackResult result = handler().handle(validRequest()
            .context(null)
            .attack(AttackDefinition.builder().name("Free Hit").cost(List.of()).build())
            .build());

        assertThat(result).isNotNull();
    }

    @Test
    void valid_request_invokes_next_handler() {
        ValidateAttackHandler handler = handler();
        AtomicBoolean nextCalled = new AtomicBoolean(false);
        handler.setNext(new AttackHandler() {
            @Override
            public AttackResult handle(AttackRequest request) {
                nextCalled.set(true);
                request.getResult().setFinalDamage(30);
                return request.getResult();
            }
        });

        AttackResult result = handler.handle(validRequest().build());

        assertThat(nextCalled).isTrue();
        assertThat(result.getFinalDamage()).isEqualTo(30);
    }

    private ValidateAttackHandler handler() {
        return new ValidateAttackHandler(new EnergyRequirementValidator());
    }

    private AttackRequest.AttackRequestBuilder validRequest() {
        return AttackRequest.builder()
            .context(context())
            .attacker(attacker())
            .defender(defender())
            .attack(AttackDefinition.builder()
                .name("Ember")
                .cost(List.of("Fire"))
                .build());
    }

    private GameContext context() {
        GameContext context = GameContext.builder().build();
        context.getEnergyProfileLookup().put("fire-energy",
            new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0));
        return context;
    }

    private InPlayPokemon attacker() {
        InPlayPokemon attacker = pokemon("attacker");
        attacker.setAttachedEnergies(new ArrayList<>(List.of("fire-energy")));
        return attacker;
    }

    private InPlayPokemon defender() {
        return pokemon("defender");
    }

    private InPlayPokemon pokemon(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-instance")
            .cardId(id + "-card")
            .name(id)
            .statusConditions(new HashSet<>())
            .attachedEnergies(new ArrayList<>())
            .build();
    }
}
