package ar.edu.utn.frc.tup.piii.game.engine.cards;

import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class CardHandlerRegistryTest {

    // ── helpers ───────────────────────────────────────────────────────────────

    private static CardHandler handler(String cardId) {
        return new CardHandler() {
            @Override
            public String getCardId() { return cardId; }
            @Override
            public String toString() { return "Handler[" + cardId + "]"; }
        };
    }

    private static InPlayPokemon pokemon(String cardId) {
        return InPlayPokemon.builder().cardId(cardId).build();
    }

    private static InPlayPokemon pokemonWithTool(String cardId, String toolId) {
        return InPlayPokemon.builder().cardId(cardId).attachedTool(toolId).build();
    }

    private static PlayerBoard board(Long userId, InPlayPokemon active, List<InPlayPokemon> bench) {
        return PlayerBoard.builder().userId(userId).active(active).bench(bench).build();
    }

    private static GameBoard gameBoard(PlayerBoard p1, PlayerBoard p2) {
        return GameBoard.builder().player1Board(p1).player2Board(p2).build();
    }

    // ── constructor ───────────────────────────────────────────────────────────

    @Test
    void constructor_filters_out_handlers_with_null_card_id() {
        CardHandler nullId = new CardHandler() {
            @Override public String getCardId() { return null; }
        };
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(nullId));

        assertThat(registry.getHandler("anything")).isSameAs(NoOpCardHandler.INSTANCE);
    }

    @Test
    void constructor_filters_out_handlers_with_blank_card_id() {
        CardHandler blankId = new CardHandler() {
            @Override public String getCardId() { return "   "; }
        };
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(blankId));

        assertThat(registry.getHandler("   ")).isSameAs(NoOpCardHandler.INSTANCE);
    }

    @Test
    void constructor_accepts_empty_list() {
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of());

        assertThat(registry.getHandler("xy1-1")).isSameAs(NoOpCardHandler.INSTANCE);
    }

    // ── getHandler ────────────────────────────────────────────────────────────

    @Test
    void getHandler_returns_registered_handler() {
        CardHandler h = handler("xy1-1");
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(h));

        assertThat(registry.getHandler("xy1-1")).isSameAs(h);
    }

    @Test
    void getHandler_returns_noop_for_unknown_card() {
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(handler("xy1-1")));

        assertThat(registry.getHandler("unknown-card")).isSameAs(NoOpCardHandler.INSTANCE);
    }

    @Test
    void getHandler_returns_first_handler_when_multiple_share_same_card_id() {
        CardHandler first = handler("xy1-1");
        CardHandler second = handler("xy1-1");
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(first, second));

        assertThat(registry.getHandler("xy1-1")).isSameAs(first);
    }

    // ── getActiveHandlers ─────────────────────────────────────────────────────

    @Test
    void getActiveHandlers_returns_handler_for_active_pokemon() {
        CardHandler h = handler("xy1-1");
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(h));

        PlayerBoard p1 = board(1L, pokemon("xy1-1"), List.of());
        PlayerBoard p2 = board(2L, null, List.of());
        GameBoard board = gameBoard(p1, p2);

        assertThat(registry.getActiveHandlers(board)).containsExactly(h);
    }

    @Test
    void getActiveHandlers_includes_bench_pokemon_handlers() {
        CardHandler active = handler("xy1-1");
        CardHandler bench = handler("xy1-2");
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(active, bench));

        PlayerBoard p1 = board(1L, pokemon("xy1-1"), List.of(pokemon("xy1-2")));
        PlayerBoard p2 = board(2L, null, List.of());
        GameBoard board = gameBoard(p1, p2);

        assertThat(registry.getActiveHandlers(board)).containsExactlyInAnyOrder(active, bench);
    }

    @Test
    void getActiveHandlers_includes_tool_card_handlers() {
        CardHandler pokemonHandler = handler("xy1-1");
        CardHandler toolHandler = handler("tool-1");
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(pokemonHandler, toolHandler));

        PlayerBoard p1 = board(1L, pokemonWithTool("xy1-1", "tool-1"), List.of());
        PlayerBoard p2 = board(2L, null, List.of());
        GameBoard board = gameBoard(p1, p2);

        assertThat(registry.getActiveHandlers(board)).containsExactlyInAnyOrder(pokemonHandler, toolHandler);
    }

    @Test
    void getActiveHandlers_includes_stadium_card_handler() {
        CardHandler stadiumHandler = handler("stadium-1");
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(stadiumHandler));

        PlayerBoard p1 = board(1L, null, List.of());
        PlayerBoard p2 = board(2L, null, List.of());
        GameBoard board = GameBoard.builder()
            .player1Board(p1)
            .player2Board(p2)
            .activeStadiumCardId("stadium-1")
            .build();

        assertThat(registry.getActiveHandlers(board)).containsExactly(stadiumHandler);
    }

    @Test
    void getActiveHandlers_excludes_noop_handlers() {
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of());

        PlayerBoard p1 = board(1L, pokemon("unregistered-card"), List.of());
        PlayerBoard p2 = board(2L, null, List.of());
        GameBoard board = gameBoard(p1, p2);

        assertThat(registry.getActiveHandlers(board)).isEmpty();
    }

    @Test
    void getActiveHandlers_deduplicates_same_handler_instance() {
        // Same handler registered once but same card appears on both boards
        CardHandler h = handler("xy1-1");
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(h));

        PlayerBoard p1 = board(1L, pokemon("xy1-1"), List.of());
        PlayerBoard p2 = board(2L, pokemon("xy1-1"), List.of());
        GameBoard board = gameBoard(p1, p2);

        // Same instance returned twice from getHandlers(), dedup by identity keeps only one
        assertThat(registry.getActiveHandlers(board)).hasSize(1).containsExactly(h);
    }

    // ── getActiveHandlersOrdered ──────────────────────────────────────────────

    @Test
    void getActiveHandlersOrdered_places_attacker_before_defender() {
        CardHandler attackerHandler = handler("attacker-card");
        CardHandler defenderHandler = handler("defender-card");
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(attackerHandler, defenderHandler));

        PlayerBoard attacker = board(1L, pokemon("attacker-card"), List.of());
        PlayerBoard defender = board(2L, pokemon("defender-card"), List.of());
        GameBoard board = gameBoard(attacker, defender);

        List<CardHandler> result = registry.getActiveHandlersOrdered(board, 1L);

        assertThat(result).containsExactly(attackerHandler, defenderHandler);
    }

    @Test
    void getActiveHandlersOrdered_when_called_from_defender_perspective_reverses_order() {
        CardHandler p1Handler = handler("p1-card");
        CardHandler p2Handler = handler("p2-card");
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(p1Handler, p2Handler));

        PlayerBoard p1 = board(1L, pokemon("p1-card"), List.of());
        PlayerBoard p2 = board(2L, pokemon("p2-card"), List.of());
        GameBoard board = gameBoard(p1, p2);

        List<CardHandler> result = registry.getActiveHandlersOrdered(board, 2L);

        // Player 2 is "attacker" here so p2-card comes first
        assertThat(result).containsExactly(p2Handler, p1Handler);
    }

    @Test
    void getActiveHandlersOrdered_includes_attacker_tool_before_defender_cards() {
        CardHandler toolHandler = handler("tool-1");
        CardHandler defenderHandler = handler("defender-card");
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(toolHandler, defenderHandler));

        PlayerBoard attacker = board(1L, pokemonWithTool("attacker-card", "tool-1"), List.of());
        PlayerBoard defender = board(2L, pokemon("defender-card"), List.of());
        GameBoard board = gameBoard(attacker, defender);

        List<CardHandler> result = registry.getActiveHandlersOrdered(board, 1L);

        assertThat(result).containsExactly(toolHandler, defenderHandler);
    }

    @Test
    void getActiveHandlersOrdered_includes_stadium_after_pokemon() {
        CardHandler pokemonHandler = handler("xy1-1");
        CardHandler stadiumHandler = handler("stadium-1");
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(pokemonHandler, stadiumHandler));

        PlayerBoard p1 = board(1L, pokemon("xy1-1"), List.of());
        PlayerBoard p2 = board(2L, null, List.of());
        GameBoard board = GameBoard.builder()
            .player1Board(p1)
            .player2Board(p2)
            .activeStadiumCardId("stadium-1")
            .build();

        List<CardHandler> result = registry.getActiveHandlersOrdered(board, 1L);

        assertThat(result).containsExactly(pokemonHandler, stadiumHandler);
    }

    @Test
    void getActiveHandlersOrdered_returns_empty_for_unknown_player_id() {
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(handler("xy1-1")));

        PlayerBoard p1 = board(1L, pokemon("xy1-1"), List.of());
        PlayerBoard p2 = board(2L, null, List.of());
        GameBoard board = gameBoard(p1, p2);

        // Player 99 is not in this game — safeGetBoard returns null, no results
        List<CardHandler> result = registry.getActiveHandlersOrdered(board, 99L);

        assertThat(result).isEmpty();
    }

    @Test
    void getActiveHandlersOrdered_excludes_noop_handlers() {
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of());

        PlayerBoard p1 = board(1L, pokemon("unregistered"), List.of());
        PlayerBoard p2 = board(2L, pokemon("also-unregistered"), List.of());
        GameBoard board = gameBoard(p1, p2);

        assertThat(registry.getActiveHandlersOrdered(board, 1L)).isEmpty();
    }
}
