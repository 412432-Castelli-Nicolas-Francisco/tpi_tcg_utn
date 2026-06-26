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
    void onDisconnect_marksLatestActiveGame() {
        Game game = Game.builder().id(218L).status("ACTIVE").build();
        when(gameRepository
            .findFirstByStatusAndPlayer1IdOrStatusAndPlayer2IdOrderByStartedAtDescIdDesc(
                "ACTIVE", USER_ID, "ACTIVE", USER_ID))
            .thenReturn(Optional.of(game));

        connectionService.onDisconnect(USER_ID);

        verify(gameEngine).handleDisconnection(218L, USER_ID);
    }

    @Test
    void nullUserDoesNothing() {
        connectionService.onConnect(null);
        connectionService.onDisconnect(null);

        verifyNoInteractions(gameRepository, gameEngine);
    }
}
