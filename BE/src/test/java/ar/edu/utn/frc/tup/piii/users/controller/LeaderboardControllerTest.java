package ar.edu.utn.frc.tup.piii.users.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.users.dto.LeaderboardEntryResponse;
import ar.edu.utn.frc.tup.piii.users.dto.RecentGameResponse;
import ar.edu.utn.frc.tup.piii.users.dto.UserStatsResponse;
import ar.edu.utn.frc.tup.piii.users.service.LeaderboardService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LeaderboardControllerTest {

    @Mock
    private LeaderboardService leaderboardService;

    @Test
    void getLeaderboard_returns_page_from_service() {
        LeaderboardEntryResponse entry = new LeaderboardEntryResponse(1, 1L, "ash", 10, 2, 0, 0.83, 1500, "Gold");
        Page<LeaderboardEntryResponse> page = new PageImpl<>(List.of(entry));
        when(leaderboardService.getLeaderboard("pvp", 0, 50)).thenReturn(page);

        LeaderboardController controller = new LeaderboardController(leaderboardService);
        ResponseEntity<Page<LeaderboardEntryResponse>> response = controller.getLeaderboard("pvp", 0, 50);

        assertThat(response.getStatusCodeValue()).isEqualTo(200);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getContent()).hasSize(1);
    }

    @Test
    void getMyEntry_returns_ok_when_entry_exists() {
        User user = new User();
        user.setId(1L);
        LeaderboardEntryResponse entry = new LeaderboardEntryResponse(1, 1L, "ash", 5, 1, 0, 0.83, 1400, "Silver");
        when(leaderboardService.getMyEntry(1L, "all")).thenReturn(entry);

        LeaderboardController controller = new LeaderboardController(leaderboardService);
        ResponseEntity<LeaderboardEntryResponse> response = controller.getMyEntry(user, "all");

        assertThat(response.getStatusCodeValue()).isEqualTo(200);
        assertThat(response.getBody()).isEqualTo(entry);
    }

    @Test
    void getMyEntry_returns_no_content_when_entry_is_null() {
        User user = new User();
        user.setId(99L);
        when(leaderboardService.getMyEntry(99L, "all")).thenReturn(null);

        LeaderboardController controller = new LeaderboardController(leaderboardService);
        ResponseEntity<LeaderboardEntryResponse> response = controller.getMyEntry(user, "all");

        assertThat(response.getStatusCodeValue()).isEqualTo(204);
    }

    @Test
    void getMyEntry_extracts_id_from_non_user_principal() {
        UserDetails principal = org.mockito.Mockito.mock(UserDetails.class);
        when(principal.getUsername()).thenReturn("42");
        LeaderboardEntryResponse entry = new LeaderboardEntryResponse(5, 42L, "trainer42", 3, 2, 1, 0.6, 1200, "Bronze");
        when(leaderboardService.getMyEntry(42L, "pvp")).thenReturn(entry);

        LeaderboardController controller = new LeaderboardController(leaderboardService);
        ResponseEntity<LeaderboardEntryResponse> response = controller.getMyEntry(principal, "pvp");

        assertThat(response.getStatusCodeValue()).isEqualTo(200);
    }

    @Test
    void getUserStats_returns_stats() {
        UserStatsResponse stats = new UserStatsResponse(10, 2, 0, 0.83, 1500, 0, "Gold");
        when(leaderboardService.getUserStats(1L)).thenReturn(stats);

        LeaderboardController controller = new LeaderboardController(leaderboardService);
        ResponseEntity<UserStatsResponse> response = controller.getUserStats(1L);

        assertThat(response.getStatusCodeValue()).isEqualTo(200);
        assertThat(response.getBody()).isEqualTo(stats);
    }

    @Test
    void getRecentGames_returns_list() {
        when(leaderboardService.getRecentGames(1L)).thenReturn(List.of());

        LeaderboardController controller = new LeaderboardController(leaderboardService);
        ResponseEntity<List<RecentGameResponse>> response = controller.getRecentGames(1L);

        assertThat(response.getStatusCodeValue()).isEqualTo(200);
        assertThat(response.getBody()).isEmpty();
    }
}
