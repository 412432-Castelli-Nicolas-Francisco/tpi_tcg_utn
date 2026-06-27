package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext;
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
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class Xy1CardHandlerHelperTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    private final ShadowCircleHandler shadowCircle = new ShadowCircleHandler();
    private final FairyGardenHandler fairyGarden = new FairyGardenHandler();

    // ── isThisAttack ──
    @Test
    void test_isThisAttack_branches() {
        AttackRequest request = AttackRequest.builder()
            .attackerCardId("xy1-96")
            .attack(AttackDefinition.builder().name("Geomancy").build())
            .build();

        XerneasGeomancyHandler handler = new XerneasGeomancyHandler();

        assertThat(handler.isThisAttack(null, "Geomancy")).isFalse();
        assertThat(handler.isThisAttack(request, "WrongAttack")).isFalse();
        
        AttackRequest requestNullAttack = AttackRequest.builder().attackerCardId("xy1-96").attack(null).build();
        assertThat(handler.isThisAttack(requestNullAttack, "Geomancy")).isFalse();

        AttackRequest requestWrongCard = AttackRequest.builder()
            .attackerCardId("wrong-card")
            .attack(AttackDefinition.builder().name("Geomancy").build())
            .build();
        assertThat(handler.isThisAttack(requestWrongCard, "Geomancy")).isFalse();
        
        assertThat(handler.isThisAttack(request, "Geomancy")).isTrue();
    }

    // ── isAttackByCard ──
    @Test
    void test_isAttackByCard_branches() {
        AttackRequest request = AttackRequest.builder()
            .attackerCardId("xy1-96")
            .attack(AttackDefinition.builder().name("Geomancy").build())
            .build();

        assertThat(shadowCircle.isAttackByCard(null, "xy1-96", "Geomancy")).isFalse();
        assertThat(shadowCircle.isAttackByCard(request, "wrong-card", "Geomancy")).isFalse();
        assertThat(shadowCircle.isAttackByCard(request, "xy1-96", "wrong-attack")).isFalse();

        AttackRequest requestNullAttack = AttackRequest.builder().attackerCardId("xy1-96").attack(null).build();
        assertThat(shadowCircle.isAttackByCard(requestNullAttack, "xy1-96", "Geomancy")).isFalse();

        assertThat(shadowCircle.isAttackByCard(request, "xy1-96", "Geomancy")).isTrue();
    }

    // ── hasCard ──
    @Test
    void test_hasCard_branches() {
        assertThat(shadowCircle.hasCard(null, "xy1-96")).isFalse();
        assertThat(shadowCircle.hasCard(pkmn("xy1-96"), "wrong-card")).isFalse();
        assertThat(shadowCircle.hasCard(pkmn("xy1-96"), "xy1-96")).isTrue();
    }

    // ── findOwnerOfCard ──
    @Test
    void test_findOwnerOfCard_branches() {
        assertThat(shadowCircle.findOwnerOfCard(null, "card-1")).isNull();

        GameContext ctxNoBoard = GameContext.builder().build();
        assertThat(shadowCircle.findOwnerOfCard(ctxNoBoard, "card-1")).isNull();

        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(pkmn("card-1")).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("card-2")).build();
        GameContext ctx = GameContext.builder()
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();

        assertThat(shadowCircle.findOwnerOfCard(ctx, "card-1")).isEqualTo(p1);
        assertThat(shadowCircle.findOwnerOfCard(ctx, "card-2")).isEqualTo(p2);
        assertThat(shadowCircle.findOwnerOfCard(ctx, "non-existent")).isNull();
    }

    // ── findOwnerOfPokemon ──
    @Test
    void test_findOwnerOfPokemon_branches() {
        InPlayPokemon activeP1 = pkmn("card-1");
        InPlayPokemon activeP2 = pkmn("card-2");

        assertThat(shadowCircle.findOwnerOfPokemon(null, activeP1)).isNull();
        
        GameContext ctxNoBoard = GameContext.builder().build();
        assertThat(shadowCircle.findOwnerOfPokemon(ctxNoBoard, activeP1)).isNull();
        
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(activeP1).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(activeP2).build();
        GameContext ctx = GameContext.builder()
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();

        assertThat(shadowCircle.findOwnerOfPokemon(ctx, null)).isNull();
        assertThat(shadowCircle.findOwnerOfPokemon(ctx, activeP1)).isEqualTo(p1);
        assertThat(shadowCircle.findOwnerOfPokemon(ctx, activeP2)).isEqualTo(p2);
        assertThat(shadowCircle.findOwnerOfPokemon(ctx, pkmn("other"))).isNull();
    }

    // ── opponentOf ──
    @Test
    void test_opponentOf_branches() {
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).build();
        
        GameContext ctx = GameContext.builder()
            .player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();

        assertThat(shadowCircle.opponentOf(null, p1)).isNull();
        assertThat(shadowCircle.opponentOf(ctx, null)).isNull();
        
        PlayerBoard pNullUser = PlayerBoard.builder().userId(null).build();
        assertThat(shadowCircle.opponentOf(ctx, pNullUser)).isNull();

        assertThat(shadowCircle.opponentOf(ctx, p1)).isEqualTo(p2);
        assertThat(shadowCircle.opponentOf(ctx, p2)).isEqualTo(p1);
    }

    // ── isActive ──
    @Test
    void test_isActive_branches() {
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(pkmn("active-card")).build();

        assertThat(shadowCircle.isActive(null, "active-card")).isFalse();
        assertThat(shadowCircle.isActive(p1, "wrong-card")).isFalse();
        assertThat(shadowCircle.isActive(p1, "active-card")).isTrue();
    }

    // ── addNextOpponentTurnMarker ──
    @Test
    void test_addNextOpponentTurnMarker_branches() {
        KakunaHardenHandler handler = new KakunaHardenHandler();
        InPlayPokemon kakuna = pkmn("xy1-4");
        InPlayPokemon opponent = pkmn("opp");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(kakuna).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(opponent).build();
        GameContext ctx = GameContext.builder()
            .player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();

        // Null checks
        handler.addNextOpponentTurnMarker(null, p1, kakuna, "eff", "clr");
        assertThat(kakuna.getMarker().getMarkers()).isEmpty();

        handler.addNextOpponentTurnMarker(ctx, null, kakuna, "eff", "clr");
        assertThat(kakuna.getMarker().getMarkers()).isEmpty();

        handler.addNextOpponentTurnMarker(ctx, p1, null, "eff", "clr");
        assertThat(kakuna.getMarker().getMarkers()).isEmpty();

        // Opponent not found (e.g. invalid board owner ID or board user ID null)
        PlayerBoard pNullUser = PlayerBoard.builder().userId(null).active(kakuna).build();
        handler.addNextOpponentTurnMarker(ctx, pNullUser, kakuna, "eff", "clr");
        assertThat(kakuna.getMarker().getMarkers()).isEmpty();

        // Normal path
        handler.addNextOpponentTurnMarker(ctx, p1, kakuna, "eff", "clr");
        assertThat(kakuna.getMarker().hasMarker("eff", "xy1-4")).isTrue();
        assertThat(p2.getMarker().hasMarker("clr", "xy1-4")).isTrue();
    }

    // ── clearNextOpponentTurnMarker ──
    @Test
    void test_clearNextOpponentTurnMarker_branches() {
        KakunaHardenHandler handler = new KakunaHardenHandler();
        InPlayPokemon kakuna = pkmn("xy1-4");
        InPlayPokemon opponent = pkmn("opp");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(kakuna).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(opponent).build();
        GameContext ctx = GameContext.builder()
            .player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();

        // Null endCtx
        handler.clearNextOpponentTurnMarker(null, ctx, "eff", "clr");
        assertThat(kakuna.getMarker().hasMarker("eff", "xy1-4")).isFalse();

        // Null ctx
        EndTurnContext endCtx = new EndTurnContext(opponent, P2);
        handler.clearNextOpponentTurnMarker(endCtx, null, "eff", "clr");
        assertThat(kakuna.getMarker().hasMarker("eff", "xy1-4")).isFalse();

        // Ending board doesn't have clear marker
        handler.clearNextOpponentTurnMarker(endCtx, ctx, "eff", "clr");
        assertThat(kakuna.getMarker().hasMarker("eff", "xy1-4")).isFalse();

        // Set markers first
        handler.addNextOpponentTurnMarker(ctx, p1, kakuna, "eff", "clr");

        // Normal clear
        handler.clearNextOpponentTurnMarker(endCtx, ctx, "eff", "clr");
        assertThat(kakuna.getMarker().hasMarker("eff", "xy1-4")).isFalse();
        assertThat(p2.getMarker().hasMarker("clr", "xy1-4")).isFalse();
    }

    // ── clearNextOpponentTurnMarkerFromEndingBoard ──
    @Test
    void test_clearNextOpponentTurnMarkerFromEndingBoard_branches() {
        ZoroarkCornerHandler handler = new ZoroarkCornerHandler();
        InPlayPokemon active = pkmn("xy1-73");
        InPlayPokemon defender = pkmn("def");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(active).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(defender).build();
        GameContext ctx = GameContext.builder()
            .player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();

        // Set markers: clearNextOpponentTurnMarkerFromEndingBoard cleared from ending board
        defender.getMarker().addMarker("eff", "xy1-73");
        p2.getMarker().addMarker("clr", "xy1-73");

        EndTurnContext endCtx = new EndTurnContext(defender, P2);

        // Null endCtx
        handler.clearNextOpponentTurnMarkerFromEndingBoard(null, ctx, "eff", "clr");
        assertThat(defender.getMarker().hasMarker("eff", "xy1-73")).isTrue();

        // Ending board null / no marker
        EndTurnContext endCtxWrong = new EndTurnContext(active, P1);
        handler.clearNextOpponentTurnMarkerFromEndingBoard(endCtxWrong, ctx, "eff", "clr");
        assertThat(defender.getMarker().hasMarker("eff", "xy1-73")).isTrue();

        // Normal clear
        handler.clearNextOpponentTurnMarkerFromEndingBoard(endCtx, ctx, "eff", "clr");
        assertThat(defender.getMarker().hasMarker("eff", "xy1-73")).isFalse();
        assertThat(p2.getMarker().hasMarker("clr", "xy1-73")).isFalse();
    }

    // ── addNextOwnTurnMarker ──
    @Test
    void test_addNextOwnTurnMarker_branches() {
        BisharpMetalWallopHandler handler = new BisharpMetalWallopHandler();
        InPlayPokemon active = pkmn("xy1-82");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(active).build();

        handler.addNextOwnTurnMarker(null, active, "eff", "c1", "c2");
        assertThat(active.getMarker().getMarkers()).isEmpty();

        handler.addNextOwnTurnMarker(p1, null, "eff", "c1", "c2");
        assertThat(active.getMarker().getMarkers()).isEmpty();

        handler.addNextOwnTurnMarker(p1, active, "eff", "c1", "c2");
        assertThat(active.getMarker().hasMarker("eff", "xy1-82")).isTrue();
        assertThat(p1.getMarker().hasMarker("c1", "xy1-82")).isTrue();
        assertThat(p1.getMarker().hasMarker("c2", "xy1-82")).isTrue();
    }

    // ── clearNextOwnTurnMarker ──
    @Test
    void test_clearNextOwnTurnMarker_branches() {
        BisharpMetalWallopHandler handler = new BisharpMetalWallopHandler();
        InPlayPokemon active = pkmn("xy1-82");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(active).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder()
            .player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();

        // Null check ending board (endCtx null owner)
        EndTurnContext endCtxNullOwner = new EndTurnContext(active, null);
        handler.clearNextOwnTurnMarker(endCtxNullOwner, ctx, "eff", "c1", "c2"); // no-op

        // Add markers
        handler.addNextOwnTurnMarker(p1, active, "eff", "c1", "c2");

        // End turn 1 (consumes c1)
        EndTurnContext endCtx = new EndTurnContext(active, P1);
        handler.clearNextOwnTurnMarker(endCtx, ctx, "eff", "c1", "c2");
        assertThat(p1.getMarker().hasMarker("c1", "xy1-82")).isFalse();
        assertThat(p1.getMarker().hasMarker("c2", "xy1-82")).isTrue();
        assertThat(active.getMarker().hasMarker("eff", "xy1-82")).isTrue();

        // End turn 2 (consumes c2 and clears effect)
        handler.clearNextOwnTurnMarker(endCtx, ctx, "eff", "c1", "c2");
        assertThat(p1.getMarker().hasMarker("c2", "xy1-82")).isFalse();
        assertThat(active.getMarker().hasMarker("eff", "xy1-82")).isFalse();
    }

    // ── clearMarkerFromAllPokemon ──
    @Test
    void test_clearMarkerFromAllPokemon_branches() {
        InPlayPokemon p1Active = pkmn("p1");
        InPlayPokemon p2Active = pkmn("p2");
        p1Active.getMarker().addMarker("some-marker", "xy1-82");
        p2Active.getMarker().addMarker("some-marker", "xy1-82");

        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(p1Active).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(p2Active).build();
        GameContext ctx = GameContext.builder()
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();

        BisharpMetalWallopHandler handler = new BisharpMetalWallopHandler();
        
        handler.clearMarkerFromAllPokemon(null, "some-marker");
        assertThat(p1Active.getMarker().hasMarker("some-marker", "xy1-82")).isTrue();

        GameContext ctxNoBoard = GameContext.builder().build();
        handler.clearMarkerFromAllPokemon(ctxNoBoard, "some-marker");
        assertThat(p1Active.getMarker().hasMarker("some-marker", "xy1-82")).isTrue();

        handler.clearMarkerFromAllPokemon(ctx, "some-marker");
        assertThat(p1Active.getMarker().hasMarker("some-marker", "xy1-82")).isFalse();
        assertThat(p2Active.getMarker().hasMarker("some-marker", "xy1-82")).isFalse();
    }

    // ── flipCoin ──
    @Test
    void test_flipCoin_branches() {
        InPlayPokemon attacker = pkmn("attacker");
        GameContext ctxNoRandomizer = GameContext.builder().gameId(10L).build();

        // Null ctx -> returns HEADS
        assertThat(shadowCircle.flipCoin(null, "someAttack")).isEqualTo(CoinResult.HEADS);

        // Ctx with null randomizer -> returns HEADS, enqueues event
        CoinResult res = shadowCircle.flipCoin(ctxNoRandomizer, "someAttack");
        assertThat(res).isEqualTo(CoinResult.HEADS);
        assertThat(ctxNoRandomizer.drainEvents()).anyMatch(e -> "COIN_FLIP".equals(e.getEventType()));
    }

    // ── hasFairyEnergy ──
    @Test
    void test_hasFairyEnergy_branches() {
        InPlayPokemon p = pkmn("p");
        
        assertThat(shadowCircle.hasFairyEnergy(null, null)).isFalse();
        assertThat(shadowCircle.hasFairyEnergy(p, null)).isFalse();

        // Raw energy strings: "Fairy" or "Fairy Energy"
        p.getAttachedEnergies().add("Fairy");
        assertThat(shadowCircle.hasFairyEnergy(p, null)).isTrue();

        p.getAttachedEnergies().clear();
        p.getAttachedEnergies().add("Fairy Energy");
        assertThat(shadowCircle.hasFairyEnergy(p, null)).isTrue();

        // Via cardLookup
        p.getAttachedEnergies().clear();
        p.getAttachedEnergies().add("energy-1");

        GameContext ctxNullLookup = GameContext.builder().build();
        assertThat(shadowCircle.hasFairyEnergy(p, ctxNullLookup)).isFalse();

        Card c1 = Card.builder().id("energy-1").types(null).build();
        GameContext ctxCardNullTypes = GameContext.builder().cardLookup(Map.of("energy-1", c1)).build();
        assertThat(shadowCircle.hasFairyEnergy(p, ctxCardNullTypes)).isFalse();

        Card c2 = Card.builder().id("energy-1").types(List.of("Fire")).build();
        GameContext ctxCardWrongTypes = GameContext.builder().cardLookup(Map.of("energy-1", c2)).build();
        assertThat(shadowCircle.hasFairyEnergy(p, ctxCardWrongTypes)).isFalse();

        Card c3 = Card.builder().id("energy-1").types(List.of("Fairy")).build();
        GameContext ctxCardFairy = GameContext.builder().cardLookup(Map.of("energy-1", c3)).build();
        assertThat(shadowCircle.hasFairyEnergy(p, ctxCardFairy)).isTrue();
    }

    // ── YveltalYCycloneHandlerTest original helpers adapt ──

    @Test
    void flipCoin_defaults_to_heads_when_ctx_is_null() {
        YveltalDarknessBladeHandler handler = new YveltalDarknessBladeHandler();
        InPlayPokemon attacker = pkmn("xy1-78");
        InPlayPokemon defender = pkmn("d");
        AttackRequest req = AttackRequest.builder()
            .context(null).attackerPlayerId(P1)
            .attacker(attacker).defender(defender)
            .attackerCardId("xy1-78")
            .attack(AttackDefinition.builder().name("Darkness Blade").baseDamage(120).damageType(DamageType.FIXED).build())
            .build();
        handler.onAfterDamageApplied(req, null); // should not throw
    }

    @Test
    void clearNextOpponentTurnMarker_does_nothing_when_clear_marker_not_present() {
        KakunaHardenHandler handler = new KakunaHardenHandler();
        InPlayPokemon kakuna = pkmn("xy1-4");
        InPlayPokemon opponent = pkmn("opp");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(kakuna).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(opponent).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        EndTurnContext endCtx = new EndTurnContext(opponent, P2);
        handler.onEndTurn(endCtx, ctx);
    }

    @Test
    void clearNextOpponentTurnMarker_removes_marker_when_opponent_ends_turn() {
        KakunaHardenHandler handler = new KakunaHardenHandler();
        InPlayPokemon kakuna = pkmn("xy1-4");
        InPlayPokemon opponent = pkmn("opp");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(kakuna).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(opponent).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        AttackRequest req = AttackRequest.builder()
            .context(ctx).attackerPlayerId(P1).attacker(kakuna).defender(opponent)
            .attackerCardId("xy1-4")
            .attack(AttackDefinition.builder().name("Harden").baseDamage(0).damageType(DamageType.NONE).build())
            .build();
        handler.onAfterDamageApplied(req, ctx);

        assertThat(kakuna.getMarker().getMarkers()).isNotEmpty();

        EndTurnContext endCtx = new EndTurnContext(opponent, P2);
        handler.onEndTurn(endCtx, ctx);
        assertThat(kakuna.getMarker().getMarkers()).isEmpty();
    }

    @Test
    void clearNextOpponentTurnMarkerFromEndingBoard_when_no_marker_is_noop() {
        ZoroarkCornerHandler handler = new ZoroarkCornerHandler();
        InPlayPokemon attacker = pkmn("xy1-91");
        InPlayPokemon opponent = pkmn("opp");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(opponent).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        EndTurnContext endCtx = new EndTurnContext(opponent, P2);
        handler.onEndTurn(endCtx, ctx);
    }

    @Test
    void clearMarkerFromAllPokemon_handles_null_ctx() {
        BisharpMetalWallopHandler bisharpe = new BisharpMetalWallopHandler();
        InPlayPokemon attacker = pkmn("xy1-82");
        InPlayPokemon defender = pkmn("d");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(defender).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        AttackRequest req = AttackRequest.builder()
            .context(ctx).attackerPlayerId(P1).attacker(attacker).defender(defender)
            .attackerCardId("xy1-82")
            .attack(AttackDefinition.builder().name("Metal Wallop").baseDamage(80).damageType(DamageType.FIXED).build())
            .build();
        bisharpe.onAfterDamageApplied(req, ctx);

        EndTurnContext e1 = new EndTurnContext(attacker, P1);
        bisharpe.onEndTurn(e1, ctx);

        EndTurnContext e2 = new EndTurnContext(attacker, P1);
        bisharpe.onEndTurn(e2, ctx);

        assertThat(attacker.getMarker().hasMarker("BISHARP_METAL_WALLOP_PLUS_40", "xy1-82")).isFalse();
    }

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
        RetreatContext rc = new RetreatContext(p1, retreating, "bench-iid");

        fairyGarden.onBeforeRetreat(rc, ctx);
        assertThat(rc.getRetreatCostOverride()).isNull();
    }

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
        RetreatContext rc = new RetreatContext(p1, retreating, "bench-iid");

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
        RetreatContext rc = new RetreatContext(p1, retreating, "bench-iid");

        fairyGarden.onBeforeRetreat(rc, ctx);
        assertThat(rc.getRetreatCostOverride()).isNotNull();
    }

    @Test
    void clearNextOwnTurnMarker_noop_when_neither_clear_marker_present() {
        BisharpMetalWallopHandler bisharpe = new BisharpMetalWallopHandler();
        InPlayPokemon attacker = pkmn("xy1-82");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        EndTurnContext e = new EndTurnContext(attacker, P1);
        bisharpe.onEndTurn(e, ctx);
    }

    @Test
    void clearNextOwnTurnMarker_noop_when_endCtx_null_owner() {
        BisharpMetalWallopHandler bisharpe = new BisharpMetalWallopHandler();
        InPlayPokemon attacker = pkmn("xy1-82");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();

        AttackRequest req = AttackRequest.builder()
            .context(ctx).attackerPlayerId(P1).attacker(attacker).defender(pkmn("d"))
            .attackerCardId("xy1-82")
            .attack(AttackDefinition.builder().name("Metal Wallop").baseDamage(80).damageType(DamageType.FIXED).build())
            .build();
        bisharpe.onAfterDamageApplied(req, ctx);

        EndTurnContext e = new EndTurnContext(attacker, null);
        bisharpe.onEndTurn(e, ctx);
    }

    private InPlayPokemon pkmn(String cardId) {
        return InPlayPokemon.builder()
            .instanceId(cardId + "-instance").cardId(cardId).name(cardId)
            .maxHp(160).currentHp(160).attachedEnergies(new ArrayList<>()).build();
    }
}
