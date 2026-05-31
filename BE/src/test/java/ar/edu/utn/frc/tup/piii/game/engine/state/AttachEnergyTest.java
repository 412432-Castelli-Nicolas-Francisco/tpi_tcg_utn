package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.Marker;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class AttachEnergyTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    private GameContext ctx;
    private PlayerBoard pb1;
    private MainPhaseState state;

    @BeforeEach
    void setUp() {
        pb1 = PlayerBoard.builder().userId(P1).deck(new ArrayList<>()).prizesCount(0).build();
        PlayerBoard pb2 = PlayerBoard.builder().userId(P2).deck(new ArrayList<>()).prizesCount(0).build();

        GameBoard board = GameBoard.builder().player1Board(pb1).player2Board(pb2).build();

        ctx = GameContext.builder()
            .gameId(1L).player1Id(P1).player2Id(P2)
            .currentTurnPlayerId(P1).board(board)
            .energyProfileLookup(new HashMap<>())
            .build();

        state = new MainPhaseState(new CardMapper(), new CardHandlerRegistry(List.of()));
        ctx.setCurrentState(state);
    }

    private InPlayPokemon pokemonWithTypes(String cardId, String name, List<String> types) {
        return InPlayPokemon.builder()
            .instanceId(UUID.randomUUID().toString())
            .cardId(cardId).name(name)
            .maxHp(100).currentHp(100).turnsInPlay(1)
            .types(new ArrayList<>(types))
            .attacks(new ArrayList<>())
            .marker(new Marker()).build();
    }

    private InPlayPokemon pokemonWithAttack(String cardId, String name, List<String> types, List<String> attackCost) {
        AttackDefinition attack = AttackDefinition.builder()
            .name("Test Attack").cost(new ArrayList<>(attackCost))
            .convertedEnergyCost(attackCost.size()).build();
        return InPlayPokemon.builder()
            .instanceId(UUID.randomUUID().toString())
            .cardId(cardId).name(name)
            .maxHp(100).currentHp(100).turnsInPlay(1)
            .types(new ArrayList<>(types))
            .attacks(List.of(attack))
            .marker(new Marker()).build();
    }

    private void registerEnergyCard(String cardId, String name, EnergyProfile profile) {
        Card card = Card.builder().id(cardId).name(name).supertype("Energy").build();
        ctx.getCardLookup().put(cardId, card);
        ctx.getEnergyProfileLookup().put(cardId, profile);
        pb1.getHand().add(cardId);
    }

    private GameAction attachAction(String cardId, String targetInstanceId) {
        return new GameAction(ActionType.ATTACH_ENERGY, P1, cardId, targetInstanceId, null, null);
    }

    // -------------------------------------------------------------------------
    // Bug fix: non-Energy card rejected
    // -------------------------------------------------------------------------

    @Test
    void rejects_non_energy_supertype() {
        Card trainer = Card.builder().id("xy1-70").name("Potion").supertype("Trainer")
            .subtypes(List.of("Item")).build();
        ctx.getCardLookup().put("xy1-70", trainer);
        pb1.getHand().add("xy1-70");
        InPlayPokemon active = pokemonWithTypes("p1", "Pikachu", List.of("Lightning"));
        pb1.setActive(active);

        state.handleAction(ctx, attachAction("xy1-70", active.getInstanceId()));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not an Energy card");
    }

    @Test
    void rejects_energy_without_profile() {
        Card energy = Card.builder().id("no-profile").name("Mystery Energy").supertype("Energy").build();
        ctx.getCardLookup().put("no-profile", energy);
        pb1.getHand().add("no-profile");
        InPlayPokemon active = pokemonWithTypes("p1", "Charizard", List.of("Fire"));
        pb1.setActive(active);

        state.handleAction(ctx, attachAction("no-profile", active.getInstanceId()));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("No energy profile");
    }

    // -------------------------------------------------------------------------
    // Attach type compatibility rule
    // -------------------------------------------------------------------------

    @Test
    void fire_energy_attaches_to_fire_pokemon() {
        EnergyProfile fire = new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0);
        registerEnergyCard("xy1-133", "Fire Energy", fire);
        InPlayPokemon active = pokemonWithTypes("p1", "Charizard", List.of("Fire"));
        pb1.setActive(active);

        state.handleAction(ctx, attachAction("xy1-133", active.getInstanceId()));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(active.getAttachedEnergies()).contains("xy1-133");
    }

    @Test
    void fire_energy_rejected_by_water_pokemon_without_fire_attacks() {
        EnergyProfile fire = new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0);
        registerEnergyCard("xy1-133", "Fire Energy", fire);
        InPlayPokemon active = pokemonWithAttack("p1", "Blastoise", List.of("Water"), List.of("Water", "Water"));
        pb1.setActive(active);

        state.handleAction(ctx, attachAction("xy1-133", active.getInstanceId()));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not compatible");
    }

    @Test
    void grass_energy_attaches_to_water_pokemon_if_attack_requires_grass() {
        EnergyProfile grass = new EnergyProfile(EnergyKind.BASIC, List.of("Grass"), 1, false, false, 0);
        registerEnergyCard("grass-e", "Grass Energy", grass);
        // Water pokemon with a Grass-cost attack
        InPlayPokemon active = pokemonWithAttack("p1", "Mixed", List.of("Water"), List.of("Grass", "Colorless"));
        pb1.setActive(active);

        state.handleAction(ctx, attachAction("grass-e", active.getInstanceId()));

        assertThat(ctx.getLastResult().success()).isTrue();
    }

    @Test
    void fire_energy_attaches_to_colorless_pokemon_with_colorless_attack() {
        EnergyProfile fire = new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0);
        registerEnergyCard("xy1-133", "Fire Energy", fire);
        // Colorless-type pokemon with only Colorless attack costs
        InPlayPokemon active = pokemonWithAttack("p1", "Kangaskhan", List.of("Colorless"), List.of("Colorless", "Colorless"));
        pb1.setActive(active);

        state.handleAction(ctx, attachAction("xy1-133", active.getInstanceId()));

        assertThat(ctx.getLastResult().success()).isTrue();
    }

    // -------------------------------------------------------------------------
    // DCE: attachToAny = true
    // -------------------------------------------------------------------------

    @Test
    void dce_attaches_to_any_pokemon() {
        EnergyProfile dce = new EnergyProfile(EnergyKind.SPECIAL, List.of("Colorless"), 2, true, false, 0);
        registerEnergyCard("xy1-130", "Double Colorless Energy", dce);
        InPlayPokemon active = pokemonWithAttack("p1", "Blastoise", List.of("Water"), List.of("Water"));
        pb1.setActive(active);

        state.handleAction(ctx, attachAction("xy1-130", active.getInstanceId()));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(active.getAttachedEnergies()).contains("xy1-130");
    }

    // -------------------------------------------------------------------------
    // Rainbow: attachToAny + onAttachDamage = 10
    // -------------------------------------------------------------------------

    @Test
    void rainbow_attaches_to_any_pokemon_and_deals_10_damage() {
        EnergyProfile rainbow = new EnergyProfile(EnergyKind.SPECIAL, List.of(), 1, true, true, 10);
        registerEnergyCard("xy1-131", "Rainbow Energy", rainbow);
        InPlayPokemon active = pokemonWithAttack("p1", "Blastoise", List.of("Water"), List.of("Water"));
        active.setMaxHp(100);
        active.setCurrentHp(100);
        pb1.setActive(active);

        state.handleAction(ctx, attachAction("xy1-131", active.getInstanceId()));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(active.getAttachedEnergies()).contains("xy1-131");
        assertThat(active.getDamage()).isEqualTo(10);
        assertThat(active.getCurrentHp()).isEqualTo(90);
    }

    @Test
    void rainbow_damage_does_not_reduce_hp_below_zero() {
        EnergyProfile rainbow = new EnergyProfile(EnergyKind.SPECIAL, List.of(), 1, true, true, 10);
        registerEnergyCard("xy1-131", "Rainbow Energy", rainbow);
        InPlayPokemon active = pokemonWithAttack("p1", "Weak", List.of("Water"), List.of("Water"));
        active.setMaxHp(10);
        active.setCurrentHp(5);
        active.setDamage(5);
        pb1.setActive(active);

        state.handleAction(ctx, attachAction("xy1-131", active.getInstanceId()));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(active.getCurrentHp()).isEqualTo(0);
    }

    // -------------------------------------------------------------------------
    // Turn limit: one energy per turn
    // -------------------------------------------------------------------------

    @Test
    void second_attach_in_same_turn_is_rejected() {
        EnergyProfile fire = new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0);
        registerEnergyCard("xy1-133", "Fire Energy", fire);
        InPlayPokemon active = pokemonWithTypes("p1", "Charizard", List.of("Fire"));
        pb1.setActive(active);

        state.handleAction(ctx, attachAction("xy1-133", active.getInstanceId()));
        assertThat(ctx.getLastResult().success()).isTrue();

        // Add second fire energy to hand and try again
        EnergyProfile fire2 = new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0);
        ctx.getCardLookup().put("xy1-133b", Card.builder().id("xy1-133b").name("Fire Energy").supertype("Energy").build());
        ctx.getEnergyProfileLookup().put("xy1-133b", fire2);
        pb1.getHand().add("xy1-133b");

        state.handleAction(ctx, attachAction("xy1-133b", active.getInstanceId()));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Already attached energy");
    }
}
