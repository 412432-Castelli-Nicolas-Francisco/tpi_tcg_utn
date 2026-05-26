package ar.edu.utn.frc.tup.piii.game.engine.cards.context;

import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import lombok.Getter;

@Getter
public class ApplyStatusContext {
    private final InPlayPokemon target;
    private final StatusCondition condition;
    private boolean blocked = false;
    private String blockingAbilityName;
    private String blockingCardId;

    public ApplyStatusContext(InPlayPokemon target, StatusCondition condition) {
        this.target = target;
        this.condition = condition;
    }

    public void setBlocked(boolean blocked) {
        this.blocked = blocked;
    }

    public void block(String abilityName, String cardId) {
        this.blocked = true;
        this.blockingAbilityName = abilityName;
        this.blockingCardId = cardId;
    }
}
