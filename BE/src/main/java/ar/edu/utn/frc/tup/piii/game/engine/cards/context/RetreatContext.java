package ar.edu.utn.frc.tup.piii.game.engine.cards.context;

import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import lombok.Getter;

@Getter
public class RetreatContext {
    private final PlayerBoard player;
    private final InPlayPokemon retreating;
    private final String replacementInstanceId;
    private Integer retreatCostOverride;

    public RetreatContext(PlayerBoard player, InPlayPokemon retreating, String replacementInstanceId) {
        this.player = player;
        this.retreating = retreating;
        this.replacementInstanceId = replacementInstanceId;
    }

    public void overrideRetreatCost(int cost) {
        if (retreatCostOverride == null || cost < retreatCostOverride) {
            retreatCostOverride = cost;
        }
    }
}
