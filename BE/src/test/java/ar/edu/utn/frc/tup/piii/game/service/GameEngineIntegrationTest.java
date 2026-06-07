package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.bot.BotEasyStrategy;
import ar.edu.utn.frc.tup.piii.game.engine.bot.BotTurnService;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.port.SnapshotRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfileMapper;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.game.engine.state.SetupState;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * SMOKE check #7: integration test that runs a full PvE game from setup to GAME_OVER.
 * No Spring context — uses in-memory repositories and real POJO engine classes.
 * Required by PASO_S05_SMOKE verification script:
 *   ./mvnw test -Dtest=GameEngineIntegrationTest
 */
class GameEngineIntegrationTest {

    // -------------------------------------------------------------------------
    // Constants
    // -------------------------------------------------------------------------

    private static final Long PLAYER1  = 1L;
    private static final Long PLAYER2  = 2L;
    private static final Long GAME_ID  = 99L;
    private static final int  MAX_TURNS = 200;

    // -------------------------------------------------------------------------
    // In-memory SnapshotRepositoryPort
    // -------------------------------------------------------------------------

    static class InMemorySnapshotRepo implements SnapshotRepositoryPort {
        final Map<Long, GameContext> store = new HashMap<>();
        int saveCount = 0;

        @Override
        public void save(Long gameId, GameContext ctx) {
            store.put(gameId, ctx);
            saveCount++;
        }

        @Override
        public Optional<GameContext> loadLatest(Long gameId) {
            return Optional.ofNullable(store.get(gameId));
        }
    }

    // -------------------------------------------------------------------------
    // Card factories
    // -------------------------------------------------------------------------

    /**
     * Minimal Basic Pokemon: 60 HP, one attack "Tackle" (30 fixed damage, 1 Colorless cost).
     */
    static Card basicPokemon(String id, String name) {
        ObjectMapper om = new ObjectMapper();
        ArrayNode attacksNode = om.createArrayNode();
        attacksNode.addObject()
            .put("name", "Tackle")
            .put("convertedEnergyCost", 1)
            .put("damage", "30")
            .put("text", "")
            .set("cost", om.createArrayNode().add("Colorless"));

        return Card.builder()
                .id(id)
                .name(name)
                .number(id.replaceAll("[^0-9]", ""))
                .supertype("Pokémon")
                .subtypes(List.of("Basic"))
                .hp("60")
                .types(List.of("Colorless"))
                .convertedRetreatCost(1)
                .attacks(attacksNode)
                .build();
    }

    /** Minimal Energy card: supertype=Energy, Colorless type → satisfies Colorless cost. */
    static Card energy(String id) {
        ObjectMapper m = new ObjectMapper();
        com.fasterxml.jackson.databind.node.ObjectNode profileNode = m.createObjectNode()
            .put("kind", "BASIC")
            .put("units", 1)
            .put("attachToAny", false)
            .put("providesAny", false)
            .put("onAttachDamage", 0);
        profileNode.putArray("provides").add("Colorless");
        return Card.builder()
                .id(id)
                .name("Colorless Energy")
                .number(id.replaceAll("[^0-9]", ""))
                .supertype("Energy")
                .subtypes(List.of("Basic"))
                .types(List.of("Colorless"))
                .energyProfile(profileNode)
                .build();
    }

    /**
     * Build a 60-card deck: 1 Basic Pokemon + 59 Energy cards.
     * With DeterministicRandomizer (no shuffle), the Basic is always at position 0
     * so it is guaranteed to be drawn in the initial 7-card hand.
     * Only 1 Basic means no bench is ever placed — KO ends the game immediately.
     */
    static List<Card> buildDeck(String prefix) {
        List<Card> cards = new ArrayList<>();
        cards.add(basicPokemon(prefix + "-basic", prefix.toUpperCase() + "Mon"));
        for (int i = 1; i <= 59; i++) {
            cards.add(energy(prefix + "-e" + i));
        }
        return cards;
    }

    // -------------------------------------------------------------------------
    // Helper: find first Basic Pokemon in a player's hand and place as active
    // -------------------------------------------------------------------------

    private static void placeActiveForPlayer(GameContext ctx, Long playerId) {
        PlayerBoard board = ctx.getPlayerBoard(playerId);
        String basicId = board.getHand().stream()
            .filter(cardId -> {
                Card c = ctx.getCardLookup().get(cardId);
                return c != null
                    && ("Pokémon".equalsIgnoreCase(c.getSupertype()) || "Pokémon".equalsIgnoreCase(c.getSupertype()))
                    && c.getSubtypes() != null
                    && c.getSubtypes().stream().anyMatch(s -> "Basic".equalsIgnoreCase(s));
            })
            .findFirst()
            .orElseThrow(() -> new AssertionError(
                "No Basic Pokemon in hand for player " + playerId
                + ". Hand=" + board.getHand()));

        ctx.handleAction(new GameAction(ActionType.PLACE_ACTIVE, playerId, basicId, null, null, null));
        assertThat(ctx.getPlayerBoard(playerId).getActive())
            .as("Player %d active should be set after PLACE_ACTIVE", playerId)
            .isNotNull();
    }

    // -------------------------------------------------------------------------
    // The integration test
    // -------------------------------------------------------------------------

    @Test
    void fullPveGame_setupToGameOver_withoutExceptions() {

        // --- Arrange -----------------------------------------------------------

        DeterministicRandomizer rand = new DeterministicRandomizer(); // no shuffle, always HEADS
        CardMapper             mapper   = new CardMapper();
        CardHandlerRegistry    registry = new CardHandlerRegistry(List.of());

        List<Card> p1Cards = buildDeck("p1");
        List<Card> p2Cards = buildDeck("p2");

        // Card lookup (both players' cards)
        Map<String, Card> lookup = new HashMap<>();
        p1Cards.forEach(c -> lookup.put(c.getId(), c));
        p2Cards.forEach(c -> lookup.put(c.getId(), c));

        // Deck ID lists (mutable — SetupState modifies them)
        List<String> p1Deck = p1Cards.stream().map(Card::getId).collect(Collectors.toCollection(ArrayList::new));
        List<String> p2Deck = p2Cards.stream().map(Card::getId).collect(Collectors.toCollection(ArrayList::new));

        // Build game context
        GameContext ctx = GameContext.builder()
            .gameId(GAME_ID)
            .player1Id(PLAYER1)
            .player2Id(PLAYER2)
            .matchType("PVE")
            .board(GameBoard.builder()
                .player1Board(PlayerBoard.builder().userId(PLAYER1).deck(p1Deck).build())
                .player2Board(PlayerBoard.builder().userId(PLAYER2).deck(p2Deck).build())
                .build())
            .cardLookup(lookup)
            .build();

        ctx.setRandomizer(rand);
        ctx.setEnergyProfileLookup(EnergyProfileMapper.buildLookup(ctx.getCardLookup()));

        // Captured events & snapshots
        List<GameEvent>        allEvents = new ArrayList<>();
        InMemorySnapshotRepo   snapshots = new InMemorySnapshotRepo();

        // --- Setup phase -------------------------------------------------------

        // transitionTo(SetupState) → onEnter() shuffles (no-op), draws hands, resolves mulligans
        ctx.transitionTo(new SetupState(rand, mapper));
        allEvents.addAll(ctx.drainEvents());
        snapshots.save(GAME_ID, ctx);

        // Both players place their active Basic Pokemon
        placeActiveForPlayer(ctx, PLAYER1);
        allEvents.addAll(ctx.drainEvents());

        placeActiveForPlayer(ctx, PLAYER2);
        allEvents.addAll(ctx.drainEvents());

        // Both players confirm setup (second CONFIRM_SETUP triggers completeSetup,
        // takes prizes, coin-flips, and transitions to AwaitFirstPlayerChoiceState)
        ctx.handleAction(new GameAction(ActionType.CONFIRM_SETUP, PLAYER1, null, null, null, null));
        allEvents.addAll(ctx.drainEvents());

        ctx.handleAction(new GameAction(ActionType.CONFIRM_SETUP, PLAYER2, null, null, null, null));
        allEvents.addAll(ctx.drainEvents());

        // Coin flip winner chooses to go first (resolves AwaitFirstPlayerChoiceState → DrawPhase → MainPhase)
        Long flipWinner = ctx.getCoinFlipWinnerId();
        ctx.handleAction(new GameAction(ActionType.CHOOSE_FIRST_PLAYER, flipWinner, null, null, null, Map.of("goesFirst", true)));
        allEvents.addAll(ctx.drainEvents());

        snapshots.save(GAME_ID, ctx);

        assertThat(ctx.getCurrentStateName())
            .as("After first-player choice, state should be MAIN_PHASE (via DrawPhase auto-transition)")
            .isEqualTo("MAIN_PHASE");
        assertThat(ctx.getCurrentTurnPlayerId())
            .as("After first-player choice, current turn player must be set")
            .isNotNull();

        // --- Game loop ---------------------------------------------------------

        // BotActionExecutor: calls handleAction directly (no HTTP / turn validation).
        // Drains events and saves a snapshot after each action.
        // BotEasyStrategy uses RandomGenerator (java.util.random) for internal randomness;
        // coin flips use ctx.randomizer (DeterministicRandomizer) — keep them separate
        java.util.Random botRandom = new java.util.Random(42L); // seed=42 for reproducibility
        BotTurnService botService = new BotTurnService(
            new BotEasyStrategy(botRandom, new EnergyRequirementValidator(), registry),
            (c, action) -> {
                c.setRandomizer(rand);
                c.handleAction(action);
                allEvents.addAll(c.drainEvents());
                snapshots.save(GAME_ID, c);
                return c.getLastResult() != null
                    ? c.getLastResult()
                    : GameActionResult.success(List.of());
            },
            millis -> { /* no-op delay in tests */ },
            new java.security.SecureRandom()
        );

        int turnCount = 0;
        while (!ctx.isFinished() && ++turnCount <= MAX_TURNS) {
            ctx.setRandomizer(rand); // re-inject after each loop (non-serializable field)
            botService.executeBotTurn(ctx);
        }

        // --- Assertions --------------------------------------------------------

        assertThat(ctx.isFinished())
            .as("Game should finish within %d turn-executions (actual: %d)", MAX_TURNS, turnCount - 1)
            .isTrue();

        List<String> eventTypes = allEvents.stream()
            .map(GameEvent::getEventType)
            .collect(Collectors.toList());

        assertThat(eventTypes)
            .as("GAME_OVER event must be emitted when game ends")
            .contains("GAME_OVER");

        assertThat(eventTypes)
            .as("GAME_START event must be emitted during setup")
            .contains("GAME_START");

        assertThat(ctx.getWinnerId())
            .as("winnerId must be set after GAME_OVER")
            .isNotNull()
            .isIn(PLAYER1, PLAYER2);

        assertThat(snapshots.saveCount)
            .as("At least one snapshot must have been persisted")
            .isGreaterThan(0);

        assertThat(snapshots.store)
            .as("Snapshot must be keyed by game id %d", GAME_ID)
            .containsKey(GAME_ID);

        // Verify CARD_DRAWN events were emitted (privacy model check)
        assertThat(eventTypes)
            .as("CARD_DRAWN events should be emitted during draw phases")
            .contains("CARD_DRAWN");

        // Verify private CARD_DRAWN events have privateTargetUserId set
        allEvents.stream()
            .filter(e -> "CARD_DRAWN".equals(e.getEventType()) && e.isPrivate())
            .forEach(e -> assertThat(e.getPrivateTargetUserId())
                .as("Private CARD_DRAWN must specify its target player")
                .isNotNull());
    }
}
