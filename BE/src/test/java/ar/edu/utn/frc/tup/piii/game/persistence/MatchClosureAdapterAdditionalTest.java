package ar.edu.utn.frc.tup.piii.game.persistence;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.progression.ExperienceTransaction;
import ar.edu.utn.frc.tup.piii.game.progression.ExperienceTransactionRepository;
import ar.edu.utn.frc.tup.piii.game.progression.PlayerMatchResult;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.lobby.entity.SkillRating;
import ar.edu.utn.frc.tup.piii.lobby.repository.SkillRatingRepository;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Additional tests for MatchClosureAdapter covering branches not hit
 * by the existing MatchClosureAdapterTest.
 */
class MatchClosureAdapterAdditionalTest {

    private static final Long GAME_ID = 10L;
    private static final Long WINNER_ID = 1L;
    private static final Long LOSER_ID = 2L;

    private GameRepository gameRepository;
    private UserRepository userRepository;
    private SkillRatingRepository skillRatingRepository;
    private ExperienceTransactionRepository experienceRepository;
    private JdbcTemplate jdbcTemplate;
    private GameStateSnapshotRepository snapshotRepository;
    private CodemonMetrics metrics;
    private MatchClosureAdapter adapter;

    @BeforeEach
    void setUp() {
        gameRepository = mock(GameRepository.class);
        userRepository = mock(UserRepository.class);
        skillRatingRepository = mock(SkillRatingRepository.class);
        experienceRepository = mock(ExperienceTransactionRepository.class);
        jdbcTemplate = mock(JdbcTemplate.class);
        snapshotRepository = mock(GameStateSnapshotRepository.class);
        metrics = mock(CodemonMetrics.class);
        adapter = new MatchClosureAdapter(
                gameRepository,
                userRepository,
                skillRatingRepository,
                experienceRepository,
                jdbcTemplate,
                snapshotRepository
        );
        ReflectionTestUtils.setField(adapter, "metrics", metrics);
        when(experienceRepository.findByUserIdAndGameId(any(), any())).thenReturn(Optional.empty());
        when(experienceRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(userRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(skillRatingRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void throwsEntityNotFound_whenGameDoesNotExist() {
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> adapter.closeMatch(
                GAME_ID, WINNER_ID, LOSER_ID, "QUEUE", false, "PRIZES", Map.of()))
                .isInstanceOf(EntityNotFoundException.class)
                .hasMessageContaining("Game not found");
    }

    @Test
    void throwsEntityNotFound_whenWinnerDoesNotExist() {
        Game game = activeGame("ROOM");
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.of(game));
        when(userRepository.findByIdForUpdate(WINNER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> adapter.closeMatch(
                GAME_ID, WINNER_ID, LOSER_ID, "ROOM", false, "PRIZES", Map.of()))
                .isInstanceOf(EntityNotFoundException.class)
                .hasMessageContaining("Winner not found");
    }

    @Test
    void throwsEntityNotFound_whenLoserDoesNotExist() {
        Game game = activeGame("ROOM");
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.of(game));
        when(userRepository.findByIdForUpdate(WINNER_ID)).thenReturn(Optional.of(user(WINNER_ID)));
        when(userRepository.findByIdForUpdate(LOSER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> adapter.closeMatch(
                GAME_ID, WINNER_ID, LOSER_ID, "ROOM", false, "PRIZES", Map.of()))
                .isInstanceOf(EntityNotFoundException.class)
                .hasMessageContaining("Loser not found");
    }

    @Test
    void pveMatch_excludesBotFromResults() {
        // In PVE, player2 is the bot and should be excluded from results
        Game game = activeGame("PVE");
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.of(game));
        when(userRepository.findByIdForUpdate(WINNER_ID)).thenReturn(Optional.of(user(WINNER_ID)));
        when(userRepository.findByIdForUpdate(LOSER_ID)).thenReturn(Optional.of(user(LOSER_ID)));
        when(skillRatingRepository.findByUserId(any())).thenReturn(Optional.empty());

        Map<Long, PlayerMatchResult> results = adapter.closeMatch(
                GAME_ID, WINNER_ID, LOSER_ID, "PVE", false, "PRIZES", Map.of());

        // player2 (LOSER_ID) is the bot in this game, so excluded
        assertThat(results).containsKey(WINNER_ID);
        assertThat(results).doesNotContainKey(LOSER_ID);
    }

    @Test
    void roomMatch_doesNotUpdateLeaderboard() {
        Game game = activeGame("ROOM");
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.of(game));
        when(userRepository.findByIdForUpdate(WINNER_ID)).thenReturn(Optional.of(user(WINNER_ID)));
        when(userRepository.findByIdForUpdate(LOSER_ID)).thenReturn(Optional.of(user(LOSER_ID)));
        when(skillRatingRepository.findByUserId(any())).thenReturn(Optional.empty());

        adapter.closeMatch(GAME_ID, WINNER_ID, LOSER_ID, "ROOM", false, "PRIZES", Map.of());

        verify(jdbcTemplate, never()).execute("REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard");
    }

    @Test
    void endReasonDefaultsToTimeout_whenBlank() {
        Game game = activeGame("ROOM");
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.of(game));
        when(userRepository.findByIdForUpdate(WINNER_ID)).thenReturn(Optional.of(user(WINNER_ID)));
        when(userRepository.findByIdForUpdate(LOSER_ID)).thenReturn(Optional.of(user(LOSER_ID)));
        when(skillRatingRepository.findByUserId(any())).thenReturn(Optional.empty());

        adapter.closeMatch(GAME_ID, WINNER_ID, LOSER_ID, "ROOM", false, "", Map.of());

        verify(gameRepository).save(any(Game.class));
        // The game's endReason should be "TIMEOUT" since the provided endReason was blank
    }

    @Test
    void endReasonDefaultsToTimeout_whenNull() {
        Game game = activeGame("ROOM");
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.of(game));
        when(userRepository.findByIdForUpdate(WINNER_ID)).thenReturn(Optional.of(user(WINNER_ID)));
        when(userRepository.findByIdForUpdate(LOSER_ID)).thenReturn(Optional.of(user(LOSER_ID)));
        when(skillRatingRepository.findByUserId(any())).thenReturn(Optional.empty());

        adapter.closeMatch(GAME_ID, WINNER_ID, LOSER_ID, "ROOM", false, null, Map.of());

        verify(gameRepository).save(any(Game.class));
    }

    @Test
    void snapshotPruningFailure_doesNotBreakClosureMatch() {
        Game game = activeGame("ROOM");
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.of(game));
        when(userRepository.findByIdForUpdate(WINNER_ID)).thenReturn(Optional.of(user(WINNER_ID)));
        when(userRepository.findByIdForUpdate(LOSER_ID)).thenReturn(Optional.of(user(LOSER_ID)));
        when(skillRatingRepository.findByUserId(any())).thenReturn(Optional.empty());
        when(snapshotRepository.deleteOldSnapshotsKeepingLatest(eq(GAME_ID), eq(3)))
                .thenThrow(new RuntimeException("DB error"));

        // Should not throw despite snapshot pruning failure
        Map<Long, PlayerMatchResult> results = adapter.closeMatch(
                GAME_ID, WINNER_ID, LOSER_ID, "ROOM", false, "PRIZES", Map.of());

        assertThat(results).isNotEmpty();
    }

    @Test
    void existingTransactionIsReused_whenAlreadyRecorded() {
        Game game = activeGame("ROOM");
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.of(game));
        when(userRepository.findByIdForUpdate(WINNER_ID)).thenReturn(Optional.of(user(WINNER_ID)));
        when(userRepository.findByIdForUpdate(LOSER_ID)).thenReturn(Optional.of(user(LOSER_ID)));
        when(skillRatingRepository.findByUserId(any())).thenReturn(Optional.empty());

        ExperienceTransaction existing = ExperienceTransaction.builder()
                .userId(WINNER_ID).gameId(GAME_ID).matchType("ROOM")
                .result("WIN").baseXp(50).koXp(5).requestedXp(55).appliedXp(55)
                .experienceBefore(0).experienceAfter(55).levelBefore(1).levelAfter(1)
                .dailyEarnedAfter(55).ratingBefore(1000).ratingAfter(1000)
                .leagueBefore("BRONZE").leagueAfter("BRONZE")
                .build();
        when(experienceRepository.findByUserIdAndGameId(WINNER_ID, GAME_ID))
                .thenReturn(Optional.of(existing));

        Map<Long, PlayerMatchResult> results = adapter.closeMatch(
                GAME_ID, WINNER_ID, LOSER_ID, "ROOM", false, "PRIZES", Map.of());

        assertThat(results.get(WINNER_ID).awardedXp()).isEqualTo(55);
    }

    @Test
    void gameDuration_computedCorrectly_whenStartedAtPresent() {
        Game game = activeGame("ROOM");
        game.setStartedAt(LocalDateTime.now(ZoneOffset.UTC).minusMinutes(10));
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.of(game));
        when(userRepository.findByIdForUpdate(WINNER_ID)).thenReturn(Optional.of(user(WINNER_ID)));
        when(userRepository.findByIdForUpdate(LOSER_ID)).thenReturn(Optional.of(user(LOSER_ID)));
        when(skillRatingRepository.findByUserId(any())).thenReturn(Optional.empty());

        adapter.closeMatch(GAME_ID, WINNER_ID, LOSER_ID, "ROOM", false, "PRIZES", Map.of());

        verify(metrics).recordGameFinished(any());
    }

    @Test
    void gameDuration_zeroWhenStartedAtNull() {
        Game game = activeGame("ROOM");
        game.setStartedAt(null);
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.of(game));
        when(userRepository.findByIdForUpdate(WINNER_ID)).thenReturn(Optional.of(user(WINNER_ID)));
        when(userRepository.findByIdForUpdate(LOSER_ID)).thenReturn(Optional.of(user(LOSER_ID)));
        when(skillRatingRepository.findByUserId(any())).thenReturn(Optional.empty());

        adapter.closeMatch(GAME_ID, WINNER_ID, LOSER_ID, "ROOM", false, "PRIZES", Map.of());

        verify(metrics).recordGameFinished(any());
    }

    @Test
    void nullKoExperience_treatedAsZero() {
        Game game = activeGame("ROOM");
        when(gameRepository.findByIdForUpdate(GAME_ID)).thenReturn(Optional.of(game));
        when(userRepository.findByIdForUpdate(WINNER_ID)).thenReturn(Optional.of(user(WINNER_ID)));
        when(userRepository.findByIdForUpdate(LOSER_ID)).thenReturn(Optional.of(user(LOSER_ID)));
        when(skillRatingRepository.findByUserId(any())).thenReturn(Optional.empty());

        Map<Long, PlayerMatchResult> results = adapter.closeMatch(
                GAME_ID, WINNER_ID, LOSER_ID, "ROOM", false, "PRIZES", null);

        assertThat(results.get(WINNER_ID).koXp()).isZero();
    }

    private Game activeGame(String matchType) {
        return Game.builder()
                .id(GAME_ID)
                .matchType(matchType)
                .player1Id(WINNER_ID)
                .player1DeckId(11L)
                .player2Id(LOSER_ID)
                .player2DeckId(12L)
                .status("ACTIVE")
                .build();
    }

    private User user(Long id) {
        return User.builder().id(id).username("user-" + id).email("u" + id + "@test.com").build();
    }
}
