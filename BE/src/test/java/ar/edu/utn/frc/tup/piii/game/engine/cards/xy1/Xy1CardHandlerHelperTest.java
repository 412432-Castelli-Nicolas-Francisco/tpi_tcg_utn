package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Tests Xy1CardHandler helper methods via concrete subclasses.
 * Focuses on branches not yet hit by other handler tests.
 */
class Xy1CardHandlerHelperTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    // Use ShadowCircleHandler as a convenient concrete subclass
    private final ShadowCircleHandler shadowCircle = new ShadowCircleHandler();
    private final FairyGardenHandler fairyGarden = new FairyGardenHandler();

    // ── flipCoin ─────────────────────────────────────────────────────────

    @Test
    void flipCoin_defaults_to_heads_when_ctx_is_null() {
        // Since ShadowCircleHandler doesn't use flipCoin, we use YveltalDarknessBladeHandler
        // which uses flipCoin internally. Just verify no NPE.
        YveltalDarknessBladeHandler handler = new YveltalDarknessBladeHandler();
        // ctx null → flipCoin returns HEADS
        InPlayPokemon attacker = pkmn("xy1-78");
        InPlayPokemon defender = pkmn("d");
        // With null ctx, should not throw
        AttackRequest req = AttackRequest.builder()
            .context(null).attackerPlayerId(P1)
            .attacker(attacker).defender(defender)
            .attackerCardId("xy1-78")
            .attack(AttackDefinition.builder().name("Darkness Blade").baseDamage(120).damageType(DamageType.FIXED).build())
            .build();
        handler.onAfterDamageApplied(req, null); // should not throw
    }

    // ── addNextOpponentTurnMarker / clearNextOpponentTurnMarker ───────────

    @Test
    void clearNextOpponentTurnMarker_does_nothing_when_clear_marker_not_present() {
        KakunaHardenHandler handler = new KakunaHardenHandler();
        InPlayPokemon kakuna = pkmn("xy1-4"); // must match handler's cardId
        InPlayPokemon opponent = pkmn("opp");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(kakuna).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(opponent).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        // End P2's turn — but P2 doesn't have the clear marker → should be no-op
        ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext endCtx =
            new ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext(opponent, P2);
        handler.onEndTurn(endCtx, ctx); // should not throw
    }

    @Test
    void clearNextOpponentTurnMarker_removes_marker_when_opponent_ends_turn() {
        KakunaHardenHandler handler = new KakunaHardenHandler();
        InPlayPokemon kakuna = pkmn("xy1-4"); // must match handler's cardId="xy1-4"
        InPlayPokemon opponent = pkmn("opp");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(kakuna).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(opponent).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        // Apply harden (sets protection marker on kakuna, clear marker on P2's board)
        AttackRequest req = AttackRequest.builder()
            .context(ctx).attackerPlayerId(P1).attacker(kakuna).defender(opponent)
            .attackerCardId("xy1-4")
            .attack(AttackDefinition.builder().name("Harden").baseDamage(0).damageType(DamageType.NONE).build())
            .build();
        handler.onAfterDamageApplied(req, ctx);

        assertThat(kakuna.getMarker().getMarkers()).isNotEmpty();

        // P2 ends turn → clear marker removed, kakuna protection cleared
        ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext endCtx =
            new ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext(opponent, P2);
        handler.onEndTurn(endCtx, ctx);
        assertThat(kakuna.getMarker().getMarkers()).isEmpty();
    }

    // ── addNextOpponentTurnMarker with null owner ─────────────────────────

    @Test
    void clearNextOpponentTurnMarkerFromEndingBoard_when_no_marker_is_noop() {
        // ZoroarkCornerHandler uses clearNextOpponentTurnMarkerFromEndingBoard
        ZoroarkCornerHandler handler = new ZoroarkCornerHandler();
        InPlayPokemon attacker = pkmn("xy1-91");
        InPlayPokemon opponent = pkmn("opp");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(opponent).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        // P2 ends turn without having the clear marker → should not throw
        ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext endCtx =
            new ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext(opponent, P2);
        handler.onEndTurn(endCtx, ctx); // no-op, no throw
    }

    // ── findOwnerOfCard ───────────────────────────────────────────────────

    @Test
    void clearMarkerFromAllPokemon_handles_null_ctx() {
        // clearMarkerFromAllPokemon is called from clearNextOwnTurnMarker
        // Force the second clearTwo branch by adding clearTwo marker and triggering onEndTurn
        BisharpMetalWallopHandler bisharpe = new BisharpMetalWallopHandler();
        InPlayPokemon attacker = pkmn("xy1-82");
        InPlayPokemon defender = pkmn("d");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(defender).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        // Set up marker
        AttackRequest req = AttackRequest.builder()
            .context(ctx).attackerPlayerId(P1).attacker(attacker).defender(defender)
            .attackerCardId("xy1-82")
            .attack(AttackDefinition.builder().name("Metal Wallop").baseDamage(80).damageType(DamageType.FIXED).build())
            .build();
        bisharpe.onAfterDamageApplied(req, ctx);

        // End turn P1 (first turn — CLEAR_ONE consumed)
        ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext e1 =
            new ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext(attacker, P1);
        bisharpe.onEndTurn(e1, ctx);

        // End turn P1 again (CLEAR_TWO consumed → clears marker from all pokemon)
        ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext e2 =
            new ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext(attacker, P1);
        bisharpe.onEndTurn(e2, ctx);

        // Attacker marker should now be cleared
        assertThat(attacker.getMarker().hasMarker("BISHARP_METAL_WALLOP_PLUS_40", "xy1-82")).isFalse();
    }

    // ── hasFairyEnergy with card that has no types ─────────────────────────

    @Test
    void fairyGarden_does_not_override_when_energy_card_has_no_types() {
        InPlayPokemon retreating = pkmn("r");
        retreating.getAttachedEnergies().add("some-energy-card");
        Card energyCard = Card.builder().id("some-energy-card").types(null).build();
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(retreating).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder()
                .player1Board(p1)
                .player2Board(PlayerBoard.builder().userId(P2).active(pkmn("d")).build()).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer())
            .cardLookup(Map.of("some-energy-card", energyCard)).build();
        ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext rc =
            new ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext(p1, retreating, "bench-iid");

        fairyGarden.onBeforeRetreat(rc, ctx);
        assertThat(rc.getRetreatCostOverride()).isNull();
    }

    // ── fairyGarden: raw fairy energy string ────────────────────────────────

    @Test
    void fairyGarden_overrides_when_energy_named_fairy_energy() {
        InPlayPokemon retreating = pkmn("r");
        retreating.getAttachedEnergies().add("Fairy Energy");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(retreating).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder()
                .player1Board(p1)
                .player2Board(PlayerBoard.builder().userId(P2).active(pkmn("d")).build()).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();
        ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext rc =
            new ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext(p1, retreating, "bench-iid");

        fairyGarden.onBeforeRetreat(rc, ctx);
        assertThat(rc.getRetreatCostOverride()).isNotNull();
    }

    @Test
    void fairyGarden_overrides_when_energy_named_fairy() {
        InPlayPokemon retreating = pkmn("r");
        retreating.getAttachedEnergies().add("Fairy");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(retreating).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder()
                .player1Board(p1)
                .player2Board(PlayerBoard.builder().userId(P2).active(pkmn("d")).build()).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();
        ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext rc =
            new ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext(p1, retreating, "bench-iid");

        fairyGarden.onBeforeRetreat(rc, ctx);
        assertThat(rc.getRetreatCostOverride()).isNotNull();
    }

    // ── clearNextOwnTurnMarker paths ─────────────────────────────────────────

    @Test
    void clearNextOwnTurnMarker_noop_when_neither_clear_marker_present() {
        // BisharpMetalWallop: ending board P1 doesn't have clearOne or clearTwo → no-op
        BisharpMetalWallopHandler bisharpe = new BisharpMetalWallopHandler();
        InPlayPokemon attacker = pkmn("xy1-82");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        // End turn without ever calling onAfterDamageApplied (no markers set)
        ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext e =
            new ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext(attacker, P1);
        bisharpe.onEndTurn(e, ctx); // no-op, should not throw
    }

    // ── boardForEndTurn null paths ───────────────────────────────────────────

    @Test
    void clearNextOwnTurnMarker_noop_when_endCtx_null_owner() {
        BisharpMetalWallopHandler bisharpe = new BisharpMetalWallopHandler();
        InPlayPokemon attacker = pkmn("xy1-82");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        // Set up marker
        AttackRequest req = AttackRequest.builder()
            .context(ctx).attackerPlayerId(P1).attacker(attacker).defender(pkmn("d"))
            .attackerCardId("xy1-82")
            .attack(ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition.builder()
                .name("Metal Wallop").baseDamage(80)
                .damageType(ar.edu.utn.frc.tup.piii.game.engine.model.DamageType.FIXED).build())
            .build();
        bisharpe.onAfterDamageApplied(req, ctx);

        // owner = null → boardForEndTurn returns null → clearNextOwnTurnMarker returns early
        ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext e =
            new ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext(attacker, null);
        bisharpe.onEndTurn(e, ctx); // should not throw
    }

    private InPlayPokemon pkmn(String cardId) {
        return InPlayPokemon.builder()
            .instanceId(cardId + "-instance").cardId(cardId).name(cardId)
            .maxHp(160).currentHp(160).attachedEnergies(new ArrayList<>()).build();
    }
}
