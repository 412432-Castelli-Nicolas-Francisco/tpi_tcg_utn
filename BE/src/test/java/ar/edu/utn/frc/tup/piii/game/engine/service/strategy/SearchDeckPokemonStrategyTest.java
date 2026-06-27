package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class SearchDeckPokemonStrategyTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;
    private final ObjectMapper mapper = new ObjectMapper();
    private final SearchDeckPokemonStrategy strategy = new SearchDeckPokemonStrategy();

    @Test
    void type_returns_search_deck_pokemon() {
        assertThat(strategy.type()).isEqualTo(EffectType.SEARCH_DECK_POKEMON);
    }

    @Test
    void apply_returns_early_when_game_is_null() {
        AttackRequest req = AttackRequest.builder()
            .context(null).attackerPlayerId(P1)
            .attacker(pkmn("a")).defender(pkmn("d"))
            .attackerCardId("a")
            .build();
        EffectContext ec = new EffectContext(req, mapper.createObjectNode(), null, null);
        strategy.apply(ec); // should not throw
    }

    @Test
    void apply_emits_noop_when_deck_is_empty_and_shuffles() {
        InPlayPokemon attacker = pkmn("xy1-9");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).deck(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext game = context(p1, p2);

        ObjectNode params = mapper.createObjectNode().put("supertype", "Pokémon");
        EffectContext ec = effectCtx(game, attacker, pkmn("d"), params);
        strategy.apply(ec);

        assertThat(game.drainEvents()).anyMatch(e -> "DECK_SEARCH_NOOP".equals(e.getEventType()));
        assertThat(game.isAwaitingDeckSearchSelection()).isFalse();
    }

    @Test
    void apply_emits_noop_when_no_eligible_cards_and_shuffles() {
        Card fireCard = Card.builder().id("fire-01").supertype("Pokémon").types(List.of("Fire")).build();
        Map<String, Card> lookup = Map.of("fire-01", fireCard);

        InPlayPokemon attacker = pkmn("xy1-9");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .deck(new ArrayList<>(List.of("fire-01"))).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext game = contextWithLookup(p1, p2, lookup);

        // searching for Water but deck only has Fire
        ObjectNode params = mapper.createObjectNode().put("supertype", "Pokémon").put("type", "Water");
        EffectContext ec = effectCtx(game, attacker, pkmn("d"), params);
        strategy.apply(ec);

        assertThat(game.drainEvents()).anyMatch(e -> "DECK_SEARCH_NOOP".equals(e.getEventType()));
        assertThat(game.isAwaitingDeckSearchSelection()).isFalse();
    }

    @Test
    void apply_emits_noop_no_shuffle_when_shuffle_after_false() {
        InPlayPokemon attacker = pkmn("xy1-9");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker).deck(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext game = context(p1, p2);

        ObjectNode params = mapper.createObjectNode().put("supertype", "Pokémon").put("shuffleAfter", false);
        EffectContext ec = effectCtx(game, attacker, pkmn("d"), params);
        strategy.apply(ec);

        assertThat(game.drainEvents()).anyMatch(e -> "DECK_SEARCH_NOOP".equals(e.getEventType()));
    }

    @Test
    void apply_emits_search_requested_when_eligible_cards_found() {
        Card water = Card.builder().id("water-01").supertype("Pokémon").types(List.of("Water")).build();
        Map<String, Card> lookup = Map.of("water-01", water);

        InPlayPokemon attacker = pkmn("xy1-9");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .deck(new ArrayList<>(List.of("water-01"))).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext game = contextWithLookup(p1, p2, lookup);

        ObjectNode params = mapper.createObjectNode().put("supertype", "Pokémon").put("type", "Water");
        EffectContext ec = effectCtx(game, attacker, pkmn("d"), params);
        strategy.apply(ec);

        assertThat(game.isAwaitingDeckSearchSelection()).isTrue();
        assertThat(game.drainEvents()).anyMatch(e -> "DECK_SEARCH_REQUESTED".equals(e.getEventType()));
        assertThat(game.getPendingDeckSearch()).isNotNull();
        assertThat(game.getPendingDeckSearch().getEligibleCardIds()).contains("water-01");
    }

    @Test
    void apply_filters_cards_by_supertype_mismatch() {
        Card trainer = Card.builder().id("trainer-01").supertype("Trainer").types(List.of()).build();
        Map<String, Card> lookup = Map.of("trainer-01", trainer);

        InPlayPokemon attacker = pkmn("xy1-9");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .deck(new ArrayList<>(List.of("trainer-01"))).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext game = contextWithLookup(p1, p2, lookup);

        ObjectNode params = mapper.createObjectNode().put("supertype", "Pokémon");
        EffectContext ec = effectCtx(game, attacker, pkmn("d"), params);
        strategy.apply(ec);

        assertThat(game.drainEvents()).anyMatch(e -> "DECK_SEARCH_NOOP".equals(e.getEventType()));
    }

    @Test
    void apply_skips_card_when_lookup_returns_null() {
        // deck has card id but lookup doesn't have it
        InPlayPokemon attacker = pkmn("xy1-9");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .deck(new ArrayList<>(List.of("unknown-card"))).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext game = contextWithLookup(p1, p2, new HashMap<>());

        ObjectNode params = mapper.createObjectNode().put("supertype", "Pokémon");
        EffectContext ec = effectCtx(game, attacker, pkmn("d"), params);
        strategy.apply(ec);

        assertThat(game.drainEvents()).anyMatch(e -> "DECK_SEARCH_NOOP".equals(e.getEventType()));
    }

    @Test
    void apply_accepts_blank_type_as_any_type() {
        Card poke = Card.builder().id("fire-01").supertype("Pokémon").types(List.of("Fire")).build();
        Map<String, Card> lookup = Map.of("fire-01", poke);

        InPlayPokemon attacker = pkmn("xy1-9");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .deck(new ArrayList<>(List.of("fire-01"))).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext game = contextWithLookup(p1, p2, lookup);

        // type is blank — should match any type
        ObjectNode params = mapper.createObjectNode().put("supertype", "Pokémon").put("type", "  ");
        EffectContext ec = effectCtx(game, attacker, pkmn("d"), params);
        strategy.apply(ec);

        assertThat(game.isAwaitingDeckSearchSelection()).isTrue();
    }

    @Test
    void apply_card_with_null_types_skipped_when_type_required() {
        Card poke = Card.builder().id("poke-01").supertype("Pokémon").types(null).build();
        Map<String, Card> lookup = Map.of("poke-01", poke);

        InPlayPokemon attacker = pkmn("xy1-9");
        PlayerBoard p1 = PlayerBoard.builder().userId(P1).active(attacker)
            .deck(new ArrayList<>(List.of("poke-01"))).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2).active(pkmn("d")).build();
        GameContext game = contextWithLookup(p1, p2, lookup);

        ObjectNode params = mapper.createObjectNode().put("supertype", "Pokémon").put("type", "Water");
        EffectContext ec = effectCtx(game, attacker, pkmn("d"), params);
        strategy.apply(ec);

        assertThat(game.drainEvents()).anyMatch(e -> "DECK_SEARCH_NOOP".equals(e.getEventType()));
    }

    private InPlayPokemon pkmn(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id).name(id)
            .maxHp(100).currentHp(100).attachedEnergies(new ArrayList<>()).build();
    }

    private GameContext context(PlayerBoard p1, PlayerBoard p2) {
        return contextWithLookup(p1, p2, new HashMap<>());
    }

    private GameContext contextWithLookup(PlayerBoard p1, PlayerBoard p2, Map<String, Card> lookup) {
        return GameContext.builder()
            .gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .cardLookup(lookup)
            .build();
    }

    private EffectContext effectCtx(GameContext game, InPlayPokemon attacker, InPlayPokemon defender, ObjectNode params) {
        AttackRequest req = AttackRequest.builder()
            .context(game).attackerPlayerId(P1)
            .attacker(attacker).defender(defender)
            .attackerCardId(attacker.getCardId())
            .attack(AttackDefinition.builder().name("Test").build())
            .build();
        return new EffectContext(req, params, null, null);
    }
}
