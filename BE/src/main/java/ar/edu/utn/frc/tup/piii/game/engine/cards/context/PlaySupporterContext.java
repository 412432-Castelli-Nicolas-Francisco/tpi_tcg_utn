package ar.edu.utn.frc.tup.piii.game.engine.cards.context;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class PlaySupporterContext {
    private final PlayerBoard player;
    private final Card supporterCard;
}
