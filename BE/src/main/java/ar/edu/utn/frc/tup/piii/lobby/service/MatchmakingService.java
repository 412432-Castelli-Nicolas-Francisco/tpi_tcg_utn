package ar.edu.utn.frc.tup.piii.lobby.service;

import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.decks.service.CompetitiveDeckService;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.progression.ProgressionCalculator;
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
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.integration.support.locks.LockRegistry;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.locks.Lock;

@Slf4j
@Service
@RequiredArgsConstructor
public class MatchmakingService {

    private static final int WINDOW_BASE          = 100;
    private static final int WINDOW_STEP          = 50;
    private static final int WINDOW_STEP_INTERVAL = 5;
    private static final int WINDOW_MAX           = 300;
    private static final int ELO_K_FACTOR         = 32;
    private static final int ELO_DEFAULT          = 1000;

    private final QueueEntryRepository queueEntryRepo;
    private final SkillRatingRepository skillRatingRepo;
    private final GameCreationService gameCreationService;
    private final LockRegistry lockRegistry;
    private final SimpMessagingTemplate messagingTemplate;
    private final StringRedisTemplate redisTemplate;
    private final RedisKeyBuilder keyBuilder;
    private final CodemonMetrics metrics;
    private final CompetitiveDeckService competitiveDeckService;
    private final UserRepository userRepository;
    private final AfterCommitExecutor afterCommitExecutor;
    private final GameRepository gameRepository;

    @Value("${spring.profiles.active:dev}")
    private String profile;

    @Value("${codemon.matchmaking.timeout-seconds:300}")
    private int timeoutSeconds;

    // -------------------------------------------------------------------------
    // Public API
    // -------------------------------------------------------------------------

    @Transactional
    public QueueEntry joinQueue(Long userId, Long deckId) {
        competitiveDeckService.requireValidOwnedDeck(userId, deckId);
        if (!queueEntryRepo.findAllByUserIdAndStatus(userId, "WAITING").isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "User is already in queue");
        }

        SkillRating rating = skillRatingRepo.findByUserId(userId)
            .orElseGet(() -> skillRatingRepo.save(SkillRating.builder()
                .userId(userId)
                .currentRating(ELO_DEFAULT)
                .peakRating(ELO_DEFAULT)
                .wins(0).losses(0).totalGames(0)
                .updatedAt(LocalDateTime.now())
                .build()));

        QueueEntry entry = queueEntryRepo.save(QueueEntry.builder()
            .userId(userId)
            .deckId(deckId)
            .skillRating(rating.getCurrentRating())
            .joinTime(LocalDateTime.now())
            .status("WAITING")
            .build());

        redisTemplate.opsForZSet().add(
            keyBuilder.build("matchmaking", "queue"),
            userId.toString(),
            rating.getCurrentRating()
        );
        redisTemplate.opsForValue().set(
            keyBuilder.build("matchmaking", "timestamp", userId.toString()),
            String.valueOf(System.currentTimeMillis()),
            Duration.ofMinutes(10)
        );

        metrics.recordUserJoinedQueue();
        log.info("User {} joined matchmaking queue (ELO={})", userId, rating.getCurrentRating());
        return entry;
    }

    @Transactional
    public void leaveQueue(Long userId) {
        dequeueFromRedis(userId);
        queueEntryRepo.findAllByUserIdAndStatus(userId, "WAITING").forEach(e -> {
            e.setStatus("CANCELLED");
            queueEntryRepo.save(e);
        });
        metrics.recordUserLeftQueue();
        log.info("User {} left matchmaking queue", userId);
    }

    @Transactional(readOnly = true)
    public QueueStatusResponse getStatus(Long userId) {
        Optional<QueueEntry> waiting = queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(userId, "WAITING");
        if (waiting.isPresent()) {
            long secondsWaiting = calculateSecondsWaiting(userId);
            int position = estimatePosition(userId, waiting.get().getSkillRating());
            return new QueueStatusResponse(true, position, (int) secondsWaiting, null, false, null, null, null);
        }
        Optional<QueueEntry> matched =
            queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeDesc(userId, "MATCHED");
        if (matched.isPresent() && matched.get().getGameId() != null) {
            var gameOpt = gameRepository.findById(matched.get().getGameId())
                .filter(game -> "ACTIVE".equals(game.getStatus()) || "SETUP".equals(game.getStatus()));
            if (gameOpt.isPresent()) {
                var game = gameOpt.get();
                Long opponentId = userId.equals(game.getPlayer1Id()) ? game.getPlayer2Id() : game.getPlayer1Id();
                String opponentUsername = opponentId != null
                    ? userRepository.findById(opponentId).map(u -> u.getUsername()).orElse(null)
                    : null;
                Integer opponentRating = opponentId != null ? currentRatingOrDefault(opponentId) : null;
                String opponentLeague = opponentRating != null
                    ? ProgressionCalculator.leagueFor(opponentRating)
                    : null;
                return new QueueStatusResponse(
                    false, 0, 0, matched.get().getGameId(), true,
                    opponentUsername, opponentRating, opponentLeague);
            }
        }
        return new QueueStatusResponse(false, 0, 0, null, false, null, null, null);
    }

    @Scheduled(fixedRate = 3000)
    public void findMatches() {
        Lock lock = lockRegistry.obtain(profile + ":lock:matchmaking:tick");
        if (!lock.tryLock()) {
            return;
        }
        try {
            processQueue();
        } finally {
            lock.unlock();
        }
    }

    // -------------------------------------------------------------------------
    // ELO update — wired by PASO_S09_01
    // -------------------------------------------------------------------------

    @Transactional
    public void updateEloAfterMatch(Long winnerId, Long loserId) {
        SkillRating winner = getOrCreateRating(winnerId);
        SkillRating loser  = getOrCreateRating(loserId);

        double winnerNew = computeNewElo(winner.getCurrentRating(), loser.getCurrentRating(), 1.0);
        double loserNew  = computeNewElo(loser.getCurrentRating(), winner.getCurrentRating(), 0.0);

        winner.setCurrentRating((int) Math.round(winnerNew));
        if (winner.getCurrentRating() > winner.getPeakRating()) {
            winner.setPeakRating(winner.getCurrentRating());
        }
        winner.setWins(winner.getWins() + 1);
        winner.setTotalGames(winner.getTotalGames() + 1);
        winner.setUpdatedAt(LocalDateTime.now());

        loser.setCurrentRating(Math.max(0, (int) Math.round(loserNew)));
        loser.setLosses(loser.getLosses() + 1);
        loser.setTotalGames(loser.getTotalGames() + 1);
        loser.setUpdatedAt(LocalDateTime.now());

        skillRatingRepo.save(winner);
        skillRatingRepo.save(loser);

        log.info("ELO updated: winner {} {} -> {}, loser {} {} -> {}",
            winnerId, (int) Math.round(winnerNew - ELO_K_FACTOR), winner.getCurrentRating(),
            loserId,  (int) Math.round(loserNew  + ELO_K_FACTOR), loser.getCurrentRating());
    }

    // -------------------------------------------------------------------------
    // Package-visible for unit tests
    // -------------------------------------------------------------------------

    public int calculateWindow(int secondsWaiting) {
        return Math.min(WINDOW_BASE + (secondsWaiting / WINDOW_STEP_INTERVAL) * WINDOW_STEP, WINDOW_MAX);
    }

    // -------------------------------------------------------------------------
    // Queue processing
    // -------------------------------------------------------------------------

    private void processQueue() {
        String queueKey = keyBuilder.build("matchmaking", "queue");
        Set<String> members = redisTemplate.opsForZSet().range(queueKey, 0, -1);
        if (members == null || members.isEmpty()) return;

        Set<Long> processed = new HashSet<>();

        for (String member : members) {
            Long userId = Long.parseLong(member);
            if (processed.contains(userId)) continue;

            long secondsWaiting = calculateSecondsWaiting(userId);

            if (secondsWaiting >= timeoutSeconds) {
                handleTimeout(userId, queueKey);
                processed.add(userId);
                continue;
            }

            Double score = redisTemplate.opsForZSet().score(queueKey, member);
            if (score == null) continue;

            int window = calculateWindow((int) secondsWaiting);
            Set<String> candidates = redisTemplate.opsForZSet()
                .rangeByScore(queueKey, score - window, score + window);

            if (candidates == null) continue;

            Optional<Long> opponent = candidates.stream()
                .map(Long::parseLong)
                .filter(id -> !id.equals(userId) && !processed.contains(id))
                .findFirst();

            if (opponent.isPresent()) {
                createMatch(userId, opponent.get(), queueKey);
                processed.add(userId);
                processed.add(opponent.get());
            }
        }
    }

    private void handleTimeout(Long userId, String queueKey) {
        redisTemplate.opsForZSet().remove(queueKey, userId.toString());
        redisTemplate.delete(keyBuilder.build("matchmaking", "timestamp", userId.toString()));

        queueEntryRepo.findAllByUserIdAndStatus(userId, "WAITING").forEach(e -> {
            e.setStatus("TIMEOUT");
            queueEntryRepo.save(e);
        });

        String timestamp = LocalDateTime.now().toInstant(ZoneOffset.UTC).toString();
        Map<String, Object> timeoutEvent = new HashMap<>();
        timeoutEvent.put("eventType",           "QUEUE_TIMEOUT");
        timeoutEvent.put("gameId",              null);
        timeoutEvent.put("timestamp",           timestamp);
        timeoutEvent.put("payload",             Map.of());
        timeoutEvent.put("private",             true);
        timeoutEvent.put("privateTargetUserId", userId);
        afterCommitExecutor.execute(() ->
            messagingTemplate.convertAndSendToUser(
                userId.toString(), "/queue/matchmaking", timeoutEvent));
        metrics.recordQueueTimeout();
        log.info("User {} timed out from matchmaking queue", userId);
    }

    private void createMatch(Long user1Id, Long user2Id, String queueKey) {
        QueueEntry entry1 = queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(user1Id, "WAITING")
            .orElseThrow(() -> new IllegalStateException("QueueEntry not found for user " + user1Id));
        QueueEntry entry2 = queueEntryRepo.findFirstByUserIdAndStatusOrderByJoinTimeAsc(user2Id, "WAITING")
            .orElseThrow(() -> new IllegalStateException("QueueEntry not found for user " + user2Id));

        CreateGameResponse gameResponse = gameCreationService.createGame(user1Id,
            new CreateGameRequest(entry1.getDeckId(), "QUEUE", null, user2Id, entry2.getDeckId(), null));

        entry1.setStatus("MATCHED");
        entry2.setStatus("MATCHED");
        entry1.setGameId(gameResponse.gameId());
        entry2.setGameId(gameResponse.gameId());
        queueEntryRepo.save(entry1);
        queueEntryRepo.save(entry2);

        redisTemplate.opsForZSet().remove(queueKey, user1Id.toString(), user2Id.toString());
        redisTemplate.delete(keyBuilder.build("matchmaking", "timestamp", user1Id.toString()));
        redisTemplate.delete(keyBuilder.build("matchmaking", "timestamp", user2Id.toString()));

        String timestamp = LocalDateTime.now().toInstant(ZoneOffset.UTC).toString();
        Map<String, Object> event = Map.of(
            "eventType", "MATCH_FOUND",
            "timestamp", timestamp,
            "payload", matchPayload(gameResponse.gameId(), user2Id, entry2.getSkillRating())
        );
        Map<String, Object> event2 = Map.of(
            "eventType", "MATCH_FOUND",
            "timestamp", timestamp,
            "payload", matchPayload(gameResponse.gameId(), user1Id, entry1.getSkillRating())
        );
        afterCommitExecutor.execute(() -> {
            messagingTemplate.convertAndSendToUser(
                user1Id.toString(), "/queue/matchmaking", event);
            messagingTemplate.convertAndSendToUser(
                user2Id.toString(), "/queue/matchmaking", event2);
        });

        Duration waitTime = Duration.between(entry1.getJoinTime(), LocalDateTime.now());
        metrics.recordMatchFound(waitTime);
        log.info("Match created: game {} — users {} vs {}", gameResponse.gameId(), user1Id, user2Id);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private long calculateSecondsWaiting(Long userId) {
        String val = redisTemplate.opsForValue()
            .get(keyBuilder.build("matchmaking", "timestamp", userId.toString()));
        if (val == null) return 0;
        long joinEpoch = Long.parseLong(val);
        return (System.currentTimeMillis() - joinEpoch) / 1000;
    }

    private int estimatePosition(Long userId, int skillRating) {
        String queueKey = keyBuilder.build("matchmaking", "queue");
        Long rank = redisTemplate.opsForZSet().rank(queueKey, userId.toString());
        return rank != null ? rank.intValue() + 1 : 1;
    }

    private void dequeueFromRedis(Long userId) {
        redisTemplate.opsForZSet().remove(
            keyBuilder.build("matchmaking", "queue"), userId.toString()
        );
        redisTemplate.delete(keyBuilder.build("matchmaking", "timestamp", userId.toString()));
    }

    private SkillRating getOrCreateRating(Long userId) {
        return skillRatingRepo.findByUserId(userId)
            .orElseGet(() -> skillRatingRepo.save(SkillRating.builder()
                .userId(userId)
                .currentRating(ELO_DEFAULT).peakRating(ELO_DEFAULT)
                .wins(0).losses(0).totalGames(0)
                .updatedAt(LocalDateTime.now())
                .build()));
    }

    private int currentRatingOrDefault(Long userId) {
        return skillRatingRepo.findByUserId(userId)
            .map(SkillRating::getCurrentRating)
            .orElse(ELO_DEFAULT);
    }

    private double computeNewElo(int selfRating, int opponentRating, double result) {
        double expected = 1.0 / (1.0 + Math.pow(10, (opponentRating - selfRating) / 400.0));
        return selfRating + ELO_K_FACTOR * (result - expected);
    }

    private Map<String, Object> matchPayload(Long gameId, Long opponentId, int rating) {
        String username = userRepository.findById(opponentId)
            .map(user -> user.getUsername())
            .orElse("Player " + opponentId);
        return Map.of(
            "gameId", gameId,
            "opponent", Map.of(
                "userId", opponentId,
                "username", username,
                "rating", rating,
                "league", ProgressionCalculator.leagueFor(rating)
            )
        );
    }
}
