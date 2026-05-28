package ar.edu.utn.frc.tup.piii.game.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameEngine;
import ar.edu.utn.frc.tup.piii.game.engine.GameStateDTO;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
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
     * Returns the sanitized game state for the authenticated viewer.
     * The opponent's hand, both decks and both prize arrays are hidden.
     */
    @GetMapping("/{id}/state")
    @PreAuthorize("isAuthenticated()")
    public GameStateDTO getState(@PathVariable Long id,
                                 @AuthenticationPrincipal UserDetails principal) {
        return gameEngine.getState(id, extractUserId(principal));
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
}
