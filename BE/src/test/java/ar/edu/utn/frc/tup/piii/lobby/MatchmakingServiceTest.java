package ar.edu.utn.frc.tup.piii.lobby;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.decks.service.CompetitiveDeckService;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.service.GameCreationService;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.lobby.entity.QueueEntry;
import ar.edu.utn.frc.tup.piii.lobby.entity.SkillRating;
import ar.edu.utn.frc.tup.piii.lobby.dto.MatchFoundPayload;
import ar.edu.utn.frc.tup.piii.lobby.dto.MatchOpponentPayload;
import ar.edu.utn.frc.tup.piii.lobby.dto.MatchmakingEventResponse;
import ar.edu.utn.frc.tup.piii.lobby.dto.MatchmakingEventType;
import ar.edu.utn.frc.tup.piii.lobby.dto.QueueStatusResponse;
import ar.edu.utn.frc.tup.piii.lobby.repository.QueueEntryRepository;
import ar.edu.utn.frc.tup.piii.lobby.repository.SkillRatingRepository;
import ar.edu.utn.frc.tup.piii.lobby.service.MatchmakingService;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import ar.edu.utn.frc.tup.piii.shared.util.AfterCommitExecutor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.data.redis.core.ZSetOperations;
import org.springframework.http.HttpStatus;
import org.springframework.integration.support.locks.LockRegistry;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.locks.Lock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MatchmakingServiceTest {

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
        ReflectionTestUtils.setField(service, "timeoutSeconds", 30);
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
    // joinQueue
    // -------------------------------------------------------------------------

    @Test
    void joinQueue_ok_createsEntryAndAddsToRedis() {
        when(queueEntryRepo.findAllByUserIdAndStatus(1L, "WAITING")).thenReturn(List.of());
        SkillRating rating = rating(1L, 1200);
        when(skillRatingRepo.findByUserId(1L)).thenReturn(Optional.of(rating));
        QueueEntry saved = entry(1L, 1L, 1200, "WAITING");
        when(queueEntryRepo.save(any(QueueEntry.class))).thenReturn(saved);

        QueueEntry result = service.joinQueue(1L, 1L);

        assertThat(result.getStatus()).isEqualTo("WAITING");
        verify(zSetOps).add(eq("dev:matchmaking:queue"), eq("1"), eq(1200.0));
        verify(valueOps).set(contains("dev:matchmaking:timestamp:1"), anyString(), any());
    }

    @Test
    void joinQueue_createsDefaultRatingWhenAbsent() {
        when(queueEntryRepo.findAllByUserIdAndStatus(2L, "WAITING")).thenReturn(List.of());
        when(skillRatingRepo.findByUserId(2L)).thenReturn(Optional.empty());
        SkillRating created = rating(2L, 1000);
        when(skillRatingRepo.save(any(SkillRating.class))).thenReturn(created);
        when(queueEntryRepo.save(any(QueueEntry.class))).thenReturn(entry(2L, 2L, 1000, "WAITING"));

        service.joinQueue(2L, 2L);

        verify(skillRatingRepo).save(any(SkillRating.class));
        verify(zSetOps).add(anyString(), eq("2"), eq(1000.0));
    }

    @Test
    void joinQueue_alreadyInQueue_throws409() {
        when(queueEntryRepo.findAllByUserIdAndStatus(3L, "WAITING"))
            .thenReturn(List.of(entry(3L, 1L, 1000, "WAITING")));

        assertThatThrownBy(() -> service.joinQueue(3L, 1L))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);
    }

    // -------------------------------------------------------------------------
    // leaveQueue
    // -------------------------------------------------------------------------

    @Test
    void leaveQueue_ok_removesFromRedisAndCancels() {
        when(queueEntryRepo.findAllByUserIdAndStatus(1L, "WAITING"))
            .thenReturn(List.of(entry(1L, 1L, 1200, "WAITING")));

        service.leaveQueue(1L);

        verify(zSetOps).remove("dev:matchmaking:queue", "1");
        verify(redisTemplate).delete("dev:matchmaking:timestamp:1");

        ArgumentCaptor<QueueEntry> cap = ArgumentCaptor.forClass(QueueEntry.class);
        verify(queueEntryRepo).save(cap.capture());
        assertThat(cap.getValue().getStatus()).isEqualTo("CANCELLED");
    }

    // -------------------------------------------------------------------------
    // calculateWindow
    // -------------------------------------------------------------------------

    @Test
    void calculateWindow_atZeroSeconds_returnsBase() {
        assertThat(service.calculateWindow(0)).isEqualTo(100);
    }

    @Test
    void calculateWindow_at10Seconds_returns200() {
        assertThat(service.calculateWindow(10)).isEqualTo(200);
    }

    @Test
    void calculateWindow_at30Seconds_capsAt300() {
        assertThat(service.calculateWindow(30)).isEqualTo(300);
    }

    @Test
    void calculateWindow_at100Seconds_capsAt300() {
        assertThat(service.calculateWindow(100)).isEqualTo(300);
    }

    // -------------------------------------------------------------------------
    // findMatches — lock not acquired
    // -------------------------------------------------------------------------

    @Test
    void findMatches_lockNotAcquired_skipsProcessing() {
        when(mockLock.tryLock()).thenReturn(false);

        service.findMatches();

        verify(zSetOps, never()).range(anyString(), anyLong(), anyLong());
    }

    // -------------------------------------------------------------------------
    // findMatches — two compatible users matched
    // -------------------------------------------------------------------------

    @Test
    void findMatches_twoCompatibleUsers_createsMatch() {
        when(mockLock.tryLock()).thenReturn(true);

        String queueKey = "dev:matchmaking:queue";
        when(zSetOps.range(queueKey, 0, -1)).thenReturn(Set.of("1", "2"));
        when(valueOps.get("dev:matchmaking:timestamp:1")).thenReturn(
            String.valueOf(System.currentTimeMillis() - 5000));
        when(valueOps.get("dev:matchmaking:timestamp:2")).thenReturn(
            String.valueOf(System.currentTimeMillis() - 5000));
        when(zSetOps.score(queueKey, "1")).thenReturn(1200.0);
        when(zSetOps.score(queueKey, "2")).thenReturn(1250.0);
        when(zSetOps.rangeByScore(eq(queueKey), anyDouble(), anyDouble()))
            .thenReturn(Set.of("1", "2"));

        QueueEntry e1 = entry(1L, 1L, 1200, "WAITING");
        QueueEntry e2 = entry(2L, 2L, 1250, "WAITING");
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(1L, "WAITING")).thenReturn(Optional.of(e1));
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(2L, "WAITING")).thenReturn(Optional.of(e2));
        when(gameCreationService.createGame(any(Long.class), any(CreateGameRequest.class)))
            .thenReturn(new CreateGameResponse(99L, "ACTIVE"));

        service.findMatches();

        verify(gameCreationService).createGame(any(Long.class), any(CreateGameRequest.class));
        verify(zSetOps).remove(eq(queueKey), anyString(), anyString());

        ArgumentCaptor<MatchmakingEventResponse<MatchFoundPayload>> eventCap =
            ArgumentCaptor.forClass(MatchmakingEventResponse.class);
        verify(messagingTemplate).convertAndSendToUser(eq("1"), eq("/queue/matchmaking"), eventCap.capture());
        assertThat(eventCap.getValue().eventType()).isEqualTo(MatchmakingEventType.MATCH_FOUND);
        MatchFoundPayload payload = eventCap.getValue().payload();
        assertThat(payload.gameId()).isEqualTo(99L);
        assertThat(payload.opponent().rating()).isEqualTo(1250);
        assertThat(payload.opponent().league()).isEqualTo("GOLD");
    }

    // -------------------------------------------------------------------------
    // findMatches — timeout
    // -------------------------------------------------------------------------

    @Test
    void findMatches_userTimedOut_cancelsAndNotifies() {
        when(mockLock.tryLock()).thenReturn(true);

        String queueKey = "dev:matchmaking:queue";
        when(zSetOps.range(queueKey, 0, -1)).thenReturn(Set.of("5"));
        when(valueOps.get("dev:matchmaking:timestamp:5")).thenReturn(
            String.valueOf(System.currentTimeMillis() - 35_000));

        QueueEntry timedOut = entry(5L, 1L, 1000, "WAITING");
        when(queueEntryRepo.findAllByUserIdAndStatus(5L, "WAITING")).thenReturn(List.of(timedOut));

        service.findMatches();

        verify(zSetOps).remove(queueKey, "5");
        ArgumentCaptor<QueueEntry> cap = ArgumentCaptor.forClass(QueueEntry.class);
        verify(queueEntryRepo).save(cap.capture());
        assertThat(cap.getValue().getStatus()).isEqualTo("TIMEOUT");

        ArgumentCaptor<MatchmakingEventResponse<Object>> eventCap =
            ArgumentCaptor.forClass(MatchmakingEventResponse.class);
        verify(messagingTemplate).convertAndSendToUser(eq("5"), eq("/queue/matchmaking"), eventCap.capture());
        assertThat(eventCap.getValue().eventType()).isEqualTo(MatchmakingEventType.QUEUE_TIMEOUT);
    }

    // -------------------------------------------------------------------------
    // updateEloAfterMatch
    // -------------------------------------------------------------------------

    @Test
    void updateEloAfterMatch_updatesWinsLossesAndRating() {
        SkillRating winner = rating(1L, 1200);
        SkillRating loser  = rating(2L, 1200);
        when(skillRatingRepo.findByUserId(1L)).thenReturn(Optional.of(winner));
        when(skillRatingRepo.findByUserId(2L)).thenReturn(Optional.of(loser));

        service.updateEloAfterMatch(1L, 2L);

        assertThat(winner.getCurrentRating()).isGreaterThan(1200);
        assertThat(winner.getWins()).isEqualTo(1);
        assertThat(loser.getCurrentRating()).isLessThan(1200);
        assertThat(loser.getLosses()).isEqualTo(1);
        verify(skillRatingRepo).save(winner);
        verify(skillRatingRepo).save(loser);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private SkillRating rating(Long userId, int elo) {
        return SkillRating.builder()
            .id(userId).userId(userId)
            .currentRating(elo).peakRating(elo)
            .wins(0).losses(0).totalGames(0)
            .updatedAt(LocalDateTime.now())
            .build();
    }

    private QueueEntry entry(Long userId, Long deckId, int skillRating, String status) {
        return QueueEntry.builder()
            .id(userId).userId(userId).deckId(deckId)
            .skillRating(skillRating).joinTime(LocalDateTime.now())
            .status(status).build();
    }

    // -------------------------------------------------------------------------
    // getStatus
    // -------------------------------------------------------------------------

    @Test
    void getStatus_returns_in_queue_when_waiting_entry_exists() {
        QueueEntry e = entry(1L, 10L, 1200, "WAITING");
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(1L, "WAITING"))
            .thenReturn(Optional.of(e));
        when(zSetOps.rank(anyString(), anyString())).thenReturn(0L);
        when(valueOps.get(anyString())).thenReturn(null);

        var result = service.getStatus(1L);
        assertThat(result.queued()).isTrue();
    }

    @Test
    void getStatus_returns_not_in_queue_when_no_entry() {
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(1L, "WAITING"))
            .thenReturn(Optional.empty());
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeDesc(1L, "MATCHED"))
            .thenReturn(Optional.empty());

        var result = service.getStatus(1L);
        assertThat(result.queued()).isFalse();
        assertThat(result.matched()).isFalse();
    }

    @Test
    void getStatus_returns_match_found_when_active_game_exists_as_player1() {
        QueueEntry matched = entry(1L, 10L, 1200, "MATCHED");
        matched.setGameId(99L);
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(1L, "WAITING"))
            .thenReturn(Optional.empty());
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeDesc(1L, "MATCHED"))
            .thenReturn(Optional.of(matched));
        ar.edu.utn.frc.tup.piii.game.entity.Game game = new ar.edu.utn.frc.tup.piii.game.entity.Game();
        game.setPlayer1Id(1L);
        game.setPlayer2Id(2L);
        game.setStatus("ACTIVE");
        when(gameRepository.findById(99L)).thenReturn(Optional.of(game));
        when(skillRatingRepo.findByUserId(2L)).thenReturn(Optional.of(rating(2L, 1150)));

        var result = service.getStatus(1L);
        assertThat(result.matched()).isTrue();
        assertThat(result.gameId()).isEqualTo(99L);
        assertThat(result.opponentRating()).isEqualTo(1150);
        assertThat(result.opponentLeague()).isEqualTo("SILVER");
    }

    @Test
    void getStatus_returns_match_found_when_active_game_exists_as_player2() {
        QueueEntry matched = entry(2L, 10L, 1200, "MATCHED");
        matched.setGameId(99L);
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(2L, "WAITING"))
            .thenReturn(Optional.empty());
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeDesc(2L, "MATCHED"))
            .thenReturn(Optional.of(matched));
        ar.edu.utn.frc.tup.piii.game.entity.Game game = new ar.edu.utn.frc.tup.piii.game.entity.Game();
        game.setPlayer1Id(1L);
        game.setPlayer2Id(2L);
        game.setStatus("ACTIVE");
        when(gameRepository.findById(99L)).thenReturn(Optional.of(game));
        when(skillRatingRepo.findByUserId(1L)).thenReturn(Optional.empty());

        var result = service.getStatus(2L);
        assertThat(result.matched()).isTrue();
        assertThat(result.opponentRating()).isEqualTo(1000);
        assertThat(result.opponentLeague()).isEqualTo("BRONZE");
    }

    @Test
    void getStatus_returns_no_match_when_game_not_active() {
        QueueEntry matched = entry(1L, 10L, 1200, "MATCHED");
        matched.setGameId(99L);
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(1L, "WAITING"))
            .thenReturn(Optional.empty());
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeDesc(1L, "MATCHED"))
            .thenReturn(Optional.of(matched));
        ar.edu.utn.frc.tup.piii.game.entity.Game game = new ar.edu.utn.frc.tup.piii.game.entity.Game();
        game.setPlayer1Id(1L);
        game.setPlayer2Id(2L);
        game.setStatus("FINISHED"); // not ACTIVE or SETUP
        when(gameRepository.findById(99L)).thenReturn(Optional.of(game));

        var result = service.getStatus(1L);
        assertThat(result.matched()).isFalse();
    }

    @Test
    void queueStatusResponse_matchedWithoutLeague_failsFast() {
        assertThatThrownBy(() ->
            new QueueStatusResponse(false, 0, 0, 99L, true, "Ash", 1200, null))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("opponentLeague");

        assertThatThrownBy(() ->
            new QueueStatusResponse(false, 0, 0, 99L, true, "Ash", 1250, "SILVER"))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("opponentLeague");
    }

    @Test
    void matchOpponentPayload_invalidData_failsFast() {
        assertThatThrownBy(() -> MatchOpponentPayload.from(1L, "Ash", -1))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("rating");

        assertThatThrownBy(() -> new MatchOpponentPayload(1L, "Ash", 1200, null))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("league");

        assertThatThrownBy(() -> new MatchOpponentPayload(1L, "Ash", 1250, "SILVER"))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("league");
    }
}
