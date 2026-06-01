package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class AttackPhaseStateTest {

    private static final Long PLAYER_1 = 1L;
    private static final Long PLAYER_2 = 2L;

    @Test
    void replace_active_after_ko_correct_player_moves_pokemon_and_clears_flag() {
        InPlayPokemon bench = pokemon("pikachu");
        GameContext ctx = contextAwaitingReplacement(PLAYER_1, bench);

        new AttackPhaseState().handleAction(ctx,
            action(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_1, bench.getInstanceId()));

        assertThat(ctx.isAwaitingReplacement()).isFalse();
        assertThat(ctx.getAwaitingReplacementPlayerId()).isNull();
        assertThat(ctx.getPlayerBoard(PLAYER_1).getActive()).isEqualTo(bench);
        assertThat(ctx.getPlayerBoard(PLAYER_1).getBench()).doesNotContain(bench);
        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.getPendingEvents())
            .anyMatch(e -> "ACTIVE_REPLACED".equals(e.getEventType()));
    }

    @Test
    void replace_active_after_ko_wrong_player_is_rejected() {
        InPlayPokemon bench = pokemon("bulbasaur");
        GameContext ctx = contextAwaitingReplacement(PLAYER_1, bench);

        new AttackPhaseState().handleAction(ctx,
            action(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_2, bench.getInstanceId()));

        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not the player");
    }

    @Test
    void replace_active_after_ko_target_not_on_bench_is_rejected() {
        InPlayPokemon bench = pokemon("charmander");
        GameContext ctx = contextAwaitingReplacement(PLAYER_1, bench);

        new AttackPhaseState().handleAction(ctx,
            action(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_1, "unknown-instance-id"));

        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not on bench");
    }

    @Test
    void wrong_action_type_while_awaiting_replacement_is_rejected() {
        InPlayPokemon bench = pokemon("squirtle");
        GameContext ctx = contextAwaitingReplacement(PLAYER_1, bench);

        new AttackPhaseState().handleAction(ctx,
            action(ActionType.END_TURN, PLAYER_1, null));

        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("choose a new Active");
    }

    private GameContext contextAwaitingReplacement(Long awaitingPlayerId, InPlayPokemon benchPokemon) {
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .deck(new ArrayList<>(List.of("p1-card")))
            .prizesCount(1)
            .build();
        player1.getBench().add(benchPokemon);

        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .active(pokemon("opponent-active"))
            .deck(new ArrayList<>(List.of("p2-card")))
            .prizesCount(1)
            .build();

        GameContext ctx = GameContext.builder()
            .gameId(1L)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_2)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();

        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(awaitingPlayerId);
        ctx.setCurrentState(new AttackPhaseState());
        return ctx;
    }

    private GameAction action(ActionType type, Long playerId, String targetPokemonId) {
        return new GameAction(type, playerId, null, targetPokemonId, null, null);
    }

    private InPlayPokemon pokemon(String name) {
        return InPlayPokemon.builder()
            .instanceId(name + "-instance")
            .cardId(name + "-card")
            .name(name)
            .maxHp(100)
            .currentHp(100)
            .build();
    }
}
