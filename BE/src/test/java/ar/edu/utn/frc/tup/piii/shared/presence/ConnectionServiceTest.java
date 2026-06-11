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

import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ConnectionServiceTest {

    private static final Long USER_ID = 96L;

    @Mock private PresenceService presenceService;
    @Mock private GameRepository gameRepository;
    @Mock private GameEngine gameEngine;

    @InjectMocks private ConnectionService connectionService;

    @Test
    void onConnect_onlyUpdatesPresence() {
        connectionService.onConnect(USER_ID);

        verify(presenceService).markOnline(USER_ID);
        verify(gameRepository, never()).findByPlayer1IdOrPlayer2Id(USER_ID, USER_ID);
        verify(gameEngine, never()).handleReconnection(218L, USER_ID);
    }

    @Test
    void onDisconnect_onlyMarksLatestActiveGame() {
        Game game = Game.builder().id(218L).status("ACTIVE").build();
        when(gameRepository
            .findFirstByStatusAndPlayer1IdOrStatusAndPlayer2IdOrderByStartedAtDescIdDesc(
                "ACTIVE", USER_ID, "ACTIVE", USER_ID))
            .thenReturn(Optional.of(game));

        connectionService.onDisconnect(USER_ID);

        verify(presenceService).markOffline(USER_ID);
        verify(gameEngine).handleDisconnection(218L, USER_ID);
        verify(gameRepository, never()).findByPlayer1IdOrPlayer2Id(USER_ID, USER_ID);
    }

    @Test
    void nullUserDoesNothing() {
        connectionService.onConnect(null);
        connectionService.onDisconnect(null);

        verify(presenceService, never()).markOnline(null);
        verify(presenceService, never()).markOffline(null);
    }
}
