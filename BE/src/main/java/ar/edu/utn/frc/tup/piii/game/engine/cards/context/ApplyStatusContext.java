package ar.edu.utn.frc.tup.piii.game.engine.cards.context;

import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import lombok.Getter;

@Getter
public class ApplyStatusContext {
    private final InPlayPokemon target;
    private final StatusCondition condition;
    private boolean blocked = false;

    public ApplyStatusContext(InPlayPokemon target, StatusCondition condition) {
        this.target = target;
        this.condition = condition;
    }

    public void setBlocked(boolean blocked) {
        this.blocked = blocked;
    }
}
