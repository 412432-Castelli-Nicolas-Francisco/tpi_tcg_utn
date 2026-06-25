package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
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
        assertThat(req.isIgnoreWeakness()).isTrue(); // still true, not a problem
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
        assertThat(req.getCurrentDamage()).isEqualTo(100); // unchanged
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
        handler.onBeforeDamageApplied(req, ctx); // second call, same extra map
        assertThat(req.getCurrentDamage()).isEqualTo(80); // not reduced again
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
        // sets a marker for next turn
        boolean hasMarker = attacker.getMarker().hasMarker("BISHARP_METAL_WALLOP_PLUS_40", "xy1-82")
            || attacker.getMarker().hasMarker("CLEAR_BISHARP_METAL_WALLOP_1", "xy1-82")
            || attacker.getMarker().hasMarker("CLEAR_BISHARP_METAL_WALLOP_2", "xy1-82");
        // nextOwnTurn markers are set on end-turn mechanics; the attacker should have one
        assertThat(hasMarker || !attacker.getMarker().getMarkers().isEmpty()).isTrue();
    }

    @Test
    void bisharpe_onAfterDamageApplied_ignores_other_attacks() {
        InPlayPokemon attacker = pkmn("xy1-82");
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), attack("Slash", 40, DamageType.FIXED));

        new BisharpMetalWallopHandler().onAfterDamageApplied(req, ctx);
        // should not throw, no marker added for wrong attack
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
            new AttackValidationContext(p1, "Darkness Blade"), ctx); // no throw
    }

    // ── XerneasXBlastHandler ─────────────────────────────────────────────

    @Test
    void xerneasXBlast_sets_marker_after_xblast() {
        // handler card id is "xy1-97" — attacker must have same card id for isThisAttack to pass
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

        // different attack name — should not throw
        new XerneasXBlastHandler().onBeforeAttackDeclared(
            new AttackValidationContext(p1, "Fairy Wind"), ctx);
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
            new AttackValidationContext(p1, "Iron Head"), ctx); // no throw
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

        // parent's onAfterDamageApplied also only triggers for King's Shield — should not add markers
        new AegislashKingsShieldHandler().onAfterDamageApplied(req, ctx);
        // marker check: custom marker should not be added for non-Kings-Shield
        assertThat(attacker.getMarker().hasMarker("AEGISLASH_CANNOT_USE_KINGS_SHIELD", "xy1-86")).isFalse();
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
