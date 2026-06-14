package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.EventPublisherPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.MatchClosurePort;
import ar.edu.utn.frc.tup.piii.game.engine.port.SnapshotRepositoryPort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.integration.support.locks.LockRegistry;
import org.springframework.scheduling.TaskScheduler;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.locks.Lock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GameEngineConcedeTest {

    private static final long GAME_ID  = 42L;
    private static final long PLAYER1  = 1L;
    private static final long PLAYER2  = 2L;

    private SnapshotRepositoryPort snapshotRepo;
    private GameEngine engine;

    @BeforeEach
    void setUp() {
        snapshotRepo = mock(SnapshotRepositoryPort.class);
        EventPublisherPort eventPublisher = mock(EventPublisherPort.class);
        LockRegistry lockRegistry = mock(LockRegistry.class);
        Lock mockLock = mock(Lock.class);
        when(lockRegistry.obtain(anyString())).thenReturn(mockLock);

        engine = new GameEngine(
            new CardHandlerRegistry(List.of()),
            snapshotRepo,
            eventPublisher,
            lockRegistry,
            mock(AttackEffectRepositoryPort.class),
            mock(MatchClosurePort.class),
            mock(ar.edu.utn.frc.tup.piii.game.repository.GameRepository.class),
            mock(TaskScheduler.class),
            "test"
        );
    }

    private GameContext buildCtx(String stateName) {
        return GameContext.builder()
            .gameId(GAME_ID)
            .player1Id(PLAYER1)
            .player2Id(PLAYER2)
            .matchType("PVP")
            .currentTurnPlayerId(PLAYER1)
            .turnNumber(2)
            .currentStateName(stateName)
            .board(GameBoard.builder()
                .player1Board(PlayerBoard.builder()
                    .userId(PLAYER1).hand(List.of()).deck(List.of("d1")).prizes(List.of("p1")).build())
                .player2Board(PlayerBoard.builder()
                    .userId(PLAYER2).hand(List.of()).deck(List.of("d2")).prizes(List.of("p2")).build())
                .build())
            .build();
    }

    @Test
    void concede_from_main_phase_sets_finished_and_opponent_wins() {
        GameContext ctx = buildCtx("MAIN_PHASE");
        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx));

        GameActionResult result = engine.processAction(
            GAME_ID, PLAYER1, new GameAction(ActionType.CONCEDE, PLAYER1, null, null, null, null));

        assertThat(result.success()).isTrue();
        assertThat(ctx.isFinished()).isTrue();
        assertThat(ctx.getWinnerId()).isEqualTo(PLAYER2);
        assertThat(ctx.getLoserId()).isEqualTo(PLAYER1);
    }

    @Test
    void concede_from_setup_state_is_intercepted_before_state_handler() {
        GameContext ctx = buildCtx("SETUP");
        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx));

        GameActionResult result = engine.processAction(
            GAME_ID, PLAYER2, new GameAction(ActionType.CONCEDE, PLAYER2, null, null, null, null));

        assertThat(result.success()).isTrue();
        assertThat(ctx.isFinished()).isTrue();
        assertThat(ctx.getWinnerId()).isEqualTo(PLAYER1);
    }

    @Test
    void double_concede_second_call_returns_failure() {
        GameContext ctx = buildCtx("MAIN_PHASE");
        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx));

        engine.processAction(
            GAME_ID, PLAYER1, new GameAction(ActionType.CONCEDE, PLAYER1, null, null, null, null));

        // ctx is now finished; second call must be rejected
        GameActionResult second = engine.processAction(
            GAME_ID, PLAYER1, new GameAction(ActionType.CONCEDE, PLAYER1, null, null, null, null));

        assertThat(second.success()).isFalse();
        assertThat(second.error()).isEqualTo("Game is already finished");
    }
}
