package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CardEffectsPostDamageHandlerTest {

    @Mock
    private CardHandlerRegistry registry;

    private CardEffectsPostDamageHandler handler() {
        return new CardEffectsPostDamageHandler(registry);
    }

    private InPlayPokemon pkmn() {
        return InPlayPokemon.builder()
            .instanceId("p-iid").cardId("xy1-1").maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>()).build();
    }

    private GameContext ctxWithBoard() {
        PlayerBoard p1 = PlayerBoard.builder().userId(1L).active(pkmn()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(2L).active(pkmn()).build();
        return GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();
    }

    // ── skips when context/board absent ──────────────────────────────────────

    @Test
    void skips_handlers_when_context_is_null() {
        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn()).context(null).build();

        handler().handle(req);

        verify(registry, never()).getActiveHandlers(any());
        verify(registry, never()).getActiveHandlersOrdered(any(), any());
    }

    @Test
    void skips_handlers_when_board_is_null() {
        GameContext context = GameContext.builder().gameId(1L).build();
        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn()).context(context).build();

        handler().handle(req);

        verify(registry, never()).getActiveHandlers(any());
    }

    // ── invokes handlers ──────────────────────────────────────────────────────

    @Test
    void calls_on_after_damage_applied_on_all_handlers() {
        GameContext context = ctxWithBoard();
        CardHandler cardHandler = mock(CardHandler.class);
        when(registry.getActiveHandlersOrdered(any(), any())).thenReturn(List.of(cardHandler));

        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn())
            .attackerPlayerId(1L).context(context).build();

        handler().handle(req);

        verify(cardHandler).onAfterDamageApplied(req, context);
    }

    @Test
    void uses_getActiveHandlers_when_attacker_player_id_is_null() {
        GameContext context = ctxWithBoard();
        when(registry.getActiveHandlers(any())).thenReturn(List.of());

        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn())
            .attackerPlayerId(null).context(context).build();

        handler().handle(req);

        verify(registry).getActiveHandlers(any());
        verify(registry, never()).getActiveHandlersOrdered(any(), any());
    }

    // ── early return on awaiting energy move ──────────────────────────────────

    @Test
    void returns_result_early_when_awaiting_energy_move_selection() {
        GameContext context = ctxWithBoard();
        context.setAwaitingEnergyMoveSelection(true);
        when(registry.getActiveHandlersOrdered(any(), any())).thenReturn(List.of());

        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn())
            .attackerPlayerId(1L).context(context).build();

        var result = handler().handle(req);

        assertThat(result).isSameAs(req.getResult());
    }

    // ── chain ─────────────────────────────────────────────────────────────────

    @Test
    void proceeds_and_returns_result_when_no_early_exit() {
        GameContext context = ctxWithBoard();
        when(registry.getActiveHandlersOrdered(any(), any())).thenReturn(List.of());

        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn())
            .attackerPlayerId(1L).context(context).build();

        var result = handler().handle(req);

        assertThat(result).isSameAs(req.getResult());
    }
}
