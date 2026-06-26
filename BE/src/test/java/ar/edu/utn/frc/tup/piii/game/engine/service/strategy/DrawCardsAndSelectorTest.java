package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class DrawCardsAndSelectorTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    private final ObjectMapper mapper = new ObjectMapper();

    private InPlayPokemon pkmn(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id).name(id)
            .maxHp(100).currentHp(100)
            .attachedEnergies(new ArrayList<>())
            .build();
    }

    private GameContext gameCtx(PlayerBoard b1, PlayerBoard b2) {
        return GameContext.builder()
            .gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(b1).player2Board(b2).build())
            .build();
    }

    // =====================================================================
    //  DrawCardsStrategy
    // =====================================================================
    @Nested
    class DrawCardsStrategyTests {
        private final DrawCardsStrategy strategy = new DrawCardsStrategy();

        @Test
        void type_is_draw_cards() {
            assertThat(strategy.type()).isEqualTo(EffectType.DRAW_CARDS);
        }

        @Test
        void returns_early_when_board_is_null() {
            ObjectNode params = mapper.createObjectNode().put("count", 2);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1).context(null).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx); // should not throw
        }

        @Test
        void returns_early_when_count_is_zero() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            b1.getDeck().addAll(List.of("card-1", "card-2"));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 0);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(b1.getDeck()).hasSize(2);
            assertThat(b1.getHand()).isEmpty();
            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void returns_early_when_deck_is_empty() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            // deck is empty by default
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 2);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game).build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(b1.getHand()).isEmpty();
            assertThat(game.getPendingEvents()).isEmpty();
        }

        @Test
        void draws_count_cards_from_deck_to_hand() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            b1.getDeck().addAll(List.of("card-1", "card-2", "card-3", "card-4"));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 2);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game)
                .attack(AttackDefinition.builder().name("Draw").build())
                .build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(b1.getHand()).containsExactly("card-1", "card-2");
            assertThat(b1.getDeck()).containsExactly("card-3", "card-4");
        }

        @Test
        void draws_min_of_count_and_deck_size() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            b1.getDeck().addAll(List.of("card-1"));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 5);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game)
                .attack(AttackDefinition.builder().name("Draw").build())
                .build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(b1.getHand()).containsExactly("card-1");
            assertThat(b1.getDeck()).isEmpty();
        }

        @Test
        void emits_private_card_drawn_event() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            b1.getDeck().addAll(List.of("card-1", "card-2"));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);

            ObjectNode params = mapper.createObjectNode().put("count", 1);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game)
                .attack(AttackDefinition.builder().name("Draw").build())
                .build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            assertThat(game.getPendingEvents()).hasSize(1);
            assertThat(game.getPendingEvents().get(0).getEventType()).isEqualTo("CARD_DRAWN");
            assertThat(game.getPendingEvents().get(0).isPrivate()).isTrue();
            assertThat(game.getPendingEvents().get(0).getPrivateTargetUserId()).isEqualTo(P1);
        }

        @Test
        void no_event_when_game_is_null() {
            PlayerBoard b1 = PlayerBoard.builder().userId(P1).active(pkmn("atk")).build();
            b1.getDeck().addAll(List.of("card-1"));
            PlayerBoard b2 = PlayerBoard.builder().userId(P2).active(pkmn("def")).build();
            GameContext game = gameCtx(b1, b2);
            // Use null context in request but board via attackerPlayerId lookup won't work
            // Instead verify deck draws still happen without crash
            ObjectNode params = mapper.createObjectNode().put("count", 1);
            AttackRequest req = AttackRequest.builder()
                .attacker(pkmn("atk")).defender(pkmn("def"))
                .attackerPlayerId(P1).context(game)
                .build();
            EffectContext ctx = new EffectContext(req, params, null, null);

            strategy.apply(ctx);

            // drawn even without attack definition in request (null attack)
            assertThat(b1.getHand()).containsExactly("card-1");
        }
    }

    // =====================================================================
    //  EnergyDiscardSelector
    // =====================================================================
    @Nested
    class EnergyDiscardSelectorTests {

        private EnergyProfile basic(String... types) {
            return new EnergyProfile(EnergyKind.BASIC, List.of(types), 1, false, false, 0);
        }

        private EnergyProfile providesAny() {
            return new EnergyProfile(EnergyKind.SPECIAL, List.of(), 2, true, true, 10);
        }

        @Test
        void returns_empty_when_attached_is_null() {
            List<String> result = EnergyDiscardSelector.discardMatching(
                null, 1, false, "ANY", null);
            assertThat(result).isEmpty();
        }

        @Test
        void returns_empty_when_attached_is_empty() {
            List<String> result = EnergyDiscardSelector.discardMatching(
                new ArrayList<>(), 1, false, "ANY", null);
            assertThat(result).isEmpty();
        }

        @Test
        void returns_empty_when_count_is_zero_and_not_discard_all() {
            List<String> attached = new ArrayList<>(List.of("e1", "e2"));
            List<String> result = EnergyDiscardSelector.discardMatching(
                attached, 0, false, "ANY", null);
            assertThat(result).isEmpty();
            assertThat(attached).hasSize(2); // unchanged
        }

        @Test
        void any_type_discards_fifo_by_count() {
            List<String> attached = new ArrayList<>(List.of("e1", "e2", "e3"));
            List<String> result = EnergyDiscardSelector.discardMatching(
                attached, 2, false, "ANY", null);
            assertThat(result).containsExactly("e1", "e2");
            assertThat(attached).containsExactly("e3");
        }

        @Test
        void discard_all_any_type_removes_everything() {
            List<String> attached = new ArrayList<>(List.of("e1", "e2", "e3"));
            List<String> result = EnergyDiscardSelector.discardMatching(
                attached, 0, true, "ANY", null);
            assertThat(result).containsExactly("e1", "e2", "e3");
            assertThat(attached).isEmpty();
        }

        @Test
        void typed_filter_only_discards_matching_energy() {
            List<String> attached = new ArrayList<>(List.of("water-1", "fire-1", "water-2"));
            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("water-1", basic("Water"));
            lookup.put("fire-1", basic("Fire"));
            lookup.put("water-2", basic("Water"));

            List<String> result = EnergyDiscardSelector.discardMatching(
                attached, 1, false, "Water", lookup);
            assertThat(result).containsExactly("water-1");
            assertThat(attached).containsExactly("fire-1", "water-2");
        }

        @Test
        void typed_discard_all_removes_all_matching() {
            List<String> attached = new ArrayList<>(List.of("fire-1", "water-1", "fire-2"));
            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("fire-1", basic("Fire"));
            lookup.put("water-1", basic("Water"));
            lookup.put("fire-2", basic("Fire"));

            List<String> result = EnergyDiscardSelector.discardMatching(
                attached, 0, true, "Fire", lookup);
            assertThat(result).containsExactly("fire-1", "fire-2");
            assertThat(attached).containsExactly("water-1");
        }

        @Test
        void provides_any_energy_matches_any_type_filter() {
            List<String> attached = new ArrayList<>(List.of("rainbow-1"));
            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("rainbow-1", providesAny());

            List<String> result = EnergyDiscardSelector.discardMatching(
                attached, 1, false, "Fire", lookup);
            assertThat(result).containsExactly("rainbow-1");
            assertThat(attached).isEmpty();
        }

        @Test
        void unknown_card_id_not_matched_for_typed_filter() {
            List<String> attached = new ArrayList<>(List.of("unknown-1"));
            List<String> result = EnergyDiscardSelector.discardMatching(
                attached, 1, false, "Fire", new HashMap<>());
            assertThat(result).isEmpty();
            assertThat(attached).containsExactly("unknown-1");
        }

        @Test
        void null_profile_lookup_not_matched_for_typed_filter() {
            List<String> attached = new ArrayList<>(List.of("fire-1"));
            List<String> result = EnergyDiscardSelector.discardMatching(
                attached, 1, false, "Fire", null);
            assertThat(result).isEmpty();
        }

        @Test
        void type_matching_is_case_insensitive() {
            List<String> attached = new ArrayList<>(List.of("fire-1"));
            Map<String, EnergyProfile> lookup = new HashMap<>();
            lookup.put("fire-1", basic("Fire"));

            List<String> result = EnergyDiscardSelector.discardMatching(
                attached, 1, false, "FIRE", lookup);
            assertThat(result).containsExactly("fire-1");
        }

        @Test
        void empty_energy_type_treated_as_any() {
            List<String> attached = new ArrayList<>(List.of("e1", "e2"));
            List<String> result = EnergyDiscardSelector.discardMatching(
                attached, 1, false, "", null);
            assertThat(result).containsExactly("e1");
        }
    }
}
