package ar.edu.utn.frc.tup.piii.users.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.progression.ProgressionCalculator;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.lobby.entity.SkillRating;
import ar.edu.utn.frc.tup.piii.lobby.repository.SkillRatingRepository;
import ar.edu.utn.frc.tup.piii.users.dto.LeaderboardEntryResponse;
import ar.edu.utn.frc.tup.piii.users.dto.RecentGameResponse;
import ar.edu.utn.frc.tup.piii.users.dto.UserStatsResponse;
import ar.edu.utn.frc.tup.piii.users.entity.LeaderboardViewEntry;
import ar.edu.utn.frc.tup.piii.users.repository.LeaderboardRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class LeaderboardServiceImpl implements LeaderboardService {

    private final LeaderboardRepository leaderboardRepository;
    private final GameRepository gameRepository;
    private final UserRepository userRepository;
    private final SkillRatingRepository skillRatingRepository;
    private final DeckRepository deckRepository;

    @Override
    public Page<LeaderboardEntryResponse> getLeaderboard(String filter, int page, int size) {
        log.debug("getLeaderboard filter={} page={} size={}", filter, page, size);
        PageRequest pageable = PageRequest.of(page, size);

        Page<LeaderboardViewEntry> entries = "pvp".equalsIgnoreCase(filter)
                ? leaderboardRepository.findPvpLeaderboard(pageable)
                : leaderboardRepository.findAllLeaderboard(pageable);

        int offset = page * size;
        List<LeaderboardEntryResponse> responses = new ArrayList<>();
        List<LeaderboardViewEntry> content = entries.getContent();
        for (int i = 0; i < content.size(); i++) {
            responses.add(toEntryResponse(content.get(i), offset + i + 1));
        }
        return new PageImpl<>(responses, pageable, entries.getTotalElements());
    }

    @Override
    public LeaderboardEntryResponse getMyEntry(Long userId, String filter) {
        log.debug("getMyEntry userId={} filter={}", userId, filter);
        LeaderboardViewEntry entry = leaderboardRepository.findById(userId).orElse(null);
        if (entry == null) {
            return null;
        }

        boolean pvp = "pvp".equalsIgnoreCase(filter);
        if (pvp && skillRatingRepository.findByUserId(userId).isEmpty()) {
            return null;
        }

        int rank = pvp
                ? leaderboardRepository.findPvpRank(entry.getSkillRating(), userId)
                : leaderboardRepository.findAllRank(entry.getSkillRating(), userId);

        return toEntryResponse(entry, rank);
    }

    @Override
    public UserStatsResponse getUserStats(Long userId) {
        log.debug("getUserStats userId={}", userId);
        LeaderboardViewEntry entry = leaderboardRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found: " + userId));

        SkillRating sr = skillRatingRepository.findByUserId(userId).orElse(null);
        int wins = sr != null ? sr.getWins() : entry.getWins();
        int losses = sr != null ? sr.getLosses() : entry.getLosses();
        int rankingPoints = sr != null ? sr.getCurrentRating() : entry.getSkillRating();

        return new UserStatsResponse(
                wins,
                losses,
                entry.getDraws(),
                computeWinRate(wins, losses),
                entry.getSkillRating(),
                rankingPoints,
                ProgressionCalculator.leagueFor(rankingPoints)
        );
    }

    @Override
    public List<RecentGameResponse> getRecentGames(Long userId) {
        log.debug("getRecentGames userId={}", userId);
        return gameRepository.findByPlayer1IdOrPlayer2Id(userId, userId).stream()
                .filter(g -> "FINISHED".equals(g.getStatus()))
                .sorted(Comparator.comparing(Game::getEndedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(10)
                .map(g -> toRecentGameResponse(g, userId))
                .toList();
    }

    private LeaderboardEntryResponse toEntryResponse(LeaderboardViewEntry entry, int rank) {
        return new LeaderboardEntryResponse(
                rank,
                entry.getUserId(),
                entry.getUsername(),
                entry.getWins(),
                entry.getLosses(),
                entry.getDraws(),
                computeWinRate(entry.getWins(), entry.getLosses()),
                entry.getSkillRating(),
                ProgressionCalculator.leagueFor(entry.getSkillRating())
        );
    }

    private RecentGameResponse toRecentGameResponse(Game game, Long userId) {
        Long opponentId = userId.equals(game.getPlayer1Id()) ? game.getPlayer2Id() : game.getPlayer1Id();
        String opponentUsername = opponentId != null
                ? userRepository.findById(opponentId).map(User::getUsername).orElse("Unknown")
                : "Bot";

        String result;
        if (game.getWinnerId() == null) {
            result = "DRAW";
        } else if (game.getWinnerId().equals(userId)) {
            result = "WIN";
        } else {
            result = "LOSS";
        }

        String date = game.getEndedAt() != null
                ? game.getEndedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME)
                : game.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);

        Long deckId = userId.equals(game.getPlayer1Id()) ? game.getPlayer1DeckId() : game.getPlayer2DeckId();
        String deckName = deckId != null
                ? deckRepository.findById(deckId).map(d -> d.getName()).orElse("Unknown Deck")
                : "Unknown Deck";

        return new RecentGameResponse(opponentUsername, result, date, game.getMatchType(), deckName);
    }

    private double computeWinRate(int wins, int losses) {
        if (wins + losses == 0) return 0.0;
        return Math.round((wins * 100.0 / (wins + losses)) * 100.0) / 10000.0;
    }
}
