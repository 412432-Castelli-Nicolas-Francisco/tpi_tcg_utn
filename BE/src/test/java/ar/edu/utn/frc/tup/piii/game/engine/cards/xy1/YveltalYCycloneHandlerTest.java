package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class YveltalYCycloneHandlerTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;
    private static final String CARD_ID = "xy1-78-ycyclone";

    private final YveltalYCycloneHandler handler = new YveltalYCycloneHandler(CARD_ID);

    @Test
    void ignores_non_y_cyclone_attack() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), "Darkness Blade", 120);
        handler.onAfterDamageApplied(req, ctx);
        // no event should be emitted
        assertThat(ctx.drainEvents()).isEmpty();
    }

    @Test
    void emits_skipped_when_attacker_has_no_energy() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        // no attached energies
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), "Y Cyclone", 90);
        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).anyMatch(e -> "ENERGY_MOVE_SKIPPED".equals(e.getEventType()));
    }

    @Test
    void emits_skipped_when_bench_is_empty() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        attacker.getAttachedEnergies().add("fire-energy");
        // bench is empty by default
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), "Y Cyclone", 90);
        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).anyMatch(e -> "ENERGY_MOVE_SKIPPED".equals(e.getEventType()));
    }

    @Test
    void auto_moves_energy_when_exactly_one_energy_and_one_bench() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        attacker.getAttachedEnergies().add("fire-energy");
        InPlayPokemon benchPokemon = pkmn("bench");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .bench(new ArrayList<>(List.of(benchPokemon))).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();
        AttackRequest req = request(ctx, attacker, pkmn("d"), "Y Cyclone", 90);
        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).anyMatch(e -> "ENERGY_MOVED".equals(e.getEventType()));
        assertThat(attacker.getAttachedEnergies()).isEmpty();
        assertThat(benchPokemon.getAttachedEnergies()).contains("fire-energy");
    }

    @Test
    void requests_selection_when_multiple_options() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        attacker.getAttachedEnergies().add("fire-energy");
        attacker.getAttachedEnergies().add("water-energy");
        InPlayPokemon bench1 = pkmn("bench1");
        InPlayPokemon bench2 = pkmn("bench2");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .bench(new ArrayList<>(List.of(bench1, bench2))).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();
        AttackRequest req = request(ctx, attacker, pkmn("d"), "Y Cyclone", 90);
        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.isAwaitingEnergyMoveSelection()).isTrue();
        assertThat(ctx.drainEvents()).anyMatch(e -> "ENERGY_MOVE_REQUESTED".equals(e.getEventType()));
    }

    @Test
    void applied_key_prevents_double_trigger() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        attacker.getAttachedEnergies().add("fire-energy");
        GameContext ctx = ctx(attacker, pkmn("d"));
        HashMap<String, Object> extra = new HashMap<>();
        AttackRequest req = AttackRequest.builder()
            .context(ctx).attackerPlayerId(P1)
            .attacker(attacker).defender(pkmn("d"))
            .attackerCardId(CARD_ID)
            .attack(AttackDefinition.builder().name("Y Cyclone").baseDamage(90).damageType(DamageType.FIXED).build())
            .extra(extra).build();
        handler.onAfterDamageApplied(req, ctx);
        handler.onAfterDamageApplied(req, ctx); // second call — should not trigger again
        // only one skipped event (empty bench)
        assertThat(ctx.drainEvents()).hasSize(1);
    }

    @Test
    void noop_when_extra_is_null() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        attacker.getAttachedEnergies().add("fire-energy");
        GameContext gameCtx = ctx(attacker, pkmn("d"));
        AttackRequest req = AttackRequest.builder()
            .context(gameCtx).attackerPlayerId(P1)
            .attacker(attacker).defender(pkmn("d"))
            .attackerCardId(CARD_ID)
            .attack(AttackDefinition.builder().name("Y Cyclone").baseDamage(90).damageType(DamageType.FIXED).build())
            .extra(null).build();
        handler.onAfterDamageApplied(req, gameCtx);
        assertThat(gameCtx.drainEvents()).isEmpty();
    }

    @Test
    void noop_when_ctx_is_null() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        attacker.getAttachedEnergies().add("fire-energy");
        AttackRequest req = request(null, attacker, pkmn("d"), "Y Cyclone", 90);
        handler.onAfterDamageApplied(req, null); // should not throw
    }

    private GameContext ctx(InPlayPokemon p1Active, InPlayPokemon p2Active) {
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(p1Active).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(p2Active).build();
        return GameContext.builder()
            .gameId(1L).player1Id(P1).player2Id(P2)
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer())
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();
    }

    private AttackRequest request(GameContext ctx, InPlayPokemon attacker, InPlayPokemon defender,
                                  String attackName, int damage) {
        return AttackRequest.builder()
            .context(ctx).attackerPlayerId(P1)
            .attacker(attacker).defender(defender)
            .attackerCardId(CARD_ID)
            .attack(AttackDefinition.builder().name(attackName).baseDamage(damage).damageType(DamageType.FIXED).build())
            .extra(new HashMap<>())
            .build();
    }

    private InPlayPokemon pkmn(String cardId) {
        return InPlayPokemon.builder()
            .instanceId(cardId + "-instance").cardId(cardId).name(cardId)
            .maxHp(160).currentHp(160).attachedEnergies(new ArrayList<>()).build();
    }
}
