package ar.edu.utn.frc.tup.piii.lobby;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.decks.service.CompetitiveDeckService;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.service.GameCreationService;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.lobby.dto.MatchFoundPayload;
import ar.edu.utn.frc.tup.piii.lobby.dto.MatchmakingEventResponse;
import ar.edu.utn.frc.tup.piii.lobby.dto.MatchmakingEventType;
import ar.edu.utn.frc.tup.piii.lobby.dto.QueueStatusResponse;
import ar.edu.utn.frc.tup.piii.lobby.entity.QueueEntry;
import ar.edu.utn.frc.tup.piii.lobby.entity.SkillRating;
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
import org.springframework.integration.support.locks.LockRegistry;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.locks.Lock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * SMOKE check for GATE 3+4 (PASO_S07_SMOKE_A):
 * Full matchmaking flow — two users join, findMatches runs,
 * queue is cleared, getStatus returns matched=true.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MatchmakingIntegrationTest {

    private static final Long USER1   = 1L;
    private static final Long USER2   = 2L;
    private static final Long DECK1   = 10L;
    private static final Long DECK2   = 20L;
    private static final Long GAME_ID = 55L;
    private static final int  ELO     = 1000;

    @Mock private QueueEntryRepository    queueEntryRepo;
    @Mock private SkillRatingRepository   skillRatingRepo;
    @Mock private GameCreationService     gameCreationService;
    @Mock private LockRegistry            lockRegistry;
    @Mock private SimpMessagingTemplate   messagingTemplate;
    @Mock private StringRedisTemplate     redisTemplate;
    @Mock private CompetitiveDeckService competitiveDeckService;
    @Mock private UserRepository userRepository;
    @Mock private AfterCommitExecutor afterCommitExecutor;
    @Mock private GameRepository gameRepository;
    @Mock private CodemonMetrics metrics;

    @InjectMocks
    private MatchmakingService service;

    @Mock private ZSetOperations<String, String> zSetOps;
    @Mock private ValueOperations<String, String> valueOps;

    private static final String QUEUE_KEY = "dev:matchmaking:queue";

    @BeforeEach
    void setUp() {
        RedisKeyBuilder keyBuilder = new RedisKeyBuilder();
        ReflectionTestUtils.setField(keyBuilder, "env", "dev");
        ReflectionTestUtils.setField(service, "keyBuilder", keyBuilder);
        ReflectionTestUtils.setField(service, "profile", "dev");
        ReflectionTestUtils.setField(service, "timeoutSeconds", 30);

        Lock lock = mock(Lock.class);
        when(lock.tryLock()).thenReturn(true);
        when(lockRegistry.obtain(anyString())).thenReturn(lock);

        when(redisTemplate.opsForZSet()).thenReturn(zSetOps);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        doAnswer(invocation -> {
            invocation.<Runnable>getArgument(0).run();
            return null;
        }).when(afterCommitExecutor).execute(any(Runnable.class));
        when(userRepository.findById(any())).thenAnswer(invocation -> {
            Long id = invocation.getArgument(0);
            User user = new User();
            user.setId(id);
            user.setUsername("user-" + id);
            return Optional.of(user);
        });
    }

    @Test
    void fullFlow_twoUsersJoinAndMatch_queueEmptyAndStatusMatched() {
        // -- Phase 1: both users join the queue --

        when(queueEntryRepo.findAllByUserIdAndStatus(USER1, "WAITING")).thenReturn(List.of());
        when(queueEntryRepo.findAllByUserIdAndStatus(USER2, "WAITING")).thenReturn(List.of());

        SkillRating r1 = rating(USER1, ELO);
        SkillRating r2 = rating(USER2, ELO);
        when(skillRatingRepo.findByUserId(USER1)).thenReturn(Optional.of(r1));
        when(skillRatingRepo.findByUserId(USER2)).thenReturn(Optional.of(r2));

        QueueEntry e1 = entry(USER1, DECK1, ELO, "WAITING");
        QueueEntry e2 = entry(USER2, DECK2, ELO, "WAITING");
        when(queueEntryRepo.save(any(QueueEntry.class))).thenReturn(e1, e2);

        service.joinQueue(USER1, DECK1);
        service.joinQueue(USER2, DECK2);

        verify(zSetOps).add(eq(QUEUE_KEY), eq(USER1.toString()), eq((double) ELO));
        verify(zSetOps).add(eq(QUEUE_KEY), eq(USER2.toString()), eq((double) ELO));

        // -- Phase 2: findMatches creates a match --

        when(zSetOps.range(QUEUE_KEY, 0, -1)).thenReturn(Set.of(USER1.toString(), USER2.toString()));
        when(valueOps.get("dev:matchmaking:timestamp:" + USER1))
            .thenReturn(String.valueOf(System.currentTimeMillis() - 3000));
        when(valueOps.get("dev:matchmaking:timestamp:" + USER2))
            .thenReturn(String.valueOf(System.currentTimeMillis() - 3000));
        when(zSetOps.score(QUEUE_KEY, USER1.toString())).thenReturn((double) ELO);
        when(zSetOps.score(QUEUE_KEY, USER2.toString())).thenReturn((double) ELO);
        when(zSetOps.rangeByScore(eq(QUEUE_KEY), anyDouble(), anyDouble()))
            .thenReturn(Set.of(USER1.toString(), USER2.toString()));

        QueueEntry matched1 = entry(USER1, DECK1, ELO, "MATCHED");
        QueueEntry matched2 = entry(USER2, DECK2, ELO, "MATCHED");
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(USER1, "WAITING")).thenReturn(Optional.of(e1));
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(USER2, "WAITING")).thenReturn(Optional.of(e2));
        when(queueEntryRepo.save(any(QueueEntry.class))).thenReturn(matched1, matched2);
        when(gameCreationService.createGame(any(Long.class), any(CreateGameRequest.class)))
            .thenReturn(new CreateGameResponse(GAME_ID, "ACTIVE"));

        service.findMatches();

        // Queue entries for both users removed from Redis sorted set
        ArgumentCaptor<Object[]> removeCaptor = ArgumentCaptor.forClass(Object[].class);
        verify(zSetOps).remove(eq(QUEUE_KEY), removeCaptor.capture());
        List<Object> removed = List.of(removeCaptor.getValue());
        assertThat(removed).containsExactlyInAnyOrder(USER1.toString(), USER2.toString());

        // Game was created with one of the two users as initiator
        verify(gameCreationService).createGame(any(Long.class), any(CreateGameRequest.class));

        // MATCH_FOUND event uses eventType (not type) and was sent to at least one user
        ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);
        verify(messagingTemplate, atLeastOnce())
            .convertAndSendToUser(anyString(), eq("/queue/matchmaking"), eventCaptor.capture());
        Object event = eventCaptor.getValue();
        assertThat(event).isInstanceOf(MatchmakingEventResponse.class);
        @SuppressWarnings("unchecked")
        MatchmakingEventResponse<MatchFoundPayload> eventResponse =
            (MatchmakingEventResponse<MatchFoundPayload>) event;
        assertThat(eventResponse.eventType()).isEqualTo(MatchmakingEventType.MATCH_FOUND);
        assertThat(eventResponse.payload().gameId()).isEqualTo(GAME_ID);
        assertThat(eventResponse.payload().opponent().rating()).isEqualTo(ELO);
        assertThat(eventResponse.payload().opponent().league()).isEqualTo("BRONZE");

        // -- Phase 3: getStatus returns matched=true --

        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(USER1, "WAITING")).thenReturn(Optional.empty());
        matched1.setGameId(GAME_ID);
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeDesc(USER1, "MATCHED"))
            .thenReturn(Optional.of(matched1));
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(Game.builder()
            .id(GAME_ID)
            .player1Id(USER1)
            .player2Id(USER2)
            .status("ACTIVE")
            .build()));
        when(skillRatingRepo.findByUserId(USER2)).thenReturn(Optional.of(rating(USER2, ELO)));

        QueueStatusResponse status = service.getStatus(USER1);

        assertThat(status.queued()).isFalse();
        assertThat(status.matched()).isTrue();
    }

    @Test
    void joinQueue_response_hasQueuedTrue() {
        when(queueEntryRepo.findAllByUserIdAndStatus(USER1, "WAITING")).thenReturn(List.of());
        SkillRating r1 = rating(USER1, ELO);
        when(skillRatingRepo.findByUserId(USER1)).thenReturn(Optional.of(r1));
        QueueEntry saved = entry(USER1, DECK1, ELO, "WAITING");
        when(queueEntryRepo.save(any(QueueEntry.class))).thenReturn(saved);

        service.joinQueue(USER1, DECK1);

        // After joining, getStatus returns queued=true
        when(queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(USER1, "WAITING")).thenReturn(Optional.of(saved));
        when(valueOps.get("dev:matchmaking:timestamp:" + USER1))
            .thenReturn(String.valueOf(System.currentTimeMillis()));
        when(zSetOps.rank(QUEUE_KEY, USER1.toString())).thenReturn(0L);

        QueueStatusResponse status = service.getStatus(USER1);

        assertThat(status.queued()).isTrue();
        assertThat(status.matched()).isFalse();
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
}
