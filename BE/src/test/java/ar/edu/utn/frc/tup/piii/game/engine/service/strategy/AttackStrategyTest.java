package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AttackStrategyTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;
    private static final Long GAME_ID = 99L;

    private final ObjectMapper mapper = new ObjectMapper();

    @Mock
    private RandomizerPort randomizer;

    // ── helpers ──────────────────────────────────────────────────────────

    private InPlayPokemon pkmn(String name) {
        return InPlayPokemon.builder()
                .instanceId(name + "-iid")
                .cardId(name + "-card")
                .name(name)
                .maxHp(100).currentHp(100)
                .attachedEnergies(new ArrayList<>())
                .build();
    }

    private InPlayPokemon pkmnWithHp(String name, int maxHp, int currentHp, int damage) {
        return InPlayPokemon.builder()
                .instanceId(name + "-iid")
                .cardId(name + "-card")
                .name(name)
                .maxHp(maxHp).currentHp(currentHp).damage(damage)
                .attachedEnergies(new ArrayList<>())
                .build();
    }

    private GameContext gameCtx(PlayerBoard p1Board, PlayerBoard p2Board) {
        return GameContext.builder()
                .gameId(GAME_ID)
                .player1Id(P1).player2Id(P2)
                .board(GameBoard.builder().player1Board(p1Board).player2Board(p2Board).build())
                .build();
    }

    private EnergyProfile basicEnergy(String type) {
        return new EnergyProfile(EnergyKind.BASIC, List.of(type), 1, false, false, 0);
    }

    private EnergyProfile rainbowEnergy() {
        return new EnergyProfile(EnergyKind.SPECIAL, List.of(), 1, true, true, 10);
    }

    private EffectContext effectCtx(GameContext game, InPlayPokemon attacker, InPlayPokemon defender,
                                    ObjectNode params, AttackDefinition attack) {
        AttackRequest req = AttackRequest.builder()
                .context(game)
                .attackerPlayerId(P1)
                .attacker(attacker)
                .defender(defender)
                .attackerCardId(attacker != null ? attacker.getCardId() : null)
                .attack(attack)
                .build();
        return new EffectContext(req, params, null, randomizer);
    }

    private EffectContext effectCtx(GameContext game, InPlayPokemon attacker, InPlayPokemon defender,
                                    ObjectNode params) {
        return effectCtx(game, attacker, defender, params,
                AttackDefinition.builder().name("TestAttack").build());
    }

    // =====================================================================
    //  1. AttachDiscardEnergyOnFlipStrategy
    // =====================================================================
    @Nested
    class AttachDiscardEnergyOnFlipStrategyTests {

        private final AttachDiscardEnergyOnFlipStrategy strategy = new AttachDiscardEnergyOnFlipStrategy();

        @Test
        void type_returns_correct_effect_type() {
            assertThat(strategy.type()).isEqualTo(EffectType.ATTACH_DISCARD_ENERGY_ON_FLIP);
        }

        @Test
        void null_game_context_returns_early() {
            InPlayPokemon attacker = pkmn("lapras");
            ObjectNode params = mapper.createObjectNode().put("coins", 2).put("energyType", "Water");
            AttackRequest req = AttackRequest.builder()
                    .context(null)
                    .attackerPlayerId(P1)
                    .attacker(attacker)
                    .attackerCardId(attacker.getCardId())
                    .attack(AttackDefinition.builder().name("Seafaring").build())
                    .build();
            EffectContext ec = new EffectContext(req, params, null, randomizer);
            // should not throw
            strategy.apply(ec);
        }

        @Test
        void zero_coins_returns_early() {
            InPlayPokemon attacker = pkmn("lapras");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("coins", 0).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);
            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void all_tails_publishes_coin_flip_and_noop_no_heads() {
            InPlayPokemon attacker = pkmn("lapras");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS, CoinResult.TAILS);

            ObjectNode params = mapper.createObjectNode().put("coins", 2).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingEvents()).hasSize(2);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("COIN_FLIP");
            assertThat(game.getPendingEvents().get(1).getEventType()).isEqualTo("ATTACH_FROM_DISCARD_NOOP");
            assertThat(game.getPendingEvents().get(1).getPayload().get("reason")).isEqualTo("NO_HEADS");
        }

        @Test
        void heads_but_no_matching_energy_in_discard_publishes_noop_no_energy() {
            InPlayPokemon attacker = pkmn("lapras");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.setDiscardPile(new ArrayList<>(List.of("trainer-card-1")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);
            // No energy profiles for any cards in discard
            game.setEnergyProfileLookup(new HashMap<>());

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingEvents()).hasSize(2);
            assertThat(game.getPendingEvents().get(1).getEventType()).isEqualTo("ATTACH_FROM_DISCARD_NOOP");
            assertThat(game.getPendingEvents().get(1).getPayload().get("reason")).isEqualTo("NO_ENERGY");
        }

        @Test
        void heads_matching_energy_but_empty_bench_publishes_noop_no_bench() {
            InPlayPokemon attacker = pkmn("lapras");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.setDiscardPile(new ArrayList<>(List.of("water-energy-1")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("water-energy-1", new EnergyProfile(
                    EnergyKind.BASIC, List.of("Water"), 1, false, false, 0));
            game.setEnergyProfileLookup(lookup);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingEvents()).hasSize(2);
            assertThat(game.getPendingEvents().get(1).getEventType()).isEqualTo("ATTACH_FROM_DISCARD_NOOP");
            assertThat(game.getPendingEvents().get(1).getPayload().get("reason")).isEqualTo("NO_BENCH");
        }

        @Test
        void heads_matching_energy_and_bench_creates_pending_attach() {
            InPlayPokemon attacker = pkmn("lapras");
            InPlayPokemon benchMon = pkmn("squirtle");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.getBench().add(benchMon);
            b1.setDiscardPile(new ArrayList<>(List.of("water-energy-1", "water-energy-2")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("water-energy-1", new EnergyProfile(
                    EnergyKind.BASIC, List.of("Water"), 1, false, false, 0));
            lookup.put("water-energy-2", new EnergyProfile(
                    EnergyKind.BASIC, List.of("Water"), 1, false, false, 0));
            game.setEnergyProfileLookup(lookup);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS, CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 2).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.isAwaitingAttachSelection()).isTrue();
            assertThat(game.getAwaitingAttachSelectionPlayerId()).isEqualTo(P1);
            assertThat(game.getPendingDiscardEnergyAttach()).isNotNull();
            assertThat(game.getPendingDiscardEnergyAttach().getCount()).isEqualTo(2);
            assertThat(game.getPendingDiscardEnergyAttach().getEnergyCardIds())
                    .containsExactly("water-energy-1", "water-energy-2");
            // Discard pile should have cards removed
            assertThat(b1.getDiscardPile()).isEmpty();

            // Should have COIN_FLIP + ATTACH_ENERGY_TARGETS_REQUESTED
            assertThat(game.getPendingEvents()).hasSize(2);
            assertThat(game.getPendingEvents().get(1).getEventType()).isEqualTo("ATTACH_ENERGY_TARGETS_REQUESTED");
        }

        @Test
        void more_heads_than_available_energy_caps_at_available() {
            InPlayPokemon attacker = pkmn("lapras");
            InPlayPokemon benchMon = pkmn("squirtle");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.getBench().add(benchMon);
            b1.setDiscardPile(new ArrayList<>(List.of("water-energy-1")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("water-energy-1", new EnergyProfile(
                    EnergyKind.BASIC, List.of("Water"), 1, false, false, 0));
            game.setEnergyProfileLookup(lookup);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS, CoinResult.HEADS, CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 3).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingDiscardEnergyAttach().getCount()).isEqualTo(1);
            assertThat(game.getPendingDiscardEnergyAttach().getEnergyCardIds()).hasSize(1);
        }

        @Test
        void any_energy_type_matches_any_basic_energy() {
            InPlayPokemon attacker = pkmn("lapras");
            InPlayPokemon benchMon = pkmn("squirtle");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.getBench().add(benchMon);
            b1.setDiscardPile(new ArrayList<>(List.of("fire-energy-1")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("fire-energy-1", new EnergyProfile(
                    EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0));
            game.setEnergyProfileLookup(lookup);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "ANY");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingDiscardEnergyAttach()).isNotNull();
            assertThat(game.getPendingDiscardEnergyAttach().getCount()).isEqualTo(1);
        }

        @Test
        void special_energy_not_matched() {
            InPlayPokemon attacker = pkmn("lapras");
            InPlayPokemon benchMon = pkmn("squirtle");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.getBench().add(benchMon);
            b1.setDiscardPile(new ArrayList<>(List.of("dce-1")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("dce-1", new EnergyProfile(
                    EnergyKind.SPECIAL, List.of("Colorless", "Colorless"), 2, true, false, 0));
            game.setEnergyProfileLookup(lookup);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingEvents()).hasSize(2);
            assertThat(game.getPendingEvents().get(1).getEventType()).isEqualTo("ATTACH_FROM_DISCARD_NOOP");
            assertThat(game.getPendingEvents().get(1).getPayload().get("reason")).isEqualTo("NO_ENERGY");
        }

        @Test
        void null_attacker_returns_early() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(null).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "Water");
            AttackRequest req = AttackRequest.builder()
                    .context(game)
                    .attackerPlayerId(P1)
                    .attacker(null)
                    .attack(AttackDefinition.builder().name("Seafaring").build())
                    .build();
            EffectContext ec = new EffectContext(req, params, null, randomizer);

            strategy.apply(ec);
            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void null_attack_definition_uses_empty_attack_name() {
            InPlayPokemon attacker = pkmn("lapras");
            InPlayPokemon benchMon = pkmn("squirtle");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.getBench().add(benchMon);
            b1.setDiscardPile(new ArrayList<>(List.of("water-energy-1")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("water-energy-1", new EnergyProfile(
                    EnergyKind.BASIC, List.of("Water"), 1, false, false, 0));
            game.setEnergyProfileLookup(lookup);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params, null);

            strategy.apply(ec);

            assertThat(game.getPendingDiscardEnergyAttach()).isNotNull();
            assertThat(game.getPendingDiscardEnergyAttach().getAttackName()).isEmpty();
        }

        @Test
        void energy_without_provides_matching_type_not_matched() {
            InPlayPokemon attacker = pkmn("lapras");
            InPlayPokemon benchMon = pkmn("squirtle");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.getBench().add(benchMon);
            b1.setDiscardPile(new ArrayList<>(List.of("fire-energy-1")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("fire-energy-1", new EnergyProfile(
                    EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0));
            game.setEnergyProfileLookup(lookup);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingEvents().get(1).getPayload().get("reason")).isEqualTo("NO_ENERGY");
        }

        @Test
        void null_discard_pile_returns_noop_no_energy() {
            InPlayPokemon attacker = pkmn("lapras");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.setDiscardPile(null);
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(new HashMap<>());

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingEvents().get(1).getPayload().get("reason")).isEqualTo("NO_ENERGY");
        }

        @Test
        void null_energy_profile_lookup_returns_noop_no_energy() {
            InPlayPokemon attacker = pkmn("lapras");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.setDiscardPile(new ArrayList<>(List.of("water-energy-1")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(null);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingEvents().get(1).getPayload().get("reason")).isEqualTo("NO_ENERGY");
        }

        @Test
        void null_bench_list_publishes_noop_no_bench() {
            InPlayPokemon attacker = pkmn("lapras");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.setBench(null);
            b1.setDiscardPile(new ArrayList<>(List.of("water-energy-1")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("water-energy-1", new EnergyProfile(
                    EnergyKind.BASIC, List.of("Water"), 1, false, false, 0));
            game.setEnergyProfileLookup(lookup);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingEvents().get(1).getPayload().get("reason")).isEqualTo("NO_BENCH");
        }

        @Test
        void energy_with_null_kind_is_skipped() {
            InPlayPokemon attacker = pkmn("lapras");
            InPlayPokemon benchMon = pkmn("squirtle");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.getBench().add(benchMon);
            b1.setDiscardPile(new ArrayList<>(List.of("unknown-card")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("unknown-card", new EnergyProfile(
                    null, List.of("Water"), 1, false, false, 0));
            game.setEnergyProfileLookup(lookup);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingEvents().get(1).getPayload().get("reason")).isEqualTo("NO_ENERGY");
        }

        @Test
        void energy_with_null_provides_and_specific_type_is_skipped() {
            InPlayPokemon attacker = pkmn("lapras");
            InPlayPokemon benchMon = pkmn("squirtle");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.getBench().add(benchMon);
            b1.setDiscardPile(new ArrayList<>(List.of("null-provides-card")));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("null-provides-card", new EnergyProfile(
                    EnergyKind.BASIC, null, 1, false, false, 0));
            game.setEnergyProfileLookup(lookup);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("energyType", "Water");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Seafaring").build());

            strategy.apply(ec);

            assertThat(game.getPendingEvents().get(1).getPayload().get("reason")).isEqualTo("NO_ENERGY");
        }
    }

    // =====================================================================
    //  2. AttachDiscardEnergyStrategy
    // =====================================================================
    @Nested
    class AttachDiscardEnergyStrategyTests {

        private final AttachDiscardEnergyStrategy strategy = new AttachDiscardEnergyStrategy();

        @Test
        void matching_basic_darkness_energy_is_reserved_and_requests_one_target() {
            InPlayPokemon attacker = pkmn("yveltal");
            InPlayPokemon bench = pkmn("zorua");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.getBench().add(bench);
            b1.setDiscardPile(new ArrayList<>(List.of("fire", "darkness")));
            GameContext game = gameCtx(b1, PlayerBoard.builder().userId(P2).active(pkmn("defender")).build());
            game.setEnergyProfileLookup(Map.of(
                "fire", basicEnergy("Fire"),
                "darkness", basicEnergy("Darkness")
            ));

            strategy.apply(effectCtx(game, attacker, pkmn("defender"),
                mapper.createObjectNode().put("count", 1).put("energyType", "Darkness"),
                AttackDefinition.builder().name("Oblivion Wing").build()));

            assertThat(game.isAwaitingAttachSelection()).isTrue();
            assertThat(game.getPendingDiscardEnergyAttach().getEnergyCardIds()).containsExactly("darkness");
            assertThat(b1.getDiscardPile()).containsExactly("fire");
            assertThat(game.getPendingEvents()).singleElement().satisfies(event -> {
                assertThat(event.getEventType()).isEqualTo("ATTACH_ENERGY_TARGETS_REQUESTED");
                assertThat(event.getPayload().get("selectionMode")).isEqualTo("FIXED");
                assertThat(event.getPayload().get("availableInstanceIds"))
                    .isEqualTo(List.of(bench.getInstanceId()));
            });
        }

        @Test
        void special_darkness_energy_is_ignored() {
            InPlayPokemon attacker = pkmn("yveltal");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.getBench().add(pkmn("zorua"));
            b1.setDiscardPile(new ArrayList<>(List.of("special-darkness")));
            GameContext game = gameCtx(b1, PlayerBoard.builder().userId(P2).active(pkmn("defender")).build());
            game.setEnergyProfileLookup(Map.of("special-darkness",
                new EnergyProfile(EnergyKind.SPECIAL, List.of("Darkness"), 1, false, false, 0)));

            strategy.apply(effectCtx(game, attacker, pkmn("defender"),
                mapper.createObjectNode().put("count", 1).put("energyType", "Darkness")));

            assertThat(game.isAwaitingAttachSelection()).isFalse();
            assertThat(b1.getDiscardPile()).containsExactly("special-darkness");
            assertThat(game.getPendingEvents().get(0).getPayload().get("reason")).isEqualTo("NO_ENERGY");
        }

        @Test
        void no_bench_leaves_matching_energy_in_discard() {
            InPlayPokemon attacker = pkmn("yveltal");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            b1.setDiscardPile(new ArrayList<>(List.of("darkness")));
            GameContext game = gameCtx(b1, PlayerBoard.builder().userId(P2).active(pkmn("defender")).build());
            game.setEnergyProfileLookup(Map.of("darkness", basicEnergy("Darkness")));

            strategy.apply(effectCtx(game, attacker, pkmn("defender"),
                mapper.createObjectNode().put("count", 1).put("energyType", "Darkness")));

            assertThat(game.isAwaitingAttachSelection()).isFalse();
            assertThat(b1.getDiscardPile()).containsExactly("darkness");
            assertThat(game.getPendingEvents().get(0).getPayload().get("reason")).isEqualTo("NO_BENCH");
            assertThat(game.getPendingEvents().get(0).getPayload().get("selectionMode")).isEqualTo("FIXED");
        }
    }

    // =====================================================================
    //  3. FlipCoinsTimesDamageStrategy
    // =====================================================================
    @Nested
    class FlipCoinsTimesDamageStrategyTests {

        private final FlipCoinsTimesDamageStrategy strategy = new FlipCoinsTimesDamageStrategy();

        @Test
        void type_returns_correct_effect_type() {
            assertThat(strategy.type()).isEqualTo(EffectType.FLIP_COINS_TIMES_DAMAGE);
        }

        @Test
        void fixed_coins_all_heads_plus_damage_type() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS, CoinResult.HEADS, CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 3).put("perHeads", 20);
            EffectContext ec = effectCtx(game, attacker, defender, params,
                    AttackDefinition.builder().name("Fury Swipes").damageType(DamageType.PLUS).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(60); // 3 * 20
            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("COIN_FLIP");
        }

        @Test
        void fixed_coins_all_tails_zero_bonus() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS, CoinResult.TAILS);

            ObjectNode params = mapper.createObjectNode().put("coins", 2).put("perHeads", 30);
            EffectContext ec = effectCtx(game, attacker, defender, params,
                    AttackDefinition.builder().name("Fury Swipes").damageType(DamageType.PLUS).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(0);
        }

        @Test
        void times_damage_type_sets_bonus_to_heads_count() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS, CoinResult.TAILS, CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 3).put("perHeads", 20);
            EffectContext ec = effectCtx(game, attacker, defender, params,
                    AttackDefinition.builder().name("Double Slap").damageType(DamageType.TIMES).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(2); // heads count, not 2*20
        }

        @Test
        void until_tails_mode_stops_at_first_tails() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS, CoinResult.HEADS, CoinResult.TAILS);

            ObjectNode params = mapper.createObjectNode().put("coins", 0)
                    .put("perHeads", 30).put("untilTails", true);
            EffectContext ec = effectCtx(game, attacker, defender, params,
                    AttackDefinition.builder().name("Fury Swipes").damageType(DamageType.PLUS).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(60); // 2 * 30
        }

        @Test
        void until_tails_immediate_tails_zero_bonus() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS);

            ObjectNode params = mapper.createObjectNode().put("coins", 0)
                    .put("perHeads", 30).put("untilTails", true);
            EffectContext ec = effectCtx(game, attacker, defender, params,
                    AttackDefinition.builder().name("Fury Swipes").damageType(DamageType.PLUS).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(0);
        }

        @Test
        void null_attack_definition_treated_as_not_times() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS, CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 2).put("perHeads", 10);
            EffectContext ec = effectCtx(game, attacker, defender, params, null);

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(20); // 2 * 10 (PLUS logic)
        }

        @Test
        void null_damage_type_treated_as_not_times() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("perHeads", 50);
            EffectContext ec = effectCtx(game, attacker, defender, params,
                    AttackDefinition.builder().name("Punch").damageType(null).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(50);
        }

        @Test
        void null_game_does_not_crash_but_no_events() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 1).put("perHeads", 10);
            AttackRequest req = AttackRequest.builder()
                    .context(null)
                    .attackerPlayerId(P1)
                    .attacker(attacker)
                    .defender(defender)
                    .attack(AttackDefinition.builder().name("Test").damageType(DamageType.PLUS).build())
                    .build();
            EffectContext ec = new EffectContext(req, params, null, randomizer);

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(10);
        }

        @Test
        void fixed_damage_type_uses_perHeads_multiplied() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS, CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("coins", 2).put("perHeads", 15);
            EffectContext ec = effectCtx(game, attacker, defender, params,
                    AttackDefinition.builder().name("Test").damageType(DamageType.FIXED).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(30); // FIXED uses heads * perHeads
        }
    }

    // =====================================================================
    //  3. FlipTailsSelfDamageStrategy
    // =====================================================================
    @Nested
    class FlipTailsSelfDamageStrategyTests {

        private final FlipTailsSelfDamageStrategy strategy = new FlipTailsSelfDamageStrategy();

        @Test
        void type_returns_correct_effect_type() {
            assertThat(strategy.type()).isEqualTo(EffectType.FLIP_TAILS_SELF_DAMAGE);
        }

        @Test
        void heads_no_self_damage() {
            InPlayPokemon attacker = pkmn("charizard");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("amount", 30);
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(attacker.getCurrentHp()).isEqualTo(100);
            assertThat(attacker.getDamage()).isEqualTo(0);
            // Only COIN_FLIP event, no DAMAGE_DEALT
            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("COIN_FLIP");
        }

        @Test
        void tails_applies_self_damage() {
            InPlayPokemon attacker = pkmn("charizard");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS);

            ObjectNode params = mapper.createObjectNode().put("amount", 30);
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(attacker.getDamage()).isEqualTo(30);
            assertThat(attacker.getCurrentHp()).isEqualTo(70);
            // COIN_FLIP + DAMAGE_DEALT
            assertThat(game.getPendingEvents()).hasSize(2);
            assertThat(game.getPendingEvents().get(1).getEventType()).isEqualTo("DAMAGE_DEALT");
            assertThat(game.getPendingEvents().get(1).getPayload().get("selfDamage")).isEqualTo(true);
        }

        @Test
        void tails_with_zero_amount_no_damage_applied() {
            InPlayPokemon attacker = pkmn("charizard");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS);

            ObjectNode params = mapper.createObjectNode().put("amount", 0);
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(attacker.getDamage()).isEqualTo(0);
            // Only COIN_FLIP, no DAMAGE_DEALT because amount <= 0
            assertThat(game.getPendingEvents()).hasSize(1);
        }

        @Test
        void tails_with_null_attacker_no_crash() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(null).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS);

            ObjectNode params = mapper.createObjectNode().put("amount", 30);
            AttackRequest req = AttackRequest.builder()
                    .context(game)
                    .attackerPlayerId(P1)
                    .attacker(null)
                    .defender(pkmn("defender"))
                    .attack(AttackDefinition.builder().name("Test").build())
                    .build();
            EffectContext ec = new EffectContext(req, params, null, randomizer);

            strategy.apply(ec);

            // Only COIN_FLIP event, attacker null so no damage
            assertThat(game.getPendingEvents()).hasSize(1);
        }

        @Test
        void null_game_context_does_not_crash() {
            InPlayPokemon attacker = pkmn("charizard");

            when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS);

            ObjectNode params = mapper.createObjectNode().put("amount", 30);
            AttackRequest req = AttackRequest.builder()
                    .context(null)
                    .attackerPlayerId(P1)
                    .attacker(attacker)
                    .attack(AttackDefinition.builder().name("Test").build())
                    .build();
            EffectContext ec = new EffectContext(req, params, null, randomizer);

            strategy.apply(ec);

            // Damage still applied even without game context
            assertThat(attacker.getDamage()).isEqualTo(30);
        }
    }

    // =====================================================================
    //  4. DiscardEnergySelfStrategy
    // =====================================================================
    @Nested
    class DiscardEnergySelfStrategyTests {

        private final DiscardEnergySelfStrategy strategy = new DiscardEnergySelfStrategy();

        @Test
        void type_returns_correct_effect_type() {
            assertThat(strategy.type()).isEqualTo(EffectType.DISCARD_ENERGY_SELF);
        }

        @Test
        void any_type_discards_fifo_as_before() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("water-e1", "fire-e1")));
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("energyType", "ANY");
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(attacker.getAttachedEnergies()).containsExactly("fire-e1");
            assertThat(b1.getDiscardPile()).containsExactly("water-e1");
            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getPayload().get("playerId")).isEqualTo(P1);
            assertThat(game.getPendingEvents().get(0).getPayload().get("pokemonInstanceId"))
                .isEqualTo(attacker.getInstanceId());
            assertThat(game.getPendingEvents().get(0).getPayload().get("cardIds"))
                .isEqualTo(List.of("water-e1"));
        }

        @Test
        void typed_energy_discards_matching_energy_even_when_not_first() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("water-e1", "fire-e1", "grass-e1")));
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(Map.of(
                "water-e1", basicEnergy("Water"),
                "fire-e1", basicEnergy("Fire"),
                "grass-e1", basicEnergy("Grass")));

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("energyType", "Fire");
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(attacker.getAttachedEnergies()).containsExactly("water-e1", "grass-e1");
            assertThat(b1.getDiscardPile()).containsExactly("fire-e1");
        }

        @Test
        void typed_energy_without_match_does_not_change_state_or_emit_event() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("water-e1")));
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(Map.of("water-e1", basicEnergy("Water")));

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("energyType", "Fire");
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(attacker.getAttachedEnergies()).containsExactly("water-e1");
            assertThat(b1.getDiscardPile()).isEmpty();
            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void all_typed_energy_discards_all_matches_and_preserves_remaining_order() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("fire-e1", "water-e1", "fire-e2", "grass-e1")));
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(Map.of(
                "fire-e1", basicEnergy("Fire"),
                "water-e1", basicEnergy("Water"),
                "fire-e2", basicEnergy("Fire"),
                "grass-e1", basicEnergy("Grass")));

            ObjectNode params = mapper.createObjectNode().put("count", "all").put("energyType", "Fire");
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(attacker.getAttachedEnergies()).containsExactly("water-e1", "grass-e1");
            assertThat(b1.getDiscardPile()).containsExactly("fire-e1", "fire-e2");
        }

        @Test
        void typed_energy_can_discard_provides_any_energy() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("water-e1", "rainbow-e1")));
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(Map.of(
                "water-e1", basicEnergy("Water"),
                "rainbow-e1", rainbowEnergy()));

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("energyType", "Fire");
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(attacker.getAttachedEnergies()).containsExactly("water-e1");
            assertThat(b1.getDiscardPile()).containsExactly("rainbow-e1");
        }

        @Test
        void typed_energy_does_not_match_missing_profile() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("unknown-e1")));
            InPlayPokemon defender = pkmn("defender");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(new HashMap<>());

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("energyType", "Fire");
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(attacker.getAttachedEnergies()).containsExactly("unknown-e1");
            assertThat(b1.getDiscardPile()).isEmpty();
            assertThat(game.getPendingEvents()).isEmpty();
        }
    }

    // =====================================================================
    //  5. DiscardEnergyDefenderStrategy
    // =====================================================================
    @Nested
    class DiscardEnergyDefenderStrategyTests {

        private final DiscardEnergyDefenderStrategy strategy = new DiscardEnergyDefenderStrategy();

        @Test
        void type_returns_correct_effect_type() {
            assertThat(strategy.type()).isEqualTo(EffectType.DISCARD_ENERGY_DEFENDER);
        }

        @Test
        void discards_energy_without_flip() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("fire-e1", "fire-e2")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 1);
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).hasSize(1);
            assertThat(defender.getAttachedEnergies()).containsExactly("fire-e2");
            assertThat(b2.getDiscardPile()).containsExactly("fire-e1");
            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("ENERGY_DISCARDED");
        }

        @Test
        void discards_multiple_energies() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("fire-e1", "fire-e2", "fire-e3")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 2);
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).hasSize(1);
            assertThat(defender.getAttachedEnergies()).containsExactly("fire-e3");
            assertThat(b2.getDiscardPile()).containsExactly("fire-e1", "fire-e2");
        }

        @Test
        void typed_energy_discards_matching_defender_energy_even_when_not_first() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("water-e1", "fire-e1", "grass-e1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(Map.of(
                "water-e1", basicEnergy("Water"),
                "fire-e1", basicEnergy("Fire"),
                "grass-e1", basicEnergy("Grass")));

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("energyType", "Fire");
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).containsExactly("water-e1", "grass-e1");
            assertThat(b2.getDiscardPile()).containsExactly("fire-e1");
            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getPayload().get("playerId")).isEqualTo(P2);
            assertThat(game.getPendingEvents().get(0).getPayload().get("pokemonInstanceId"))
                .isEqualTo(defender.getInstanceId());
            assertThat(game.getPendingEvents().get(0).getPayload().get("cardIds"))
                .isEqualTo(List.of("fire-e1"));
        }

        @Test
        void typed_energy_without_match_does_not_change_defender_or_emit_event() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("water-e1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(Map.of("water-e1", basicEnergy("Water")));

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("energyType", "Fire");
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).containsExactly("water-e1");
            assertThat(b2.getDiscardPile()).isEmpty();
            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void all_typed_energy_discards_all_matching_defender_energies() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("fire-e1", "water-e1", "fire-e2")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(Map.of(
                "fire-e1", basicEnergy("Fire"),
                "water-e1", basicEnergy("Water"),
                "fire-e2", basicEnergy("Fire")));

            ObjectNode params = mapper.createObjectNode().put("count", "all").put("energyType", "Fire");
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).containsExactly("water-e1");
            assertThat(b2.getDiscardPile()).containsExactly("fire-e1", "fire-e2");
        }

        @Test
        void typed_energy_can_discard_defender_provides_any_energy() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("water-e1", "rainbow-e1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(Map.of(
                "water-e1", basicEnergy("Water"),
                "rainbow-e1", rainbowEnergy()));

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("energyType", "Fire");
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).containsExactly("water-e1");
            assertThat(b2.getDiscardPile()).containsExactly("rainbow-e1");
        }

        @Test
        void typed_energy_does_not_match_defender_energy_with_missing_profile() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("unknown-e1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(new HashMap<>());

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("energyType", "Fire");
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).containsExactly("unknown-e1");
            assertThat(b2.getDiscardPile()).isEmpty();
            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void count_exceeds_attached_discards_all_available() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("fire-e1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 5);
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).isEmpty();
            assertThat(b2.getDiscardPile()).containsExactly("fire-e1");
        }

        @Test
        void require_flip_heads_discards_energy() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("fire-e1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("requireFlip", true);
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).isEmpty();
            assertThat(b2.getDiscardPile()).containsExactly("fire-e1");
            // COIN_FLIP + ENERGY_DISCARDED
            assertThat(game.getPendingEvents()).hasSize(2);
        }

        @Test
        void require_flip_heads_discards_matching_typed_energy() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("water-e1", "fire-e1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);
            game.setEnergyProfileLookup(Map.of(
                "water-e1", basicEnergy("Water"),
                "fire-e1", basicEnergy("Fire")));

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode()
                .put("count", 1)
                .put("energyType", "Fire")
                .put("requireFlip", true);
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).containsExactly("water-e1");
            assertThat(b2.getDiscardPile()).containsExactly("fire-e1");
            assertThat(game.getPendingEvents()).hasSize(2);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("COIN_FLIP");
            assertThat(game.getPendingEvents().get(1).getEventType()).isEqualTo("ENERGY_DISCARDED");
        }

        @Test
        void require_flip_tails_does_not_discard() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("fire-e1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS);

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("requireFlip", true);
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).hasSize(1);
            assertThat(b2.getDiscardPile()).isEmpty();
            // Only COIN_FLIP event
            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("COIN_FLIP");
        }

        @Test
        void null_defender_returns_early() {
            InPlayPokemon attacker = pkmn("machamp");
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 1);
            AttackRequest req = AttackRequest.builder()
                    .context(game)
                    .attackerPlayerId(P1)
                    .attacker(attacker)
                    .defender(null)
                    .attack(AttackDefinition.builder().name("Test").build())
                    .build();
            EffectContext ec = new EffectContext(req, params, null, randomizer);

            strategy.apply(ec);

            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void empty_attached_energies_returns_early() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>());

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 1);
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void null_attached_energies_returns_early() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(null);

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 1);
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void default_count_is_one_when_not_specified() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("fire-e1", "fire-e2")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(defender).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode();
            EffectContext ec = effectCtx(game, attacker, defender, params);

            strategy.apply(ec);

            assertThat(defender.getAttachedEnergies()).hasSize(1);
            assertThat(b2.getDiscardPile()).hasSize(1);
        }

        @Test
        void null_game_context_with_flip_does_not_crash() {
            InPlayPokemon attacker = pkmn("machamp");
            InPlayPokemon defender = pkmn("defender");
            defender.setAttachedEnergies(new ArrayList<>(List.of("fire-e1")));

            when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

            ObjectNode params = mapper.createObjectNode().put("count", 1).put("requireFlip", true);
            AttackRequest req = AttackRequest.builder()
                    .context(null)
                    .attackerPlayerId(P1)
                    .attacker(attacker)
                    .defender(defender)
                    .attack(AttackDefinition.builder().name("Test").build())
                    .build();
            EffectContext ec = new EffectContext(req, params, null, randomizer);

            // defender board is null when context is null, so returns early after flip
            strategy.apply(ec);
        }
    }

    // =====================================================================
    //  5. HealOwnPokemonStrategy
    // =====================================================================
    @Nested
    class HealOwnPokemonStrategyTests {

        private final HealOwnPokemonStrategy strategy = new HealOwnPokemonStrategy();

        @Test
        void type_returns_correct_effect_type() {
            assertThat(strategy.type()).isEqualTo(EffectType.HEAL_OWN_POKEMON);
        }

        @Test
        void scope_any_heals_active() {
            InPlayPokemon active = pkmnWithHp("blastoise", 120, 80, 40);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(active).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 30).put("scope", "ANY");
            EffectContext ec = effectCtx(game, active, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(active.getDamage()).isEqualTo(10);
            assertThat(active.getCurrentHp()).isEqualTo(110);
            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("POKEMON_HEALED");
        }

        @Test
        void scope_default_heals_active() {
            InPlayPokemon active = pkmnWithHp("blastoise", 120, 80, 40);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(active).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 20);
            EffectContext ec = effectCtx(game, active, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(active.getDamage()).isEqualTo(20);
            assertThat(active.getCurrentHp()).isEqualTo(100);
        }

        @Test
        void scope_all_heals_active_and_bench() {
            InPlayPokemon active = pkmnWithHp("blastoise", 120, 80, 40);
            InPlayPokemon benched = pkmnWithHp("squirtle", 60, 30, 30);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(active).build();
            b1.getBench().add(benched);
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 20).put("scope", "ALL");
            EffectContext ec = effectCtx(game, active, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(active.getDamage()).isEqualTo(20);
            assertThat(active.getCurrentHp()).isEqualTo(100);
            assertThat(benched.getDamage()).isEqualTo(10);
            assertThat(benched.getCurrentHp()).isEqualTo(50);
            assertThat(game.getPendingEvents()).hasSize(2);
        }

        @Test
        void scope_bench_heals_first_benched() {
            InPlayPokemon active = pkmnWithHp("blastoise", 120, 80, 40);
            InPlayPokemon benched1 = pkmnWithHp("squirtle", 60, 30, 30);
            InPlayPokemon benched2 = pkmnWithHp("wartortle", 80, 50, 30);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(active).build();
            b1.getBench().add(benched1);
            b1.getBench().add(benched2);
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 20).put("scope", "BENCH");
            EffectContext ec = effectCtx(game, active, pkmn("defender"), params);

            strategy.apply(ec);

            // Active should NOT be healed
            assertThat(active.getDamage()).isEqualTo(40);
            // First bench healed
            assertThat(benched1.getDamage()).isEqualTo(10);
            // Second bench NOT healed
            assertThat(benched2.getDamage()).isEqualTo(30);
        }

        @Test
        void scope_bench_empty_bench_does_nothing() {
            InPlayPokemon active = pkmnWithHp("blastoise", 120, 80, 40);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(active).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 20).put("scope", "BENCH");
            EffectContext ec = effectCtx(game, active, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(active.getDamage()).isEqualTo(40);
            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void heal_capped_at_actual_damage() {
            InPlayPokemon active = pkmnWithHp("blastoise", 120, 110, 10);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(active).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 50).put("scope", "ANY");
            EffectContext ec = effectCtx(game, active, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(active.getDamage()).isEqualTo(0);
            assertThat(active.getCurrentHp()).isEqualTo(120);
        }

        @Test
        void no_damage_no_heal_event() {
            InPlayPokemon active = pkmnWithHp("blastoise", 120, 120, 0);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(active).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 50).put("scope", "ANY");
            EffectContext ec = effectCtx(game, active, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void zero_amount_returns_early() {
            InPlayPokemon active = pkmnWithHp("blastoise", 120, 80, 40);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(active).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 0);
            EffectContext ec = effectCtx(game, active, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(active.getDamage()).isEqualTo(40);
            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void null_board_returns_early() {
            InPlayPokemon attacker = pkmn("blastoise");
            ObjectNode params = mapper.createObjectNode().put("amount", 20);
            AttackRequest req = AttackRequest.builder()
                    .context(null)
                    .attackerPlayerId(P1)
                    .attacker(attacker)
                    .attack(AttackDefinition.builder().name("Heal").build())
                    .build();
            EffectContext ec = new EffectContext(req, params, null, randomizer);

            strategy.apply(ec);
            // no crash
        }

        @Test
        void scope_all_with_null_active_only_heals_bench() {
            InPlayPokemon benched = pkmnWithHp("squirtle", 60, 30, 30);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(null).build();
            b1.getBench().add(benched);
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 20).put("scope", "ALL");
            // Use a dummy attacker for the request
            EffectContext ec = effectCtx(game, pkmn("ghost"), pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(benched.getDamage()).isEqualTo(10);
        }

        @Test
        void scope_all_with_null_bench_only_heals_active() {
            InPlayPokemon active = pkmnWithHp("blastoise", 120, 80, 40);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(active).build();
            b1.setBench(null);
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 20).put("scope", "ALL");
            EffectContext ec = effectCtx(game, active, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(active.getDamage()).isEqualTo(20);
            assertThat(game.getPendingEvents()).hasSize(1);
        }

        @Test
        void scope_bench_with_null_bench_does_nothing() {
            InPlayPokemon active = pkmnWithHp("blastoise", 120, 80, 40);
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(active).build();
            b1.setBench(null);
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("amount", 20).put("scope", "BENCH");
            EffectContext ec = effectCtx(game, active, pkmn("defender"), params);

            strategy.apply(ec);

            assertThat(active.getDamage()).isEqualTo(40);
            assertThat(game.getPendingEvents()).isEmpty();
        }
    }

    // =====================================================================
    //  6. DamagePerOwnEnergyStrategy
    // =====================================================================
    @Nested
    class DamagePerOwnEnergyStrategyTests {

        private final DamagePerOwnEnergyStrategy strategy = new DamagePerOwnEnergyStrategy();

        @Test
        void type_returns_correct_effect_type() {
            assertThat(strategy.type()).isEqualTo(EffectType.DAMAGE_PER_OWN_ENERGY);
        }

        @Test
        void any_type_counts_all_energies_plus_mode() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("fire-1", "fire-2", "colorless-1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 10).put("energyType", "ANY");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Fire Spin").damageType(DamageType.PLUS).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(30); // 3 * 10
        }

        @Test
        void specific_type_filter_counts_matching_only() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("fire-1", "fire-2", "colorless-1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 20).put("energyType", "fire");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Fire Spin").damageType(DamageType.PLUS).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(40); // 2 matching * 20
        }

        @Test
        void times_damage_type_sets_bonus_to_count() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("fire-1", "fire-2", "fire-3")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 20).put("energyType", "ANY");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Fire Spin").damageType(DamageType.TIMES).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(3); // count, not 3*20
        }

        @Test
        void null_attacker_returns_early() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(null).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 10).put("energyType", "ANY");
            AttackRequest req = AttackRequest.builder()
                    .context(game)
                    .attackerPlayerId(P1)
                    .attacker(null)
                    .attack(AttackDefinition.builder().name("Test").damageType(DamageType.PLUS).build())
                    .build();
            EffectContext ec = new EffectContext(req, params, null, randomizer);

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(0);
        }

        @Test
        void empty_energies_returns_early() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>());

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 10).put("energyType", "ANY");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Fire Spin").damageType(DamageType.PLUS).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(0);
        }

        @Test
        void null_energies_returns_early() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(null);

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 10).put("energyType", "ANY");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Fire Spin").damageType(DamageType.PLUS).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(0);
        }

        @Test
        void zero_perEnergy_returns_early() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("fire-1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 0).put("energyType", "ANY");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Fire Spin").damageType(DamageType.PLUS).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(0);
        }

        @Test
        void null_attack_definition_treated_as_plus() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("fire-1", "fire-2")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 10).put("energyType", "ANY");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params, null);

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(20); // 2 * 10
        }

        @Test
        void null_damage_type_treated_as_plus() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("fire-1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 15).put("energyType", "ANY");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Test").damageType(null).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(15);
        }

        @Test
        void plus_mode_accumulates_with_existing_bonus_damage() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("fire-1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 10).put("energyType", "ANY");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Test").damageType(DamageType.PLUS).build());
            ec.request().setBonusDamage(50); // pre-existing bonus

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(60); // 50 + 1*10
        }

        @Test
        void specific_type_filter_case_insensitive() {
            InPlayPokemon attacker = pkmn("charizard");
            attacker.setAttachedEnergies(new ArrayList<>(List.of("FIRE-1", "Fire-2", "water-1")));

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 10).put("energyType", "fire");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Test").damageType(DamageType.PLUS).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(20); // 2 fire matches
        }

        @Test
        void null_energy_card_id_skipped_in_filter() {
            InPlayPokemon attacker = pkmn("charizard");
            List<String> energies = new ArrayList<>();
            energies.add("fire-1");
            energies.add(null);
            energies.add("fire-2");
            attacker.setAttachedEnergies(energies);

            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(attacker).build();
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("defender")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("perEnergy", 10).put("energyType", "fire");
            EffectContext ec = effectCtx(game, attacker, pkmn("defender"), params,
                    AttackDefinition.builder().name("Test").damageType(DamageType.PLUS).build());

            strategy.apply(ec);

            assertThat(ec.request().getBonusDamage()).isEqualTo(20); // 2 non-null fire matches
        }
    }
}
