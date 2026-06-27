package ar.edu.utn.frc.tup.piii.game.engine.pipeline;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.WeaknessRule;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class XerneasResistanceRegressionTest {

    @Test
    void yCycloneDeals70ToXerneasExAfterDarknessResistance() {
        AttackEffectRepositoryPort effects = mock(AttackEffectRepositoryPort.class);
        when(effects.findByCardId("xy1-79")).thenReturn(List.of());

        InPlayPokemon yveltal = InPlayPokemon.builder()
            .instanceId("yveltal").cardId("xy1-79")
            .types(List.of("Darkness")).maxHp(170).currentHp(170)
            .attachedEnergies(new ArrayList<>()).build();
        InPlayPokemon xerneas = InPlayPokemon.builder()
            .instanceId("xerneas").cardId("xy1-97")
            .types(List.of("Fairy"))
            .resistances(List.of(new WeaknessRule("Darkness", -20)))
            .maxHp(170).currentHp(170).attachedEnergies(new ArrayList<>()).build();
        AttackDefinition yCyclone = AttackDefinition.builder()
            .name("Y Cyclone").baseDamage(90).damageType(DamageType.FIXED)
            .cost(List.of()).build();

        AttackRequest request = AttackRequest.builder()
            .context(GameContext.builder().gameId(1L).build())
            .attacker(yveltal).defender(xerneas).attackerCardId("xy1-79")
            .attack(yCyclone).build();
        AttackPipeline pipeline = new AttackPipeline(
            new CardHandlerRegistry(List.of()), effects, mock(RandomizerPort.class));

        pipeline.process(request);

        assertThat(request.getResult().isResistanceApplied()).isTrue();
        assertThat(request.getResult().getFinalDamage()).isEqualTo(70);
        assertThat(xerneas.getDamage()).isEqualTo(70);
        assertThat(xerneas.getCurrentHp()).isEqualTo(100);
    }
}
