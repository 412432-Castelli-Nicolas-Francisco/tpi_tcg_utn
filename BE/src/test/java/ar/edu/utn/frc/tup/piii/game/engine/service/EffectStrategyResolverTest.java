package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.NoEffectStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.service.strategy.PoisonEffectStrategy;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class EffectStrategyResolverTest {

    @Test
    void resolve_returns_first_matching_strategy() {
        EffectStrategyResolver resolver = new EffectStrategyResolver();

        assertThat(resolver.resolve("The Defending Pokemon is now Poisoned."))
            .isInstanceOf(PoisonEffectStrategy.class);
    }

    @Test
    void resolve_returns_fallback_when_no_strategy_matches() {
        EffectStrategyResolver resolver = new EffectStrategyResolver();

        assertThat(resolver.resolve("Draw a card."))
            .isInstanceOf(NoEffectStrategy.class);
    }

    @Test
    void resolved_strategy_can_apply_status() {
        var target = ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon.builder()
            .instanceId("target")
            .cardId("target-card")
            .maxHp(100)
            .currentHp(100)
            .build();
        StatusEffectManager manager = new StatusEffectManager(
            new ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer(),
            new ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry(List.of())
        );

        new EffectStrategyResolver()
            .resolve("The Defending Pokemon is now Poisoned.")
            .apply(target, null, manager);

        assertThat(target.getStatusConditions()).contains(StatusCondition.POISONED);
    }
}
