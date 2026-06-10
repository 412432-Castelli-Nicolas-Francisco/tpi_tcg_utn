package ar.edu.utn.frc.tup.piii.game.persistence;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.game.engine.port.MatchClosurePort;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import ar.edu.utn.frc.tup.piii.lobby.entity.SkillRating;
import ar.edu.utn.frc.tup.piii.lobby.repository.SkillRatingRepository;
import ar.edu.utn.frc.tup.piii.shop.entity.WalletTransaction;
import ar.edu.utn.frc.tup.piii.shop.repository.WalletTransactionRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class MatchClosureAdapter implements MatchClosurePort {

    private static final int ELO_K = 32;
    private static final long WINNER_COINS = 50L;
    private static final long LOSER_COINS = 10L;

    private final GameRepository gameRepository;
    private final UserRepository userRepository;
    private final WalletTransactionRepository walletTransactionRepository;
    private final SkillRatingRepository skillRatingRepository;
    private final JdbcTemplate jdbcTemplate;

    @Autowired
    private CodemonMetrics metrics;

    @Override
    @Transactional
    public void closeMatch(Long gameId, Long winnerId, Long loserId, String matchType, boolean suddenDeath) {
        Game game = gameRepository.findById(gameId)
            .orElseThrow(() -> new EntityNotFoundException("Game not found: " + gameId));

        if ("FINISHED".equals(game.getStatus())) {
            log.debug("Game {} already FINISHED — skipping closeMatch (idempotent)", gameId);
            return;
        }

        User winner = userRepository.findById(winnerId)
            .orElseThrow(() -> new EntityNotFoundException("Winner not found: " + winnerId));
        User loser = userRepository.findById(loserId)
            .orElseThrow(() -> new EntityNotFoundException("Loser not found: " + loserId));

        // (a) Close game record
        game.setStatus("FINISHED");
        game.setWinnerId(winnerId);
        game.setEndedAt(LocalDateTime.now());
        gameRepository.save(game);

        // (b) wins / losses
        winner.setWins(winner.getWins() + 1);
        loser.setLosses(loser.getLosses() + 1);

        // (c) ELO — QUEUE only
        if ("QUEUE".equals(matchType)) {
            int winnerRating = winner.getSkillRating();
            int loserRating = loser.getSkillRating();

            double expected = 1.0 / (1.0 + Math.pow(10.0, (loserRating - winnerRating) / 400.0));
            int newWinnerRating = (int) Math.round(winnerRating + ELO_K * (1.0 - expected));
            int newLoserRating  = (int) Math.round(loserRating  + ELO_K * (0.0 - (1.0 - expected)));

            winner.setSkillRating(newWinnerRating);
            loser.setSkillRating(newLoserRating);

            updateSkillRatingRow(winnerId, newWinnerRating, true);
            updateSkillRatingRow(loserId, newLoserRating, false);
        }

        userRepository.save(winner);
        userRepository.save(loser);

        // (d) Coins — QUEUE or ROOM only
        if ("QUEUE".equals(matchType) || "ROOM".equals(matchType)) {
            creditCoins(winner, WINNER_COINS, gameId);
            creditCoins(loser,  LOSER_COINS,  gameId);
        }

        // (e) Refresh leaderboard
        jdbcTemplate.execute("REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard");

        Duration duration = game.getStartedAt() != null
            ? Duration.between(game.getStartedAt(), game.getEndedAt())
            : Duration.ZERO;
        metrics.recordGameFinished(duration);

        log.info("Game {} closed: winner={} loser={} matchType={}", gameId, winnerId, loserId, matchType);
    }

    private void updateSkillRatingRow(Long userId, int newRating, boolean won) {
        Optional<SkillRating> opt = skillRatingRepository.findByUserId(userId);
        if (opt.isEmpty()) {
            return;
        }
        SkillRating sr = opt.get();
        sr.setCurrentRating(newRating);
        if (newRating > sr.getPeakRating()) {
            sr.setPeakRating(newRating);
        }
        if (won) {
            sr.setWins(sr.getWins() + 1);
        } else {
            sr.setLosses(sr.getLosses() + 1);
        }
        sr.setTotalGames(sr.getTotalGames() + 1);
        sr.setUpdatedAt(LocalDateTime.now());
        skillRatingRepository.save(sr);
    }

    private void creditCoins(User user, long delta, Long gameId) {
        long balanceAfter = user.getVirtualCurrencyBalance() + delta;
        user.setVirtualCurrencyBalance(balanceAfter);
        walletTransactionRepository.save(WalletTransaction.builder()
            .userId(user.getId())
            .delta(delta)
            .reason("MATCH_REWARD")
            .refTable("games")
            .refId(gameId)
            .balanceAfter(balanceAfter)
            .build());
    }
}
