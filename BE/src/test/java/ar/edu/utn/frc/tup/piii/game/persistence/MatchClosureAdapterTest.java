package ar.edu.utn.frc.tup.piii.game.persistence;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.lobby.entity.SkillRating;
import ar.edu.utn.frc.tup.piii.lobby.repository.SkillRatingRepository;
import ar.edu.utn.frc.tup.piii.shop.entity.WalletTransaction;
import ar.edu.utn.frc.tup.piii.shop.repository.WalletTransactionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class MatchClosureAdapterTest {

    private GameRepository gameRepository;
    private UserRepository userRepository;
    private WalletTransactionRepository walletTransactionRepository;
    private SkillRatingRepository skillRatingRepository;
    private JdbcTemplate jdbcTemplate;
    private MatchClosureAdapter adapter;

    private static final Long GAME_ID  = 10L;
    private static final Long WINNER_ID = 1L;
    private static final Long LOSER_ID  = 2L;

    @BeforeEach
    void setUp() {
        gameRepository             = mock(GameRepository.class);
        userRepository             = mock(UserRepository.class);
        walletTransactionRepository = mock(WalletTransactionRepository.class);
        skillRatingRepository      = mock(SkillRatingRepository.class);
        jdbcTemplate               = mock(JdbcTemplate.class);

        adapter = new MatchClosureAdapter(
            gameRepository, userRepository, walletTransactionRepository,
            skillRatingRepository, jdbcTemplate);
    }

    // -------------------------------------------------------------------------
    // helpers
    // -------------------------------------------------------------------------

    private Game activeGame() {
        Game g = new Game();
        g.setId(GAME_ID);
        g.setStatus("IN_PROGRESS");
        return g;
    }

    private Game finishedGame() {
        Game g = new Game();
        g.setId(GAME_ID);
        g.setStatus("FINISHED");
        return g;
    }

    private User winner() {
        User u = new User();
        u.setId(WINNER_ID);
        u.setWins(3);
        u.setLosses(1);
        u.setSkillRating(1100);
        u.setVirtualCurrencyBalance(200L);
        return u;
    }

    private User loser() {
        User u = new User();
        u.setId(LOSER_ID);
        u.setWins(2);
        u.setLosses(2);
        u.setSkillRating(1000);
        u.setVirtualCurrencyBalance(50L);
        return u;
    }

    private SkillRating srForWinner() {
        SkillRating sr = new SkillRating();
        sr.setId(100L);
        sr.setUserId(WINNER_ID);
        sr.setCurrentRating(1100);
        sr.setPeakRating(1120);
        sr.setWins(3);
        sr.setLosses(1);
        sr.setTotalGames(4);
        return sr;
    }

    private SkillRating srForLoser() {
        SkillRating sr = new SkillRating();
        sr.setId(101L);
        sr.setUserId(LOSER_ID);
        sr.setCurrentRating(1000);
        sr.setPeakRating(1050);
        sr.setWins(2);
        sr.setLosses(2);
        sr.setTotalGames(4);
        return sr;
    }

    // -------------------------------------------------------------------------
    // QUEUE
    // -------------------------------------------------------------------------

    @Test
    void queue_closesGame_updatesWinsLosses_updatesElo_credits2WalletRows_refreshesLeaderboard() {
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(activeGame()));
        when(userRepository.findById(WINNER_ID)).thenReturn(Optional.of(winner()));
        when(userRepository.findById(LOSER_ID)).thenReturn(Optional.of(loser()));
        when(skillRatingRepository.findByUserId(WINNER_ID)).thenReturn(Optional.of(srForWinner()));
        when(skillRatingRepository.findByUserId(LOSER_ID)).thenReturn(Optional.of(srForLoser()));
        when(userRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        adapter.closeMatch(GAME_ID, WINNER_ID, LOSER_ID, "QUEUE", false);

        // Game closed
        ArgumentCaptor<Game> gameCaptor = ArgumentCaptor.forClass(Game.class);
        verify(gameRepository).save(gameCaptor.capture());
        assertThat(gameCaptor.getValue().getStatus()).isEqualTo("FINISHED");
        assertThat(gameCaptor.getValue().getWinnerId()).isEqualTo(WINNER_ID);
        assertThat(gameCaptor.getValue().getEndedAt()).isNotNull();

        // wins/losses
        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository, times(2)).save(userCaptor.capture());
        List<User> savedUsers = userCaptor.getAllValues();
        User savedWinner = savedUsers.stream().filter(u -> u.getId().equals(WINNER_ID)).findFirst().orElseThrow();
        User savedLoser  = savedUsers.stream().filter(u -> u.getId().equals(LOSER_ID)).findFirst().orElseThrow();
        assertThat(savedWinner.getWins()).isEqualTo(4);
        assertThat(savedLoser.getLosses()).isEqualTo(3);

        // ELO changed in users
        assertThat(savedWinner.getSkillRating()).isGreaterThan(1100);
        assertThat(savedLoser.getSkillRating()).isLessThan(1000);

        // ELO updated in skill_ratings with peak tracking
        ArgumentCaptor<SkillRating> srCaptor = ArgumentCaptor.forClass(SkillRating.class);
        verify(skillRatingRepository, times(2)).save(srCaptor.capture());
        SkillRating srWinner = srCaptor.getAllValues().stream()
            .filter(sr -> sr.getUserId().equals(WINNER_ID)).findFirst().orElseThrow();
        assertThat(srWinner.getCurrentRating()).isEqualTo(savedWinner.getSkillRating());
        assertThat(srWinner.getWins()).isEqualTo(4);
        assertThat(srWinner.getTotalGames()).isEqualTo(5);

        // 2 wallet transactions
        ArgumentCaptor<WalletTransaction> txCaptor = ArgumentCaptor.forClass(WalletTransaction.class);
        verify(walletTransactionRepository, times(2)).save(txCaptor.capture());
        List<WalletTransaction> txList = txCaptor.getAllValues();
        WalletTransaction winnerTx = txList.stream().filter(t -> t.getUserId().equals(WINNER_ID)).findFirst().orElseThrow();
        WalletTransaction loserTx  = txList.stream().filter(t -> t.getUserId().equals(LOSER_ID)).findFirst().orElseThrow();
        assertThat(winnerTx.getDelta()).isEqualTo(50L);
        assertThat(loserTx.getDelta()).isEqualTo(10L);
        assertThat(winnerTx.getReason()).isEqualTo("MATCH_REWARD");
        assertThat(winnerTx.getRefTable()).isEqualTo("games");
        assertThat(winnerTx.getRefId()).isEqualTo(GAME_ID);

        // leaderboard refresh
        verify(jdbcTemplate).execute("REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard");
    }

    @Test
    void queue_noSkillRatingRow_updatesOnlyUsersSkillRating_noNpe() {
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(activeGame()));
        when(userRepository.findById(WINNER_ID)).thenReturn(Optional.of(winner()));
        when(userRepository.findById(LOSER_ID)).thenReturn(Optional.of(loser()));
        when(skillRatingRepository.findByUserId(anyLong())).thenReturn(Optional.empty());
        when(userRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        adapter.closeMatch(GAME_ID, WINNER_ID, LOSER_ID, "QUEUE", false);

        verify(skillRatingRepository, never()).save(any());
        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository, times(2)).save(userCaptor.capture());
        User savedWinner = userCaptor.getAllValues().stream()
            .filter(u -> u.getId().equals(WINNER_ID)).findFirst().orElseThrow();
        assertThat(savedWinner.getSkillRating()).isGreaterThan(1100);
    }

    // -------------------------------------------------------------------------
    // ROOM
    // -------------------------------------------------------------------------

    @Test
    void room_noEloChange_credits2WalletRows() {
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(activeGame()));
        when(userRepository.findById(WINNER_ID)).thenReturn(Optional.of(winner()));
        when(userRepository.findById(LOSER_ID)).thenReturn(Optional.of(loser()));
        when(userRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        adapter.closeMatch(GAME_ID, WINNER_ID, LOSER_ID, "ROOM", false);

        verify(skillRatingRepository, never()).findByUserId(anyLong());

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository, times(2)).save(userCaptor.capture());
        User savedWinner = userCaptor.getAllValues().stream()
            .filter(u -> u.getId().equals(WINNER_ID)).findFirst().orElseThrow();
        assertThat(savedWinner.getSkillRating()).isEqualTo(1100);

        verify(walletTransactionRepository, times(2)).save(any());
    }

    // -------------------------------------------------------------------------
    // PVE
    // -------------------------------------------------------------------------

    @Test
    void pve_noEloChange_noWalletRows() {
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(activeGame()));
        when(userRepository.findById(WINNER_ID)).thenReturn(Optional.of(winner()));
        when(userRepository.findById(LOSER_ID)).thenReturn(Optional.of(loser()));
        when(userRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        adapter.closeMatch(GAME_ID, WINNER_ID, LOSER_ID, "PVE", false);

        verify(skillRatingRepository, never()).findByUserId(anyLong());
        verify(walletTransactionRepository, never()).save(any());

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository, times(2)).save(userCaptor.capture());
        User savedWinner = userCaptor.getAllValues().stream()
            .filter(u -> u.getId().equals(WINNER_ID)).findFirst().orElseThrow();
        assertThat(savedWinner.getWins()).isEqualTo(4);
    }

    // -------------------------------------------------------------------------
    // Idempotency
    // -------------------------------------------------------------------------

    @Test
    void alreadyFinished_noOp() {
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(finishedGame()));

        adapter.closeMatch(GAME_ID, WINNER_ID, LOSER_ID, "QUEUE", false);

        verify(userRepository, never()).findById(anyLong());
        verify(gameRepository, never()).save(any());
        verify(walletTransactionRepository, never()).save(any());
        verify(jdbcTemplate, never()).execute(anyString());
    }

    // -------------------------------------------------------------------------
    // peak_rating tracking
    // -------------------------------------------------------------------------

    @Test
    void queue_peakRatingUpdatedWhenNewRatingExceedsPeak() {
        User w = winner();
        w.setSkillRating(1500);
        SkillRating sr = srForWinner();
        sr.setCurrentRating(1500);
        sr.setPeakRating(1500);

        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(activeGame()));
        when(userRepository.findById(WINNER_ID)).thenReturn(Optional.of(w));
        when(userRepository.findById(LOSER_ID)).thenReturn(Optional.of(loser()));
        when(skillRatingRepository.findByUserId(WINNER_ID)).thenReturn(Optional.of(sr));
        when(skillRatingRepository.findByUserId(LOSER_ID)).thenReturn(Optional.empty());
        when(userRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        adapter.closeMatch(GAME_ID, WINNER_ID, LOSER_ID, "QUEUE", false);

        ArgumentCaptor<SkillRating> srCaptor = ArgumentCaptor.forClass(SkillRating.class);
        verify(skillRatingRepository).save(srCaptor.capture());
        SkillRating saved = srCaptor.getValue();
        assertThat(saved.getPeakRating()).isGreaterThanOrEqualTo(saved.getCurrentRating());
    }
}
