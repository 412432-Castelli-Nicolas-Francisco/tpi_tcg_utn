package ar.edu.utn.frc.tup.piii.users.service;

import ar.edu.utn.frc.tup.piii.users.dto.LeaderboardEntryResponse;
import ar.edu.utn.frc.tup.piii.users.dto.RecentGameResponse;
import ar.edu.utn.frc.tup.piii.users.dto.UserStatsResponse;
import org.springframework.data.domain.Page;

import java.util.List;

public interface LeaderboardService {

    Page<LeaderboardEntryResponse> getLeaderboard(String filter, int page, int size);

    LeaderboardEntryResponse getMyEntry(Long userId, String filter);

    UserStatsResponse getUserStats(Long userId);

    List<RecentGameResponse> getRecentGames(Long userId);
}
