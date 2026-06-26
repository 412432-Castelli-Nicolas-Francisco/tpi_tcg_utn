package ar.edu.utn.frc.tup.piii.game.engine.cards;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;

import static org.assertj.core.api.Assertions.assertThat;

class NoOpCardHandlerTest {

    @Test
    void instance_is_not_null() {
        assertThat(NoOpCardHandler.INSTANCE).isNotNull();
    }

    @Test
    void get_card_id_returns_empty_string() {
        assertThat(NoOpCardHandler.INSTANCE.getCardId()).isEqualTo("");
    }

    @Test
    void is_a_card_handler() {
        assertThat(NoOpCardHandler.INSTANCE).isInstanceOf(CardHandler.class);
    }

    private InPlayPokemon pkmn() {
        return InPlayPokemon.builder()
            .instanceId("iid").cardId("xy1-1").name("Pkmn")
            .maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>())
            .build();
    }

    private GameContext ctx() {
        PlayerBoard b1 = PlayerBoard.builder().userId(1L).active(pkmn()).build();
        return GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L).build();
    }

    private AttackRequest req() {
        return AttackRequest.builder()
            .attacker(pkmn()).defender(pkmn()).context(ctx()).build();
    }

    @Test
    void default_hooks_do_not_throw() {
        CardHandler h = NoOpCardHandler.INSTANCE;
        GameContext game = ctx();
        AttackRequest request = req();

        // All default interface methods should be no-ops
        h.onBeforeWeaknessCalculation(request, game);
        h.onBeforeDamageApplied(request, game);
        h.onAfterDamageApplied(request, game);
    }
}
