package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class KnockOutResolverExperienceTest {

    @Test
    void regularKnockOutAddsTwoExperienceToOpponent() {
        GameContext context = contextWithKnockedOutActive(false);

        resolver().resolveIfKnockedOut(context, context.getBoard().getPlayer1Board().getActive(), null);

        assertThat(context.getKoExperienceByPlayerId()).containsEntry(2L, 2);
    }

    @Test
    void megaKnockOutAddsFiveExperienceToOpponent() {
        GameContext context = contextWithKnockedOutActive(true);

        resolver().resolveIfKnockedOut(context, context.getBoard().getPlayer1Board().getActive(), null);

        assertThat(context.getKoExperienceByPlayerId()).containsEntry(2L, 5);
    }

    private KnockOutResolver resolver() {
        return new KnockOutResolver(new VictoryConditionChecker(), new CardHandlerRegistry(List.of()));
    }

    private GameContext contextWithKnockedOutActive(boolean mega) {
        InPlayPokemon knockedOut = InPlayPokemon.builder()
            .cardId("knocked-out")
            .maxHp(100)
            .currentHp(0)
            .mega(mega)
            .build();
        InPlayPokemon bench = InPlayPokemon.builder()
            .cardId("bench")
            .maxHp(60)
            .currentHp(60)
            .build();
        PlayerBoard owner = PlayerBoard.builder()
            .userId(1L)
            .active(knockedOut)
            .bench(new java.util.ArrayList<>(List.of(bench)))
            .build();
        PlayerBoard opponent = PlayerBoard.builder()
            .userId(2L)
            .prizes(new java.util.ArrayList<>(List.of("p1", "p2", "p3", "p4", "p5", "p6")))
            .prizesCount(6)
            .build();
        return GameContext.builder()
            .gameId(9L)
            .player1Id(1L)
            .player2Id(2L)
            .board(GameBoard.builder().player1Board(owner).player2Board(opponent).build())
            .build();
    }
}
