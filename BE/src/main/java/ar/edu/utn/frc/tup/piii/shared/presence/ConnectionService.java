package ar.edu.utn.frc.tup.piii.shared.presence;

import ar.edu.utn.frc.tup.piii.game.engine.GameEngine;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * Orchestrates online/offline transitions: updates the Redis presence key and
 * notifies the {@link GameEngine} for the player's current ACTIVE game.
 *
 * Called from {@link WebSocketSessionListener} for STOMP CONNECT / DISCONNECT.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ConnectionService {

    private final PresenceService presenceService;
    private final GameRepository gameRepository;
    private final GameEngine gameEngine;

    public void onConnect(Long userId) {
        if (userId == null) return;
        presenceService.markOnline(userId);
    }

    public void onDisconnect(Long userId) {
        if (userId == null) return;
        presenceService.markOffline(userId);

        gameRepository
            .findFirstByStatusAndPlayer1IdOrStatusAndPlayer2IdOrderByStartedAtDescIdDesc(
                "ACTIVE", userId, "ACTIVE", userId)
            .ifPresent(game -> runSafely(
                game, userId, () -> gameEngine.handleDisconnection(game.getId(), userId)));
    }

    private void runSafely(Game game, Long userId, Runnable action) {
        try {
            action.run();
        } catch (RuntimeException ex) {
            log.warn("ConnectionService action failed for game {} user {}: {}",
                game.getId(), userId, ex.getMessage());
        }
    }
}
