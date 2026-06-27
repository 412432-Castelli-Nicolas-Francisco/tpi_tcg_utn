package ar.edu.utn.frc.tup.piii.users.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.users.dto.LeaderboardEntryResponse;
import ar.edu.utn.frc.tup.piii.users.dto.RecentGameResponse;
import ar.edu.utn.frc.tup.piii.users.dto.UserStatsResponse;
import ar.edu.utn.frc.tup.piii.users.service.LeaderboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class LeaderboardController {

    private final LeaderboardService leaderboardService;

    @GetMapping("/leaderboard")
    public ResponseEntity<Page<LeaderboardEntryResponse>> getLeaderboard(
            @RequestParam(defaultValue = "pvp") String filter,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(leaderboardService.getLeaderboard(filter, page, size));
    }

    @GetMapping("/leaderboard/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<LeaderboardEntryResponse> getMyEntry(
            @AuthenticationPrincipal UserDetails principal,
            @RequestParam(defaultValue = "all") String filter) {
        LeaderboardEntryResponse me = leaderboardService.getMyEntry(extractUserId(principal), filter);
        return me == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(me);
    }

    @GetMapping("/users/{id}/stats")
    public ResponseEntity<UserStatsResponse> getUserStats(@PathVariable Long id) {
        return ResponseEntity.ok(leaderboardService.getUserStats(id));
    }

    @GetMapping("/users/{id}/recent-games")
    public ResponseEntity<List<RecentGameResponse>> getRecentGames(@PathVariable Long id) {
        return ResponseEntity.ok(leaderboardService.getRecentGames(id));
    }

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
