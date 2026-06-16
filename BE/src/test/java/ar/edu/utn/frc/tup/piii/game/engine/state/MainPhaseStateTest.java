package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.NoOpCardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlayItemContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlaySupporterContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.Marker;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class MainPhaseStateTest {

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
            .deck(new ArrayList<>(List.of("p1-card")))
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

    private Card basicPokemon(String id, String name) {
        return Card.builder()
            .id(id).name(name).supertype("Pokémon")
            .subtypes(List.of("Basic")).hp("70").build();
    }

    private Card stage1Pokemon(String id, String name, String evolvesFrom) {
        return Card.builder()
            .id(id).name(name).supertype("Pokémon")
            .subtypes(List.of("Stage 1")).hp("90")
            .evolvesFrom(evolvesFrom).build();
    }

    private Card megaPokemon(String id, String name, String evolvesFrom) {
        return Card.builder()
            .id(id).name(name).supertype("Pokémon")
            .subtypes(List.of("MEGA", "Stage 2")).hp("220")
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

    private GameAction action(ActionType type, Long player, String cardId, String target) {
        return new GameAction(type, player, cardId, target, null, null);
    }

    @Test
    void play_basic_pokemon_to_bench() {
        Card bulba = basicPokemon("xy1-1", "Bulbasaur");
        registerCard(bulba);
        pb1.getHand().add("xy1-1");
        InPlayPokemon activeSlot = inPlay("xy1-100", "Charmander");
        pb1.setActive(activeSlot);

        state.handleAction(ctx, action(ActionType.PLAY_BASIC_POKEMON, P1, "xy1-1", null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getHand()).doesNotContain("xy1-1");
        assertThat(pb1.getBench()).hasSize(1);
        assertThat(pb1.getBench().get(0).getCardId()).isEqualTo("xy1-1");
    }

    @Test
    void play_basic_fails_when_bench_full() {
        Card bulba = basicPokemon("xy1-1", "Bulbasaur");
        registerCard(bulba);
        pb1.getHand().add("xy1-1");
        for (int i = 0; i < 5; i++) {
            pb1.getBench().add(inPlay("xy1-" + (10 + i), "Pokemon" + i));
        }

        state.handleAction(ctx, action(ActionType.PLAY_BASIC_POKEMON, P1, "xy1-1", null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("full");
        assertThat(pb1.getHand()).contains("xy1-1");
    }

    @Test
    void play_stage1_directly_is_rejected() {
        Card wartortle = stage1Pokemon("xy1-2", "Wartortle", "Squirtle");
        registerCard(wartortle);
        pb1.getHand().add("xy1-2");

        state.handleAction(ctx, action(ActionType.PLAY_BASIC_POKEMON, P1, "xy1-2", null));

        assertThat(ctx.getLastResult().success()).isFalse();
    }

    @Test
    void evolve_rejected_when_zero_turns_in_play() {
        Card squirtle = basicPokemon("xy1-3", "Squirtle");
        Card wartortle = stage1Pokemon("xy1-2", "Wartortle", "Squirtle");
        registerCard(squirtle);
        registerCard(wartortle);

        InPlayPokemon benchSquirtle = inPlay("xy1-3", "Squirtle");
        benchSquirtle.setTurnsInPlay(0);
        pb1.getBench().add(benchSquirtle);
        pb1.getHand().add("xy1-2");

        state.handleAction(ctx, new GameAction(
            ActionType.EVOLVE_POKEMON, P1, "xy1-2", benchSquirtle.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("1 turn");
    }

    @Test
    void evolve_rejected_on_first_turn_because_turnsInPlay_is_zero() {
        // On the first turn, DrawPhaseState skips preparePokemonForTurn(), so setup
        // pokemon keep turnsInPlay=0 — the same check that blocks evolving a pokemon
        // just played to bench also blocks first-turn evolution.
        Card squirtle = basicPokemon("xy1-3", "Squirtle");
        Card wartortle = stage1Pokemon("xy1-2", "Wartortle", "Squirtle");
        registerCard(squirtle);
        registerCard(wartortle);

        InPlayPokemon activeSquirtle = inPlay("xy1-3", "Squirtle");
        activeSquirtle.setTurnsInPlay(0);
        pb1.setActive(activeSquirtle);
        pb1.getHand().add("xy1-2");

        state.handleAction(ctx, new GameAction(
            ActionType.EVOLVE_POKEMON, P1, "xy1-2", activeSquirtle.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("1 turn");
    }

    @Test
    void evolve_rejected_when_already_evolved_this_turn() {
        Card squirtle = basicPokemon("xy1-3", "Squirtle");
        Card wartortle = stage1Pokemon("xy1-2", "Wartortle", "Squirtle");
        registerCard(squirtle);
        registerCard(wartortle);

        InPlayPokemon benchSquirtle = inPlay("xy1-3", "Squirtle");
        benchSquirtle.setTurnsInPlay(2);
        benchSquirtle.setEvolvedThisTurn(true);
        pb1.getBench().add(benchSquirtle);
        pb1.getHand().add("xy1-2");

        state.handleAction(ctx, new GameAction(
            ActionType.EVOLVE_POKEMON, P1, "xy1-2", benchSquirtle.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("evolved");
    }

    @Test
    void evolve_success_and_status_cleared_without_healing_damage() {
        Card squirtle = basicPokemon("xy1-3", "Squirtle");
        Card wartortle = stage1Pokemon("xy1-2", "Wartortle", "Squirtle");
        registerCard(squirtle);
        registerCard(wartortle);

        InPlayPokemon benchSquirtle = inPlay("xy1-3", "Squirtle");
        benchSquirtle.setTurnsInPlay(2);
        benchSquirtle.setDamage(30);
        benchSquirtle.setCurrentHp(40);
        benchSquirtle.getStatusConditions().add(StatusCondition.POISONED);
        pb1.getBench().add(benchSquirtle);
        pb1.getHand().add("xy1-2");

        state.handleAction(ctx, new GameAction(
            ActionType.EVOLVE_POKEMON, P1, "xy1-2", benchSquirtle.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        InPlayPokemon evolved = pb1.getBench().get(0);
        assertThat(evolved.getName()).isEqualTo("Wartortle");
        assertThat(evolved.getDamage()).isEqualTo(30);
        assertThat(evolved.getStatusConditions()).doesNotContain(StatusCondition.POISONED);
        assertThat(pb1.getDiscardPile()).contains("xy1-3");
        assertThat(ctx.getPendingEvents())
            .filteredOn(event -> "ACTIVE_POKEMON_ENTERED".equals(event.getEventType()))
            .isEmpty();
    }

    @Test
    void evolve_active_emits_active_pokemon_entered() {
        Card squirtle = basicPokemon("xy1-3", "Squirtle");
        Card wartortle = stage1Pokemon("xy1-2", "Wartortle", "Squirtle");
        registerCard(squirtle);
        registerCard(wartortle);

        InPlayPokemon activeSquirtle = inPlay("xy1-3", "Squirtle");
        activeSquirtle.setTurnsInPlay(2);
        pb1.setActive(activeSquirtle);
        pb1.getHand().add("xy1-2");

        state.handleAction(ctx, new GameAction(
            ActionType.EVOLVE_POKEMON, P1, "xy1-2", activeSquirtle.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getActive().getCardId()).isEqualTo("xy1-2");
        assertThat(ctx.getPendingEvents())
            .anySatisfy(event -> {
                assertThat(event.getEventType()).isEqualTo("ACTIVE_POKEMON_ENTERED");
                assertThat(event.getPayload()).containsEntry("cardId", "xy1-2");
                assertThat(event.getPayload()).containsEntry("source", "EVOLUTION_ACTIVE");
            });
    }

    @Test
    void mega_evolution_advances_to_next_turn_after_end_phase() {
        Card charizardEx = basicPokemon("xy1-ex", "Charizard-EX");
        charizardEx = Card.builder().id("xy1-ex").name("Charizard-EX").supertype("Pokémon")
            .subtypes(List.of("Basic", "EX")).hp("180").build();
        Card megaCharizard = megaPokemon("xy1-mega", "M Charizard-EX", "Charizard-EX");
        registerCard(charizardEx);
        registerCard(megaCharizard);

        InPlayPokemon activeCharizard = inPlay("xy1-ex", "Charizard-EX");
        activeCharizard.setTurnsInPlay(2);
        activeCharizard.setEx(true);
        pb1.setActive(activeCharizard);
        pb2.setActive(inPlay("xy1-opponent", "Squirtle"));
        pb1.getHand().add("xy1-mega");

        state.handleAction(ctx, new GameAction(
            ActionType.EVOLVE_POKEMON, P1, "xy1-mega", activeCharizard.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.getCurrentTurnPlayerId()).isEqualTo(P2);
        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void attach_energy_once_per_turn() {
        Card fireEnergy = energyCard("xy1-e1", "Fire Energy", List.of("Fire"));
        EnergyProfile fireProfile = new EnergyProfile(EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0);
        registerEnergy(fireEnergy, fireProfile);
        pb1.getHand().add("xy1-e1");

        InPlayPokemon active = inPlay("xy1-10", "Charmander");
        active.setTypes(new ArrayList<>(List.of("Fire")));
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(
            ActionType.ATTACH_ENERGY, P1, "xy1-e1", active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.isEnergyAttachedThisTurn()).isTrue();
        assertThat(active.getAttachedEnergies()).contains("xy1-e1");
    }

    @Test
    void attach_second_energy_fails() {
        Card fireEnergy = energyCard("xy1-e1", "Fire Energy", List.of("Fire"));
        registerCard(fireEnergy);
        pb1.getHand().add("xy1-e1");
        pb1.getHand().add("xy1-e1");

        InPlayPokemon active = inPlay("xy1-10", "Charmander");
        pb1.setActive(active);
        ctx.setEnergyAttachedThisTurn(true);

        state.handleAction(ctx, new GameAction(
            ActionType.ATTACH_ENERGY, P1, "xy1-e1", active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("energy");
    }

    @Test
    void double_colorless_attaches_to_any_pokemon() {
        Card dce = Card.builder()
            .id("xy1-130").name("Double Colorless Energy").supertype("Energy")
            .types(List.of("Colorless")).build();
        EnergyProfile dceProfile = new EnergyProfile(EnergyKind.SPECIAL, List.of("Colorless"), 2, true, false, 0);
        registerEnergy(dce, dceProfile);
        pb1.getHand().add("xy1-130");

        InPlayPokemon active = inPlay("xy1-10", "Eevee");
        pb1.setActive(active);

        state.handleAction(ctx, new GameAction(
            ActionType.ATTACH_ENERGY, P1, "xy1-130", active.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(active.getAttachedEnergies()).containsExactly("xy1-130");
    }

    @Test
    void retreat_blocked_when_asleep() {
        InPlayPokemon active = inPlay("xy1-10", "Snorlax");
        active.getStatusConditions().add(StatusCondition.ASLEEP);
        pb1.setActive(active);

        InPlayPokemon bench = inPlay("xy1-20", "Eevee");
        pb1.getBench().add(bench);

        state.handleAction(ctx, new GameAction(
            ActionType.RETREAT, P1, null, bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Asleep");
    }

    @Test
    void retreat_blocked_when_paralyzed() {
        InPlayPokemon active = inPlay("xy1-10", "Eevee");
        active.getStatusConditions().add(StatusCondition.PARALYZED);
        pb1.setActive(active);

        InPlayPokemon bench = inPlay("xy1-20", "Pidgey");
        pb1.getBench().add(bench);

        state.handleAction(ctx, new GameAction(
            ActionType.RETREAT, P1, null, bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Paralyzed");
    }

    @Test
    void retreat_preserves_damage_and_tool() {
        InPlayPokemon active = inPlay("xy1-10", "Eevee");
        active.setDamage(30);
        active.setCurrentHp(40);
        active.setAttachedTool("xy1-tool");
        active.setRetreatCost(0);
        pb1.setActive(active);

        InPlayPokemon bench = inPlay("xy1-20", "Flareon");
        pb1.getBench().add(bench);

        state.handleAction(ctx, new GameAction(
            ActionType.RETREAT, P1, null, bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getActive().getInstanceId()).isEqualTo(bench.getInstanceId());
        InPlayPokemon retreated = pb1.getBench().stream()
            .filter(p -> p.getInstanceId().equals(active.getInstanceId()))
            .findFirst().orElseThrow();
        assertThat(retreated.getDamage()).isEqualTo(30);
        assertThat(retreated.getAttachedTool()).isEqualTo("xy1-tool");
        assertThat(ctx.isRetreatedThisTurn()).isTrue();
        assertThat(ctx.getPendingEvents())
            .anySatisfy(event -> {
                assertThat(event.getEventType()).isEqualTo("ACTIVE_POKEMON_ENTERED");
                assertThat(event.getPayload()).containsEntry("cardId", "xy1-20");
                assertThat(event.getPayload()).containsEntry("source", "RETREAT");
            });
    }

    @Test
    void supporter_can_only_be_played_once_per_turn() {
        Card shauna = trainerCard("xy1-s1", "Shauna", "Supporter");
        registerCard(shauna);
        pb1.getHand().add("xy1-s1");
        ctx.setSupporterPlayedThisTurn(true);

        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        pb1.setActive(active);

        state.handleAction(ctx, action(ActionType.PLAY_SUPPORTER, P1, "xy1-s1", null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Supporter");
        assertThat(pb1.getHand()).contains("xy1-s1");
    }

    @Test
    void stadium_with_same_name_is_blocked() {
        Card stadium = trainerCard("xy1-st1", "Sky Field", "Stadium");
        registerCard(stadium);
        pb1.getHand().add("xy1-st1");
        ctx.getBoard().setActiveStadiumCardId("xy1-st1");
        ctx.getBoard().setActiveStadiumOwnerId(P2);

        state.handleAction(ctx, action(ActionType.PLAY_STADIUM, P1, "xy1-st1", null));

        assertThat(ctx.getLastResult().success()).isFalse();
    }

    @Test
    void new_stadium_sends_old_to_original_owners_discard() {
        Card oldStadium = trainerCard("xy1-st1", "Sky Field", "Stadium");
        Card newStadium = trainerCard("xy1-st2", "Scorched Earth", "Stadium");
        registerCard(oldStadium);
        registerCard(newStadium);

        ctx.getBoard().setActiveStadiumCardId("xy1-st1");
        ctx.getBoard().setActiveStadiumOwnerId(P2);
        pb1.getHand().add("xy1-st2");

        state.handleAction(ctx, action(ActionType.PLAY_STADIUM, P1, "xy1-st2", null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.getBoard().getActiveStadiumCardId()).isEqualTo("xy1-st2");
        assertThat(pb2.getDiscardPile()).contains("xy1-st1");
        assertThat(pb1.getDiscardPile()).doesNotContain("xy1-st1");
    }

    @Test
    void pokemon_tool_with_accented_subtype_can_be_attached() {
        Card muscleBand = trainerCard("xy1-121", "Muscle Band", "Pokémon Tool");
        registerCard(muscleBand);
        pb1.getHand().add("xy1-121");
        InPlayPokemon active = inPlay("xy1-10", "Pikachu");
        pb1.setActive(active);

        state.handleAction(ctx, action(
            ActionType.PLAY_TOOL, P1, "xy1-121", active.getInstanceId()));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getHand()).doesNotContain("xy1-121");
        assertThat(active.getAttachedTool()).isEqualTo("xy1-121");
    }

    @Test
    void item_blocked_by_card_handler_does_not_mutate_state() {
        Card potion = trainerCard("xy1-p1", "Potion", "Item");
        registerCard(potion);
        pb1.getHand().add("xy1-p1");

        InPlayPokemon active = inPlay("xy1-10", "Bulbasaur");
        active.setDamage(30);
        pb1.setActive(active);

        CardHandler blocker = new CardHandler() {
            @Override public String getCardId() { return "xy1-trevenant"; }
            @Override
            public void onBeforePlayItem(PlayItemContext ic, GameContext c) {
                throw new GameActionBlockedException("Items are blocked by Trevenant");
            }
        };
        CardHandlerRegistry blockingRegistry = new CardHandlerRegistry(List.of(blocker));

        InPlayPokemon trevenantInPlay = inPlay("xy1-trevenant", "Trevenant");
        pb2.setActive(trevenantInPlay);

        MainPhaseState blockingState = new MainPhaseState(new CardMapper(), blockingRegistry);

        blockingState.handleAction(ctx, action(ActionType.PLAY_ITEM, P1, "xy1-p1", null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(pb1.getHand()).contains("xy1-p1");
        assertThat(active.getDamage()).isEqualTo(30);
        assertThat(pb1.getDiscardPile()).doesNotContain("xy1-p1");
    }

    @Test
    void supporter_blocked_by_card_handler_does_not_mutate_state() {
        Card syc = trainerCard("xy1-sy", "Professor Sycamore", "Supporter");
        registerCard(syc);
        pb1.getHand().add("xy1-sy");

        CardHandler blocker = new CardHandler() {
            @Override public String getCardId() { return "xy1-krook"; }
            @Override
            public void onBeforePlaySupporter(PlaySupporterContext sc, GameContext c) {
                throw new GameActionBlockedException("Supporters blocked");
            }
        };
        CardHandlerRegistry blockingRegistry = new CardHandlerRegistry(List.of(blocker));
        InPlayPokemon krook = inPlay("xy1-krook", "Krookodile");
        pb2.setActive(krook);

        MainPhaseState blockingState = new MainPhaseState(new CardMapper(), blockingRegistry);
        blockingState.handleAction(ctx, action(ActionType.PLAY_SUPPORTER, P1, "xy1-sy", null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(pb1.getHand()).contains("xy1-sy");
        assertThat(ctx.isSupporterPlayedThisTurn()).isFalse();
    }

    @Test
    void attack_blocked_by_card_handler_does_not_mutate_state() {
        CardHandler blocker = new CardHandler() {
            @Override public String getCardId() { return "xy1-blocker"; }
            @Override
            public void onBeforeAttackDeclared(AttackValidationContext ac, GameContext c) {
                throw new GameActionBlockedException("Attack blocked");
            }
        };
        CardHandlerRegistry blockingRegistry = new CardHandlerRegistry(List.of(blocker));
        InPlayPokemon blockingPoke = inPlay("xy1-blocker", "Blocker");
        pb2.setActive(blockingPoke);

        MainPhaseState blockingState = new MainPhaseState(new CardMapper(), blockingRegistry);
        blockingState.handleAction(ctx, new GameAction(
            ActionType.DECLARE_ATTACK, P1, null, null, "Tackle", null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void retreat_blocked_by_card_handler_does_not_mutate_state() {
        InPlayPokemon active = inPlay("xy1-10", "Eevee");
        active.setRetreatCost(0);
        pb1.setActive(active);

        InPlayPokemon bench = inPlay("xy1-20", "Flareon");
        pb1.getBench().add(bench);

        CardHandler blocker = new CardHandler() {
            @Override public String getCardId() { return "xy1-trap"; }
            @Override
            public void onBeforeRetreat(RetreatContext rc, GameContext c) {
                throw new GameActionBlockedException("Cannot retreat due to Trap");
            }
        };
        CardHandlerRegistry blockingRegistry = new CardHandlerRegistry(List.of(blocker));
        InPlayPokemon trapPoke = inPlay("xy1-trap", "Trap Pokemon");
        pb2.setActive(trapPoke);

        MainPhaseState blockingState = new MainPhaseState(new CardMapper(), blockingRegistry);
        blockingState.handleAction(ctx, new GameAction(
            ActionType.RETREAT, P1, null, bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(pb1.getActive().getInstanceId()).isEqualTo(active.getInstanceId());
        assertThat(ctx.isRetreatedThisTurn()).isFalse();
    }

    @Test
    void first_turn_attack_is_blocked() {
        ctx.setFirstTurnAttackBlocked(true);

        state.handleAction(ctx, new GameAction(
            ActionType.DECLARE_ATTACK, P1, null, null, "Tackle", null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("first turn");
    }

    @Test
    void declare_attack_resolves_and_advances_turn() {
        ctx.setFirstTurnAttackBlocked(false);
        InPlayPokemon attacker = inPlay("xy1-attacker", "Attacker");
        attacker.getAttacks().add(AttackDefinition.builder()
            .name("Tackle")
            .cost(List.of())
            .baseDamage(10)
            .damageType(DamageType.FIXED)
            .build());
        pb1.setActive(attacker);
        pb2.setActive(inPlay("xy1-defender", "Defender"));

        state.handleAction(ctx, new GameAction(
            ActionType.DECLARE_ATTACK, P1, null, null, "Tackle", null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb2.getActive().getDamage()).isEqualTo(10);
        assertThat(ctx.getCurrentTurnPlayerId()).isEqualTo(P2);
        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void end_turn_advances_to_next_turn_after_end_phase() {
        pb1.setActive(inPlay("xy1-active", "Pikachu"));
        pb2.setActive(inPlay("xy1-opponent", "Squirtle"));

        state.handleAction(ctx, action(ActionType.END_TURN, P1, null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.getCurrentTurnPlayerId()).isEqualTo(P2);
        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void end_turn_does_not_overwrite_failure_from_next_draw_phase() {
        pb1.setActive(inPlay("xy1-active", "Pikachu"));
        pb2.setActive(inPlay("xy1-opponent", "Squirtle"));
        pb2.setHand(null);

        state.handleAction(ctx, action(ActionType.END_TURN, P1, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).isEqualTo("Active player hand is required");
    }

    @Test
    void registry_returns_handlers_in_attacker_then_defender_order() {
        CardHandler h1 = new CardHandler() {
            @Override public String getCardId() { return "xy1-a"; }
        };
        CardHandler h2 = new CardHandler() {
            @Override public String getCardId() { return "xy1-b"; }
        };
        CardHandlerRegistry reg = new CardHandlerRegistry(List.of(h1, h2));

        InPlayPokemon attActive = inPlay("xy1-a", "AttackerPoke");
        pb1.setActive(attActive);
        InPlayPokemon defActive = inPlay("xy1-b", "DefenderPoke");
        pb2.setActive(defActive);

        List<CardHandler> ordered = reg.getActiveHandlersOrdered(ctx.getBoard(), P1);
        assertThat(ordered).hasSize(2);
        assertThat(ordered.get(0).getCardId()).isEqualTo("xy1-a");
        assertThat(ordered.get(1).getCardId()).isEqualTo("xy1-b");
    }

    @Test
    void registry_ignores_noop_handlers() {
        CardHandlerRegistry reg = new CardHandlerRegistry(List.of(NoOpCardHandler.INSTANCE));
        InPlayPokemon active = inPlay("", "EmptyCard");
        pb1.setActive(active);

        List<CardHandler> active2 = reg.getActiveHandlers(ctx.getBoard());
        assertThat(active2).isEmpty();
    }

    @Test
    void registry_includes_stadium_and_tools() {
        CardHandler stadiumHandler = new CardHandler() {
            @Override public String getCardId() { return "xy1-stadium"; }
        };
        CardHandler toolHandler = new CardHandler() {
            @Override public String getCardId() { return "xy1-tool"; }
        };
        CardHandlerRegistry reg = new CardHandlerRegistry(List.of(stadiumHandler, toolHandler));

        InPlayPokemon active = inPlay("xy1-poke", "Pikachu");
        active.setAttachedTool("xy1-tool");
        pb1.setActive(active);
        ctx.getBoard().setActiveStadiumCardId("xy1-stadium");

        List<CardHandler> handlers = reg.getActiveHandlers(ctx.getBoard());
        assertThat(handlers).extracting(CardHandler::getCardId)
            .contains("xy1-stadium", "xy1-tool");
    }

    @Test
    void action_rejected_when_not_your_turn() {
        state.handleAction(ctx, action(ActionType.END_TURN, P2, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Not your turn");
    }
}
