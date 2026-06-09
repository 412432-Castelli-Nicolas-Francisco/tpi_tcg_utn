package ar.edu.utn.frc.tup.piii.game.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameEngine;
import ar.edu.utn.frc.tup.piii.game.engine.GameStateDTO;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.game.service.GameCreationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

/**
 * REST controller for game actions and state queries.
 * POST /api/games     — stub (501) until full game-creation service is implemented
 * POST /api/games/{id}/action — delegates to GameEngine.processAction()
 * GET  /api/games/{id}/state  — delegates to GameEngine.getState()
 */
@RestController
@RequestMapping("/api/games")
@RequiredArgsConstructor
public class GameController {

    private final GameEngine gameEngine;
    private final GameCreationService gameCreationService;
    private final GameRepository gameRepository;

    /**
     * Creates a new game (PVE only in this version).
     * Body: {@code { "deckId": <id>, "matchType": "PVE", "botDifficulty": "EASY" }}
     */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("isAuthenticated()")
    public CreateGameResponse createGame(@AuthenticationPrincipal UserDetails principal,
                                         @RequestBody CreateGameRequest request) {
        return gameCreationService.createGame(extractUserId(principal), request);
    }

    /**
     * Returns the caller's currently active game, if any. Used by the lobby
     * to offer a "resume match" banner after the client lost track of the
     * gameId (refresh, cleared storage, second device).
     */
    @GetMapping("/me/active")
    @PreAuthorize("isAuthenticated()")
    public ActiveGameResponse getMyActiveGame(@AuthenticationPrincipal UserDetails principal) {
        Long userId = extractUserId(principal);
        return gameRepository
            .findFirstByStatusAndPlayer1IdOrStatusAndPlayer2IdOrderByStartedAtDescIdDesc(
                "ACTIVE", userId, "ACTIVE", userId)
            .map(g -> new ActiveGameResponse(
                g.getId(),
                g.getMatchType(),
                g.getRoomCode(),
                g.getBotDifficulty(),
                userId.equals(g.getPlayer1Id()) ? g.getPlayer2Id() : g.getPlayer1Id(),
                g.getTurnNumber()
            ))
            .orElse(null);
    }

    /**
     * Returns the sanitized game state for the authenticated viewer.
     * The opponent's hand, both decks and both prize arrays are hidden.
     */
    @GetMapping("/{id}/state")
    @PreAuthorize("isAuthenticated()")
    public GameStateDTO getState(@PathVariable Long id,
                                 @AuthenticationPrincipal UserDetails principal) {
        Long viewerId = extractUserId(principal);
        // Membership guard: only the two players of this game can read its
        // sanitized state. Without this any authenticated user could probe
        // arbitrary gameIds and read the public board (HPs, bench, prize
        // counts, attached energies) of unrelated matches — a privacy leak
        // that becomes critical in PVP / ranked play.
        assertPlayerInGame(id, viewerId);
        // The state request identifies the exact game being resumed. Reconnecting
        // here avoids scanning every historical ACTIVE game on the global STOMP
        // SessionConnectedEvent before the board can render.
        gameEngine.handleReconnection(id, viewerId);
        return gameEngine.getState(id, viewerId);
    }

    /**
     * Processes a player action. The playerId is always taken from the JWT —
     * any playerId field in the request body is ignored for security.
     */
    @PostMapping("/{id}/action")
    @PreAuthorize("isAuthenticated()")
    public GameActionResult processAction(@PathVariable Long id,
                                          @AuthenticationPrincipal UserDetails principal,
                                          @RequestBody GameActionRequest request) {
        Long playerId = extractUserId(principal);
        // Defense in depth: GameEngine.validateTurn already rejects non-players
        // with NotYourTurnException, but failing here avoids loading the
        // snapshot + acquiring the Redis lock for a request that has no
        // business reaching the engine.
        assertPlayerInGame(id, playerId);
        GameAction action = new GameAction(
            request.type(),
            playerId,
            request.cardId(),
            request.targetPokemonId(),
            request.attackName(),
            request.extra()
        );
        return gameEngine.processAction(id, playerId, action);
    }

    // -------------------------------------------------------------------------

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }

    /**
     * Throws 404 if the game does not exist or 403 if the viewer is not one of
     * the two players. The order matters: leaking "exists but not yours" via a
     * distinct 403 reveals existence, so we do not differentiate further in the
     * message body. This is called from any endpoint that returns per-game
     * data the rival should not be able to enumerate.
     */
    private void assertPlayerInGame(Long gameId, Long viewerId) {
        Game game = gameRepository.findById(gameId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Game not found"));
        boolean member = viewerId != null
            && (viewerId.equals(game.getPlayer1Id()) || viewerId.equals(game.getPlayer2Id()));
        if (!member) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not a player of this game");
        }
    }

    /**
     * Inbound DTO for POST /api/games/{id}/action.
     * Does not expose playerId — that is always taken from the JWT principal.
     */
    public record GameActionRequest(
        ActionType type,
        String cardId,
        String targetPokemonId,
        String attackName,
        Map<String, Object> extra
    ) {}

    /**
     * Outbound DTO for GET /api/games/me/active. Slim by design — the lobby
     * banner just needs enough to route and label; the full state is fetched
     * after the user opts in via GET /games/{id}/state.
     */
    public record ActiveGameResponse(
        Long gameId,
        String matchType,
        String roomCode,
        String botDifficulty,
        Long opponentId,
        Integer turnNumber
    ) {}
}
