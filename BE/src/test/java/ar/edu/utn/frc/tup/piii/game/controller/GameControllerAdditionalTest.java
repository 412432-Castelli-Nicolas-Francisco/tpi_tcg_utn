package ar.edu.utn.frc.tup.piii.game.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameEngine;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.game.service.GameCreationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GameControllerAdditionalTest {

    @Mock private GameEngine gameEngine;
    @Mock private GameCreationService gameCreationService;
    @Mock private GameRepository gameRepository;

    private GameController controller() {
        return new GameController(gameEngine, gameCreationService, gameRepository);
    }

    // ── createGame ──────────────────────────────────────────────────────

    @Test
    void createGame_delegatesToCreationService() {
        User user = new User();
        user.setId(10L);
        CreateGameRequest request = new CreateGameRequest(1L, "PVE", "EASY", null, null, null, null);
        CreateGameResponse expected = new CreateGameResponse(100L, "ACTIVE");
        when(gameCreationService.createGame(10L, request)).thenReturn(expected);

        CreateGameResponse result = controller().createGame(user, request);

        assertThat(result).isSameAs(expected);
        verify(gameCreationService).createGame(10L, request);
    }

    @Test
    void createGame_extractsUserIdFromUsernameFallback() {
        // When principal is not a User entity, falls back to Long.parseLong(username)
        UserDetails principal = org.springframework.security.core.userdetails.User
                .withUsername("55")
                .password("pass")
                .authorities("ROLE_USER")
                .build();
        CreateGameRequest request = new CreateGameRequest(1L, "PVE", "EASY", null, null, null, null);
        CreateGameResponse expected = new CreateGameResponse(200L, "ACTIVE");
        when(gameCreationService.createGame(55L, request)).thenReturn(expected);

        CreateGameResponse result = controller().createGame(principal, request);

        assertThat(result).isSameAs(expected);
    }

    // ── getMyActiveGame ─────────────────────────────────────────────────

    @Test
    void getMyActiveGame_returnsActiveGame_whenPlayer1() {
        User user = new User();
        user.setId(10L);
        Game game = Game.builder()
                .id(50L).matchType("PVE").roomCode(null)
                .botDifficulty("EASY").player1Id(10L).player2Id(0L)
                .turnNumber(3).build();
        when(gameRepository.findFirstByStatusAndPlayer1IdOrStatusAndPlayer2IdOrderByStartedAtDescIdDesc(
                "ACTIVE", 10L, "ACTIVE", 10L))
                .thenReturn(Optional.of(game));

        GameController.ActiveGameResponse result = controller().getMyActiveGame(user);

        assertThat(result).isNotNull();
        assertThat(result.gameId()).isEqualTo(50L);
        assertThat(result.matchType()).isEqualTo("PVE");
        assertThat(result.botDifficulty()).isEqualTo("EASY");
        assertThat(result.opponentId()).isEqualTo(0L);
        assertThat(result.turnNumber()).isEqualTo(3);
    }

    @Test
    void getMyActiveGame_returnsActiveGame_whenPlayer2() {
        User user = new User();
        user.setId(20L);
        Game game = Game.builder()
                .id(60L).matchType("PVP").roomCode("ABCDEF")
                .player1Id(10L).player2Id(20L)
                .turnNumber(5).build();
        when(gameRepository.findFirstByStatusAndPlayer1IdOrStatusAndPlayer2IdOrderByStartedAtDescIdDesc(
                "ACTIVE", 20L, "ACTIVE", 20L))
                .thenReturn(Optional.of(game));

        GameController.ActiveGameResponse result = controller().getMyActiveGame(user);

        assertThat(result).isNotNull();
        assertThat(result.gameId()).isEqualTo(60L);
        assertThat(result.opponentId()).isEqualTo(10L);
    }

    @Test
    void getMyActiveGame_returnsNull_whenNoActiveGame() {
        User user = new User();
        user.setId(30L);
        when(gameRepository.findFirstByStatusAndPlayer1IdOrStatusAndPlayer2IdOrderByStartedAtDescIdDesc(
                "ACTIVE", 30L, "ACTIVE", 30L))
                .thenReturn(Optional.empty());

        GameController.ActiveGameResponse result = controller().getMyActiveGame(user);

        assertThat(result).isNull();
    }

    // ── processAction ───────────────────────────────────────────────────

    @Test
    void processAction_delegatesToGameEngine() {
        User user = new User();
        user.setId(10L);
        Game game = new Game();
        game.setPlayer1Id(10L);
        game.setPlayer2Id(20L);
        when(gameRepository.findById(100L)).thenReturn(Optional.of(game));

        GameController.GameActionRequest actionReq = new GameController.GameActionRequest(
                ActionType.END_TURN, null, null, null, null);
        GameActionResult expected = GameActionResult.success(List.of());
        when(gameEngine.processAction(eq(100L), eq(10L), any(GameAction.class))).thenReturn(expected);

        GameActionResult result = controller().processAction(100L, user, actionReq);

        assertThat(result).isSameAs(expected);
    }

    @Test
    void processAction_buildsActionWithCorrectFields() {
        User user = new User();
        user.setId(10L);
        Game game = new Game();
        game.setPlayer1Id(10L);
        game.setPlayer2Id(20L);
        when(gameRepository.findById(100L)).thenReturn(Optional.of(game));

        Map<String, Object> extra = Map.of("key", "value");
        GameController.GameActionRequest actionReq = new GameController.GameActionRequest(
                ActionType.DECLARE_ATTACK, "card-1", "target-1", "Thunderbolt", extra);
        when(gameEngine.processAction(eq(100L), eq(10L), any(GameAction.class)))
                .thenReturn(GameActionResult.success(List.of()));

        controller().processAction(100L, user, actionReq);

        ArgumentCaptor<GameAction> captor = ArgumentCaptor.forClass(GameAction.class);
        verify(gameEngine).processAction(eq(100L), eq(10L), captor.capture());
        GameAction action = captor.getValue();
        assertThat(action.type()).isEqualTo(ActionType.DECLARE_ATTACK);
        assertThat(action.playerId()).isEqualTo(10L);
        assertThat(action.cardId()).isEqualTo("card-1");
        assertThat(action.targetPokemonId()).isEqualTo("target-1");
        assertThat(action.attackName()).isEqualTo("Thunderbolt");
        assertThat(action.extra()).containsEntry("key", "value");
    }

    @Test
    void processAction_rejectsNonPlayer() {
        User user = new User();
        user.setId(99L);
        Game game = new Game();
        game.setPlayer1Id(10L);
        game.setPlayer2Id(20L);
        when(gameRepository.findById(100L)).thenReturn(Optional.of(game));

        GameController.GameActionRequest actionReq = new GameController.GameActionRequest(
                ActionType.END_TURN, null, null, null, null);

        assertThatThrownBy(() -> controller().processAction(100L, user, actionReq))
                .isInstanceOf(ResponseStatusException.class)
                .matches(ex -> ((ResponseStatusException) ex).getStatusCode() == HttpStatus.FORBIDDEN);
        verifyNoInteractions(gameEngine);
    }

    @Test
    void processAction_returns404_whenGameNotFound() {
        User user = new User();
        user.setId(10L);
        when(gameRepository.findById(999L)).thenReturn(Optional.empty());

        GameController.GameActionRequest actionReq = new GameController.GameActionRequest(
                ActionType.END_TURN, null, null, null, null);

        assertThatThrownBy(() -> controller().processAction(999L, user, actionReq))
                .isInstanceOf(ResponseStatusException.class)
                .matches(ex -> ((ResponseStatusException) ex).getStatusCode() == HttpStatus.NOT_FOUND);
    }

    // ── assertPlayerInGame edge case ────────────────────────────────────

    @Test
    void getState_rejectsNullViewerId() {
        User user = new User();
        // id is null by default
        Game game = new Game();
        game.setPlayer1Id(10L);
        game.setPlayer2Id(20L);
        when(gameRepository.findById(100L)).thenReturn(Optional.of(game));

        assertThatThrownBy(() -> controller().getState(100L, user))
                .isInstanceOf(ResponseStatusException.class)
                .matches(ex -> ((ResponseStatusException) ex).getStatusCode() == HttpStatus.FORBIDDEN);
    }
}
