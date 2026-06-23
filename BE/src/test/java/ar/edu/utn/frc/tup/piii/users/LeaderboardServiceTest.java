package ar.edu.utn.frc.tup.piii.users;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.lobby.entity.SkillRating;
import ar.edu.utn.frc.tup.piii.lobby.repository.SkillRatingRepository;
import ar.edu.utn.frc.tup.piii.users.dto.LeaderboardEntryResponse;
import ar.edu.utn.frc.tup.piii.users.dto.RecentGameResponse;
import ar.edu.utn.frc.tup.piii.users.dto.UserStatsResponse;
import ar.edu.utn.frc.tup.piii.users.entity.LeaderboardViewEntry;
import ar.edu.utn.frc.tup.piii.users.repository.LeaderboardRepository;
import ar.edu.utn.frc.tup.piii.users.service.LeaderboardServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LeaderboardServiceTest {

    @Mock private LeaderboardRepository leaderboardRepository;
    @Mock private GameRepository gameRepository;
    @Mock private UserRepository userRepository;
    @Mock private SkillRatingRepository skillRatingRepository;

    @InjectMocks private LeaderboardServiceImpl leaderboardService;

    @Test
    void getLeaderboard_ordenaBySkillRatingDesc() {
        LeaderboardViewEntry e1 = buildEntry(1L, "ash", 1200, 5, 1, 0);
        LeaderboardViewEntry e2 = buildEntry(2L, "gary", 900, 2, 3, 0);
        Page<LeaderboardViewEntry> mockPage = new PageImpl<>(List.of(e1, e2), PageRequest.of(0, 50), 2);
        when(leaderboardRepository.findAllLeaderboard(any())).thenReturn(mockPage);

        Page<LeaderboardEntryResponse> result = leaderboardService.getLeaderboard("all", 0, 50);

        assertThat(result.getContent()).hasSize(2);
        assertThat(result.getContent().get(0).rank()).isEqualTo(1);
        assertThat(result.getContent().get(0).skillRating()).isEqualTo(1200);
        assertThat(result.getContent().get(1).rank()).isEqualTo(2);
    }

    @Test
    void getLeaderboard_filterPvp_llama_findPvpLeaderboard() {
        when(leaderboardRepository.findPvpLeaderboard(any()))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 50), 0));

        leaderboardService.getLeaderboard("pvp", 0, 50);

        verify(leaderboardRepository).findPvpLeaderboard(any());
        verify(leaderboardRepository, never()).findAllLeaderboard(any());
    }

    @Test
    void getLeaderboard_filterAll_llama_findAllLeaderboard() {
        when(leaderboardRepository.findAllLeaderboard(any()))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 50), 0));

        leaderboardService.getLeaderboard("all", 0, 50);

        verify(leaderboardRepository).findAllLeaderboard(any());
        verify(leaderboardRepository, never()).findPvpLeaderboard(any());
    }

    @Test
    void getLeaderboard_paginado_calcula_rank_correctamente() {
        LeaderboardViewEntry entry = buildEntry(3L, "misty", 950, 3, 2, 0);
        Page<LeaderboardViewEntry> mockPage = new PageImpl<>(List.of(entry), PageRequest.of(1, 50), 100);
        when(leaderboardRepository.findAllLeaderboard(any())).thenReturn(mockPage);

        Page<LeaderboardEntryResponse> result = leaderboardService.getLeaderboard("all", 1, 50);

        assertThat(result.getContent().get(0).rank()).isEqualTo(51);
    }

    @Test
    void getMyEntry_filterAll_retorna_entry_con_rank_global() {
        LeaderboardViewEntry entry = buildEntry(7L, "elrubius", 1000, 0, 0, 0);
        when(leaderboardRepository.findById(7L)).thenReturn(Optional.of(entry));
        when(leaderboardRepository.findAllRank(1000, 7L)).thenReturn(74);

        LeaderboardEntryResponse me = leaderboardService.getMyEntry(7L, "all");

        assertThat(me).isNotNull();
        assertThat(me.rank()).isEqualTo(74);
        assertThat(me.userId()).isEqualTo(7L);
        verify(leaderboardRepository, never()).findPvpRank(anyInt(), anyLong());
    }

    @Test
    void getMyEntry_filterPvp_usa_findPvpRank() {
        LeaderboardViewEntry entry = buildEntry(2L, "master", 1138, 3, 1, 0);
        when(leaderboardRepository.findById(2L)).thenReturn(Optional.of(entry));
        when(skillRatingRepository.findByUserId(2L)).thenReturn(Optional.of(buildSkillRating(2L, 1138, 3, 1)));
        when(leaderboardRepository.findPvpRank(1138, 2L)).thenReturn(1);

        LeaderboardEntryResponse me = leaderboardService.getMyEntry(2L, "pvp");

        assertThat(me).isNotNull();
        assertThat(me.rank()).isEqualTo(1);
    }

    @Test
    void getMyEntry_pvp_sin_skillRating_retorna_null() {
        LeaderboardViewEntry entry = buildEntry(5L, "noob", 1000, 0, 0, 0);
        when(leaderboardRepository.findById(5L)).thenReturn(Optional.of(entry));
        when(skillRatingRepository.findByUserId(5L)).thenReturn(Optional.empty());

        assertThat(leaderboardService.getMyEntry(5L, "pvp")).isNull();
    }

    @Test
    void getMyEntry_usuario_no_encontrado_retorna_null() {
        when(leaderboardRepository.findById(99L)).thenReturn(Optional.empty());

        assertThat(leaderboardService.getMyEntry(99L, "all")).isNull();
    }

    @Test
    void getUserStats_winRate_correcto_cuando_hay_partidas() {
        LeaderboardViewEntry entry = buildEntry(1L, "ash", 1050, 3, 1, 0);
        when(leaderboardRepository.findById(1L)).thenReturn(Optional.of(entry));
        when(skillRatingRepository.findByUserId(1L)).thenReturn(Optional.empty());

        UserStatsResponse stats = leaderboardService.getUserStats(1L);

        assertThat(stats.winRate()).isEqualTo(0.75);
    }

    @Test
    void getUserStats_winRate_es_cero_cuando_no_hay_partidas() {
        LeaderboardViewEntry entry = buildEntry(1L, "newbie", 1000, 0, 0, 0);
        when(leaderboardRepository.findById(1L)).thenReturn(Optional.of(entry));
        when(skillRatingRepository.findByUserId(1L)).thenReturn(Optional.empty());

        UserStatsResponse stats = leaderboardService.getUserStats(1L);

        assertThat(stats.winRate()).isEqualTo(0.0);
        assertThat(Double.isNaN(stats.winRate())).isFalse();
    }

    @Test
    void getUserStats_usa_skillRating_de_skill_ratings_cuando_existe() {
        LeaderboardViewEntry entry = buildEntry(1L, "ash", 1050, 3, 1, 0);
        SkillRating sr = buildSkillRating(1L, 1100, 5, 1);
        when(leaderboardRepository.findById(1L)).thenReturn(Optional.of(entry));
        when(skillRatingRepository.findByUserId(1L)).thenReturn(Optional.of(sr));

        UserStatsResponse stats = leaderboardService.getUserStats(1L);

        assertThat(stats.rankingPoints()).isEqualTo(1100);
    }

    @Test
    void getUserStats_usuario_no_encontrado_lanza_404() {
        when(leaderboardRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> leaderboardService.getUserStats(99L))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void getRecentGames_retorna_maximo_10() {
        List<Game> games = buildFinishedGames(15, 1L, 2L);
        when(gameRepository.findByPlayer1IdOrPlayer2Id(1L, 1L)).thenReturn(games);
        when(userRepository.findById(2L)).thenReturn(Optional.of(buildUser(2L, "gary")));

        List<RecentGameResponse> result = leaderboardService.getRecentGames(1L);

        assertThat(result).hasSize(10);
    }

    @Test
    void getRecentGames_result_es_WIN_cuando_userId_es_winner() {
        Game game = buildGame(1L, 2L, 1L, "FINISHED");
        when(gameRepository.findByPlayer1IdOrPlayer2Id(1L, 1L)).thenReturn(List.of(game));
        when(userRepository.findById(2L)).thenReturn(Optional.of(buildUser(2L, "gary")));

        List<RecentGameResponse> result = leaderboardService.getRecentGames(1L);

        assertThat(result.get(0).result()).isEqualTo("WIN");
    }

    @Test
    void getRecentGames_result_es_LOSS_cuando_userId_no_es_winner() {
        Game game = buildGame(1L, 2L, 2L, "FINISHED");
        when(gameRepository.findByPlayer1IdOrPlayer2Id(1L, 1L)).thenReturn(List.of(game));
        when(userRepository.findById(2L)).thenReturn(Optional.of(buildUser(2L, "gary")));

        List<RecentGameResponse> result = leaderboardService.getRecentGames(1L);

        assertThat(result.get(0).result()).isEqualTo("LOSS");
    }

    @Test
    void getRecentGames_result_es_DRAW_cuando_winnerId_es_null() {
        Game game = buildGame(1L, 2L, null, "FINISHED");
        when(gameRepository.findByPlayer1IdOrPlayer2Id(1L, 1L)).thenReturn(List.of(game));
        when(userRepository.findById(2L)).thenReturn(Optional.of(buildUser(2L, "gary")));

        List<RecentGameResponse> result = leaderboardService.getRecentGames(1L);

        assertThat(result.get(0).result()).isEqualTo("DRAW");
    }

    // --- helpers ---

    private LeaderboardViewEntry buildEntry(Long userId, String username, int skillRating, int wins, int losses, int draws) {
        LeaderboardViewEntry e = new LeaderboardViewEntry();
        e.setUserId(userId);
        e.setUsername(username);
        e.setSkillRating(skillRating);
        e.setPeakRating(skillRating);
        e.setWins(wins);
        e.setLosses(losses);
        e.setDraws(draws);
        e.setTotalGames(wins + losses + draws);
        e.setWinPercentage(BigDecimal.valueOf(wins + losses > 0 ? (wins * 100.0 / (wins + losses)) : 0.0));
        return e;
    }

    private SkillRating buildSkillRating(Long userId, int currentRating, int wins, int losses) {
        return SkillRating.builder()
                .userId(userId)
                .currentRating(currentRating)
                .peakRating(currentRating)
                .wins(wins)
                .losses(losses)
                .totalGames(wins + losses)
                .updatedAt(LocalDateTime.now())
                .build();
    }

    private Game buildGame(Long player1Id, Long player2Id, Long winnerId, String status) {
        return Game.builder()
                .id(1L)
                .player1Id(player1Id)
                .player2Id(player2Id)
                .winnerId(winnerId)
                .status(status)
                .matchType("QUEUE")
                .endedAt(LocalDateTime.now())
                .createdAt(LocalDateTime.now())
                .build();
    }

    private List<Game> buildFinishedGames(int count, Long player1Id, Long player2Id) {
        return java.util.stream.IntStream.range(0, count)
                .mapToObj(i -> Game.builder()
                        .id((long) i)
                        .player1Id(player1Id)
                        .player2Id(player2Id)
                        .winnerId(player1Id)
                        .status("FINISHED")
                        .matchType("QUEUE")
                        .endedAt(LocalDateTime.now().minusDays(i))
                        .createdAt(LocalDateTime.now().minusDays(i))
                        .build())
                .toList();
    }

    private User buildUser(Long id, String username) {
        return User.builder()
                .id(id)
                .username(username)
                .email(username + "@test.com")
                .passwordHash("hash")
                .emailVerified(true)
                .build();
    }
}
