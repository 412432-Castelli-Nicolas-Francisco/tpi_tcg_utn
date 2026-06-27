package ar.edu.utn.frc.tup.piii.game.engine.cards.context;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class KnockOutContext {
    private final InPlayPokemon knockedOut;
    private final InPlayPokemon attacker;
    private final GameContext ctx;
}
