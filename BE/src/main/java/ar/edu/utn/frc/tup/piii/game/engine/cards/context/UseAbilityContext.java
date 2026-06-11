package ar.edu.utn.frc.tup.piii.game.engine.cards.context;

import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import lombok.Getter;

import java.util.Map;

@Getter
public class UseAbilityContext {
    private final String abilityName;
    private final InPlayPokemon pokemon;
    private final Map<String, Object> extra;

    public UseAbilityContext(String abilityName, InPlayPokemon pokemon) {
        this(abilityName, pokemon, Map.of());
    }

    public UseAbilityContext(String abilityName, InPlayPokemon pokemon, Map<String, Object> extra) {
        this.abilityName = abilityName;
        this.pokemon = pokemon;
        this.extra = extra != null ? extra : Map.of();
    }
}
