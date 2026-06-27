package ar.edu.utn.frc.tup.piii.shared.presence;

import ar.edu.utn.frc.tup.piii.game.engine.GameEngine;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ConnectionServiceTest {

    private static final Long USER_ID = 96L;

    @Mock private GameRepository gameRepository;
    @Mock private GameEngine gameEngine;

    @InjectMocks private ConnectionService connectionService;

    @Test
    void onConnect_doesNotTouchGameState() {
        connectionService.onConnect(USER_ID);

        verifyNoInteractions(gameRepository, gameEngine);
    }

    @Test
    void onConnect_nullUser_doesNothing() {
        assertThatCode(() -> connectionService.onConnect(null)).doesNotThrowAnyException();
        verifyNoInteractions(gameRepository, gameEngine);
    }

    @Test
    void onDisconnect_activeGameFound_callsHandleDisconnection() {
        Game game = Game.builder().id(218L).status("ACTIVE").build();
        when(gameRepository
            .findFirstByStatusAndPlayer1IdOrStatusAndPlayer2IdOrderByStartedAtDescIdDesc(
                "ACTIVE", USER_ID, "ACTIVE", USER_ID))
            .thenReturn(Optional.of(game));

        connectionService.onDisconnect(USER_ID);

        verify(gameEngine).handleDisconnection(218L, USER_ID);
    }

    @Test
    void onDisconnect_noActiveGame_gameEngineNotCalled() {
        when(gameRepository
            .findFirstByStatusAndPlayer1IdOrStatusAndPlayer2IdOrderByStartedAtDescIdDesc(
                "ACTIVE", USER_ID, "ACTIVE", USER_ID))
            .thenReturn(Optional.empty());

        connectionService.onDisconnect(USER_ID);

        verify(gameEngine, never()).handleDisconnection(any(), any());
    }

    @Test
    void onDisconnect_gameEngineThrows_exceptionIsSwallowed() {
        Game game = Game.builder().id(218L).status("ACTIVE").build();
        when(gameRepository
            .findFirstByStatusAndPlayer1IdOrStatusAndPlayer2IdOrderByStartedAtDescIdDesc(
                "ACTIVE", USER_ID, "ACTIVE", USER_ID))
            .thenReturn(Optional.of(game));
        doThrow(new RuntimeException("engine error"))
            .when(gameEngine).handleDisconnection(218L, USER_ID);

        assertThatCode(() -> connectionService.onDisconnect(USER_ID)).doesNotThrowAnyException();
    }

    @Test
    void onDisconnect_nullUser_doesNothing() {
        assertThatCode(() -> connectionService.onDisconnect(null)).doesNotThrowAnyException();
        verifyNoInteractions(gameRepository, gameEngine);
    }
}
