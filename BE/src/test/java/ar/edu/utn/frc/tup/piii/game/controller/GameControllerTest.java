package ar.edu.utn.frc.tup.piii.game.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.game.engine.GameEngine;
import ar.edu.utn.frc.tup.piii.game.engine.GameStateDTO;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.game.service.GameCreationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GameControllerTest {

    @Mock private GameEngine gameEngine;
    @Mock private GameCreationService gameCreationService;
    @Mock private GameRepository gameRepository;

    @Test
    void getState_reconnectsExactRequestedGameBeforeLoadingState() {
        GameController controller = new GameController(gameEngine, gameCreationService, gameRepository);
        User user = new User();
        user.setId(96L);
        GameStateDTO expected = new GameStateDTO();
        Game game = new Game();
        game.setPlayer1Id(96L);
        game.setPlayer2Id(99L);
        when(gameRepository.findById(220L)).thenReturn(Optional.of(game));
        when(gameEngine.getState(220L, 96L)).thenReturn(expected);

        GameStateDTO result = controller.getState(220L, user);

        var ordered = inOrder(gameEngine);
        ordered.verify(gameEngine).handleReconnection(220L, 96L);
        ordered.verify(gameEngine).getState(220L, 96L);
        assertThat(result).isSameAs(expected);
    }

    @Test
    void getState_rejectsNonPlayerWith403() {
        GameController controller = new GameController(gameEngine, gameCreationService, gameRepository);
        User user = new User();
        user.setId(500L); // outsider
        Game game = new Game();
        game.setPlayer1Id(96L);
        game.setPlayer2Id(99L);
        when(gameRepository.findById(220L)).thenReturn(Optional.of(game));

        assertThatThrownBy(() -> controller.getState(220L, user))
            .isInstanceOf(ResponseStatusException.class)
            .matches(ex -> ((ResponseStatusException) ex).getStatusCode().value() == HttpStatus.FORBIDDEN.value());
        verifyNoInteractions(gameEngine);
    }

    @Test
    void getState_unknownGameReturns404WithoutLeakingExistence() {
        GameController controller = new GameController(gameEngine, gameCreationService, gameRepository);
        User user = new User();
        user.setId(96L);
        when(gameRepository.findById(404L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> controller.getState(404L, user))
            .isInstanceOf(ResponseStatusException.class)
            .matches(ex -> ((ResponseStatusException) ex).getStatusCode().value() == HttpStatus.NOT_FOUND.value());
        verifyNoInteractions(gameEngine);
    }
}
