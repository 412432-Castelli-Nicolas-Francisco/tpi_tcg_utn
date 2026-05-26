package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class VictoryConditionCheckerTest {

    private static final Long GAME_ID = 42L;
    private static final Long PLAYER_1 = 1L;
    private static final Long PLAYER_2 = 2L;

    private VictoryConditionChecker checker;

    @BeforeEach
    void setUp() {
        checker = new VictoryConditionChecker();
    }

    @Test
    void last_prize_taken_declares_game_over_with_prizes_reason() {
        // Given
        GameContext context = contextWithBoards(
            board(PLAYER_1, 0, activePokemon(), List.of("card-1")),
            board(PLAYER_2, 1, activePokemon(), List.of("card-2"))
        );

        // When
        checker.checkPrizesWon(context, PLAYER_1);

        // Then
        assertThat(context.isFinished()).isTrue();
        assertThat(context.getWinnerId()).isEqualTo(PLAYER_1);
        assertThat(context.getLoserId()).isEqualTo(PLAYER_2);
        assertThat(context.getEndReason()).isEqualTo("PRIZES");
        assertGameOver(context, PLAYER_1, PLAYER_2, "PRIZES");
    }

    @Test
    void empty_deck_at_turn_start_declares_current_player_loser() {
        // Given
        GameContext context = contextWithBoards(
            board(PLAYER_1, 1, activePokemon(), List.of()),
            board(PLAYER_2, 1, activePokemon(), List.of("card-2"))
        );
        context.setCurrentTurnPlayerId(PLAYER_1);

        // When
        checker.checkDeckEmpty(context);

        // Then
        assertThat(context.isFinished()).isTrue();
        assertThat(context.getWinnerId()).isEqualTo(PLAYER_2);
        assertThat(context.getEndReason()).isEqualTo("DECK_EMPTY");
        assertGameOver(context, PLAYER_2, PLAYER_1, "DECK_EMPTY");
    }

    @Test
    void player_without_active_or_bench_loses() {
        // Given
        GameContext context = contextWithBoards(
            board(PLAYER_1, 1, null, List.of("card-1")),
            board(PLAYER_2, 1, activePokemon(), List.of("card-2"))
        );

        // When
        checker.checkNoPokemon(context, PLAYER_1);

        // Then
        assertThat(context.isFinished()).isTrue();
        assertThat(context.getWinnerId()).isEqualTo(PLAYER_2);
        assertThat(context.getEndReason()).isEqualTo("NO_POKEMON");
        assertGameOver(context, PLAYER_2, PLAYER_1, "NO_POKEMON");
    }

    @Test
    void both_players_losing_starts_sudden_death() {
        // Given
        GameContext context = contextWithBoards(
            board(PLAYER_1, 1, null, List.of("card-1")),
            board(PLAYER_2, 1, null, List.of("card-2"))
        );

        // When
        checker.checkAllConditions(context);

        // Then
        assertThat(context.isSuddenDeath()).isTrue();
        assertThat(context.isFinished()).isFalse();
        assertThat(context.getCurrentState().getName()).isEqualTo("SETUP");
        assertThat(context.getPendingEvents())
            .extracting(GameEvent::getEventType)
            .contains("SUDDEN_DEATH_START");
    }

    @Test
    void sudden_death_sets_one_prize_for_each_player() {
        // Given
        PlayerBoard player1Board = board(PLAYER_1, 6, null, List.of("card-1"));
        PlayerBoard player2Board = board(PLAYER_2, 6, null, List.of("card-2"));
        GameContext context = contextWithBoards(player1Board, player2Board);

        // When
        checker.checkAllConditions(context);

        // Then
        assertThat(player1Board.getPrizesCount()).isEqualTo(1);
        assertThat(player2Board.getPrizesCount()).isEqualTo(1);
        assertThat(context.getPendingEvents())
            .filteredOn(event -> "PRIZES_SET".equals(event.getEventType()))
            .hasSize(2)
            .allSatisfy(event -> assertThat(event.getPayload()).containsEntry("count", 1));
    }

    @Test
    void game_over_updates_context_result_fields() {
        // Given
        GameContext context = contextWithBoards(
            board(PLAYER_1, 1, activePokemon(), List.of("card-1")),
            board(PLAYER_2, 1, activePokemon(), List.of("card-2"))
        );

        // When
        checker.declareWinner(context, PLAYER_2, "NO_POKEMON");

        // Then
        assertThat(context.isFinished()).isTrue();
        assertThat(context.getWinnerId()).isEqualTo(PLAYER_2);
        assertThat(context.getLoserId()).isEqualTo(PLAYER_1);
        assertThat(context.getEndReason()).isEqualTo("NO_POKEMON");
    }

    @Test
    void prize_victory_takes_priority_before_no_pokemon_check() {
        // Given
        GameContext context = contextWithBoards(
            board(PLAYER_1, 0, null, List.of("card-1")),
            board(PLAYER_2, 1, activePokemon(), List.of("card-2"))
        );

        // When
        checker.checkPrizesWon(context, PLAYER_1);
        checker.checkNoPokemon(context, PLAYER_1);

        // Then
        assertThat(context.getWinnerId()).isEqualTo(PLAYER_1);
        assertThat(context.getEndReason()).isEqualTo("PRIZES");
        assertThat(context.getPendingEvents()).hasSize(1);
        assertGameOver(context, PLAYER_1, PLAYER_2, "PRIZES");
    }

    private GameContext contextWithBoards(PlayerBoard player1Board, PlayerBoard player2Board) {
        return GameContext.builder()
            .gameId(GAME_ID)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .board(GameBoard.builder()
                .player1Board(player1Board)
                .player2Board(player2Board)
                .build())
            .build();
    }

    private PlayerBoard board(Long playerId, int prizesCount, InPlayPokemon active, List<String> deck) {
        return PlayerBoard.builder()
            .userId(playerId)
            .prizesCount(prizesCount)
            .active(active)
            .deck(new ArrayList<>(deck))
            .bench(new ArrayList<>())
            .build();
    }

    private InPlayPokemon activePokemon() {
        return InPlayPokemon.builder()
            .cardId("xy1-1")
            .name("Venusaur-EX")
            .maxHp(180)
            .currentHp(180)
            .build();
    }

    private void assertGameOver(GameContext context, Long winnerId, Long loserId, String reason) {
        assertThat(context.getPendingEvents()).last().satisfies(event -> {
            assertThat(event.getEventType()).isEqualTo("GAME_OVER");
            assertThat(event.getGameId()).isEqualTo(GAME_ID);
            assertThat(event.getPayload()).containsEntry("winnerId", winnerId);
            assertThat(event.getPayload()).containsEntry("loserId", loserId);
            assertThat(event.getPayload()).containsEntry("reason", reason);
        });
    }
}
