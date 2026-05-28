package ar.edu.utn.frc.tup.piii.game.engine.cards.context;

import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class UseAbilityContext {
    private final String abilityName;
    private final InPlayPokemon pokemon;
}
