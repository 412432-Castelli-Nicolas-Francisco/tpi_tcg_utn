package ar.edu.utn.frc.tup.piii.users;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.shop.service.ShopService;
import ar.edu.utn.frc.tup.piii.shared.security.JwtAuthenticationFilter;
import ar.edu.utn.frc.tup.piii.users.controller.UserController;
import ar.edu.utn.frc.tup.piii.users.dto.RecentGameResponse;
import ar.edu.utn.frc.tup.piii.users.dto.UserStatsResponse;
import ar.edu.utn.frc.tup.piii.users.service.LeaderboardService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = UserController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = JwtAuthenticationFilter.class
        )
)
@AutoConfigureMockMvc(addFilters = false)
class UserControllerTest {

    @Autowired MockMvc mockMvc;

    @MockBean RateLimitService rateLimitService;
    @MockBean UserRepository userRepository;
    @MockBean LeaderboardService leaderboardService;
    @MockBean ShopService shopService;

    private User mockUser;

    @BeforeEach
    void setupAuth() {
        mockUser = User.builder()
                .id(1L).username("ash").email("ash@pokemon.com").emailVerified(true)
                .skillRating(1250).wins(10).losses(4).draws(1)
                .virtualCurrencyBalance(500L).createdAt(LocalDateTime.of(2025, 1, 1, 0, 0))
                .build();

        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(mockUser, null, mockUser.getAuthorities()));
    }

    @AfterEach
    void clearAuth() { SecurityContextHolder.clearContext(); }

    @Test
    void getMyProfile_returnsAllFields() throws Exception {
        // Given
        UserStatsResponse stats = new UserStatsResponse(10, 4, 1, 0.71, 1250, 1250, null);
        RecentGameResponse game = new RecentGameResponse("misty", "WIN", "2025-05-01T10:00", "PVP", "Fire Deck");

        when(userRepository.findById(1L)).thenReturn(Optional.of(mockUser));
        when(leaderboardService.getUserStats(1L)).thenReturn(stats);
        when(leaderboardService.getRecentGames(1L)).thenReturn(List.of(game));
        when(shopService.getBalance(1L)).thenReturn(500L);

        // When / Then
        mockMvc.perform(get("/api/users/me/profile"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("ash"))
                .andExpect(jsonPath("$.coinBalance").value(500))
                .andExpect(jsonPath("$.wins").value(10))
                .andExpect(jsonPath("$.losses").value(4))
                .andExpect(jsonPath("$.totalGames").value(15))
                .andExpect(jsonPath("$.league").value("GOLD"))
                .andExpect(jsonPath("$.pointsToNextLeague").value(200))
                .andExpect(jsonPath("$.recentGames[0].opponentUsername").value("misty"))
                .andExpect(jsonPath("$.recentGames[0].deckName").value("Fire Deck"))
                .andExpect(jsonPath("$.recentPurchases").doesNotExist());
    }

    @Test
    void getMyProfile_iridescLeague_hasZeroPointsToNext() throws Exception {
        // Given
        User iridescUser = User.builder()
                .id(1L).username("ash").email("ash@pokemon.com").emailVerified(true)
                .skillRating(2000).wins(50).losses(10).draws(2)
                .virtualCurrencyBalance(1000L).createdAt(LocalDateTime.of(2025, 1, 1, 0, 0))
                .build();

        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(iridescUser, null, iridescUser.getAuthorities()));

        when(userRepository.findById(1L)).thenReturn(Optional.of(iridescUser));
        when(leaderboardService.getUserStats(1L))
                .thenReturn(new UserStatsResponse(50, 10, 2, 0.83, 2000, 2000, null));
        when(leaderboardService.getRecentGames(1L)).thenReturn(List.of());
        when(shopService.getBalance(1L)).thenReturn(1000L);

        // When / Then
        mockMvc.perform(get("/api/users/me/profile"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.league").value("IRIDESCENT"))
                .andExpect(jsonPath("$.pointsToNextLeague").value(0));
    }

    @Test
    void getPublicProfile_doesNotExposeEmailOrBalance() throws Exception {
        // Given
        when(userRepository.findByUsername("ash")).thenReturn(Optional.of(mockUser));
        when(leaderboardService.getUserStats(1L))
                .thenReturn(new UserStatsResponse(10, 4, 1, 0.71, 1250, 1250, null));

        // When / Then
        mockMvc.perform(get("/api/users/ash"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("ash"))
                .andExpect(jsonPath("$.email").doesNotExist())
                .andExpect(jsonPath("$.coinBalance").doesNotExist())
                .andExpect(jsonPath("$.recentPurchases").doesNotExist())
                .andExpect(jsonPath("$.skillRating").value(1250))
                .andExpect(jsonPath("$.league").value("GOLD"));
    }

    @Test
    void getPublicProfile_usesCanonicalRankingPointsForRatingAndLeague() throws Exception {
        when(userRepository.findByUsername("ash")).thenReturn(Optional.of(mockUser));
        when(leaderboardService.getUserStats(1L))
                .thenReturn(new UserStatsResponse(10, 4, 1, 0.71, 1250, 1510, "DIAMOND"));

        mockMvc.perform(get("/api/users/ash"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.skillRating").value(1510))
                .andExpect(jsonPath("$.league").value("DIAMOND"));
    }

    @Test
    void getPublicProfile_withUnknownUsername_returns404() throws Exception {
        // Given
        when(userRepository.findByUsername("unknown")).thenReturn(Optional.empty());

        // When / Then
        mockMvc.perform(get("/api/users/unknown"))
                .andExpect(status().isNotFound());
    }
}
