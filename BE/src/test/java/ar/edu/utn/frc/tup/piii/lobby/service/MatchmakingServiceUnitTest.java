package ar.edu.utn.frc.tup.piii.lobby.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.decks.service.CompetitiveDeckService;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.game.service.GameCreationService;
import ar.edu.utn.frc.tup.piii.lobby.dto.QueueStatusResponse;
import ar.edu.utn.frc.tup.piii.lobby.entity.QueueEntry;
import ar.edu.utn.frc.tup.piii.lobby.entity.SkillRating;
import ar.edu.utn.frc.tup.piii.lobby.repository.QueueEntryRepository;
import ar.edu.utn.frc.tup.piii.lobby.repository.SkillRatingRepository;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import ar.edu.utn.frc.tup.piii.shared.util.AfterCommitExecutor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.data.redis.core.ZSetOperations;
import org.springframework.integration.support.locks.LockRegistry;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.locks.Lock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MatchmakingServiceUnitTest {

    @Mock private QueueEntryRepository queueEntryRepo;
    @Mock private SkillRatingRepository skillRatingRepo;
    @Mock private GameCreationService gameCreationService;
    @Mock private LockRegistry lockRegistry;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private StringRedisTemplate redisTemplate;
    @Mock private CompetitiveDeckService competitiveDeckService;
    @Mock private UserRepository userRepository;
    @Mock private AfterCommitExecutor afterCommitExecutor;
    @Mock private GameRepository gameRepository;
    @Mock private CodemonMetrics metrics;

    @InjectMocks
    private MatchmakingService service;

    @Mock private ZSetOperations<String, String> zSetOps;
    @Mock private ValueOperations<String, String> valueOps;
    private Lock mockLock;

    @BeforeEach
    void setUp() {
        RedisKeyBuilder realKeyBuilder = new RedisKeyBuilder();
        ReflectionTestUtils.setField(realKeyBuilder, "env", "dev");
        ReflectionTestUtils.setField(service, "keyBuilder", realKeyBuilder);
        ReflectionTestUtils.setField(service, "profile", "dev");
        mockLock = mock(Lock.class);
        when(redisTemplate.opsForZSet()).thenReturn(zSetOps);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(lockRegistry.obtain(anyString())).thenReturn(mockLock);
        doAnswer(invocation -> {
            invocation.<Runnable>getArgument(0).run();
            return null;
        }).when(afterCommitExecutor).execute(any(Runnable.class));
        when(userRepository.findById(anyLong())).thenAnswer(invocation -> {
            Long id = invocation.getArgument(0);
            User user = new User();
            user.setId(id);
            user.setUsername("user-" + id);
            return Optional.of(user);
        });
    }

    // -------------------------------------------------------------------------
    // getStatus
    // -------------------------------------------------------------------------

    @Test
    void getStatus_notInQueue_returnsNotInQueue() {
        when(queueEntryRepo.findByUserIdAndStatus(5L, "WAITING")).thenReturn(Optional.empty());
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeDesc(5L, "MATCHED"))
            .thenReturn(Optional.empty());

        QueueStatusResponse status = service.getStatus(5L);

        assertThat(status.queued()).isFalse();
        assertThat(status.gameId()).isNull();
        assertThat(status.matched()).isFalse();
    }

    @Test
    void getStatus_waiting_returnsInQueue() {
        QueueEntry entry = QueueEntry.builder()
            .userId(5L).deckId(1L).skillRating(1200)
            .joinTime(LocalDateTime.now()).status("WAITING").build();
        when(queueEntryRepo.findByUserIdAndStatus(5L, "WAITING")).thenReturn(Optional.of(entry));
        when(valueOps.get(anyString())).thenReturn(String.valueOf(System.currentTimeMillis() - 3000));
        when(zSetOps.rank(anyString(), anyString())).thenReturn(0L);

        QueueStatusResponse status = service.getStatus(5L);

        assertThat(status.queued()).isTrue();
        assertThat(status.position()).isEqualTo(1);
    }

    @Test
    void getStatus_matched_withActiveGame_returnsMatchFound() {
        when(queueEntryRepo.findByUserIdAndStatus(5L, "WAITING")).thenReturn(Optional.empty());

        QueueEntry matched = QueueEntry.builder()
            .userId(5L).deckId(1L).skillRating(1200)
            .joinTime(LocalDateTime.now()).status("MATCHED")
            .gameId(99L).build();
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeDesc(5L, "MATCHED"))
            .thenReturn(Optional.of(matched));

        Game activeGame = Game.builder().id(99L).status("ACTIVE").build();
        when(gameRepository.findById(99L)).thenReturn(Optional.of(activeGame));

        QueueStatusResponse status = service.getStatus(5L);

        assertThat(status.queued()).isFalse();
        assertThat(status.gameId()).isEqualTo(99L);
        assertThat(status.matched()).isTrue();
    }

    @Test
    void getStatus_matched_withFinishedGame_returnsNotInQueue() {
        when(queueEntryRepo.findByUserIdAndStatus(5L, "WAITING")).thenReturn(Optional.empty());

        QueueEntry matched = QueueEntry.builder()
            .userId(5L).deckId(1L).skillRating(1200)
            .joinTime(LocalDateTime.now()).status("MATCHED")
            .gameId(99L).build();
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeDesc(5L, "MATCHED"))
            .thenReturn(Optional.of(matched));

        Game finishedGame = Game.builder().id(99L).status("FINISHED").build();
        when(gameRepository.findById(99L)).thenReturn(Optional.of(finishedGame));

        QueueStatusResponse status = service.getStatus(5L);

        assertThat(status.queued()).isFalse();
        assertThat(status.matched()).isFalse();
    }

    @Test
    void getStatus_matched_nullGameId_returnsNotInQueue() {
        when(queueEntryRepo.findByUserIdAndStatus(5L, "WAITING")).thenReturn(Optional.empty());

        QueueEntry matched = QueueEntry.builder()
            .userId(5L).deckId(1L).skillRating(1200)
            .joinTime(LocalDateTime.now()).status("MATCHED")
            .gameId(null).build();
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeDesc(5L, "MATCHED"))
            .thenReturn(Optional.of(matched));

        QueueStatusResponse status = service.getStatus(5L);

        assertThat(status.queued()).isFalse();
        assertThat(status.matched()).isFalse();
    }

    @Test
    void getStatus_waiting_noTimestamp_returnsZeroSeconds() {
        QueueEntry entry = QueueEntry.builder()
            .userId(5L).deckId(1L).skillRating(1200)
            .joinTime(LocalDateTime.now()).status("WAITING").build();
        when(queueEntryRepo.findByUserIdAndStatus(5L, "WAITING")).thenReturn(Optional.of(entry));
        when(valueOps.get(anyString())).thenReturn(null);
        when(zSetOps.rank(anyString(), anyString())).thenReturn(null);

        QueueStatusResponse status = service.getStatus(5L);

        assertThat(status.queued()).isTrue();
        assertThat(status.secondsWaiting()).isZero();
        assertThat(status.position()).isEqualTo(1);
    }

    // -------------------------------------------------------------------------
    // calculateWindow edge cases
    // -------------------------------------------------------------------------

    @Test
    void calculateWindow_at4Seconds_returns100() {
        assertThat(service.calculateWindow(4)).isEqualTo(100);
    }

    @Test
    void calculateWindow_at5Seconds_returns150() {
        assertThat(service.calculateWindow(5)).isEqualTo(150);
    }

    @Test
    void calculateWindow_at15Seconds_returns250() {
        assertThat(service.calculateWindow(15)).isEqualTo(250);
    }

    // -------------------------------------------------------------------------
    // updateEloAfterMatch edge cases
    // -------------------------------------------------------------------------

    @Test
    void updateEloAfterMatch_createsRatingWhenMissing() {
        when(skillRatingRepo.findByUserId(10L)).thenReturn(Optional.empty());
        when(skillRatingRepo.findByUserId(20L)).thenReturn(Optional.empty());

        SkillRating newRating1 = SkillRating.builder()
            .userId(10L).currentRating(1000).peakRating(1000)
            .wins(0).losses(0).totalGames(0)
            .updatedAt(LocalDateTime.now()).build();
        SkillRating newRating2 = SkillRating.builder()
            .userId(20L).currentRating(1000).peakRating(1000)
            .wins(0).losses(0).totalGames(0)
            .updatedAt(LocalDateTime.now()).build();

        when(skillRatingRepo.save(any(SkillRating.class)))
            .thenReturn(newRating1)
            .thenReturn(newRating2);

        service.updateEloAfterMatch(10L, 20L);

        assertThat(newRating1.getWins()).isEqualTo(1);
        assertThat(newRating2.getLosses()).isEqualTo(1);
    }

    @Test
    void updateEloAfterMatch_updatesPeakRating() {
        SkillRating winner = SkillRating.builder()
            .userId(1L).currentRating(1200).peakRating(1200)
            .wins(0).losses(0).totalGames(0)
            .updatedAt(LocalDateTime.now()).build();
        SkillRating loser = SkillRating.builder()
            .userId(2L).currentRating(1200).peakRating(1200)
            .wins(0).losses(0).totalGames(0)
            .updatedAt(LocalDateTime.now()).build();

        when(skillRatingRepo.findByUserId(1L)).thenReturn(Optional.of(winner));
        when(skillRatingRepo.findByUserId(2L)).thenReturn(Optional.of(loser));

        service.updateEloAfterMatch(1L, 2L);

        assertThat(winner.getPeakRating()).isGreaterThanOrEqualTo(winner.getCurrentRating());
    }

    @Test
    void updateEloAfterMatch_loserRatingFloorAtZero() {
        SkillRating winner = SkillRating.builder()
            .userId(1L).currentRating(2000).peakRating(2000)
            .wins(0).losses(0).totalGames(0)
            .updatedAt(LocalDateTime.now()).build();
        SkillRating loser = SkillRating.builder()
            .userId(2L).currentRating(5).peakRating(100)
            .wins(0).losses(0).totalGames(0)
            .updatedAt(LocalDateTime.now()).build();

        when(skillRatingRepo.findByUserId(1L)).thenReturn(Optional.of(winner));
        when(skillRatingRepo.findByUserId(2L)).thenReturn(Optional.of(loser));

        service.updateEloAfterMatch(1L, 2L);

        assertThat(loser.getCurrentRating()).isGreaterThanOrEqualTo(0);
    }

    // -------------------------------------------------------------------------
    // leaveQueue: user not in queue
    // -------------------------------------------------------------------------

    @Test
    void leaveQueue_notInQueue_removesFromRedisOnly() {
        when(queueEntryRepo.findByUserIdAndStatus(5L, "WAITING")).thenReturn(Optional.empty());

        service.leaveQueue(5L);

        verify(zSetOps).remove("dev:matchmaking:queue", "5");
        verify(queueEntryRepo, never()).save(any());
    }

    // -------------------------------------------------------------------------
    // findMatches: empty queue
    // -------------------------------------------------------------------------

    @Test
    void findMatches_emptyQueue_doesNothing() {
        when(mockLock.tryLock()).thenReturn(true);
        when(zSetOps.range("dev:matchmaking:queue", 0, -1)).thenReturn(Set.of());

        service.findMatches();

        verify(gameCreationService, never()).createGame(any(), any());
    }

    @Test
    void findMatches_nullQueue_doesNothing() {
        when(mockLock.tryLock()).thenReturn(true);
        when(zSetOps.range("dev:matchmaking:queue", 0, -1)).thenReturn(null);

        service.findMatches();

        verify(gameCreationService, never()).createGame(any(), any());
    }

    @Test
    void findMatches_singleUser_noMatch() {
        when(mockLock.tryLock()).thenReturn(true);

        String queueKey = "dev:matchmaking:queue";
        when(zSetOps.range(queueKey, 0, -1)).thenReturn(Set.of("1"));
        when(valueOps.get("dev:matchmaking:timestamp:1"))
            .thenReturn(String.valueOf(System.currentTimeMillis() - 5000));
        when(zSetOps.score(queueKey, "1")).thenReturn(1200.0);
        when(zSetOps.rangeByScore(anyString(), any(double.class), any(double.class)))
            .thenReturn(Set.of("1"));

        service.findMatches();

        verify(gameCreationService, never()).createGame(any(), any());
    }

    @Test
    void findMatches_nullScore_skipsUser() {
        when(mockLock.tryLock()).thenReturn(true);

        String queueKey = "dev:matchmaking:queue";
        when(zSetOps.range(queueKey, 0, -1)).thenReturn(Set.of("1"));
        when(valueOps.get("dev:matchmaking:timestamp:1"))
            .thenReturn(String.valueOf(System.currentTimeMillis() - 5000));
        when(zSetOps.score(queueKey, "1")).thenReturn(null);

        service.findMatches();

        verify(gameCreationService, never()).createGame(any(), any());
    }

    // -------------------------------------------------------------------------
    // getStatus: SETUP game also counts as matchFound
    // -------------------------------------------------------------------------

    @Test
    void getStatus_matched_withSetupGame_returnsMatchFound() {
        when(queueEntryRepo.findByUserIdAndStatus(5L, "WAITING")).thenReturn(Optional.empty());

        QueueEntry matched = QueueEntry.builder()
            .userId(5L).deckId(1L).skillRating(1200)
            .joinTime(LocalDateTime.now()).status("MATCHED")
            .gameId(99L).build();
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeDesc(5L, "MATCHED"))
            .thenReturn(Optional.of(matched));

        Game setupGame = Game.builder().id(99L).status("SETUP").build();
        when(gameRepository.findById(99L)).thenReturn(Optional.of(setupGame));

        QueueStatusResponse status = service.getStatus(5L);

        assertThat(status.matched()).isTrue();
        assertThat(status.gameId()).isEqualTo(99L);
    }
}
