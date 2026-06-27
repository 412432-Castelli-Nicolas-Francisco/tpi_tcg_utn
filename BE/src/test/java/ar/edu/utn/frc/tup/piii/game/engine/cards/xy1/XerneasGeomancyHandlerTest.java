package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class XerneasGeomancyHandlerTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;
    private static final String CARD_ID = "xy1-96";

    private final XerneasGeomancyHandler handler = new XerneasGeomancyHandler();

    @Test
    void testGetCardId() {
        assertThat(handler.getCardId()).isEqualTo(CARD_ID);
    }

    @Test
    void ignores_non_geomancy_attack() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), "Rainbow Force", 10);
        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).isEmpty();
    }

    @Test
    void ignores_when_ctx_is_null() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        AttackRequest req = request(null, attacker, pkmn("d"), "Geomancy", 0);
        handler.onAfterDamageApplied(req, null); // should not throw
    }

    @Test
    void ignores_when_extra_is_null() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = AttackRequest.builder()
            .context(ctx).attackerPlayerId(P1)
            .attacker(attacker).defender(pkmn("d"))
            .attackerCardId(CARD_ID)
            .attack(AttackDefinition.builder().name("Geomancy").baseDamage(0).damageType(DamageType.NONE).build())
            .extra(null).build();
        handler.onAfterDamageApplied(req, ctx);
        assertThat(ctx.drainEvents()).isEmpty();
    }

    @Test
    void prevent_double_trigger() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        GameContext ctx = ctx(attacker, pkmn("d"));
        AttackRequest req = request(ctx, attacker, pkmn("d"), "Geomancy", 0);
        handler.onAfterDamageApplied(req, ctx);
        handler.onAfterDamageApplied(req, ctx); // second trigger should do nothing
        // Should only have 1 skipped event (not enough bench)
        assertThat(ctx.drainEvents()).hasSize(1);
    }

    @Test
    void skipped_when_not_enough_bench() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        // bench has only 1 pokemon (we need 2)
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .bench(new ArrayList<>(List.of(pkmn("b1"))))
            .deck(new ArrayList<>(List.of("d1")))
            .build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();
        AttackRequest req = request(ctx, attacker, pkmn("d"), "Geomancy", 0);

        handler.onAfterDamageApplied(req, ctx);

        List<GameEvent> events = ctx.drainEvents();
        assertThat(events).anyMatch(e -> "GEOMANCY_SKIPPED".equals(e.getEventType())
            && "NOT_ENOUGH_BENCH".equals(e.getPayload().get("reason")));
    }

    @Test
    void skipped_when_board_is_null() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        // attacker is not set as active on either board, so findOwnerOfPokemon will return null
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(pkmn("other-active")).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer()).build();
        AttackRequest req = request(ctx, attacker, pkmn("d"), "Geomancy", 0);

        handler.onAfterDamageApplied(req, ctx);

        List<GameEvent> events = ctx.drainEvents();
        assertThat(events).anyMatch(e -> "GEOMANCY_SKIPPED".equals(e.getEventType())
            && "NOT_ENOUGH_BENCH".equals(e.getPayload().get("reason")));
    }

    @Test
    void skipped_when_no_fairy_energy() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .bench(new ArrayList<>(List.of(pkmn("b1"), pkmn("b2"))))
            .deck(new ArrayList<>(List.of("d1", "d2")))
            .build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer())
            .energyProfileLookup(new HashMap<>())
            .build();
        // deck has c1, c2, but lookup has no fairy mappings (or mappings are null)
        ctx.getEnergyProfileLookup().put("d1", null);
        ctx.getEnergyProfileLookup().put("d2", new EnergyProfile(EnergyKind.SPECIAL, List.of("Fire"), 1, true, false, 0));

        AttackRequest req = request(ctx, attacker, pkmn("d"), "Geomancy", 0);

        handler.onAfterDamageApplied(req, ctx);

        List<GameEvent> events = ctx.drainEvents();
        assertThat(events).anyMatch(e -> "GEOMANCY_SKIPPED".equals(e.getEventType())
            && "NO_FAIRY_ENERGY".equals(e.getPayload().get("reason")));
    }

    @Test
    void successful_geomancy_with_fairy_energy() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .bench(new ArrayList<>(List.of(pkmn("b1"), pkmn("b2"))))
            .deck(new ArrayList<>(List.of("fairy-1", "fairy-2", "other-1")))
            .build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer())
            .energyProfileLookup(new HashMap<>())
            .build();

        EnergyProfile fairyProfile = new EnergyProfile(EnergyKind.BASIC, List.of("Fairy"), 1, true, false, 0);
        ctx.getEnergyProfileLookup().put("fairy-1", fairyProfile);
        ctx.getEnergyProfileLookup().put("fairy-2", fairyProfile);
        ctx.getEnergyProfileLookup().put("other-1", new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, true, false, 0));

        AttackRequest req = request(ctx, attacker, pkmn("d"), "Geomancy", 0);

        handler.onAfterDamageApplied(req, ctx);

        assertThat(ctx.isAwaitingAttachSelection()).isTrue();
        assertThat(ctx.getAwaitingAttachSelectionPlayerId()).isEqualTo(P1);
        assertThat(ctx.getPendingDiscardEnergyAttach()).isNotNull();
        assertThat(ctx.getPendingDiscardEnergyAttach().getCount()).isEqualTo(2);
        assertThat(ctx.getPendingDiscardEnergyAttach().getEnergyCardIds()).containsExactly("fairy-1", "fairy-2");
        assertThat(p1.getDeck()).containsExactly("other-1");

        List<GameEvent> events = ctx.drainEvents();
        assertThat(events).anyMatch(e -> "ATTACH_ENERGY_TARGETS_REQUESTED".equals(e.getEventType()));
    }

    @Test
    void successful_geomancy_with_only_one_fairy_energy() {
        InPlayPokemon attacker = pkmn(CARD_ID);
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .bench(new ArrayList<>(List.of(pkmn("b1"), pkmn("b2"))))
            .deck(new ArrayList<>(List.of("fairy-1", "other-1")))
            .build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).randomizer(new DeterministicRandomizer())
            .energyProfileLookup(new HashMap<>())
            .build();

        ctx.getEnergyProfileLookup().put("fairy-1", new EnergyProfile(EnergyKind.BASIC, List.of("Fairy"), 1, true, false, 0));
        ctx.getEnergyProfileLookup().put("other-1", new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, true, false, 0));

        AttackRequest req = request(ctx, attacker, pkmn("d"), "Geomancy", 0);

        handler.onAfterDamageApplied(req, ctx);

        assertThat(ctx.isAwaitingAttachSelection()).isTrue();
        assertThat(ctx.getPendingDiscardEnergyAttach().getCount()).isEqualTo(1);
        assertThat(ctx.getPendingDiscardEnergyAttach().getEnergyCardIds()).containsExactly("fairy-1");
        assertThat(p1.getDeck()).containsExactly("other-1");
    }

    @Test
    void isBasicFairy_branch_coverage() throws Exception {
        // We will call a helper to test all possible non-Fairy mappings to get full branch coverage on isBasicFairy:
        // isBasicFairy checks: profile != null && profile.kind() != null && "BASIC".equals(profile.kind().name())
        //                      && profile.provides() != null && profile.provides().contains("Fairy")
        
        java.lang.reflect.Method isBasicFairyMethod = XerneasGeomancyHandler.class.getDeclaredMethod("isBasicFairy", EnergyProfile.class);
        isBasicFairyMethod.setAccessible(true);

        // 1. null profile
        assertThat((Boolean) isBasicFairyMethod.invoke(handler, (EnergyProfile) null)).isFalse();

        // 2. null kind
        EnergyProfile profileNullKind = new EnergyProfile(null, List.of("Fairy"), 1, true, false, 0);
        assertThat((Boolean) isBasicFairyMethod.invoke(handler, profileNullKind)).isFalse();

        // 3. kind SPECIAL
        EnergyProfile profileSpecial = new EnergyProfile(EnergyKind.SPECIAL, List.of("Fairy"), 1, true, false, 0);
        assertThat((Boolean) isBasicFairyMethod.invoke(handler, profileSpecial)).isFalse();

        // 4. null provides
        EnergyProfile profileNullProvides = new EnergyProfile(EnergyKind.BASIC, null, 1, true, false, 0);
        assertThat((Boolean) isBasicFairyMethod.invoke(handler, profileNullProvides)).isFalse();

        // 5. provides does not contain Fairy
        EnergyProfile profileFire = new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, true, false, 0);
        assertThat((Boolean) isBasicFairyMethod.invoke(handler, profileFire)).isFalse();

        // 6. all valid (Fairy, BASIC)
        EnergyProfile profileFairy = new EnergyProfile(EnergyKind.BASIC, List.of("Fairy"), 1, true, false, 0);
        assertThat((Boolean) isBasicFairyMethod.invoke(handler, profileFairy)).isTrue();
    }

    private GameContext ctx(InPlayPokemon p1Active, InPlayPokemon p2Active) {
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(p1Active).bench(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(p2Active).bench(new ArrayList<>()).build();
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
            .attack(AttackDefinition.builder().name(attackName).baseDamage(damage).damageType(DamageType.NONE).build())
            .extra(new HashMap<>())
            .build();
    }

    private InPlayPokemon pkmn(String cardId) {
        return InPlayPokemon.builder()
            .instanceId(cardId + "-instance").cardId(cardId).name(cardId)
            .maxHp(160).currentHp(160).attachedEnergies(new ArrayList<>()).build();
    }
}
