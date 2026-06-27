package ar.edu.utn.frc.tup.piii.users.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.shop.service.ShopService;
import ar.edu.utn.frc.tup.piii.users.dto.PublicProfileResponse;
import ar.edu.utn.frc.tup.piii.users.dto.UserProfileResponse;
import ar.edu.utn.frc.tup.piii.users.dto.UserStatsResponse;
import ar.edu.utn.frc.tup.piii.users.service.LeaderboardService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserControllerAdditionalTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private LeaderboardService leaderboardService;
    @Mock
    private ShopService shopService;

    @Test
    void getMyProfile_uses_fallback_stats_when_leaderboard_service_throws() {
        User user = User.builder()
            .id(1L).username("ash").email("ash@pokemon.com").emailVerified(true)
            .wins(5).losses(3).draws(1).skillRating(1200)
            .virtualCurrencyBalance(100L)
            .createdAt(LocalDateTime.of(2025, 1, 1, 0, 0))
            .build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(leaderboardService.getUserStats(1L)).thenThrow(new RuntimeException("DB error"));
        when(leaderboardService.getRecentGames(1L)).thenReturn(List.of());
        when(shopService.getBalance(1L)).thenReturn(100L);

        UserController controller = new UserController(userRepository, leaderboardService, shopService);
        UserProfileResponse result = controller.getMyProfile(user);

        assertThat(result).isNotNull();
        assertThat(result.wins()).isEqualTo(5);
        assertThat(result.losses()).isEqualTo(3);
    }

    @Test
    void getMyProfile_handles_null_created_at() {
        User user = User.builder()
            .id(2L).username("misty").email("misty@pokemon.com").emailVerified(true)
            .wins(3).losses(2).draws(0).skillRating(1100)
            .virtualCurrencyBalance(50L)
            .createdAt(null) // null createdAt
            .build();
        when(userRepository.findById(2L)).thenReturn(Optional.of(user));
        UserStatsResponse stats = new UserStatsResponse(3, 2, 0, 0.6, 1100, 1100, "Bronze");
        when(leaderboardService.getUserStats(2L)).thenReturn(stats);
        when(leaderboardService.getRecentGames(2L)).thenReturn(List.of());
        when(shopService.getBalance(2L)).thenReturn(50L);

        UserController controller = new UserController(userRepository, leaderboardService, shopService);
        UserProfileResponse result = controller.getMyProfile(user);

        assertThat(result.createdAt()).isNull();
    }

    @Test
    void getMyProfile_extracts_user_id_from_non_user_principal() {
        UserDetails principal = mock(UserDetails.class);
        when(principal.getUsername()).thenReturn("3");
        User user = User.builder()
            .id(3L).username("brock").email("brock@pokemon.com").emailVerified(true)
            .wins(0).losses(0).draws(0).skillRating(1000)
            .virtualCurrencyBalance(0L)
            .createdAt(LocalDateTime.now())
            .build();
        when(userRepository.findById(3L)).thenReturn(Optional.of(user));
        UserStatsResponse stats = new UserStatsResponse(0, 0, 0, 0.0, 1000, 1000, "Bronze");
        when(leaderboardService.getUserStats(3L)).thenReturn(stats);
        when(leaderboardService.getRecentGames(3L)).thenReturn(List.of());
        when(shopService.getBalance(3L)).thenReturn(0L);

        UserController controller = new UserController(userRepository, leaderboardService, shopService);
        UserProfileResponse result = controller.getMyProfile(principal);

        assertThat(result.username()).isEqualTo("brock");
    }

    @Test
    void getPublicProfile_uses_fallback_stats_when_leaderboard_service_throws() {
        User user = User.builder()
            .id(4L).username("gary").email("gary@pokemon.com").emailVerified(true)
            .wins(8).losses(2).draws(0).skillRating(1400)
            .virtualCurrencyBalance(200L)
            .createdAt(LocalDateTime.of(2025, 6, 1, 0, 0))
            .build();
        when(userRepository.findByUsername("gary")).thenReturn(Optional.of(user));
        when(leaderboardService.getUserStats(4L)).thenThrow(new RuntimeException("DB error"));

        UserController controller = new UserController(userRepository, leaderboardService, shopService);
        PublicProfileResponse result = controller.getPublicProfile("gary");

        assertThat(result).isNotNull();
        assertThat(result.username()).isEqualTo("gary");
        assertThat(result.wins()).isEqualTo(8);
    }

    @Test
    void getPublicProfile_handles_null_created_at() {
        User user = User.builder()
            .id(5L).username("tracey").email("tracey@pokemon.com").emailVerified(true)
            .wins(1).losses(1).draws(0).skillRating(1000)
            .virtualCurrencyBalance(10L)
            .createdAt(null)
            .build();
        when(userRepository.findByUsername("tracey")).thenReturn(Optional.of(user));
        UserStatsResponse stats = new UserStatsResponse(1, 1, 0, 0.5, 1000, 1000, "Bronze");
        when(leaderboardService.getUserStats(5L)).thenReturn(stats);

        UserController controller = new UserController(userRepository, leaderboardService, shopService);
        PublicProfileResponse result = controller.getPublicProfile("tracey");

        assertThat(result.createdAt()).isNull();
    }

    @Test
    void getPublicProfile_throws_404_when_user_not_found() {
        when(userRepository.findByUsername("unknown")).thenReturn(Optional.empty());

        UserController controller = new UserController(userRepository, leaderboardService, shopService);
        assertThatThrownBy(() -> controller.getPublicProfile("unknown"))
            .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void computeWinRate_returns_zero_when_no_games_played() {
        // Uses a user with 0 wins and 0 losses → wins + losses == 0
        User user = User.builder()
            .id(6L).username("newbie").email("newbie@pokemon.com").emailVerified(false)
            .wins(0).losses(0).draws(0).skillRating(1000)
            .virtualCurrencyBalance(0L)
            .createdAt(LocalDateTime.now())
            .build();
        when(userRepository.findByUsername("newbie")).thenReturn(Optional.of(user));
        UserStatsResponse stats = new UserStatsResponse(0, 0, 0, 0.0, 1000, 1000, "Bronze");
        when(leaderboardService.getUserStats(6L)).thenReturn(stats);

        UserController controller = new UserController(userRepository, leaderboardService, shopService);
        PublicProfileResponse result = controller.getPublicProfile("newbie");

        assertThat(result.winRate()).isEqualTo(0.0);
    }
}
