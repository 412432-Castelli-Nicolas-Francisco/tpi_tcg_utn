package ar.edu.utn.frc.tup.piii.game.engine.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GameBoard {

    private PlayerBoard player1Board;
    private PlayerBoard player2Board;
    private String activeStadiumCardId;
    private Long activeStadiumOwnerId;

    public PlayerBoard getBoard(Long playerId) {
        if (player1Board != null && playerId.equals(player1Board.getUserId())) {
            return player1Board;
        }
        if (player2Board != null && playerId.equals(player2Board.getUserId())) {
            return player2Board;
        }
        throw new IllegalArgumentException("Player is not part of this game");
    }

    public PlayerBoard getOpponentBoard(Long playerId) {
        if (player1Board != null && playerId.equals(player1Board.getUserId())) {
            return player2Board;
        }
        if (player2Board != null && playerId.equals(player2Board.getUserId())) {
            return player1Board;
        }
        throw new IllegalArgumentException("Player is not part of this game");
    }

    public List<String> getAllCardsInPlay() {
        List<String> cardIds = new ArrayList<>();
        addCardsInPlay(cardIds, player1Board);
        addCardsInPlay(cardIds, player2Board);
        if (activeStadiumCardId != null) {
            cardIds.add(activeStadiumCardId);
        }
        return cardIds;
    }

    private void addCardsInPlay(List<String> cardIds, PlayerBoard board) {
        if (board == null) {
            return;
        }
        for (InPlayPokemon pokemon : board.getAllPokemonInPlay()) {
            cardIds.add(pokemon.getCardId());
            if (pokemon.getAttachedTool() != null) {
                cardIds.add(pokemon.getAttachedTool());
            }
        }
    }
}
