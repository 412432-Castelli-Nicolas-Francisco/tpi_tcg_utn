package ar.edu.utn.frc.tup.piii.game.engine.cards.context;

import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class RetreatContext {
    private final PlayerBoard player;
    private final InPlayPokemon retreating;
    private final String replacementInstanceId;
}
