package ar.edu.utn.frc.tup.piii.users.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.game.progression.ProgressionCalculator;
import ar.edu.utn.frc.tup.piii.shop.service.ShopService;
import ar.edu.utn.frc.tup.piii.users.dto.PublicProfileResponse;
import ar.edu.utn.frc.tup.piii.users.dto.RecentGameResponse;
import ar.edu.utn.frc.tup.piii.users.dto.UserProfileResponse;
import ar.edu.utn.frc.tup.piii.users.dto.UserStatsResponse;
import ar.edu.utn.frc.tup.piii.users.service.LeaderboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.format.DateTimeFormatter;
import java.util.List;

@RestController("profileUserController")
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;
    private final LeaderboardService leaderboardService;
    private final ShopService shopService;

    @GetMapping("/me/profile")
    @PreAuthorize("isAuthenticated()")
    public UserProfileResponse getMyProfile(@AuthenticationPrincipal UserDetails principal) {
        Long userId = extractUserId(principal);
        User u = userRepository.findById(userId).orElseThrow();

        UserStatsResponse stats;
        try {
            stats = leaderboardService.getUserStats(userId);
        } catch (Exception e) {
            double wr = computeWinRate(u.getWins(), u.getLosses());
            stats = new UserStatsResponse(u.getWins(), u.getLosses(), u.getDraws(),
                    wr, u.getSkillRating(), u.getSkillRating(), null);
        }
        long balance = shopService.getBalance(userId);
        List<RecentGameResponse> recentGames = leaderboardService.getRecentGames(userId);

        int rating = stats.rankingPoints();
        String league = ProgressionCalculator.leagueFor(rating);
        int pointsToNextLeague = ProgressionCalculator.pointsToNextLeague(rating);
        int totalGames = u.getWins() + u.getLosses() + u.getDraws();

        String createdAtStr = u.getCreatedAt() != null
                ? u.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME)
                : null;

        return new UserProfileResponse(
                u.getId(),
                u.getUsername(),
                u.getEmail(),
                u.isEmailVerified(),
                u.getAvatarUrl(),
                createdAtStr,
                balance,
                totalGames,
                u.getWins(),
                u.getLosses(),
                u.getDraws(),
                stats.winRate(),
                rating,
                league,
                rating,
                pointsToNextLeague,
                recentGames
        );
    }

    @GetMapping("/{username}")
    public PublicProfileResponse getPublicProfile(@PathVariable String username) {
        User u = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found: " + username));

        UserStatsResponse stats;
        try {
            stats = leaderboardService.getUserStats(u.getId());
        } catch (Exception e) {
            double wr = computeWinRate(u.getWins(), u.getLosses());
            stats = new UserStatsResponse(u.getWins(), u.getLosses(), u.getDraws(),
                    wr, u.getSkillRating(), u.getSkillRating(), null);
        }
        int rating = stats.rankingPoints();
        String league = ProgressionCalculator.leagueFor(rating);
        double winRate = computeWinRate(u.getWins(), u.getLosses());

        String pubCreatedAt = u.getCreatedAt() != null
                ? u.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME)
                : null;

        return new PublicProfileResponse(
                u.getUsername(),
                u.getAvatarUrl(),
                pubCreatedAt,
                u.getWins(),
                u.getLosses(),
                winRate,
                rating,
                league
        );
    }

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }

    private double computeWinRate(int wins, int losses) {
        if (wins + losses == 0) return 0.0;
        return Math.round((wins * 100.0 / (wins + losses)) * 100.0) / 10000.0;
    }
}
