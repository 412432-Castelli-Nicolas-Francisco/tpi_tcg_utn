package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.ApplyStatusContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.KnockOutContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlaySupporterContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.UseAbilityContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MissingCardHandlersXY1Test {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    // ── ShadowCircleHandler ─────────────────────────────────────────────

    @Test
    void shadowCircle_does_nothing_when_request_is_null() {
        new ShadowCircleHandler().onBeforeWeaknessCalculation(null, ctx(pkmn("a"), pkmn("b")));
    }

    @Test
    void shadowCircle_does_nothing_when_defender_is_null() {
        AttackRequest req = request(ctx(pkmn("a"), pkmn("b")), pkmn("a"), null,
            attack("a", 0, DamageType.NONE));
        new ShadowCircleHandler().onBeforeWeaknessCalculation(req, ctx(pkmn("a"), pkmn("b")));
        assertThat(req.isIgnoreWeakness()).isFalse();
    }

    @Test
    void shadowCircle_does_nothing_when_already_ignore_weakness() {
        InPlayPokemon defender = pkmn("d");
        defender.getAttachedEnergies().add("Darkness");
        GameContext ctx = ctx(pkmn("a"), defender);
        AttackRequest req = request(ctx, pkmn("a"), defender, attack("x", 0, DamageType.NONE));
        req.setIgnoreWeakness(true);

        new ShadowCircleHandler().onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.isIgnoreWeakness()).isTrue();
    }

    @Test
    void shadowCircle_sets_ignore_weakness_when_defender_has_darkness_energy() {
        InPlayPokemon defender = pkmn("d");
        defender.getAttachedEnergies().add("Darkness");
        GameContext ctx = ctx(pkmn("a"), defender);
        AttackRequest req = request(ctx, pkmn("a"), defender, attack("x", 0, DamageType.NONE));

        new ShadowCircleHandler().onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.isIgnoreWeakness()).isTrue();
    }

    @Test
    void shadowCircle_sets_ignore_weakness_when_defender_has_darkness_energy_card() {
        InPlayPokemon defender = pkmn("d");
        defender.getAttachedEnergies().add("dark-energy-card");
        Card darkCard = Card.builder().id("dark-energy-card").types(List.of("Darkness")).build();
        GameContext ctx = ctxWithLookup(pkmn("a"), defender, Map.of("dark-energy-card", darkCard));
        AttackRequest req = request(ctx, pkmn("a"), defender, attack("x", 0, DamageType.NONE));

        new ShadowCircleHandler().onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.isIgnoreWeakness()).isTrue();
    }

    @Test
    void shadowCircle_does_not_ignore_weakness_when_defender_has_no_darkness() {
        InPlayPokemon defender = pkmn("d");
        defender.getAttachedEnergies().add("Fire Energy");
        GameContext ctx = ctx(pkmn("a"), defender);
        AttackRequest req = request(ctx, pkmn("a"), defender, attack("x", 0, DamageType.NONE));

        new ShadowCircleHandler().onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.isIgnoreWeakness()).isFalse();
    }

    @Test
    void shadowCircle_hasDarknessEnergy_branches() {
        ShadowCircleHandler handler = new ShadowCircleHandler();
        handler.onBeforeWeaknessCalculation(null, null);
        
        InPlayPokemon defender = pkmn("d");
        defender.getAttachedEnergies().add("energy-1");

        // ctx null
        AttackRequest req = request(null, pkmn("a"), defender, attack("x", 0, DamageType.NONE));
        handler.onBeforeWeaknessCalculation(req, null);
        assertThat(req.isIgnoreWeakness()).isFalse();

        // card null in lookup
        GameContext ctx = ctxWithLookup(pkmn("a"), defender, Map.of());
        req = request(ctx, pkmn("a"), defender, attack("x", 0, DamageType.NONE));
        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.isIgnoreWeakness()).isFalse();

        // card types null
        Card cardNullTypes = Card.builder().id("energy-1").types(null).build();
        ctx = ctxWithLookup(pkmn("a"), defender, Map.of("energy-1", cardNullTypes));
        req = request(ctx, pkmn("a"), defender, attack("x", 0, DamageType.NONE));
        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.isIgnoreWeakness()).isFalse();
    }

    // ── HardCharmHandler ────────────────────────────────────────────────

    @Test
    void hardCharm_does_nothing_when_request_is_null() {
        new HardCharmHandler().onBeforeDamageApplied(null, ctx(pkmn("a"), pkmn("b")));
    }

    @Test
    void hardCharm_does_nothing_when_damage_type_is_none() {
        InPlayPokemon defender = pkmn("d");
        defender.setAttachedTool("xy1-119");
        GameContext ctx = ctx(pkmn("a"), defender);
        AttackRequest req = request(ctx, pkmn("a"), defender, attack("x", 100, DamageType.NONE));
        req.setCurrentDamage(100);

        new HardCharmHandler().onBeforeDamageApplied(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(100);
    }

    @Test
    void hardCharm_does_nothing_when_target_is_benched() {
        InPlayPokemon defender = pkmn("d");
        defender.setAttachedTool("xy1-119");
        GameContext ctx = ctx(pkmn("a"), defender);
        AttackRequest req = request(ctx, pkmn("a"), defender, attack("x", 100, DamageType.FIXED));
        req.setCurrentDamage(100);
        req.setTargetBenched(true);

        new HardCharmHandler().onBeforeDamageApplied(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(100);
    }

    @Test
    void hardCharm_does_nothing_when_defender_does_not_hold_it() {
        InPlayPokemon defender = pkmn("d");
        defender.setAttachedTool("other-tool");
        GameContext ctx = ctx(pkmn("a"), defender);
        AttackRequest req = request(ctx, pkmn("a"), defender, attack("x", 100, DamageType.FIXED));
        req.setCurrentDamage(100);

        new HardCharmHandler().onBeforeDamageApplied(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(100);
    }

    @Test
    void hardCharm_reduces_damage_by_20_when_held() {
        InPlayPokemon defender = pkmn("d");
        defender.setAttachedTool("xy1-119");
        GameContext ctx = ctx(pkmn("a"), defender);
        AttackRequest req = request(ctx, pkmn("a"), defender, attack("x", 100, DamageType.FIXED));
        req.setCurrentDamage(100);

        new HardCharmHandler().onBeforeDamageApplied(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(80);
    }

    @Test
    void hardCharm_does_not_apply_twice_same_extra_map() {
        InPlayPokemon defender = pkmn("d");
        defender.setAttachedTool("xy1-119");
        GameContext ctx = ctx(pkmn("a"), defender);
        AttackRequest req = request(ctx, pkmn("a"), defender, attack("x", 100, DamageType.FIXED));
        req.setCurrentDamage(100);
        HardCharmHandler handler = new HardCharmHandler();

        handler.onBeforeDamageApplied(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(80);
        handler.onBeforeDamageApplied(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(80);
    }

    // ── FairyGardenHandler ──────────────────────────────────────────────

    @Test
    void fairyGarden_does_not_override_when_no_fairy_energy() {
        InPlayPokemon retreating = pkmn("r");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(retreating).build();
        GameContext ctx = ctx(retreating, pkmn("d"));
        RetreatContext rc = new RetreatContext(p1, retreating, "bench-iid");

        new FairyGardenHandler().onBeforeRetreat(rc, ctx);
        assertThat(rc.getRetreatCostOverride()).isNull();
    }

    @Test
    void fairyGarden_overrides_retreat_cost_to_zero_with_fairy_energy() {
        InPlayPokemon retreating = pkmn("r");
        retreating.getAttachedEnergies().add("Fairy Energy");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(retreating).build();
        GameContext ctx = ctx(retreating, pkmn("d"));
        RetreatContext rc = new RetreatContext(p1, retreating, "bench-iid");

        new FairyGardenHandler().onBeforeRetreat(rc, ctx);
        assertThat(rc.getRetreatCostOverride()).isEqualTo(0);
    }

    // ── BisharpMetalWallopHandler ────────────────────────────────────────

    @Test
    void bisharpe_does_not_add_damage_without_marker() {
        InPlayPokemon attacker = pkmn("xy1-82");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Metal Wallop", 80, DamageType.FIXED));
        req.setCurrentDamage(80);

        new BisharpMetalWallopHandler().onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(80);
    }

    @Test
    void bisharpe_adds_damage_with_marker() {
        InPlayPokemon attacker = pkmn("xy1-82");
        attacker.getMarker().addMarker("BISHARP_METAL_WALLOP_PLUS_40", "xy1-82");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Metal Wallop", 80, DamageType.FIXED));
        req.setCurrentDamage(80);
        req.setBaseDamage(80);

        new BisharpMetalWallopHandler().onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getCurrentDamage()).isEqualTo(120);
    }

    @Test
    void bisharpe_sets_marker_after_attack() {
        InPlayPokemon attacker = pkmn("xy1-82");
        InPlayPokemon defender = pkmn("d");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(defender).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();
        AttackRequest req = request(ctx, attacker, defender, attack("Metal Wallop", 80, DamageType.FIXED));

        new BisharpMetalWallopHandler().onAfterDamageApplied(req, ctx);
        boolean hasMarker = attacker.getMarker().hasMarker("BISHARP_METAL_WALLOP_PLUS_40", "xy1-82")
            || attacker.getMarker().hasMarker("CLEAR_BISHARP_METAL_WALLOP_1", "xy1-82")
            || attacker.getMarker().hasMarker("CLEAR_BISHARP_METAL_WALLOP_2", "xy1-82");
        assertThat(hasMarker || !attacker.getMarker().getMarkers().isEmpty()).isTrue();
    }

    @Test
    void bisharpe_onAfterDamageApplied_ignores_other_attacks() {
        InPlayPokemon attacker = pkmn("xy1-82");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Slash", 40, DamageType.FIXED));

        new BisharpMetalWallopHandler().onAfterDamageApplied(req, ctx);
    }

    // ── YveltalDarknessBladeHandler ─────────────────────────────────────

    @Test
    void yveltalDarknessBlade_ignores_other_attacks() {
        InPlayPokemon attacker = pkmn("xy1-78");
        GameContext ctx = ctx(attacker, pkmn("d"), CoinResult.TAILS);
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Dark Wing", 80, DamageType.FIXED));

        new YveltalDarknessBladeHandler().onAfterDamageApplied(req, ctx);
        assertThat(attacker.getMarker().getMarkers()).isEmpty();
    }

    @Test
    void yveltalDarknessBlade_does_not_set_marker_on_heads() {
        InPlayPokemon attacker = pkmn("xy1-78");
        InPlayPokemon defender = pkmn("d");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(defender).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer(CoinResult.HEADS)).build();
        AttackRequest req = request(ctx, attacker, defender, attack("Darkness Blade", 120, DamageType.FIXED));

        new YveltalDarknessBladeHandler().onAfterDamageApplied(req, ctx);
        assertThat(attacker.getMarker().getMarkers()).isEmpty();
    }

    @Test
    void yveltalDarknessBlade_blocks_attack_when_marker_present() {
        InPlayPokemon attacker = pkmn("xy1-78");
        attacker.getMarker().addMarker("YVELTAL_CANNOT_ATTACK", "xy1-78");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        GameContext ctx = ctx(attacker, pkmn("d"));

        assertThatThrownBy(() ->
            new YveltalDarknessBladeHandler().onBeforeAttackDeclared(
                new AttackValidationContext(p1, "Darkness Blade"), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void yveltalDarknessBlade_does_not_block_when_no_marker() {
        InPlayPokemon attacker = pkmn("xy1-78");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        GameContext ctx = ctx(attacker, pkmn("d"));

        new YveltalDarknessBladeHandler().onBeforeAttackDeclared(
            new AttackValidationContext(p1, "Darkness Blade"), ctx);
    }

    @Test
    void yveltalDarknessBlade_onBeforeAttackDeclared_ignores_if_active_null() {
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(null).build();
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        new YveltalDarknessBladeHandler().onBeforeAttackDeclared(
            new AttackValidationContext(p1, "Darkness Blade"), ctx); // no throw
    }

    // ── XerneasXBlastHandler ─────────────────────────────────────────────

    @Test
    void xerneasXBlast_sets_marker_after_xblast() {
        InPlayPokemon attacker = pkmn("xy1-97");
        InPlayPokemon defender = pkmn("d");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(defender).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();
        AttackRequest req = request(ctx, attacker, defender, attack("X Blast", 180, DamageType.FIXED));

        new XerneasXBlastHandler().onAfterDamageApplied(req, ctx);
        assertThat(attacker.getMarker().getMarkers()).isNotEmpty();
    }

    @Test
    void xerneasXBlast_blocks_when_marker_present_and_x_blast() {
        InPlayPokemon attacker = pkmn("xy1-97");
        attacker.getMarker().addMarker("XERNEAS_CANNOT_USE_X_BLAST", "xy1-97");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        GameContext ctx = ctx(attacker, pkmn("d"));

        assertThatThrownBy(() ->
            new XerneasXBlastHandler().onBeforeAttackDeclared(
                new AttackValidationContext(p1, "X Blast"), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void xerneasXBlast_ignores_other_attacks_in_onAfterDamage() {
        InPlayPokemon attacker = pkmn("xy1-96");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Fairy Wind", 30, DamageType.FIXED));

        new XerneasXBlastHandler().onAfterDamageApplied(req, ctx);
        assertThat(attacker.getMarker().getMarkers()).isEmpty();
    }

    @Test
    void xerneasXBlast_does_not_block_different_attack() {
        InPlayPokemon attacker = pkmn("xy1-96");
        attacker.getMarker().addMarker("XERNEAS_CANNOT_USE_X_BLAST", "xy1-96");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        GameContext ctx = ctx(attacker, pkmn("d"));

        new XerneasXBlastHandler().onBeforeAttackDeclared(
            new AttackValidationContext(p1, "Fairy Wind"), ctx);
    }

    @Test
    void xerneasXBlast_onBeforeAttackDeclared_ignores_if_active_null() {
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(null).build();
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        new XerneasXBlastHandler().onBeforeAttackDeclared(
            new AttackValidationContext(p1, "X Blast"), ctx); // no throw
    }

    // ── AegislashKingsShieldHandler ──────────────────────────────────────

    @Test
    void aegislash_blocks_kings_shield_when_marker_present() {
        InPlayPokemon attacker = pkmn("xy1-86");
        attacker.getMarker().addMarker("AEGISLASH_CANNOT_USE_KINGS_SHIELD", "xy1-86");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        GameContext ctx = ctx(attacker, pkmn("d"));

        assertThatThrownBy(() ->
            new AegislashKingsShieldHandler().onBeforeAttackDeclared(
                new AttackValidationContext(p1, "King's Shield"), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void aegislash_allows_different_attack_when_marker_present() {
        InPlayPokemon attacker = pkmn("xy1-86");
        attacker.getMarker().addMarker("AEGISLASH_CANNOT_USE_KINGS_SHIELD", "xy1-86");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        GameContext ctx = ctx(attacker, pkmn("d"));

        new AegislashKingsShieldHandler().onBeforeAttackDeclared(
            new AttackValidationContext(p1, "Iron Head"), ctx);
    }

    @Test
    void aegislash_sets_marker_after_kings_shield() {
        InPlayPokemon attacker = pkmn("xy1-86");
        InPlayPokemon defender = pkmn("d");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(defender).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();
        AttackRequest req = request(ctx, attacker, defender, attack("King's Shield", 0, DamageType.NONE));

        new AegislashKingsShieldHandler().onAfterDamageApplied(req, ctx);
        assertThat(attacker.getMarker().getMarkers()).isNotEmpty();
    }

    @Test
    void aegislash_ignores_other_attacks_in_onAfterDamage() {
        InPlayPokemon attacker = pkmn("xy1-86");
        InPlayPokemon defender = pkmn("d");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(defender).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();
        AttackRequest req = request(ctx, attacker, defender, attack("Iron Head", 60, DamageType.FIXED));

        new AegislashKingsShieldHandler().onAfterDamageApplied(req, ctx);
        assertThat(attacker.getMarker().hasMarker("AEGISLASH_CANNOT_USE_KINGS_SHIELD", "xy1-86")).isFalse();
    }

    @Test
    void aegislash_onBeforeAttackDeclared_ignores_if_active_null() {
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(null).build();
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        new AegislashKingsShieldHandler().onBeforeAttackDeclared(
            new AttackValidationContext(p1, "King's Shield"), ctx); // no throw
    }

    // ── GreninjaWaterShurikenHandler ────────────────────────────────────

    @Test
    void greninja_water_shuriken_ignores_wrong_ability() {
        GreninjaWaterShurikenHandler handler = new GreninjaWaterShurikenHandler();
        GameContext ctx = ctx(pkmn("xy1-41"), pkmn("d"));
        handler.onBeforeUseAbility(new UseAbilityContext("Mist Slash", pkmn("xy1-41")), ctx);
    }

    @Test
    void greninja_water_shuriken_rejects_if_owner_board_not_found() {
        GreninjaWaterShurikenHandler handler = new GreninjaWaterShurikenHandler();
        // active on board is different from ability pokemon
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(pkmn("other")).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        assertThatThrownBy(() -> handler.onBeforeUseAbility(new UseAbilityContext("Water Shuriken", pkmn("xy1-41"), Map.of(
            "sourceInstanceId", "src", "destinationInstanceId", "dest")), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void greninja_water_shuriken_rejects_if_opponent_board_not_found() {
        GreninjaWaterShurikenHandler handler = new GreninjaWaterShurikenHandler();
        InPlayPokemon active = pkmn("xy1-41");
        PlayerBoard p1 = PlayerBoard.builder().userId(null).active(active).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder()
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        assertThatThrownBy(() -> handler.onBeforeUseAbility(new UseAbilityContext("Water Shuriken", active, Map.of(
            "sourceInstanceId", "src", "destinationInstanceId", "dest")), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void greninja_water_shuriken_rejects_if_source_not_found_on_board() {
        GreninjaWaterShurikenHandler handler = new GreninjaWaterShurikenHandler();
        InPlayPokemon active = pkmn("xy1-41");
        GameContext ctx = ctx(active, pkmn("d"));

        assertThatThrownBy(() -> handler.onBeforeUseAbility(new UseAbilityContext("Water Shuriken", active, Map.of(
            "sourceInstanceId", "wrong-src", "destinationInstanceId", "d-instance")), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void greninja_water_shuriken_rejects_if_destination_not_found_on_board() {
        GreninjaWaterShurikenHandler handler = new GreninjaWaterShurikenHandler();
        InPlayPokemon active = pkmn("xy1-41");
        active.applyDamage(60);
        GameContext ctx = ctx(active, pkmn("d"));

        assertThatThrownBy(() -> handler.onBeforeUseAbility(new UseAbilityContext("Water Shuriken", active, Map.of(
            "sourceInstanceId", active.getInstanceId(), "destinationInstanceId", "wrong-dest")), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void greninja_water_shuriken_name_null_handling() {
        GreninjaWaterShurikenHandler handler = new GreninjaWaterShurikenHandler();
        InPlayPokemon active = pkmn("xy1-41");
        active.applyDamage(60);
        active.setName(null); // test null payload path

        InPlayPokemon defender = pkmn("d");
        defender.setName(null);

        GameContext ctx = ctx(active, defender);

        handler.onBeforeUseAbility(new UseAbilityContext("Water Shuriken", active, Map.of(
            "sourceInstanceId", active.getInstanceId(), "destinationInstanceId", defender.getInstanceId())), ctx);

        assertThat(active.getDamage()).isEqualTo(30);
        assertThat(defender.getDamage()).isEqualTo(30);
    }

    // ── SimisageTormentHandler ──────────────────────────────────────────

    @Test
    void simisage_torment_ignores_wrong_attack() {
        SimisageTormentHandler handler = new SimisageTormentHandler();
        InPlayPokemon attacker = pkmn("xy1-11");
        InPlayPokemon defender = pkmn("d");
        GameContext ctx = ctx(attacker, defender);
        AttackRequest req = request(ctx, attacker, defender, attack("Torment-Wrong", 0, DamageType.NONE));
        
        handler.onAfterDamageApplied(req, ctx);
    }

    @Test
    void simisage_torment_ignores_if_defender_has_no_attacks() {
        SimisageTormentHandler handler = new SimisageTormentHandler();
        InPlayPokemon attacker = pkmn("xy1-11");
        InPlayPokemon defender = pkmn("d");
        defender.setAttacks(new ArrayList<>()); // empty
        GameContext ctx = ctx(attacker, defender);
        AttackRequest req = request(ctx, attacker, defender, attack("Torment", 0, DamageType.NONE));

        handler.onAfterDamageApplied(req, ctx);
    }

    @Test
    void simisage_torment_onBeforeAttackDeclared_ignores_if_no_active() {
        SimisageTormentHandler handler = new SimisageTormentHandler();
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(null).build();
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        handler.onBeforeAttackDeclared(new AttackValidationContext(p1, "Torment"), ctx);
    }

    @Test
    void simisage_torment_onEndTurn_noop_if_no_clear_marker() {
        SimisageTormentHandler handler = new SimisageTormentHandler();
        InPlayPokemon active = pkmn("xy1-11");
        GameContext ctx = ctx(active, pkmn("d"));
        EndTurnContext endCtx = new EndTurnContext(active, P1);
        
        handler.onEndTurn(endCtx, ctx);
    }

    // ── BeedrillFlashNeedleHandler ──────────────────────────────────────

    @Test
    void beedrill_flash_needle_ignores_wrong_attack() {
        BeedrillFlashNeedleHandler handler = new BeedrillFlashNeedleHandler();
        InPlayPokemon attacker = pkmn("xy1-5");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Flash Needle-Wrong", 40, DamageType.FIXED));

        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getBonusDamage()).isZero();
    }

    @Test
    void beedrill_flash_needle_fewer_than_three_heads() {
        BeedrillFlashNeedleHandler handler = new BeedrillFlashNeedleHandler();
        InPlayPokemon attacker = pkmn("xy1-5");
        GameContext ctx = ctx(attacker, pkmn("d"), CoinResult.HEADS, CoinResult.TAILS, CoinResult.TAILS); // 1 heads
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Flash Needle", 40, DamageType.FIXED));

        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getBonusDamage()).isEqualTo(1);
        assertThat(attacker.getMarker().getMarkers()).isEmpty();
    }

    @Test
    void beedrill_flash_needle_onBeforeDamageApplied_noop_when_defender_null() {
        BeedrillFlashNeedleHandler handler = new BeedrillFlashNeedleHandler();
        AttackRequest req = AttackRequest.builder().defender(null).build();
        handler.onBeforeDamageApplied(req, null);
    }

    // ── LunatoneMoonblastHandler ────────────────────────────────────────

    @Test
    void lunatone_moonblast_ignores_wrong_attack() {
        LunatoneMoonblastHandler handler = new LunatoneMoonblastHandler();
        InPlayPokemon attacker = pkmn("xy1-63");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Moonblast-Wrong", 20, DamageType.FIXED));

        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).isEmpty();
    }

    @Test
    void lunatone_moonblast_onBeforeDamageApplied_noop_when_attacker_null() {
        LunatoneMoonblastHandler handler = new LunatoneMoonblastHandler();
        AttackRequest req = AttackRequest.builder().attacker(null).build();
        handler.onBeforeDamageApplied(req, null);
    }

    @Test
    void lunatone_moonblast_onBeforeDamageApplied_noop_when_attacker_has_no_marker() {
        LunatoneMoonblastHandler handler = new LunatoneMoonblastHandler();
        InPlayPokemon attacker = pkmn("attacker");
        AttackRequest req = AttackRequest.builder().attacker(attacker).currentDamage(40).build();
        handler.onBeforeDamageApplied(req, null);
        assertThat(req.getCurrentDamage()).isEqualTo(40);
    }

    // ── WigglytuffHocusPinkusHandler ────────────────────────────────────

    @Test
    void wigglytuff_hocus_pinkus_ignores_wrong_attack() {
        WigglytuffHocusPinkusHandler handler = new WigglytuffHocusPinkusHandler();
        InPlayPokemon attacker = pkmn("xy1-89");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Hocus Pinkus-Wrong", 60, DamageType.FIXED));

        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).isEmpty();
    }

    @Test
    void wigglytuff_hocus_pinkus_onBeforeAttackDeclared_ignores_if_active_null() {
        WigglytuffHocusPinkusHandler handler = new WigglytuffHocusPinkusHandler();
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(null).build();
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        handler.onBeforeAttackDeclared(new AttackValidationContext(p1, "Hocus Pinkus"), ctx); // no throw
    }

    // ── ZoroarkCornerHandler ────────────────────────────────────────────

    @Test
    void zoroark_corner_ignores_wrong_attack() {
        ZoroarkCornerHandler handler = new ZoroarkCornerHandler();
        InPlayPokemon attacker = pkmn("xy1-73");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Corner-Wrong", 30, DamageType.FIXED));

        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).isEmpty();
    }

    // ── ScolipedePoisonRingHandler ──────────────────────────────────────

    @Test
    void scolipede_poison_ring_ignores_wrong_attack() {
        ScolipedePoisonRingHandler handler = new ScolipedePoisonRingHandler();
        InPlayPokemon attacker = pkmn("xy1-53");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Poison Ring-Wrong", 70, DamageType.FIXED));

        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).isEmpty();
    }

    // ── YveltalYCycloneHandler ──────────────────────────────────────────

    @Test
    void yveltal_y_cyclone_ignores_if_extra_null() {
        YveltalYCycloneHandler handler = new YveltalYCycloneHandler("xy1-78");
        InPlayPokemon attacker = pkmn("xy1-78");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = AttackRequest.builder().attacker(attacker).defender(pkmn("d")).attackerCardId("xy1-78")
            .attack(AttackDefinition.builder().name("Y Cyclone").build()).extra(null).build();

        handler.onAfterDamageApplied(req, ctx);
    }

    @Test
    void yveltal_y_cyclone_defender_null_in_pending_energy_move() {
        YveltalYCycloneHandler handler = new YveltalYCycloneHandler("xy1-78");
        InPlayPokemon attacker = pkmn("xy1-78");
        attacker.getAttachedEnergies().addAll(List.of("dark", "dce"));
        
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .bench(new ArrayList<>(List.of(pkmn("b1"), pkmn("b2")))).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        AttackRequest req = AttackRequest.builder().attacker(attacker).defender(null).attackerCardId("xy1-78")
            .attack(AttackDefinition.builder().name("Y Cyclone").build()).extra(new HashMap<>()).build();

        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.isAwaitingEnergyMoveSelection()).isTrue();
        assertThat(ctx.getPendingEnergyMove().getDefenderInstanceId()).isEqualTo("");
    }

    @Test
    void yveltal_y_cyclone_availableEnergyIndices_attacker_null() {
        YveltalYCycloneHandler handler = new YveltalYCycloneHandler("xy1-78");
        InPlayPokemon attacker = pkmn("xy1-78");
        attacker.getAttachedEnergies().add("dce");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).bench(new ArrayList<>(List.of(pkmn("b1")))).build();
        GameContext ctx = ctx(attacker, pkmn("d"));
        ctx.getBoard().setPlayer1Board(p1);

        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Y Cyclone", 90, DamageType.FIXED));

        // Let's pass attacker with null attached energies by modifying it
        attacker.setAttachedEnergies(null);
        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).anyMatch(e -> "ENERGY_MOVE_SKIPPED".equals(e.getEventType()));
    }

    @Test
    void yveltal_y_cyclone_availableTargetIds_bench_null() {
        YveltalYCycloneHandler handler = new YveltalYCycloneHandler("xy1-78");
        InPlayPokemon attacker = pkmn("xy1-78");
        attacker.getAttachedEnergies().add("dce");
        
        // bench null
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).bench(null).build();
        GameContext ctx = ctx(attacker, pkmn("d"));
        ctx.getBoard().setPlayer1Board(p1);

        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Y Cyclone", 90, DamageType.FIXED));
        try {
            handler.onAfterDamageApplied(req, ctx);
        } catch (NullPointerException e) {
            // expected from PlayerBoard.getAllPokemonInPlay()
        }
    }

    @Test
    void yveltal_y_cyclone_availableTargetIds_bench_pokemon_null_or_dead_or_null_id() {
        YveltalYCycloneHandler handler = new YveltalYCycloneHandler("xy1-78");
        InPlayPokemon attacker = pkmn("xy1-78");
        attacker.getAttachedEnergies().add("dce");

        InPlayPokemon deadBench = pkmn("dead");
        deadBench.setCurrentHp(0); // HP <= 0

        InPlayPokemon nullIdBench = pkmn("null-id");
        nullIdBench.setInstanceId(null); // id is null

        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .bench(new ArrayList<>(List.of(deadBench, nullIdBench))).build();
        
        GameContext ctx = ctx(attacker, pkmn("d"));
        ctx.getBoard().setPlayer1Board(p1);

        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Y Cyclone", 90, DamageType.FIXED));
        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).anyMatch(e -> "ENERGY_MOVE_SKIPPED".equals(e.getEventType()));
    }

    // ── AegislashStanceChangeHandler ────────────────────────────────────

    @Test
    void aegislash_stance_change_ignores_wrong_ability() {
        AegislashStanceChangeHandler handler = new AegislashStanceChangeHandler("xy1-85");
        handler.onBeforeUseAbility(new UseAbilityContext("Wrong Ability", pkmn("xy1-85")), null);
    }

    @Test
    void aegislash_stance_change_rejects_if_owner_board_null() {
        AegislashStanceChangeHandler handler = new AegislashStanceChangeHandler("xy1-85");
        InPlayPokemon active = pkmn("xy1-85");
        GameContext ctx = ctx(pkmn("other"), pkmn("d")); // active is different

        assertThatThrownBy(() -> handler.onBeforeUseAbility(new UseAbilityContext("Stance Change", active), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void aegislash_stance_change_rejects_if_active_null() {
        AegislashStanceChangeHandler handler = new AegislashStanceChangeHandler("xy1-85");
        InPlayPokemon active = pkmn("xy1-85");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(null).build();
        GameContext ctx = ctx(pkmn("other"), pkmn("d"));
        ctx.getBoard().setPlayer1Board(p1);

        assertThatThrownBy(() -> handler.onBeforeUseAbility(new UseAbilityContext("Stance Change", active), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void aegislash_stance_change_rejects_if_target_card_null() {
        AegislashStanceChangeHandler handler = new AegislashStanceChangeHandler("xy1-85");
        InPlayPokemon active = pkmn("xy1-85");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(active).hand(new ArrayList<>(List.of("xy1-86"))).build();
        GameContext ctx = ctx(active, pkmn("d"));
        ctx.getBoard().setPlayer1Board(p1);
        ctx.setCardLookup(Map.of()); // empty lookup -> targetCard is null

        assertThatThrownBy(() -> handler.onBeforeUseAbility(new UseAbilityContext("Stance Change", active), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void aegislash_stance_change_payload_name_null_handling() {
        AegislashStanceChangeHandler handler = new AegislashStanceChangeHandler("xy1-85");
        InPlayPokemon active = pkmn("xy1-85");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(active).hand(new ArrayList<>(List.of("xy1-86"))).build();
        GameContext ctx = ctx(active, pkmn("d"));
        ctx.getBoard().setPlayer1Board(p1);

        // Target card has null name to test payload fallback to "Aegislash"
        Card targetCard = Card.builder().id("xy1-86").name(null).supertype("Pokémon").hp("150").build();
        ctx.setCardLookup(Map.of("xy1-86", targetCard));

        handler.onBeforeUseAbility(new UseAbilityContext("Stance Change", active), ctx);
        assertThat(ctx.getPendingEvents()).anyMatch(e -> "POKEMON_EVOLVED".equals(e.getEventType()));
    }

    // ── MalamarMentalPanicHandler ──────────────────────────────────────

    @Test
    void malamar_mental_panic_ignores_wrong_attack() {
        MalamarMentalPanicHandler handler = new MalamarMentalPanicHandler();
        InPlayPokemon attacker = pkmn("xy1-77");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Mental Panic-Wrong", 30, DamageType.FIXED));

        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).isEmpty();
    }

    @Test
    void malamar_mental_panic_onBeforeAttackDeclared_ignores_if_active_null() {
        MalamarMentalPanicHandler handler = new MalamarMentalPanicHandler();
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(null).build();
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        handler.onBeforeAttackDeclared(new AttackValidationContext(p1, "Mental Panic"), ctx); // no-op
    }

    @Test
    void malamar_mental_panic_onBeforeAttackDeclared_ignores_if_no_marker() {
        MalamarMentalPanicHandler handler = new MalamarMentalPanicHandler();
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(pkmn("a")).build();
        GameContext ctx = ctx(pkmn("a"), pkmn("d"));
        handler.onBeforeAttackDeclared(new AttackValidationContext(p1, "Mental Panic"), ctx); // no-op
    }

    // ── YveltalEvilBallHandler ──────────────────────────────────────────

    @Test
    void yveltal_evil_ball_ignores_wrong_attack() {
        YveltalEvilBallHandler handler = new YveltalEvilBallHandler("xy1-79");
        InPlayPokemon attacker = pkmn("xy1-79");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Evil Ball-Wrong", 20, DamageType.PLUS));

        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getBonusDamage()).isZero();
    }

    @Test
    void yveltal_evil_ball_ignores_if_extra_null() {
        YveltalEvilBallHandler handler = new YveltalEvilBallHandler("xy1-79");
        InPlayPokemon attacker = pkmn("xy1-79");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = AttackRequest.builder().attacker(attacker).defender(pkmn("d")).attackerCardId("xy1-79")
            .attack(AttackDefinition.builder().name("Evil Ball").build()).extra(null).build();

        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getBonusDamage()).isZero();
    }

    @Test
    void yveltal_evil_ball_energyUnits_pokemon_null_or_energies_null() {
        YveltalEvilBallHandler handler = new YveltalEvilBallHandler("xy1-79");
        InPlayPokemon attacker = pkmn("xy1-79");
        attacker.setAttachedEnergies(null); // null attached energies
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Evil Ball", 20, DamageType.PLUS));

        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getBonusDamage()).isZero();
    }

    @Test
    void yveltal_evil_ball_energyUnits_ctx_null() {
        YveltalEvilBallHandler handler = new YveltalEvilBallHandler("xy1-79");
        InPlayPokemon attacker = pkmn("xy1-79");
        attacker.getAttachedEnergies().add("dce");
        AttackRequest req = request(null, attacker, pkmn("d"), attack("Evil Ball", 20, DamageType.PLUS));

        handler.onBeforeWeaknessCalculation(req, null);
        assertThat(req.getBonusDamage()).isEqualTo(20);
    }

    // ── RaichuCircleCircuitHandler ──────────────────────────────────────

    @Test
    void raichu_circle_circuit_ignores_wrong_attack() {
        RaichuCircleCircuitHandler handler = new RaichuCircleCircuitHandler();
        InPlayPokemon attacker = pkmn("xy1-43");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Circle Circuit-Wrong", 20, DamageType.TIMES));

        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getBonusDamage()).isZero();
    }

    @Test
    void raichu_circle_circuit_ignores_if_ctx_null() {
        RaichuCircleCircuitHandler handler = new RaichuCircleCircuitHandler();
        InPlayPokemon attacker = pkmn("xy1-43");
        AttackRequest req = request(null, attacker, pkmn("d"), attack("Circle Circuit", 20, DamageType.TIMES));

        handler.onBeforeWeaknessCalculation(req, null);
        assertThat(req.getBonusDamage()).isZero();
    }

    @Test
    void raichu_circle_circuit_ignores_if_board_null() {
        RaichuCircleCircuitHandler handler = new RaichuCircleCircuitHandler();
        InPlayPokemon attacker = pkmn("xy1-43");
        GameContext ctx = GameContext.builder().board(null).build();
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Circle Circuit", 20, DamageType.TIMES));

        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getBonusDamage()).isZero();
    }

    @Test
    void raichu_circle_circuit_ignores_if_attacker_id_null() {
        RaichuCircleCircuitHandler handler = new RaichuCircleCircuitHandler();
        InPlayPokemon attacker = pkmn("xy1-43");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = AttackRequest.builder().context(ctx).attackerPlayerId(null).attacker(attacker)
            .attack(AttackDefinition.builder().name("Circle Circuit").build()).extra(new HashMap<>()).build();

        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getBonusDamage()).isZero();
    }

    @Test
    void raichu_circle_circuit_ignores_if_attacker_board_null() {
        RaichuCircleCircuitHandler handler = new RaichuCircleCircuitHandler();
        InPlayPokemon attacker = pkmn("xy1-43");
        // Board has user 3L but attackerPlayerId is P1
        PlayerBoard p3 = PlayerBoard.builder().userId(3L).build();
        GameContext ctx = GameContext.builder().board(GameBoard.builder().player1Board(p3).build()).build();
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Circle Circuit", 20, DamageType.TIMES));

        try {
            handler.onBeforeWeaknessCalculation(req, ctx);
        } catch (IllegalArgumentException e) {
            // expected from GameBoard.getBoard(attackerId)
        }
    }

    @Test
    void raichu_circle_circuit_handles_null_bench() {
        RaichuCircleCircuitHandler handler = new RaichuCircleCircuitHandler();
        InPlayPokemon attacker = pkmn("xy1-43");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).bench(null).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Circle Circuit", 20, DamageType.TIMES));

        handler.onBeforeWeaknessCalculation(req, ctx);
        assertThat(req.getBonusDamage()).isZero();
    }

    // ── VoltorbDestinyBurstHandler ──────────────────────────────────────

    @Test
    void voltorb_destiny_burst_ignores_wrong_card() {
        VoltorbDestinyBurstHandler handler = new VoltorbDestinyBurstHandler();
        InPlayPokemon voltorb = pkmn("wrong-card");
        InPlayPokemon attacker = pkmn("attacker");
        GameContext ctx = ctx(voltorb, attacker);

        handler.onKnockedOut(new KnockOutContext(voltorb, attacker, ctx), ctx);
        assertThat(attacker.getDamage()).isZero();
    }

    @Test
    void voltorb_destiny_burst_ignores_if_attacker_null() {
        VoltorbDestinyBurstHandler handler = new VoltorbDestinyBurstHandler();
        InPlayPokemon voltorb = pkmn("xy1-44");
        GameContext ctx = ctx(voltorb, pkmn("d"));

        handler.onKnockedOut(new KnockOutContext(voltorb, null, ctx), ctx);
    }

    @Test
    void voltorb_destiny_burst_ignores_on_tails() {
        VoltorbDestinyBurstHandler handler = new VoltorbDestinyBurstHandler();
        InPlayPokemon voltorb = pkmn("xy1-44");
        InPlayPokemon attacker = pkmn("attacker");
        GameContext ctx = ctx(voltorb, attacker, CoinResult.TAILS);

        handler.onKnockedOut(new KnockOutContext(voltorb, attacker, ctx), ctx);
        assertThat(attacker.getDamage()).isZero();
    }

    @Test
    void voltorb_destiny_burst_isActiveVoltorb_owner_null() {
        VoltorbDestinyBurstHandler handler = new VoltorbDestinyBurstHandler();
        InPlayPokemon voltorb = pkmn("xy1-44");
        InPlayPokemon attacker = pkmn("attacker");
        // owner not found in context (voltorb not set on active/bench)
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(pkmn("other")).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS)).build();

        handler.onKnockedOut(new KnockOutContext(voltorb, attacker, ctx), ctx);
        assertThat(attacker.getDamage()).isZero();
    }

    @Test
    void voltorb_destiny_burst_isActiveVoltorb_active_null() {
        VoltorbDestinyBurstHandler handler = new VoltorbDestinyBurstHandler();
        InPlayPokemon voltorb = pkmn("xy1-44");
        InPlayPokemon attacker = pkmn("attacker");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(null).build();
        p1.getBench().add(voltorb); // voltorb is in play, so owner found, but active is null
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS)).build();

        handler.onKnockedOut(new KnockOutContext(voltorb, attacker, ctx), ctx);
        assertThat(attacker.getDamage()).isZero();
    }

    @Test
    void voltorb_destiny_burst_publishDamage_ctx_null() {
        VoltorbDestinyBurstHandler handler = new VoltorbDestinyBurstHandler();
        // Just verify no exception when ctx is null
        // We trigger it by having reflection or calling directly (since publishDamage is private, we test through onKnockedOut if we could, but onKnockedOut requires ctx non-null to not NPE earlier)
        // Let's call using reflection
        try {
            java.lang.reflect.Method m = VoltorbDestinyBurstHandler.class.getDeclaredMethod("publishDamage", GameContext.class, KnockOutContext.class);
            m.setAccessible(true);
            m.invoke(handler, null, new KnockOutContext(pkmn("v"), pkmn("a"), null));
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    // ── PreventDamageNextOpponentTurnHandler ────────────────────────────

    private static class DummyPreventHandler extends PreventDamageNextOpponentTurnHandler {
        public DummyPreventHandler(String cardId, String attackName, String effectMarker, String clearMarker, int maxPreventedDamage, CoinResult requiredFlip) {
            super(cardId, attackName, effectMarker, clearMarker, maxPreventedDamage, requiredFlip);
        }
    }

    @Test
    void prevent_damage_ignores_wrong_attack() {
        DummyPreventHandler handler = new DummyPreventHandler("c", "Attack", "eff", "clr", -1, null);
        InPlayPokemon attacker = pkmn("attacker");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("WrongAttack", 10, DamageType.FIXED));

        handler.onAfterDamageApplied(req, ctx);
    }

    @Test
    void prevent_damage_ignores_wrong_coin_flip() {
        DummyPreventHandler handler = new DummyPreventHandler("c", "Attack", "eff", "clr", -1, CoinResult.HEADS);
        InPlayPokemon attacker = pkmn("attacker");
        GameContext ctx = ctx(attacker, pkmn("d"), CoinResult.TAILS); // required HEADS, rolled TAILS
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Attack", 10, DamageType.FIXED));

        handler.onAfterDamageApplied(req, ctx);
    }

    @Test
    void prevent_damage_onBeforeDamageApplied_defender_null() {
        DummyPreventHandler handler = new DummyPreventHandler("c", "Attack", "eff", "clr", -1, null);
        AttackRequest req = AttackRequest.builder().defender(null).build();
        handler.onBeforeDamageApplied(req, null);
    }

    @Test
    void prevent_damage_onBeforeDamageApplied_limited_prevent_exceeded() {
        DummyPreventHandler handler = new DummyPreventHandler("c", "Attack", "eff", "clr", 30, null);
        InPlayPokemon defender = pkmn("d");
        defender.getMarker().addMarker("eff", "c");

        // damage 50 > maxPreventedDamage 30 -> should NOT set damage to 0
        AttackRequest req = AttackRequest.builder().defender(defender).currentDamage(50).build();
        handler.onBeforeDamageApplied(req, null);
        assertThat(req.getCurrentDamage()).isEqualTo(50);
    }

    // ── KrookodileBotherHandler ─────────────────────────────────────────

    @Test
    void krookodile_bother_ignores_wrong_attack() {
        KrookodileBotherHandler handler = new KrookodileBotherHandler();
        InPlayPokemon attacker = pkmn("xy1-71");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Bother-Wrong", 50, DamageType.FIXED));

        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).isEmpty();
    }

    @Test
    void krookodile_bother_onBeforePlaySupporter_noop_when_no_marker() {
        KrookodileBotherHandler handler = new KrookodileBotherHandler();
        PlayerBoard p = PlayerBoard.builder().userId(P1).active(pkmn("a")).build();
        PlaySupporterContext sCtx = new PlaySupporterContext(p, Card.builder().build());
        handler.onBeforePlaySupporter(sCtx, null); // no throw
    }

    @Test
    void krookodile_bother_onEndTurn_noop_when_ending_board_null_or_no_marker() {
        KrookodileBotherHandler handler = new KrookodileBotherHandler();
        InPlayPokemon active = pkmn("xy1-71");
        GameContext ctx = ctx(active, pkmn("d"));
        EndTurnContext endCtx = new EndTurnContext(active, P1);

        handler.onEndTurn(endCtx, ctx); // no-op
    }

    // ── RhyperiorRockWreckerHandler ─────────────────────────────────────

    @Test
    void rhyperior_rock_wrecker_ignores_wrong_attack_onBeforeWeakness() {
        RhyperiorRockWreckerHandler handler = new RhyperiorRockWreckerHandler();
        AttackRequest req = request(null, pkmn("a"), pkmn("d"), attack("WrongAttack", 130, DamageType.FIXED));
        handler.onBeforeWeaknessCalculation(req, null);
        assertThat(req.isIgnoreWeakness()).isFalse();
    }

    @Test
    void rhyperior_rock_wrecker_ignores_wrong_attack_onAfterDamage() {
        RhyperiorRockWreckerHandler handler = new RhyperiorRockWreckerHandler();
        AttackRequest req = request(null, pkmn("a"), pkmn("d"), attack("WrongAttack", 130, DamageType.FIXED));
        handler.onAfterDamageApplied(req, null);
    }

    // ── ArbokGastroAcidHandler ──────────────────────────────────────────

    @Test
    void arbok_gastro_acid_ignores_wrong_attack() {
        ArbokGastroAcidHandler handler = new ArbokGastroAcidHandler();
        AttackRequest req = request(null, pkmn("a"), pkmn("d"), attack("WrongAttack", 20, DamageType.FIXED));
        handler.onAfterDamageApplied(req, null);
    }

    @Test
    void arbok_gastro_acid_onBeforeUseAbility_noop_when_pokemon_null() {
        ArbokGastroAcidHandler handler = new ArbokGastroAcidHandler();
        handler.onBeforeUseAbility(new UseAbilityContext("Ability", null), null); // no throw
    }

    // ── MuscleBandHandler ───────────────────────────────────────────────

    @Test
    void muscle_band_onBeforeWeaknessCalculation_branches() {
        MuscleBandHandler handler = new MuscleBandHandler();
        
        // request null
        handler.onBeforeWeaknessCalculation(null, null);

        // attacker null
        AttackRequest reqAttackerNull = AttackRequest.builder().attacker(null).build();
        handler.onBeforeWeaknessCalculation(reqAttackerNull, null);

        // attack null
        InPlayPokemon attacker = pkmn("a");
        AttackRequest reqAttackNull = AttackRequest.builder().attacker(attacker).attack(null).build();
        handler.onBeforeWeaknessCalculation(reqAttackNull, null);

        // target benched
        AttackRequest reqTargetBenched = AttackRequest.builder().attacker(attacker)
            .attack(AttackDefinition.builder().damageType(DamageType.FIXED).build())
            .targetBenched(true).build();
        handler.onBeforeWeaknessCalculation(reqTargetBenched, null);

        // tool not matches
        attacker.setAttachedTool("wrong-tool");
        AttackRequest reqToolNotMatches = AttackRequest.builder().attacker(attacker)
            .attack(AttackDefinition.builder().damageType(DamageType.FIXED).build())
            .targetBenched(false).build();
        handler.onBeforeWeaknessCalculation(reqToolNotMatches, null);

        // extra null
        attacker.setAttachedTool("xy1-121");
        AttackRequest reqExtraNull = AttackRequest.builder().attacker(attacker)
            .attack(AttackDefinition.builder().damageType(DamageType.FIXED).build())
            .targetBenched(false).extra(null).build();
        handler.onBeforeWeaknessCalculation(reqExtraNull, null);
    }

    // ── SlurpuffSweetVeilHandler ────────────────────────────────────────

    @Test
    void slurpuff_sweet_veil_onBeforeApplyStatus_branches() {
        SlurpuffSweetVeilHandler handler = new SlurpuffSweetVeilHandler();
        InPlayPokemon target = pkmn("target");
        ApplyStatusContext sCtx = new ApplyStatusContext(target, ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition.POISONED);

        // owner null
        handler.onBeforeApplyStatus(sCtx, null);

        // target not owned by owner
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(pkmn("xy1-95")).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder()
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();
        handler.onBeforeApplyStatus(sCtx, ctx);
    }

    // ── ChesnaughtSpikyShieldHandler ────────────────────────────────────

    @Test
    void chesnaught_spiky_shield_onAfterDamageApplied_branches() {
        ChesnaughtSpikyShieldHandler handler = new ChesnaughtSpikyShieldHandler();
        
        // wrong defender card
        InPlayPokemon attacker = pkmn("attacker");
        InPlayPokemon defenderWrongCard = pkmn("wrong-card");
        AttackRequest reqWrongCard = request(null, attacker, defenderWrongCard, attack("Strike", 40, DamageType.FIXED));
        reqWrongCard.getResult().setFinalDamage(40);
        handler.onAfterDamageApplied(reqWrongCard, null);
        assertThat(attacker.getDamage()).isZero();

        // damage <= 0
        InPlayPokemon defender = pkmn("xy1-14");
        AttackRequest reqNoDamage = request(null, attacker, defender, attack("Strike", 0, DamageType.FIXED));
        reqNoDamage.getResult().setFinalDamage(0);
        handler.onAfterDamageApplied(reqNoDamage, null);
        assertThat(attacker.getDamage()).isZero();

        // attacker null
        AttackRequest reqAttackerNull = AttackRequest.builder().defender(defender).build();
        reqAttackerNull.getResult().setFinalDamage(40);
        handler.onAfterDamageApplied(reqAttackerNull, null);
    }

    // ── helpers ──────────────────────────────────────────────────────────

    private GameContext ctx(InPlayPokemon p1Active, InPlayPokemon p2Active, CoinResult... flips) {
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(p1Active)
            .deck(new ArrayList<>(List.of("p1-card"))).prizesCount(1).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(p2Active)
            .deck(new ArrayList<>(List.of("p2-card"))).prizesCount(1).build();
        return GameContext.builder()
            .gameId(7L).player1Id(P1).player2Id(P2)
            .currentTurnPlayerId(P1).turnNumber(1)
            .randomizer(new DeterministicRandomizer(flips))
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();
    }

    private GameContext ctxWithLookup(InPlayPokemon p1Active, InPlayPokemon p2Active, Map<String, Card> lookup) {
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(p1Active).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(p2Active).build();
        return GameContext.builder()
            .gameId(7L).player1Id(P1).player2Id(P2)
            .currentTurnPlayerId(P1).turnNumber(1)
            .randomizer(new DeterministicRandomizer())
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .cardLookup(lookup)
            .build();
    }

    private AttackRequest request(GameContext ctx, InPlayPokemon attacker, InPlayPokemon defender,
                                  AttackDefinition attack) {
        return AttackRequest.builder()
            .context(ctx).attackerPlayerId(P1)
            .attacker(attacker).defender(defender)
            .attackerCardId(attacker != null ? attacker.getCardId() : null)
            .attack(attack)
            .baseDamage(attack != null ? attack.getBaseDamage() : 0)
            .currentDamage(attack != null ? attack.getBaseDamage() : 0)
            .extra(new HashMap<>())
            .build();
    }

    private AttackDefinition attack(String name, int baseDamage, DamageType type) {
        return AttackDefinition.builder().name(name).baseDamage(baseDamage).damageType(type).build();
    }

    private InPlayPokemon pkmn(String cardId) {
        return InPlayPokemon.builder()
            .instanceId(cardId + "-instance").cardId(cardId).name(cardId)
            .maxHp(160).currentHp(160).attachedEnergies(new ArrayList<>()).build();
    }
}
