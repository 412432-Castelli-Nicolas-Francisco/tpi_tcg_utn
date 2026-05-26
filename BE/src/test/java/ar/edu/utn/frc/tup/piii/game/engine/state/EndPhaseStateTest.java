package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;

class EndPhaseStateTest {

    private static final Long PLAYER_1 = 1L;
    private static final Long PLAYER_2 = 2L;

    @Test
    void on_enter_calls_end_turn_handlers_before_between_turns_status_damage() {
        InPlayPokemon active = pokemon("poisoned");
        active.getStatusConditions().add(StatusCondition.POISONED);
        AtomicBoolean handlerSawDamageBeforeStatus = new AtomicBoolean(false);
        CardHandler handler = new CardHandler() {
            @Override
            public String getCardId() {
                return "poisoned-card";
            }

            @Override
            public void onEndTurn(EndTurnContext endCtx, GameContext ctx) {
                if (endCtx.getPokemon() == active && active.getDamage() == 0) {
                    handlerSawDamageBeforeStatus.set(true);
                }
            }
        };
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(handler));
        GameContext context = context(active, List.of("p2-draw"));

        new EndPhaseState(new StatusEffectManager(new DeterministicRandomizer(), registry), registry)
            .onEnter(context);

        assertThat(handlerSawDamageBeforeStatus).isTrue();
        assertThat(active.getDamage()).isEqualTo(10);
    }

    @Test
    void on_enter_switches_player_and_advances_to_next_draw_flow() {
        InPlayPokemon active = pokemon("active");
        GameContext context = context(active, List.of("p2-draw"));

        new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()))
            .onEnter(context);

        assertThat(context.getCurrentTurnPlayerId()).isEqualTo(PLAYER_2);
        assertThat(context.getPlayerBoard(PLAYER_2).getHand()).containsExactly("p2-draw");
        assertThat(context.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void full_turn_poison_damage_is_visible_on_next_turn() {
        InPlayPokemon active = pokemon("poisoned");
        active.getStatusConditions().add(StatusCondition.POISONED);
        GameContext context = context(active, List.of("p2-draw"));

        new EndPhaseState(statusManager(), new CardHandlerRegistry(List.of()))
            .onEnter(context);

        assertThat(active.getDamage()).isEqualTo(10);
        assertThat(context.getCurrentTurnPlayerId()).isEqualTo(PLAYER_2);
        assertThat(context.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    private StatusEffectManager statusManager() {
        return new StatusEffectManager(
            new DeterministicRandomizer(CoinResult.HEADS),
            new CardHandlerRegistry(List.of())
        );
    }

    private GameContext context(InPlayPokemon player1Active, List<String> player2Deck) {
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .active(player1Active)
            .deck(new ArrayList<>(List.of("p1-card")))
            .prizesCount(1)
            .build();
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .active(pokemon("opponent"))
            .deck(new ArrayList<>(player2Deck))
            .hand(new ArrayList<>())
            .prizesCount(1)
            .build();
        return GameContext.builder()
            .gameId(20L)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .turnNumber(3)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();
    }

    private InPlayPokemon pokemon(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-instance")
            .cardId(id + "-card")
            .name(id)
            .maxHp(100)
            .currentHp(100)
            .build();
    }
}
