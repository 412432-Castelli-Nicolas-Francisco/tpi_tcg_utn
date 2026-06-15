package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class ItemPlayabilityEvaluatorTest {

    // ── helpers ──────────────────────────────────────────────────────────────

    private static Card card(String id, String name, String supertype, String... subtypes) {
        Card c = new Card();
        c.setId(id);
        c.setName(name);
        c.setSupertype(supertype);
        c.setSubtypes(subtypes.length > 0 ? List.of(subtypes) : null);
        return c;
    }

    private static Card item(String id, String name) {
        return card(id, name, "Trainer", "Item");
    }

    private static PlayerBoard board(List<String> hand, List<String> deck, List<String> discard) {
        return PlayerBoard.builder()
            .userId(1L)
            .hand(new ArrayList<>(hand))
            .deck(new ArrayList<>(deck))
            .discardPile(new ArrayList<>(discard))
            .bench(new ArrayList<>())
            .build();
    }

    // ── Evosoda ──────────────────────────────────────────────────────────────

    @Test
    void evosoda_unplayable_when_deck_has_no_evolution() {
        Card evosoda = item("evo", "Evosoda");
        Card basicPoke = card("pika", "Pikachu", "Pokémon", "Basic");
        Card energy = card("fire", "Fire Energy", "Energy", "Basic");

        PlayerBoard pb = board(List.of("evo"), List.of("pika", "fire"), List.of());
        Map<String, Card> lookup = Map.of("evo", evosoda, "pika", basicPoke, "fire", energy);

        Set<String> unplayable = ItemPlayabilityEvaluator.unplayableIds(pb, lookup);
        assertThat(unplayable).contains("evo");
    }

    @Test
    void evosoda_playable_when_deck_has_stage1() {
        Card evosoda = item("evo", "Evosoda");
        Card stage1 = card("raichu", "Raichu", "Pokémon", "Stage 1");

        PlayerBoard pb = board(List.of("evo"), List.of("raichu"), List.of());
        Map<String, Card> lookup = Map.of("evo", evosoda, "raichu", stage1);

        assertThat(ItemPlayabilityEvaluator.unplayableIds(pb, lookup)).doesNotContain("evo");
    }

    @Test
    void evosoda_playable_when_deck_has_stage2() {
        Card evosoda = item("evo", "Evosoda");
        Card stage2 = card("blastoise", "Blastoise", "Pokémon", "Stage 2");

        PlayerBoard pb = board(List.of("evo"), List.of("blastoise"), List.of());
        Map<String, Card> lookup = Map.of("evo", evosoda, "blastoise", stage2);

        assertThat(ItemPlayabilityEvaluator.unplayableIds(pb, lookup)).doesNotContain("evo");
    }

    // ── Great Ball ───────────────────────────────────────────────────────────

    @Test
    void greatball_unplayable_when_top7_has_no_pokemon() {
        Card gb = item("gb", "Great Ball");
        Card energy1 = card("e1", "Water Energy", "Energy", "Basic");
        Card energy2 = card("e2", "Fire Energy", "Energy", "Basic");
        Card trainer = card("t1", "Potion", "Trainer", "Item");

        // Deck is 3 cards, all non-Pokémon — top 7 has no Pokémon
        PlayerBoard pb = board(List.of("gb"), List.of("e1", "e2", "t1"), List.of());
        Map<String, Card> lookup = Map.of("gb", gb, "e1", energy1, "e2", energy2, "t1", trainer);

        assertThat(ItemPlayabilityEvaluator.unplayableIds(pb, lookup)).contains("gb");
    }

    @Test
    void greatball_playable_when_top7_has_pokemon() {
        Card gb = item("gb", "Great Ball");
        Card poke = card("squirtle", "Squirtle", "Pokémon", "Basic");
        // Deck: 8 cards, Pokémon is at position 0 (within top 7)
        List<String> deck = new ArrayList<>(List.of("squirtle", "e1", "e2", "e3", "e4", "e5", "e6", "e7"));
        Card energy = card("e1", "Water Energy", "Energy", "Basic");

        PlayerBoard pb = board(List.of("gb"), deck, List.of());
        Map<String, Card> lookup = Map.of("gb", gb, "squirtle", poke,
            "e1", energy, "e2", energy, "e3", energy, "e4", energy, "e5", energy, "e6", energy, "e7", energy);

        assertThat(ItemPlayabilityEvaluator.unplayableIds(pb, lookup)).doesNotContain("gb");
    }

    @Test
    void greatball_unplayable_when_pokemon_only_at_position8() {
        Card gb = item("gb", "Great Ball");
        Card poke = card("squirtle", "Squirtle", "Pokémon", "Basic");
        Card energy = card("e", "Water Energy", "Energy", "Basic");
        // 7 energies then Pokémon at index 7 (outside top-7 window)
        List<String> deck = new ArrayList<>(List.of("e", "e", "e", "e", "e", "e", "e", "squirtle"));

        PlayerBoard pb = board(List.of("gb"), deck, List.of());

        // Need unique keys for lookup — reuse same Card object
        Map<String, Card> lookup = new java.util.HashMap<>();
        lookup.put("gb", gb);
        lookup.put("squirtle", poke);
        for (int i = 0; i < 7; i++) lookup.put("e", energy);

        assertThat(ItemPlayabilityEvaluator.unplayableIds(pb, lookup)).contains("gb");
    }

    // ── Professor's Letter ───────────────────────────────────────────────────

    @Test
    void professorsLetter_unplayable_when_no_basic_energy_in_deck() {
        Card pl = item("pl", "Professor's Letter");
        Card stage1 = card("raichu", "Raichu", "Pokémon", "Stage 1");
        Card special = card("dce", "Double Colorless Energy", "Energy", "Special");

        PlayerBoard pb = board(List.of("pl"), List.of("raichu", "dce"), List.of());
        Map<String, Card> lookup = Map.of("pl", pl, "raichu", stage1, "dce", special);

        assertThat(ItemPlayabilityEvaluator.unplayableIds(pb, lookup)).contains("pl");
    }

    @Test
    void professorsLetter_playable_when_basic_energy_in_deck() {
        Card pl = item("pl", "Professor's Letter");
        Card basicE = card("fire", "Fire Energy", "Energy", "Basic");

        PlayerBoard pb = board(List.of("pl"), List.of("fire"), List.of());
        Map<String, Card> lookup = Map.of("pl", pl, "fire", basicE);

        assertThat(ItemPlayabilityEvaluator.unplayableIds(pb, lookup)).doesNotContain("pl");
    }

    // ── Max Revive ───────────────────────────────────────────────────────────

    @Test
    void maxRevive_unplayable_when_no_pokemon_in_discard() {
        Card mr = item("mr", "Max Revive");
        Card energy = card("fire", "Fire Energy", "Energy", "Basic");

        PlayerBoard pb = board(List.of("mr"), List.of(), List.of("fire"));
        Map<String, Card> lookup = Map.of("mr", mr, "fire", energy);

        assertThat(ItemPlayabilityEvaluator.unplayableIds(pb, lookup)).contains("mr");
    }

    @Test
    void maxRevive_unplayable_when_bench_is_full() {
        Card mr = item("mr", "Max Revive");
        Card poke = card("squirtle", "Squirtle", "Pokémon", "Basic");

        PlayerBoard pb = board(List.of("mr"), List.of(), List.of("squirtle"));
        // Fill bench with 5 slots
        for (int i = 0; i < 5; i++) {
            ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon slot =
                ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon.builder()
                    .instanceId("bench-" + i).cardId("pika").name("Pikachu").build();
            pb.getBench().add(slot);
        }

        Map<String, Card> lookup = Map.of("mr", mr, "squirtle", poke);

        assertThat(ItemPlayabilityEvaluator.unplayableIds(pb, lookup)).contains("mr");
    }

    @Test
    void maxRevive_playable_when_pokemon_in_discard_and_bench_has_room() {
        Card mr = item("mr", "Max Revive");
        Card poke = card("squirtle", "Squirtle", "Pokémon", "Basic");

        PlayerBoard pb = board(List.of("mr"), List.of(), List.of("squirtle"));
        Map<String, Card> lookup = Map.of("mr", mr, "squirtle", poke);

        assertThat(ItemPlayabilityEvaluator.unplayableIds(pb, lookup)).doesNotContain("mr");
    }
}
