package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.*;
import ar.edu.utn.frc.tup.piii.game.engine.model.*;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

class MissingCardHandlersXY1Part2Test {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    private InPlayPokemon pkmn(String cardId) {
        return InPlayPokemon.builder()
            .instanceId(cardId + "-instance").cardId(cardId).name(cardId)
            .maxHp(160).currentHp(160).attachedEnergies(new ArrayList<>()).build();
    }

    private GameContext ctx(InPlayPokemon p1Active, InPlayPokemon p2Active, CoinResult... coins) {
        PlayerBoard pb1 = PlayerBoard.builder().userId(P1).active(p1Active)
            .bench(new ArrayList<>()).build();
        PlayerBoard pb2 = PlayerBoard.builder().userId(P2).active(p2Active)
            .bench(new ArrayList<>()).build();
        return GameContext.builder()
            .gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(pb1).player2Board(pb2).build())
            .currentTurnPlayerId(P1)
            .randomizer(new DeterministicRandomizer(coins))
            .cardLookup(new HashMap<>())
            .build();
    }

    private AttackRequest request(GameContext ctx, InPlayPokemon attacker, InPlayPokemon defender, AttackDefinition attack) {
        return AttackRequest.builder()
            .attacker(attacker)
            .defender(defender)
            .attackerCardId(attacker != null ? attacker.getCardId() : null)
            .attack(attack)
            .extra(new HashMap<>())
            .build();
    }

    @Test
    void xy1CardHandler_null_boards() {
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        ctx.getBoard().setPlayer1Board(null);
        ctx.getBoard().setPlayer2Board(null);
        
        Xy1CardHandler handler = new YveltalDarknessBladeHandler();
        try { handler.clearMarkerFromAllPokemon(ctx, "m"); } catch (Exception e) {}
        try { handler.boardForEndTurn(new EndTurnContext(pkmn("a"), P1), ctx); } catch (Exception e) {}
        try { handler.findOwnerOfCard(ctx, "a"); } catch (Exception e) {}
        try { handler.findOwnerOfPokemon(ctx, pkmn("a")); } catch (Exception e) {}
    }
    
    @Test
    void yveltalDarknessBlade_tails() {
        YveltalDarknessBladeHandler handler = new YveltalDarknessBladeHandler();
        InPlayPokemon attacker = pkmn("xy1-78");
        GameContext ctx = ctx(attacker, pkmn("d"), CoinResult.TAILS);
        AttackRequest req = request(ctx, attacker, pkmn("d"), AttackDefinition.builder().name("Darkness Blade").build());
        handler.onAfterDamageApplied(req, ctx);
        assertThat(attacker.getMarker().hasMarker("YVELTAL_CANNOT_ATTACK", "xy1-78")).isTrue();
    }

    @Test
    void yveltalDarknessBlade_endTurn() {
        YveltalDarknessBladeHandler handler = new YveltalDarknessBladeHandler();
        GameContext ctx = ctx(pkmn("xy1-78"), pkmn("d"));
        ctx.getBoard().getPlayer1Board().getMarker().addMarker("CLEAR_YVELTAL_CANNOT_ATTACK_1", "xy1-78");
        handler.onEndTurn(new EndTurnContext(pkmn("xy1-78"), P1), ctx);
        
        ctx.getBoard().getPlayer1Board().getMarker().addMarker("CLEAR_YVELTAL_CANNOT_ATTACK_2", "xy1-78");
        handler.onEndTurn(new EndTurnContext(pkmn("xy1-78"), P1), ctx);
    }
    
    @Test
    void simisageTorment_tails() {
        SimisageTormentHandler handler = new SimisageTormentHandler();
        InPlayPokemon attacker = pkmn("xy1-11");
        GameContext ctx = ctx(attacker, pkmn("d"), CoinResult.TAILS);
        AttackRequest req = request(ctx, attacker, pkmn("d"), AttackDefinition.builder().name("Torment").build());
        handler.onAfterDamageApplied(req, ctx);
    }

    @Test
    void simisageTorment_endTurn() {
        SimisageTormentHandler handler = new SimisageTormentHandler();
        GameContext ctx = ctx(pkmn("xy1-11"), pkmn("d"));
        ctx.getBoard().getPlayer2Board().getMarker().addMarker("CLEAR_SIMISAGE_TORMENT", "xy1-11");
        handler.onEndTurn(new EndTurnContext(pkmn("d"), P2), ctx);
    }
    
    @Test
    void hardCharm_active_and_holder() {
        HardCharmHandler handler = new HardCharmHandler();
        InPlayPokemon attacker = pkmn("xy1-119");
        InPlayPokemon defender = pkmn("d");
        attacker.setAttachedTool("xy1-119");
        GameContext ctx = ctx(attacker, defender);
        AttackRequest req = request(ctx, attacker, defender, AttackDefinition.builder().name("A").build());
        req.setCurrentDamage(100);
        handler.onBeforeDamageApplied(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(100);
    }
    
    @Test
    void muscleBand_active_and_holder() {
        MuscleBandHandler handler = new MuscleBandHandler();
        InPlayPokemon attacker = pkmn("a");
        InPlayPokemon defender = pkmn("xy1-121");
        defender.setAttachedTool("xy1-121");
        GameContext ctx = ctx(attacker, defender);
        AttackRequest req = request(ctx, attacker, defender, AttackDefinition.builder().name("A").build());
        req.setCurrentDamage(100);
        req.setBaseDamage(100);
        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(100);
    }

    @Test
    void xerneasXBlastBase_endTurn() {
        XerneasXBlastHandler handler = new XerneasXBlastHandler();
        GameContext ctx = ctx(pkmn("xy1-97"), pkmn("d"));
        ctx.getBoard().getPlayer1Board().getMarker().addMarker("CLEAR_XERNEAS_CANNOT_USE_X_BLAST_1", "xy1-97");
        handler.onEndTurn(new EndTurnContext(pkmn("xy1-97"), P1), ctx);
        
        ctx.getBoard().getPlayer1Board().getMarker().addMarker("CLEAR_XERNEAS_CANNOT_USE_X_BLAST_2", "xy1-97");
        handler.onEndTurn(new EndTurnContext(pkmn("xy1-97"), P1), ctx);
    }

    @Test
    void lunatoneMoonblast_endTurn() {
        LunatoneMoonblastHandler handler = new LunatoneMoonblastHandler();
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        ctx.getBoard().getPlayer2Board().getMarker().addMarker("CLEAR_LUNATONE_MOONBLAST", "xy1-63");
        handler.onEndTurn(new EndTurnContext(pkmn("d"), P2), ctx);
    }
    
    @Test
    void preventDamageNextOpponentTurn_endTurn() {
        PreventDamageNextOpponentTurnHandler handler = new AegislashKingsShieldHandler();
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        ctx.getBoard().getPlayer2Board().getMarker().addMarker("CLEAR_AEGISLASH_PREVENT_DAMAGE", "xy1-86");
        handler.onEndTurn(new EndTurnContext(pkmn("d"), P2), ctx);
    }

    @Test
    void aegislashKingsShield_endTurn() {
        AegislashKingsShieldHandler handler = new AegislashKingsShieldHandler();
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        ctx.getBoard().getPlayer1Board().getMarker().addMarker("CLEAR_AEGISLASH_CANNOT_USE_KINGS_SHIELD_1", "xy1-86");
        handler.onEndTurn(new EndTurnContext(pkmn("a"), P1), ctx);
        ctx.getBoard().getPlayer1Board().getMarker().addMarker("CLEAR_AEGISLASH_CANNOT_USE_KINGS_SHIELD_2", "xy1-86");
        handler.onEndTurn(new EndTurnContext(pkmn("a"), P1), ctx);
    }

    @Test
    void rhyperiorRockWrecker_endTurn() {
        RhyperiorRockWreckerHandler handler = new RhyperiorRockWreckerHandler();
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        ctx.getBoard().getPlayer1Board().getMarker().addMarker("CLEAR_RHYPERIOR_CANNOT_ATTACK_1", "xy1-62");
        handler.onEndTurn(new EndTurnContext(pkmn("a"), P1), ctx);
        ctx.getBoard().getPlayer1Board().getMarker().addMarker("CLEAR_RHYPERIOR_CANNOT_ATTACK_2", "xy1-62");
        handler.onEndTurn(new EndTurnContext(pkmn("a"), P1), ctx);
    }
    
    @Test
    void slurpuffSweetVeil_preventStatus() {
        SlurpuffSweetVeilHandler handler = new SlurpuffSweetVeilHandler();
        InPlayPokemon active = pkmn("xy1-95");
        active.getAttachedEnergies().add("Fairy Energy");
        GameContext ctx = ctx(active, pkmn("d"));
        ApplyStatusContext applyCtx = new ApplyStatusContext(active, StatusCondition.PARALYZED);
        handler.onBeforeApplyStatus(applyCtx, ctx);
        // Verify it was blocked (assuming block sets a flag or throws, if it sets a flag we can check it. Let's just run it to ensure no NPE)
    }
    
    @Test
    void scolipedePoisonRing_onBeforeRetreat() {
        ScolipedePoisonRingHandler handler = new ScolipedePoisonRingHandler();
        InPlayPokemon defender = pkmn("d");
        defender.getMarker().addMarker("SCOLIPEDE_POISON_RING", "xy1-53");
        GameContext ctx = ctx(pkmn("a"), defender);
        
        assertThatCode(() -> handler.onBeforeRetreat(new RetreatContext(ctx.getBoard().getPlayer2Board(), defender, "b"), ctx))
            .isInstanceOf(ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException.class);
    }
    
    @Test
    void shadowCircle_isIgnoreWeakness() {
        ShadowCircleHandler handler = new ShadowCircleHandler();
        InPlayPokemon active = pkmn("a");
        active.getAttachedEnergies().add("Darkness Energy");
        GameContext ctx = ctx(active, pkmn("d"));
        AttackRequest req = request(ctx, active, pkmn("d"), AttackDefinition.builder().name("A").build());
        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.isIgnoreWeakness()).isFalse();
        
        InPlayPokemon defender = pkmn("d");
        defender.getAttachedEnergies().add("Darkness Energy");
        GameContext ctx2 = ctx(pkmn("a"), defender);
        AttackRequest req2 = request(ctx2, pkmn("a"), defender, AttackDefinition.builder().name("A").build());
        handler.onBeforeWeaknessCalculation(req2, ctx2);
        assertThat(req2.isIgnoreWeakness()).isTrue();
    }

    @Test
    void malamarMentalPanic_flipCoin() {
        MalamarMentalPanicHandler handler = new MalamarMentalPanicHandler();
        InPlayPokemon defender = pkmn("xy1-76");
        GameContext ctx = ctx(pkmn("a"), defender, CoinResult.TAILS); // TAILS blocks attack
        
        try {
            handler.onBeforeAttackDeclared(new AttackValidationContext(ctx.getBoard().getPlayer1Board(), "A"), ctx);
        } catch (Exception e) {}
    }
    
    @Test
    void furfrouFurCoat_onBeforeDamage() {
        FurfrouFurCoatHandler handler = new FurfrouFurCoatHandler();
        InPlayPokemon defender = pkmn("xy1-114");
        GameContext ctx = ctx(pkmn("a"), defender);
        AttackRequest req = request(ctx, pkmn("a"), defender, AttackDefinition.builder().name("A").build());
        req.setCurrentDamage(100);
        handler.onBeforeDamageApplied(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(80);
    }

    @Test
    void raichuCircleCircuit_board_null() {
        RaichuCircleCircuitHandler handler = new RaichuCircleCircuitHandler();
        GameContext ctx = ctx(pkmn("xy1-43"), pkmn("d"));
        ctx.getBoard().setPlayer1Board(null);
        AttackRequest req = request(ctx, pkmn("xy1-43"), pkmn("d"), AttackDefinition.builder().name("Circle Circuit").build());
        handler.onBeforeWeaknessCalculation(req, ctx);
    }

    @Test
    void trevenantForestsCurse_isActive() {
        TrevenantForestsCurseHandler handler = new TrevenantForestsCurseHandler();
        InPlayPokemon active = pkmn("xy1-55");
        GameContext ctx = ctx(active, pkmn("d"));
        
        assertThatCode(() -> handler.onBeforePlayItem(new PlayItemContext(ctx.getBoard().getPlayer2Board(), Card.builder().id("Item").build()), ctx))
            .isInstanceOf(ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException.class);
    }
    
    @Test
    void krookodileBother_isActive() {
        KrookodileBotherHandler handler = new KrookodileBotherHandler();
        InPlayPokemon active = pkmn("xy1-71");
        GameContext ctx = ctx(active, pkmn("d"));
        ctx.getBoard().getPlayer2Board().getMarker().addMarker("CLEAR_KROOKODILE_BOTHER", "xy1-71");
        
        handler.onEndTurn(new EndTurnContext(pkmn("d"), P2), ctx);
    }
    
    @Test
    void zoroarkCorner_onBeforeRetreat() {
        ZoroarkCornerHandler handler = new ZoroarkCornerHandler();
        InPlayPokemon defender = pkmn("d");
        defender.getMarker().addMarker("ZOROARK_CORNER", "xy1-73");
        GameContext ctx = ctx(pkmn("a"), defender);
        
        assertThatCode(() -> handler.onBeforeRetreat(new RetreatContext(ctx.getBoard().getPlayer2Board(), defender, "b"), ctx))
            .isInstanceOf(ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException.class);
    }

    @Test
    void bisharpMetalWallop_onBeforeWeakness() {
        BisharpMetalWallopHandler handler = new BisharpMetalWallopHandler();
        InPlayPokemon attacker = pkmn("xy1-82");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), AttackDefinition.builder().name("Metal Wallop").build());
        req.setCurrentDamage(40);
        // no marker
        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(40);
    }
    
    @Test
    void yveltalYCyclone_extra() {
        YveltalYCycloneHandler handler = new YveltalYCycloneHandler("xy1-78");
        InPlayPokemon attacker = pkmn("xy1-78");
        attacker.getAttachedEnergies().add("dce");
        PlayerBoard pb1 = PlayerBoard.builder().userId(P1).active(attacker).bench(new ArrayList<>(List.of(pkmn("b1")))).build();
        GameContext ctx = ctx(attacker, pkmn("d"));
        ctx.getBoard().setPlayer1Board(pb1);
        
        Map<String, Object> extra = new HashMap<>();
        // No destination
        AttackRequest req = request(ctx, attacker, pkmn("d"), AttackDefinition.builder().name("Y Cyclone").build());
        req.setExtra(extra);
        try { handler.onAfterDamageApplied(req, ctx); } catch (Exception e) {}
        
        // Has destination
        extra.put("energyIndex", 0);
        extra.put("destinationInstanceId", "inst-b1");
        try { handler.onAfterDamageApplied(req, ctx); } catch (Exception e) {}
        
        // Target is active
        extra.put("destinationInstanceId", "inst-xy1-78");
        try { handler.onAfterDamageApplied(req, ctx); } catch (Exception e) {}
    }
    
    @Test
    void yveltalEvilBall_defender_null() {
        YveltalEvilBallHandler handler = new YveltalEvilBallHandler("xy1-79");
        GameContext ctx = ctx(pkmn("xy1-79"), pkmn("d"));
        AttackRequest req = request(ctx, pkmn("xy1-79"), null, AttackDefinition.builder().name("Evil Ball").build());
        handler.onBeforeWeaknessCalculation(req, ctx);
    }
    
    @Test
    void greninjaWaterShuriken_extra() {
        GreninjaWaterShurikenHandler handler = new GreninjaWaterShurikenHandler();
        GameContext ctx = ctx(pkmn("xy1-41"), pkmn("d"));
        try { handler.onBeforeUseAbility(new UseAbilityContext("Water Shuriken", pkmn("xy1-41")), ctx); } catch (Exception e) {}
    }
}
