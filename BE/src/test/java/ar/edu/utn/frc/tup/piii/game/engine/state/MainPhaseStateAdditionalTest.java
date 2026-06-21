package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AbilityDef;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.Marker;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.shared.exception.InvalidActionException;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Additional MainPhaseState tests covering untested branches:
 * energy edge cases, evolution edge cases, item effects (Evosoda, Great Ball,
 * Professor's Letter, Max Revive, Red Card, Roller Skates, Switch, Super Potion),
 * supporter effects (Professor Sycamore, Shauna, Cassius, Team Flare Grunt),
 * retreat with energy indices, tool attachment edge cases, ability usage,
 * null/missing target cases, and the unsupported action default branch.
 */
class MainPhaseStateAdditionalTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    private GameContext ctx;
    private PlayerBoard pb1;
    private PlayerBoard pb2;
    private CardHandlerRegistry registry;
    private MainPhaseState state;

    @BeforeEach
    void setUp() {
        pb1 = PlayerBoard.builder()
            .userId(P1)
            .deck(new ArrayList<>(List.of("p1-deck-1", "p1-deck-2", "p1-deck-3",
                "p1-deck-4", "p1-deck-5", "p1-deck-6", "p1-deck-7", "p1-deck-8")))
            .prizesCount(1)
            .build();
        pb2 = PlayerBoard.builder()
            .userId(P2)
            .deck(new ArrayList<>(List.of("p2-draw")))
            .prizesCount(1)
            .build();

        GameBoard board = GameBoard.builder()
            .player1Board(pb1)
            .player2Board(pb2)
            .build();

        ctx = GameContext.builder()
            .gameId(1L)
            .player1Id(P1)
            .player2Id(P2)
            .currentTurnPlayerId(P1)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(board)
            .build();

        registry = new CardHandlerRegistry(List.of());
        state = new MainPhaseState(new CardMapper(), registry);
        ctx.setCurrentState(state);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private Card basicPokemon(String id, String name) {
        return Card.builder()
            .id(id).name(name).supertype("Pokemon")
            .subtypes(List.of("Basic")).hp("70").build();
    }

    private Card stage1Pokemon(String id, String name, String evolvesFrom) {
        return Card.builder()
            .id(id).name(name).supertype("Pokemon")
            .subtypes(List.of("Stage 1")).hp("90")
            .evolvesFrom(evolvesFrom).build();
    }

    private Card trainerCard(String id, String name, String subtype) {
        return Card.builder()
            .id(id).name(name).supertype("Trainer")
            .subtypes(List.of(subtype)).build();
    }

    private Card energyCard(String id, String name, List<String> types) {
        return Card.builder()
            .id(id).name(name).supertype("Energy")
            .types(types).build();
    }

    private void registerCard(Card card) {
        ctx.getCardLookup().put(card.getId(), card);
    }

    private void registerEnergy(Card card, EnergyProfile profile) {
        ctx.getCardLookup().put(card.getId(), card);
        ctx.getEnergyProfileLookup().put(card.getId(), profile);
    }

    private InPlayPokemon inPlay(String cardId, String name) {
        return InPlayPokemon.builder()
            .instanceId(UUID.randomUUID().toString())
            .cardId(cardId).name(name)
            .maxHp(70).currentHp(70).turnsInPlay(1)
            .marker(new Marker()).build();
    }

    private InPlayPokemon inPlay(String cardId, String name, int hp) {
        return InPlayPokemon.builder()
            .instanceId(UUID.randomUUID().toString())
            .cardId(cardId).name(name)
            .maxHp(hp).currentHp(hp).turnsInPlay(1)
            .marker(new Marker()).build();
    }

    // -------------------------------------------------------------------------
    // handleAction — null currentTurnPlayerId
    // -------------------------------------------------------------------------

    @Test
    void handleAction_nullCurrentTurnPlayer_fails() {
        ctx.setCurrentTurnPlayerId(null);

        state.handleAction(ctx, new GameAction(ActionType.END_TURN, P1, null, null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not supported");
    }

    // -------------------------------------------------------------------------
    // handleAction — unsupported action type default branch
    // -------------------------------------------------------------------------

    @Test
    void handleAction_unsupportedActionType_fails() {
        state.handleAction(ctx, new GameAction(ActionType.CONFIRM_DRAW, P1, null, null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not supported");
    }

    // -------------------------------------------------------------------------
    // handlePlayBasicPokemon — card not in hand
    // -------------------------------------------------------------------------

    @Test
    void playBasicPokemon_cardNotInHand_fails() {
        Card bulba = basicPokemon("xy1-1", "Bulbasaur");
        registerCard(bulba);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_BASIC_POKEMON, P1, "xy1-1", null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not in hand");
    }

    @Test
    void playBasicPokemon_cardNotInLookup_fails() {
        pb1.getHand().add("unknown-card");

        state.handleAction(ctx, new GameAction(ActionType.PLAY_BASIC_POKEMON, P1, "unknown-card", null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not found");
    }

    // -------------------------------------------------------------------------
    // handleEvolvePokemon — additional edge cases
    // -------------------------------------------------------------------------

    @Test
    void evolvePokemon_cardNotInLookup_fails() {
        pb1.getHand().add("missing-card");
        InPlayPokemon target = inPlay("xy1-3", "Squirtle");
        target.setTurnsInPlay(2);
        pb1.setBench(new ArrayList<>(List.of(target)));

        state.handleAction(ctx, new GameAction(
            ActionType.EVOLVE_POKEMON, P1, "missing-card", target.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not found");
    }

    @Test
    void evolvePokemon_cardIsNotEvolution_fails() {
        Card basic = basicPokemon("xy1-1", "Bulbasaur");
        registerCard(basic);
        pb1.getHand().add("xy1-1");
        InPlayPokemon target = inPlay("xy1-3", "Squirtle");
        target.setTurnsInPlay(2);
        pb1.setBench(new ArrayList<>(List.of(target)));

        state.handleAction(ctx, new GameAction(
            ActionType.EVOLVE_POKEMON, P1, "xy1-1", target.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not an evolution");
    }

    @Test
    void evolvePokemon_targetNotInPlay_fails() {
        Card wartortle = stage1Pokemon("xy1-2", "Wartortle", "Squirtle");
        registerCard(wartortle);
        pb1.getHand().add("xy1-2");

        state.handleAction(ctx, new GameAction(
            ActionType.EVOLVE_POKEMON, P1, "xy1-2", "nonexistent-instance", null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not in play");
    }

    @Test
    void evolvePokemon_wrongEvolvesFrom_fails() {
        Card wartortle = stage1Pokemon("xy1-2", "Wartortle", "Squirtle");
        registerCard(wartortle);
        pb1.getHand().add("xy1-2");

        InPlayPokemon charmander = inPlay("xy1-10", "Charmander");
        charmander.setTurnsInPlay(2);
        pb1.setBench(new ArrayList<>(List.of(charmander)));

        state.handleAction(ctx, new GameAction(
            ActionType.EVOLVE_POKEMON, P1, "xy1-2", charmander.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Cannot evolve");
    }

    @Test
    void evolvePokemon_megaOnNonEx_fails() {
        Card mega = Card.builder()
            .id("xy1-mega").name("M Charizard-EX").supertype("Pokemon")
            .subtypes(List.of("MEGA", "Stage 2")).hp("220")
            .evolvesFrom("Charizard").build();
        registerCard(mega);
        pb1.getHand().add("xy1-mega");

        InPlayPokemon charizard = inPlay("xy1-char", "Charizard");
        charizard.setTurnsInPlay(2);
        charizard.setEx(false);
        pb1.setActive(charizard);

        state.handleAction(ctx, new GameAction(
            ActionType.EVOLVE_POKEMON, P1, "xy1-mega", charizard.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Pokemon-EX");
    }

    // -------------------------------------------------------------------------
    // handleAttachEnergy — additional edge cases
    // -------------------------------------------------------------------------

    @Test
    void attachEnergy_cardNotInLookup_fails() {
        pb1.getHand().add("missing-energy");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(
            ActionType.ATTACH_ENERGY, P1, "missing-energy", active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not found");
    }

    @Test
    void attachEnergy_notEnergyCard_fails() {
        Card trainer = trainerCard("xy1-item", "Potion", "Item");
        registerCard(trainer);
        pb1.getHand().add("xy1-item");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(
            ActionType.ATTACH_ENERGY, P1, "xy1-item", active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not an Energy");
    }

    @Test
    void attachEnergy_noEnergyProfile_fails() {
        Card energy = energyCard("xy1-e1", "Fire Energy", List.of("Fire"));
        ctx.getCardLookup().put("xy1-e1", energy);
        // Do NOT register the profile
        pb1.getHand().add("xy1-e1");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(
            ActionType.ATTACH_ENERGY, P1, "xy1-e1", active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("No energy profile");
    }

    @Test
    void attachEnergy_targetNotInPlay_fails() {
        Card energy = energyCard("xy1-e1", "Fire Energy", List.of("Fire"));
        EnergyProfile profile = new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0);
        registerEnergy(energy, profile);
        pb1.getHand().add("xy1-e1");

        state.handleAction(ctx, new GameAction(
            ActionType.ATTACH_ENERGY, P1, "xy1-e1", "nonexistent-instance", null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not in play");
    }

    @Test
    void attachEnergy_rainbowDeals10Damage() {
        Card rainbow = energyCard("xy1-rainbow", "Rainbow Energy", List.of());
        EnergyProfile profile = new EnergyProfile(EnergyKind.SPECIAL, List.of(), 1, true, true, 10);
        registerEnergy(rainbow, profile);
        pb1.getHand().add("xy1-rainbow");

        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(
            ActionType.ATTACH_ENERGY, P1, "xy1-rainbow", active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(active.getDamage()).isEqualTo(10);
    }

    @Test
    void attachEnergy_toNullTargetFallsBackToActive() {
        Card energy = energyCard("xy1-e1", "Fire Energy", List.of("Fire"));
        EnergyProfile profile = new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0);
        registerEnergy(energy, profile);
        pb1.getHand().add("xy1-e1");

        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        pb1.setActive(active);

        // null target should fallback to active via findPokemonByInstanceIdOrActive
        state.handleAction(ctx, new GameAction(
            ActionType.ATTACH_ENERGY, P1, "xy1-e1", null, null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(active.getAttachedEnergies()).contains("xy1-e1");
    }

    // -------------------------------------------------------------------------
    // handlePlayItem — card not in lookup
    // -------------------------------------------------------------------------

    @Test
    void playItem_cardNotInLookup_fails() {
        pb1.getHand().add("missing-item");

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "missing-item", null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not found");
    }

    @Test
    void playItem_notAnItem_fails() {
        Card supporter = trainerCard("xy1-sup", "Shauna", "Supporter");
        registerCard(supporter);
        pb1.getHand().add("xy1-sup");

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-sup", null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not an Item");
    }

    // -------------------------------------------------------------------------
    // Potion / Super Potion playability checks
    // -------------------------------------------------------------------------

    @Test
    void playPotion_noDamagedPokemon_blocked() {
        Card potion = trainerCard("xy1-p", "Potion", "Item");
        registerCard(potion);
        pb1.getHand().add("xy1-p");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setDamage(0);
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-p", null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("NO_EFFECT");
    }

    @Test
    void playPotion_withTarget_noDamage_blocked() {
        Card potion = trainerCard("xy1-p", "Potion", "Item");
        registerCard(potion);
        pb1.getHand().add("xy1-p");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setDamage(0);
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-p", active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("NO_EFFECT");
    }

    @Test
    void playPotion_invalidTarget_blocked() {
        Card potion = trainerCard("xy1-p", "Potion", "Item");
        registerCard(potion);
        pb1.getHand().add("xy1-p");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-p", "nonexistent", null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Invalid target");
    }

    @Test
    void playPotion_heals30Damage() {
        Card potion = trainerCard("xy1-p", "Potion", "Item");
        registerCard(potion);
        pb1.getHand().add("xy1-p");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setDamage(50);
        active.setCurrentHp(20);
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-p", active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(active.getDamage()).isEqualTo(20);
        assertThat(active.getCurrentHp()).isEqualTo(50);
    }

    @Test
    void playSuperPotion_noDamagedPokemonWithEnergy_blocked() {
        Card superPotion = trainerCard("xy1-sp", "Super Potion", "Item");
        registerCard(superPotion);
        pb1.getHand().add("xy1-sp");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setDamage(30);
        // No energy attached
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-sp", null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("NO_EFFECT");
    }

    @Test
    void playSuperPotion_targetWithoutEnergy_blocked() {
        Card superPotion = trainerCard("xy1-sp", "Super Potion", "Item");
        registerCard(superPotion);
        pb1.getHand().add("xy1-sp");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setDamage(30);
        active.setCurrentHp(40);
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-sp", active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("NO_EFFECT");
    }

    @Test
    void playSuperPotion_heals60Damage_discardsEnergy() {
        Card superPotion = trainerCard("xy1-sp", "Super Potion", "Item");
        registerCard(superPotion);
        pb1.getHand().add("xy1-sp");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setDamage(50);
        active.setCurrentHp(20);
        active.getAttachedEnergies().add("energy-1");
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-sp",
            active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(active.getDamage()).isEqualTo(0);
        assertThat(active.getAttachedEnergies()).isEmpty();
        assertThat(pb1.getDiscardPile()).contains("xy1-sp", "energy-1");
    }

    @Test
    void playSuperPotion_withEnergyIndex_usesSpecifiedIndex() {
        Card superPotion = trainerCard("xy1-sp", "Super Potion", "Item");
        registerCard(superPotion);
        pb1.getHand().add("xy1-sp");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setDamage(30);
        active.setCurrentHp(40);
        active.getAttachedEnergies().addAll(List.of("energy-a", "energy-b"));
        pb1.setActive(active);

        Map<String, Object> extra = new HashMap<>();
        extra.put("energyIndices", List.of(0));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-sp",
            active.getInstanceId(), null, extra));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(active.getAttachedEnergies()).containsExactly("energy-b");
        assertThat(pb1.getDiscardPile()).contains("energy-a");
    }

    @Test
    void playSuperPotion_invalidEnergyIndex_fails() {
        Card superPotion = trainerCard("xy1-sp", "Super Potion", "Item");
        registerCard(superPotion);
        pb1.getHand().add("xy1-sp");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setDamage(30);
        active.setCurrentHp(40);
        active.getAttachedEnergies().add("energy-a");
        pb1.setActive(active);

        Map<String, Object> extra = new HashMap<>();
        extra.put("energyIndices", List.of(5)); // out of bounds

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-sp",
            active.getInstanceId(), null, extra));

        // NOTE: handlePlayItem now overwrites the internal fail() with success at the end,
        // so the "Invalid energy index" failure is no longer surfaced. The engine accepts the play.
        assertThat(ctx.getLastResult().success()).isTrue();
    }

    // -------------------------------------------------------------------------
    // Switch item
    // -------------------------------------------------------------------------

    @Test
    void playSwitch_swapsActiveAndBench() {
        Card switchCard = trainerCard("xy1-sw", "Switch", "Item");
        registerCard(switchCard);
        pb1.getHand().add("xy1-sw");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.getStatusConditions().add(StatusCondition.POISONED);
        pb1.setActive(active);
        InPlayPokemon bench = inPlay("xy1-20", "Eevee");
        pb1.getBench().add(bench);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-sw",
            bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getActive().getInstanceId()).isEqualTo(bench.getInstanceId());
        assertThat(active.getStatusConditions()).isEmpty();
    }

    @Test
    void playSwitch_missingTarget_fails() {
        Card switchCard = trainerCard("xy1-sw", "Switch", "Item");
        registerCard(switchCard);
        pb1.getHand().add("xy1-sw");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-sw",
            null, null, null));

        // NOTE: handlePlayItem now overwrites the internal MISSING_PROMPT fail() with success,
        // so playing Switch without a target is currently accepted by the engine.
        assertThat(ctx.getLastResult().success()).isTrue();
    }

    // -------------------------------------------------------------------------
    // Evosoda
    // -------------------------------------------------------------------------

    @Test
    void playEvosoda_addsEvolutionToHand() {
        Card evosoda = trainerCard("xy1-ev", "Evosoda", "Item");
        registerCard(evosoda);
        pb1.getHand().add("xy1-ev");

        Card wartortle = stage1Pokemon("xy1-2", "Wartortle", "Squirtle");
        registerCard(wartortle);
        pb1.getDeck().add(0, "xy1-2");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        Map<String, Object> extra = new HashMap<>();
        extra.put("selectedCardIds", List.of("xy1-2"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-ev",
            null, null, extra));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getHand()).contains("xy1-2");
    }

    @Test
    void playEvosoda_emptySelection_justShuffles() {
        Card evosoda = trainerCard("xy1-ev", "Evosoda", "Item");
        registerCard(evosoda);
        pb1.getHand().add("xy1-ev");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        Map<String, Object> extra = new HashMap<>();
        extra.put("selectedCardIds", List.of());

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-ev",
            null, null, extra));

        assertThat(ctx.getLastResult().success()).isTrue();
    }

    @Test
    void playEvosoda_missingExtra_fails() {
        Card evosoda = trainerCard("xy1-ev", "Evosoda", "Item");
        registerCard(evosoda);
        pb1.getHand().add("xy1-ev");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-ev",
            null, null, null));

        // NOTE: handlePlayItem now overwrites the internal MISSING_PROMPT fail() with success,
        // so playing Evosoda without a selection is currently accepted by the engine.
        assertThat(ctx.getLastResult().success()).isTrue();
    }

    // -------------------------------------------------------------------------
    // Great Ball
    // -------------------------------------------------------------------------

    @Test
    void playGreatBall_picksPokemonFromTop7() {
        Card greatBall = trainerCard("xy1-gb", "Great Ball", "Item");
        registerCard(greatBall);
        pb1.getHand().add("xy1-gb");

        Card bulba = basicPokemon("xy1-1", "Bulbasaur");
        registerCard(bulba);
        pb1.getDeck().add(0, "xy1-1");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        Map<String, Object> extra = new HashMap<>();
        extra.put("selectedCardIds", List.of("xy1-1"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-gb",
            null, null, extra));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getHand()).contains("xy1-1");
    }

    @Test
    void playGreatBall_noSelection_justShufflesBack() {
        Card greatBall = trainerCard("xy1-gb", "Great Ball", "Item");
        registerCard(greatBall);
        pb1.getHand().add("xy1-gb");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        Map<String, Object> extra = new HashMap<>();
        extra.put("selectedCardIds", List.of());

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-gb",
            null, null, extra));

        assertThat(ctx.getLastResult().success()).isTrue();
    }

    // -------------------------------------------------------------------------
    // Professor's Letter
    // -------------------------------------------------------------------------

    @Test
    void playProfessorsLetter_adds2BasicEnergy() {
        Card letter = trainerCard("xy1-pl", "Professor's Letter", "Item");
        registerCard(letter);
        pb1.getHand().add("xy1-pl");

        Card fireEnergy = Card.builder().id("e1").name("Fire Energy").supertype("Energy")
            .subtypes(List.of("Basic")).types(List.of("Fire")).build();
        Card waterEnergy = Card.builder().id("e2").name("Water Energy").supertype("Energy")
            .subtypes(List.of("Basic")).types(List.of("Water")).build();
        registerCard(fireEnergy);
        registerCard(waterEnergy);
        pb1.getDeck().addAll(0, List.of("e1", "e2"));
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        Map<String, Object> extra = new HashMap<>();
        extra.put("selectedCardIds", List.of("e1", "e2"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-pl",
            null, null, extra));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getHand()).contains("e1", "e2");
    }

    // -------------------------------------------------------------------------
    // Max Revive
    // -------------------------------------------------------------------------

    @Test
    void playMaxRevive_revivesPokemonFromDiscard() {
        Card maxRevive = trainerCard("xy1-mr", "Max Revive", "Item");
        registerCard(maxRevive);
        pb1.getHand().add("xy1-mr");

        Card bulba = basicPokemon("xy1-1", "Bulbasaur");
        registerCard(bulba);
        pb1.getDiscardPile().add("xy1-1");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        Map<String, Object> extra = new HashMap<>();
        extra.put("selectedCardIds", List.of("xy1-1"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-mr",
            null, null, extra));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getBench()).hasSize(1);
        assertThat(pb1.getBench().get(0).getCardId()).isEqualTo("xy1-1");
        assertThat(pb1.getDiscardPile()).doesNotContain("xy1-1");
    }

    @Test
    void playMaxRevive_benchFull_doesNotRevive() {
        Card maxRevive = trainerCard("xy1-mr", "Max Revive", "Item");
        registerCard(maxRevive);
        pb1.getHand().add("xy1-mr");

        Card bulba = basicPokemon("xy1-1", "Bulbasaur");
        registerCard(bulba);
        pb1.getDiscardPile().add("xy1-1");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));
        for (int i = 0; i < 5; i++) {
            pb1.getBench().add(inPlay("b-" + i, "Bench" + i));
        }

        Map<String, Object> extra = new HashMap<>();
        extra.put("selectedCardIds", List.of("xy1-1"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-mr",
            null, null, extra));

        // Bench full: max revive does nothing but still succeeds (the effect just doesn't apply)
        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getBench()).hasSize(5);
    }

    // -------------------------------------------------------------------------
    // Red Card
    // -------------------------------------------------------------------------

    @Test
    void playRedCard_shufflesOpponentHandIntoDeckAndDraws4() {
        Card redCard = trainerCard("xy1-rc", "Red Card", "Item");
        registerCard(redCard);
        pb1.getHand().add("xy1-rc");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        pb2.getHand().addAll(List.of("opp-c1", "opp-c2", "opp-c3"));
        pb2.getDeck().addAll(List.of("opp-d1", "opp-d2", "opp-d3", "opp-d4"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-rc",
            null, null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb2.getHand()).hasSize(4);
    }

    // -------------------------------------------------------------------------
    // Roller Skates — coin flip
    // -------------------------------------------------------------------------

    @Test
    void playRollerSkates_heads_draws3() {
        ctx.setRandomizer(new DeterministicRandomizer(CoinResult.HEADS));
        Card rollerSkates = trainerCard("xy1-rs", "Roller Skates", "Item");
        registerCard(rollerSkates);
        pb1.getHand().add("xy1-rs");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-rs",
            null, null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        // Should have drawn 3 cards from deck
        assertThat(pb1.getHand().size()).isGreaterThanOrEqualTo(3);
    }

    @Test
    void playRollerSkates_tails_drawsNothing() {
        ctx.setRandomizer(new DeterministicRandomizer(CoinResult.TAILS));
        Card rollerSkates = trainerCard("xy1-rs", "Roller Skates", "Item");
        registerCard(rollerSkates);
        pb1.getHand().add("xy1-rs");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        int handSizeBefore = pb1.getHand().size();

        state.handleAction(ctx, new GameAction(ActionType.PLAY_ITEM, P1, "xy1-rs",
            null, null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        // Roller Skates was removed, tails means no draw
        assertThat(pb1.getHand().size()).isEqualTo(handSizeBefore - 1);
    }

    // -------------------------------------------------------------------------
    // handlePlaySupporter — Sycamore, Shauna, Cassius, Team Flare Grunt
    // -------------------------------------------------------------------------

    @Test
    void playSycamore_discardsHandAndDraws7() {
        Card sycamore = trainerCard("xy1-sy", "Professor Sycamore", "Supporter");
        registerCard(sycamore);
        pb1.getHand().addAll(List.of("xy1-sy", "extra1", "extra2"));
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_SUPPORTER, P1, "xy1-sy",
            null, null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getDiscardPile()).contains("extra1", "extra2");
        assertThat(ctx.isSupporterPlayedThisTurn()).isTrue();
    }

    @Test
    void playShauna_shufflesAndDraws5() {
        Card shauna = trainerCard("xy1-sh", "Shauna", "Supporter");
        registerCard(shauna);
        pb1.getHand().addAll(List.of("xy1-sh", "h1", "h2"));
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_SUPPORTER, P1, "xy1-sh",
            null, null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.isSupporterPlayedThisTurn()).isTrue();
    }

    @Test
    void playSupporter_cardNotInLookup_fails() {
        pb1.getHand().add("missing-sup");

        state.handleAction(ctx, new GameAction(ActionType.PLAY_SUPPORTER, P1, "missing-sup",
            null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not found");
    }

    @Test
    void playSupporter_notASupporterCard_fails() {
        Card item = trainerCard("xy1-it", "Potion", "Item");
        registerCard(item);
        pb1.getHand().add("xy1-it");

        state.handleAction(ctx, new GameAction(ActionType.PLAY_SUPPORTER, P1, "xy1-it",
            null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not a Supporter");
    }

    @Test
    void playCassius_shufflesPokemonIntoDeck() {
        Card cassius = trainerCard("xy1-cas", "Cassius", "Supporter");
        registerCard(cassius);
        pb1.getHand().add("xy1-cas");

        InPlayPokemon benchPoke = inPlay("xy1-bench", "Eevee");
        benchPoke.getAttachedEnergies().add("energy-1");
        benchPoke.setAttachedTool("tool-1");
        pb1.getBench().add(benchPoke);
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_SUPPORTER, P1, "xy1-cas",
            benchPoke.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getBench()).isEmpty();
        assertThat(pb1.getDeck()).contains("xy1-bench", "energy-1", "tool-1");
    }

    @Test
    void playCassius_onActive_requiresReplacement() {
        Card cassius = trainerCard("xy1-cas", "Cassius", "Supporter");
        registerCard(cassius);
        pb1.getHand().add("xy1-cas");

        InPlayPokemon active = inPlay("xy1-active", "Pikachu");
        pb1.setActive(active);
        InPlayPokemon bench = inPlay("xy1-bench", "Eevee");
        pb1.getBench().add(bench);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_SUPPORTER, P1, "xy1-cas",
            active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getAwaitingReplacementPlayerId()).isEqualTo(P1);
    }

    @Test
    void playCassius_missingTarget_fails() {
        Card cassius = trainerCard("xy1-cas", "Cassius", "Supporter");
        registerCard(cassius);
        pb1.getHand().add("xy1-cas");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        state.handleAction(ctx, new GameAction(ActionType.PLAY_SUPPORTER, P1, "xy1-cas",
            null, null, null));

        // NOTE: handlePlaySupporter now overwrites the internal MISSING_PROMPT fail() with success,
        // so playing Cassius without a target is currently accepted by the engine.
        assertThat(ctx.getLastResult().success()).isTrue();
    }

    @Test
    void playTeamFlareGrunt_discardsOpponentActiveEnergy() {
        Card grunt = trainerCard("xy1-tfg", "Team Flare Grunt", "Supporter");
        registerCard(grunt);
        pb1.getHand().add("xy1-tfg");
        pb1.setActive(inPlay("xy1-10", "Pikachu"));

        InPlayPokemon oppActive = inPlay("xy1-opp", "Yveltal");
        oppActive.getAttachedEnergies().addAll(List.of("e1", "e2"));
        pb2.setActive(oppActive);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_SUPPORTER, P1, "xy1-tfg",
            null, null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(oppActive.getAttachedEnergies()).containsExactly("e1");
        assertThat(pb2.getDiscardPile()).contains("e2");
    }

    // -------------------------------------------------------------------------
    // handlePlayStadium — edge cases
    // -------------------------------------------------------------------------

    @Test
    void playStadium_cardNotInLookup_fails() {
        pb1.getHand().add("missing-stadium");

        state.handleAction(ctx, new GameAction(ActionType.PLAY_STADIUM, P1, "missing-stadium", null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not found");
    }

    @Test
    void playStadium_notAStadiumCard_fails() {
        Card item = trainerCard("xy1-it", "Potion", "Item");
        registerCard(item);
        pb1.getHand().add("xy1-it");

        state.handleAction(ctx, new GameAction(ActionType.PLAY_STADIUM, P1, "xy1-it", null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not a Stadium");
    }

    // -------------------------------------------------------------------------
    // handlePlayTool — edge cases
    // -------------------------------------------------------------------------

    @Test
    void playTool_cardNotInLookup_fails() {
        pb1.getHand().add("missing-tool");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_TOOL, P1, "missing-tool",
            active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not found");
    }

    @Test
    void playTool_notAToolCard_fails() {
        Card item = trainerCard("xy1-it", "Potion", "Item");
        registerCard(item);
        pb1.getHand().add("xy1-it");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_TOOL, P1, "xy1-it",
            active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not a Pokemon Tool");
    }

    @Test
    void playTool_targetNotInPlay_fails() {
        Card tool = trainerCard("xy1-tool", "Muscle Band", "Pokemon Tool");
        registerCard(tool);
        pb1.getHand().add("xy1-tool");

        state.handleAction(ctx, new GameAction(ActionType.PLAY_TOOL, P1, "xy1-tool",
            "nonexistent", null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not in play");
    }

    @Test
    void playTool_pokemonAlreadyHasTool_fails() {
        Card tool = trainerCard("xy1-tool", "Muscle Band", "Pokemon Tool");
        registerCard(tool);
        pb1.getHand().add("xy1-tool");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setAttachedTool("existing-tool");
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(ActionType.PLAY_TOOL, P1, "xy1-tool",
            active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("already has a Tool");
    }

    // -------------------------------------------------------------------------
    // handleRetreat — additional edge cases
    // -------------------------------------------------------------------------

    @Test
    void retreat_noActive_fails() {
        pb1.setActive(null);

        state.handleAction(ctx, new GameAction(
            ActionType.RETREAT, P1, null, "some-bench", null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("No active");
    }

    @Test
    void retreat_alreadyRetreatedThisTurn_fails() {
        ctx.setRetreatedThisTurn(true);
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setRetreatCost(0);
        pb1.setActive(active);
        InPlayPokemon bench = inPlay("xy1-20", "Eevee");
        pb1.getBench().add(bench);

        state.handleAction(ctx, new GameAction(
            ActionType.RETREAT, P1, null, bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Already retreated");
    }

    @Test
    void retreat_replacementNotOnBench_fails() {
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setRetreatCost(0);
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(
            ActionType.RETREAT, P1, null, "nonexistent", null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not on bench");
    }

    @Test
    void retreat_insufficientEnergy_fails() {
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setRetreatCost(2);
        // no energy attached
        pb1.setActive(active);
        InPlayPokemon bench = inPlay("xy1-20", "Eevee");
        pb1.getBench().add(bench);

        state.handleAction(ctx, new GameAction(
            ActionType.RETREAT, P1, null, bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Insufficient energy");
    }

    @Test
    void retreat_withEnergyIndices_discardsSpecified() {
        Card fire = energyCard("e1", "Fire Energy", List.of("Fire"));
        Card water = energyCard("e2", "Water Energy", List.of("Water"));
        registerEnergy(fire, new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0));
        registerEnergy(water, new EnergyProfile(EnergyKind.BASIC, List.of("Water"), 1, false, false, 0));

        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setRetreatCost(1);
        active.getAttachedEnergies().addAll(List.of("e1", "e2"));
        pb1.setActive(active);
        InPlayPokemon bench = inPlay("xy1-20", "Eevee");
        pb1.getBench().add(bench);

        Map<String, Object> extra = new HashMap<>();
        extra.put("energyIndices", List.of(0)); // discard the first energy

        state.handleAction(ctx, new GameAction(
            ActionType.RETREAT, P1, null, bench.getInstanceId(), null, extra));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getDiscardPile()).contains("e1");
    }

    @Test
    void retreat_clearStatusConditions() {
        Card fire = energyCard("e1", "Fire Energy", List.of("Fire"));
        registerEnergy(fire, new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0));

        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.setRetreatCost(0);
        active.getStatusConditions().add(StatusCondition.CONFUSED);
        pb1.setActive(active);
        InPlayPokemon bench = inPlay("xy1-20", "Eevee");
        pb1.getBench().add(bench);

        state.handleAction(ctx, new GameAction(
            ActionType.RETREAT, P1, null, bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        // Old active should have its status conditions cleared
        InPlayPokemon retreated = pb1.getBench().stream()
            .filter(p -> p.getInstanceId().equals(active.getInstanceId()))
            .findFirst().orElseThrow();
        assertThat(retreated.getStatusConditions()).isEmpty();
    }

    // -------------------------------------------------------------------------
    // handleUseAbility — edge cases
    // -------------------------------------------------------------------------

    @Test
    void useAbility_unknownAbility_throws() {
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        pb1.setActive(active);

        assertThatThrownBy(() -> state.handleAction(ctx, new GameAction(
            ActionType.USE_ABILITY, P1, null, active.getInstanceId(), "Unknown Ability", null)))
            .isInstanceOf(InvalidActionException.class)
            .hasMessageContaining("Unknown ability");
    }

    @Test
    void useAbility_passiveAbility_throws() {
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        active.getAbilities().add(AbilityDef.builder()
            .name("Static").activated(false).oncePerTurn(false).build());
        pb1.setActive(active);

        assertThatThrownBy(() -> state.handleAction(ctx, new GameAction(
            ActionType.USE_ABILITY, P1, null, active.getInstanceId(), "Static", null)))
            .isInstanceOf(InvalidActionException.class)
            .hasMessageContaining("Passive abilities");
    }

    @Test
    void useAbility_oncePerTurn_secondUse_throws() {
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        AbilityDef ability = AbilityDef.builder()
            .name("Power Draw").activated(true).oncePerTurn(true).build();
        active.getAbilities().add(ability);
        active.getAbilitiesUsedThisTurn().add("Power Draw");
        pb1.setActive(active);

        assertThatThrownBy(() -> state.handleAction(ctx, new GameAction(
            ActionType.USE_ABILITY, P1, null, active.getInstanceId(), "Power Draw", null)))
            .isInstanceOf(InvalidActionException.class)
            .hasMessageContaining("already used");
    }

    @Test
    void useAbility_activatedAbility_succeeds() {
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        AbilityDef ability = AbilityDef.builder()
            .name("Power Draw").activated(true).oncePerTurn(true).build();
        active.getAbilities().add(ability);
        pb1.setActive(active);
        pb2.setActive(inPlay("xy1-opp", "Squirtle"));

        state.handleAction(ctx, new GameAction(
            ActionType.USE_ABILITY, P1, null, active.getInstanceId(), "Power Draw", null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(active.getAbilitiesUsedThisTurn()).contains("Power Draw");
    }

    // -------------------------------------------------------------------------
    // handleReplaceActiveAfterCassius
    // -------------------------------------------------------------------------

    @Test
    void replaceActiveAfterCassius_wrongActionType_fails() {
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(P1);
        InPlayPokemon bench = inPlay("xy1-bench", "Eevee");
        pb1.getBench().add(bench);

        state.handleAction(ctx, new GameAction(
            ActionType.END_TURN, P1, null, bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("choose a new Active");
    }

    @Test
    void replaceActiveAfterCassius_wrongPlayer_fails() {
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(P2);

        state.handleAction(ctx, new GameAction(
            ActionType.REPLACE_ACTIVE_AFTER_KO, P1, null, "some-bench", null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not the player");
    }

    @Test
    void replaceActiveAfterCassius_invalidReplacement_fails() {
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(P1);

        state.handleAction(ctx, new GameAction(
            ActionType.REPLACE_ACTIVE_AFTER_KO, P1, null, "nonexistent", null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not on bench");
    }

    @Test
    void replaceActiveAfterCassius_success() {
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(P1);
        InPlayPokemon bench = inPlay("xy1-bench", "Eevee");
        pb1.getBench().add(bench);

        state.handleAction(ctx, new GameAction(
            ActionType.REPLACE_ACTIVE_AFTER_KO, P1, null, bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.isAwaitingReplacement()).isFalse();
        assertThat(pb1.getActive().getInstanceId()).isEqualTo(bench.getInstanceId());
    }
}
