package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;

/**
 * Service that orchestrates the creation of a new game:
 * loads decks, picks the bot's starter, persists the Game row and
 * initialises the in-memory GameContext via GameEngine.initializeGame().
 */
public interface GameCreationService {

    /** Fixed bot user id — matches V19__bot_user.sql. */
    Long BOT_USER_ID = 1L;

    CreateGameResponse createGame(Long userId, CreateGameRequest request);
}
