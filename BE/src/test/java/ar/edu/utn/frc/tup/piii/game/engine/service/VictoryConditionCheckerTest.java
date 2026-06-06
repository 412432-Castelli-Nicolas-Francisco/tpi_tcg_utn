package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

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
            board(PLAYER_1, 1, null, fullDeck("p1")),
            board(PLAYER_2, 1, null, fullDeck("p2"))
        );
        context.setCardLookup(cardLookupFor(context));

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
    void sudden_death_defers_prizes_to_setup_state() {
        // Given
        PlayerBoard player1Board = board(PLAYER_1, 6, null, fullDeck("p1"));
        PlayerBoard player2Board = board(PLAYER_2, 6, null, fullDeck("p2"));
        GameContext context = contextWithBoards(player1Board, player2Board);
        context.setCardLookup(cardLookupFor(context));

        // When
        checker.checkAllConditions(context);

        // Then
        assertThat(player1Board.getPrizesCount()).isZero();
        assertThat(player2Board.getPrizesCount()).isZero();
        assertThat(context.getPendingEvents())
            .extracting(GameEvent::getEventType)
            .contains("SUDDEN_DEATH_START")
            .doesNotContain("PRIZES_SET");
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

    @Test
    void checks_do_nothing_after_game_is_finished() {
        // Given
        GameContext context = contextWithBoards(
            board(PLAYER_1, 0, null, List.of()),
            board(PLAYER_2, 0, null, List.of())
        );
        context.setFinished(true);
        context.setCurrentTurnPlayerId(PLAYER_1);

        // When
        checker.checkPrizesWon(context, PLAYER_1);
        checker.checkDeckEmpty(context);
        checker.checkNoPokemon(context, PLAYER_1);
        checker.checkAllConditions(context);

        // Then
        assertThat(context.getPendingEvents()).isEmpty();
        assertThat(context.getWinnerId()).isNull();
    }

    @Test
    void deck_empty_check_ignores_missing_current_player() {
        // Given
        GameContext context = contextWithBoards(
            board(PLAYER_1, 1, activePokemon(), List.of()),
            board(PLAYER_2, 1, activePokemon(), List.of("card-2"))
        );

        // When
        checker.checkDeckEmpty(context);

        // Then
        assertThat(context.isFinished()).isFalse();
        assertThat(context.getPendingEvents()).isEmpty();
    }

    @Test
    void check_all_conditions_awards_player_two_when_player_one_has_more_losses() {
        // Given
        GameContext context = contextWithBoards(
            board(PLAYER_1, 0, null, List.of("card-1")),
            board(PLAYER_2, 0, activePokemon(), List.of("card-2"))
        );

        // When
        checker.checkAllConditions(context);

        // Then
        assertThat(context.isFinished()).isTrue();
        assertThat(context.getWinnerId()).isEqualTo(PLAYER_2);
        assertThat(context.getEndReason()).isEqualTo("PRIZES");
    }

    @Test
    void check_all_conditions_awards_player_one_when_player_two_has_more_losses() {
        // Given
        GameContext context = contextWithBoards(
            board(PLAYER_1, 0, activePokemon(), List.of("card-1")),
            board(PLAYER_2, 0, null, List.of("card-2"))
        );

        // When
        checker.checkAllConditions(context);

        // Then
        assertThat(context.isFinished()).isTrue();
        assertThat(context.getWinnerId()).isEqualTo(PLAYER_1);
        assertThat(context.getEndReason()).isEqualTo("PRIZES");
    }

    private GameContext contextWithBoards(PlayerBoard player1Board, PlayerBoard player2Board) {
        return GameContext.builder()
            .gameId(GAME_ID)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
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

    private List<String> fullDeck(String prefix) {
        List<String> deck = new ArrayList<>();
        deck.add(prefix + "-basic");
        for (int i = 1; i < 60; i++) {
            deck.add(prefix + "-trainer-" + i);
        }
        return deck;
    }

    private Map<String, Card> cardLookupFor(GameContext context) {
        Map<String, Card> lookup = new HashMap<>();
        context.getPlayerBoard(PLAYER_1).getDeck().forEach(cardId -> lookup.put(cardId, cardFor(cardId)));
        context.getPlayerBoard(PLAYER_2).getDeck().forEach(cardId -> lookup.put(cardId, cardFor(cardId)));
        return lookup;
    }

    private Card cardFor(String cardId) {
        if (cardId.endsWith("-basic")) {
            return Card.builder()
                .id(cardId)
                .name(cardId)
                .number(cardId)
                .supertype("Pokemon")
                .subtypes(List.of("Basic"))
                .hp("60")
                .build();
        }
        return Card.builder()
            .id(cardId)
            .name(cardId)
            .number(cardId)
            .supertype("Trainer")
            .subtypes(List.of("Item"))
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
