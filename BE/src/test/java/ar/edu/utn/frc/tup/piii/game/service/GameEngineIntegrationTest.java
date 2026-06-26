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
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.port.SnapshotRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfileMapper;
import ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.game.engine.service.KnockOutResolver;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.game.engine.state.MainPhaseState;
import ar.edu.utn.frc.tup.piii.game.engine.state.SetupState;
import ar.edu.utn.frc.tup.piii.game.engine.state.SetupSubPhase;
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

    // =========================================================================
    // RNF-03 named integration tests (mulligan, evolution, knockout, victory)
    // =========================================================================

    // ---- Extra card factories -----------------------------------------------

    /** Basic Pokemon with a configurable HP and optional Colorless weakness (×2). */
    static Card basicPokemon(String id, String name, int hp, String weaknessType) {
        ObjectMapper om = new ObjectMapper();
        ArrayNode attacksNode = om.createArrayNode();
        attacksNode.addObject()
            .put("name", "Tackle")
            .put("convertedEnergyCost", 1)
            .put("damage", "30")
            .put("text", "")
            .set("cost", om.createArrayNode().add("Colorless"));

        Card.CardBuilder builder = Card.builder()
            .id(id)
            .name(name)
            .number(id.replaceAll("[^0-9]", ""))
            .supertype("Pokémon")
            .subtypes(List.of("Basic"))
            .hp(String.valueOf(hp))
            .types(List.of("Colorless"))
            .convertedRetreatCost(1)
            .attacks(attacksNode);

        if (weaknessType != null) {
            ArrayNode weaknesses = om.createArrayNode();
            weaknesses.addObject().put("type", weaknessType).put("value", "×2");
            builder.weaknesses(weaknesses);
        }
        return builder.build();
    }

    /** Basic Pokemon-EX: KO yields 2 prizes. */
    static Card basicExPokemon(String id, String name, int hp, String weaknessType) {
        Card base = basicPokemon(id, name, hp, weaknessType);
        base.setSubtypes(List.of("Basic", "EX"));
        return base;
    }

    /** Stage 1 evolution that evolves from {@code evolvesFrom}. */
    static Card stage1Pokemon(String id, String name, String evolvesFrom, int hp) {
        return Card.builder()
            .id(id)
            .name(name)
            .number(id.replaceAll("[^0-9]", ""))
            .supertype("Pokémon")
            .subtypes(List.of("Stage 1"))
            .hp(String.valueOf(hp))
            .types(List.of("Colorless"))
            .evolvesFrom(evolvesFrom)
            .convertedRetreatCost(1)
            .build();
    }

    /** 60-card deck whose single Basic Pokemon sits at {@code basicIndex}; rest Energy. */
    static List<Card> buildDeckWithBasicAt(String prefix, int basicIndex) {
        List<Card> cards = new ArrayList<>();
        for (int i = 0; i < 60; i++) {
            if (i == basicIndex) {
                cards.add(basicPokemon(prefix + "-basic", prefix.toUpperCase() + "Mon"));
            } else {
                cards.add(energy(prefix + "-e" + i));
            }
        }
        return cards;
    }

    // ---- 1) Mulligan múltiple ----------------------------------------------

    @Test
    void mulliganMultiple_opponentDrawsExtraCards() {
        DeterministicRandomizer rand = new DeterministicRandomizer(); // no shuffle
        CardMapper mapper = new CardMapper();

        // With no shuffle, p1's first two 7-card draws (positions 0-13) are all Energy,
        // so p1 mulligans twice before the Basic at position 14 finally appears.
        List<Card> p1Cards = buildDeckWithBasicAt("p1", 14);
        // p2's Basic is always in the opening hand → p2 never mulligans.
        List<Card> p2Cards = buildDeckWithBasicAt("p2", 0);

        Map<String, Card> lookup = new HashMap<>();
        p1Cards.forEach(c -> lookup.put(c.getId(), c));
        p2Cards.forEach(c -> lookup.put(c.getId(), c));

        List<String> p1Deck = p1Cards.stream().map(Card::getId).collect(Collectors.toCollection(ArrayList::new));
        List<String> p2Deck = p2Cards.stream().map(Card::getId).collect(Collectors.toCollection(ArrayList::new));

        GameContext ctx = GameContext.builder()
            .gameId(GAME_ID).player1Id(PLAYER1).player2Id(PLAYER2).matchType("PVP")
            .board(GameBoard.builder()
                .player1Board(PlayerBoard.builder().userId(PLAYER1).deck(p1Deck).build())
                .player2Board(PlayerBoard.builder().userId(PLAYER2).deck(p2Deck).build())
                .build())
            .cardLookup(lookup)
            .build();
        ctx.setRandomizer(rand);

        ctx.transitionTo(new SetupState(rand, mapper));

        // p1 has no Basic → setup parks in the mulligan handshake before placement.
        assertThat(ctx.getSetupSubPhase()).isEqualTo(SetupSubPhase.AWAITING_CLIENT_READY);
        assertThat(ctx.getMulliganCounts()).doesNotContainKey(PLAYER1);

        int rounds = 0;
        while (ctx.getSetupSubPhase() == SetupSubPhase.AWAITING_CLIENT_READY && rounds++ < 5) {
            // Both clients signal ready → MULLIGAN_REVEAL is emitted.
            ctx.handleAction(new GameAction(ActionType.CLIENT_READY, PLAYER1, null, null, null, null));
            ctx.handleAction(new GameAction(ActionType.CLIENT_READY, PLAYER2, null, null, null, null));
            assertThat(ctx.getSetupSubPhase()).isEqualTo(SetupSubPhase.MULLIGAN_REVEAL_PENDING);

            // Opponent acknowledges the reveal → redraw runs.
            String revealId = ctx.getPendingMulliganReveals().get(PLAYER1).getRevealId();
            ctx.handleAction(new GameAction(ActionType.MULLIGAN_ACK, PLAYER2, null, null, null,
                Map.of("revealId", revealId)));
        }

        // After exactly two mulligans p1 finally has a Basic and setup advances to placement.
        assertThat(ctx.getSetupSubPhase()).isEqualTo(SetupSubPhase.PLACEMENT);
        assertThat(ctx.getMulliganCounts().get(PLAYER1)).isEqualTo(2);

        PlayerBoard p1Board = ctx.getPlayerBoard(PLAYER1);
        PlayerBoard p2Board = ctx.getPlayerBoard(PLAYER2);

        assertThat(p1Board.getHand())
            .as("p1 reshuffles and re-draws a full 7-card hand that now contains a Basic")
            .hasSize(7)
            .contains("p1-basic");
        assertThat(p2Board.getHand())
            .as("opponent draws +1 card per cumulative mulligan: 7 + 2 = 9")
            .hasSize(9);
    }

    // ---- 2) Evolución -------------------------------------------------------

    @Test
    void evolution_basicToStage1_appliesAndResetsStatus() {
        CardMapper mapper = new CardMapper();

        Card caterpie = basicPokemon("eb-1", "Caterpie", 50, null);
        Card metapod = stage1Pokemon("es-1", "Metapod", "Caterpie", 80);

        InPlayPokemon active = mapper.toInPlay(caterpie);
        active.getStatusConditions().add(StatusCondition.POISONED);

        Map<String, Card> lookup = new HashMap<>();
        lookup.put(caterpie.getId(), caterpie);
        lookup.put(metapod.getId(), metapod);

        PlayerBoard p1Board = PlayerBoard.builder().userId(PLAYER1)
            .active(active)
            .hand(new ArrayList<>(List.of(metapod.getId())))
            .build();
        PlayerBoard p2Board = PlayerBoard.builder().userId(PLAYER2).build();

        GameContext ctx = GameContext.builder()
            .gameId(GAME_ID).player1Id(PLAYER1).player2Id(PLAYER2).matchType("PVP")
            .currentTurnPlayerId(PLAYER1)
            .board(GameBoard.builder().player1Board(p1Board).player2Board(p2Board).build())
            .cardLookup(lookup)
            .build();
        ctx.transitionTo(new MainPhaseState());

        GameAction evolve = new GameAction(ActionType.EVOLVE_POKEMON, PLAYER1,
            metapod.getId(), active.getInstanceId(), null, null);

        // Cannot evolve the same turn the Pokemon entered play (turnsInPlay == 0).
        active.setTurnsInPlay(0);
        ctx.handleAction(evolve);
        assertThat(ctx.getLastResult().success())
            .as("evolution must be rejected on the turn the Pokemon enters play")
            .isFalse();
        assertThat(ctx.getPlayerBoard(PLAYER1).getActive().getName()).isEqualTo("Caterpie");
        assertThat(ctx.getPlayerBoard(PLAYER1).getHand()).contains(metapod.getId());

        // On a valid later turn the evolution applies and clears special conditions.
        active.setTurnsInPlay(1);
        ctx.handleAction(evolve);
        assertThat(ctx.getLastResult().success()).isTrue();

        InPlayPokemon evolved = ctx.getPlayerBoard(PLAYER1).getActive();
        assertThat(evolved.getName()).isEqualTo("Metapod");
        assertThat(evolved.getMaxHp()).isEqualTo(80);
        assertThat(evolved.isEvolvedThisTurn()).isTrue();
        assertThat(evolved.getStatusConditions())
            .as("evolving removes all special conditions from the Pokemon")
            .isEmpty();
        assertThat(ctx.getPlayerBoard(PLAYER1).getHand()).isEmpty();
        assertThat(ctx.getPlayerBoard(PLAYER1).getDiscardPile()).contains("eb-1");
    }

    // ---- 3) Knockout --------------------------------------------------------

    @Test
    void knockout_attackerKOsDefender_takesPrizeAndReplaces() {
        CardMapper mapper = new CardMapper();
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of());
        DamageCalculator damageCalc = new DamageCalculator(registry);

        Card attackerCard = basicPokemon("ka-1", "Attacker", 60, null);
        Card defenderCard = basicPokemon("kd-1", "Defender", 60, "Colorless"); // weak to attacker
        Card benchCard = basicPokemon("kb-1", "Benched", 60, null);

        InPlayPokemon attacker = mapper.toInPlay(attackerCard);
        InPlayPokemon defender = mapper.toInPlay(defenderCard);
        defender.getAttachedEnergies().add("kd-energy");
        InPlayPokemon benched = mapper.toInPlay(benchCard);

        PlayerBoard p1Board = PlayerBoard.builder().userId(PLAYER1)
            .active(attacker)
            .prizes(new ArrayList<>(List.of("pz1", "pz2", "pz3", "pz4", "pz5", "pz6")))
            .prizesCount(6)
            .build();
        PlayerBoard p2Board = PlayerBoard.builder().userId(PLAYER2)
            .active(defender)
            .bench(new ArrayList<>(List.of(benched)))
            .build();

        GameContext ctx = GameContext.builder()
            .gameId(GAME_ID).player1Id(PLAYER1).player2Id(PLAYER2).matchType("PVP")
            .board(GameBoard.builder().player1Board(p1Board).player2Board(p2Board).build())
            .build();

        // Damage ordering: base 30 × weakness (×2) = 60; no resistance → 60 ≥ 60 HP → KO.
        int dmg = damageCalc.applyWeakness(30, attacker, defender);
        dmg = damageCalc.applyResistance(dmg, attacker, defender);
        assertThat(dmg).isEqualTo(60);
        defender.applyDamage(dmg);
        assertThat(defender.getCurrentHp()).isZero();

        KnockOutResolver ko = new KnockOutResolver(new VictoryConditionChecker(), registry);
        boolean resolved = ko.resolveIfKnockedOutImmediate(ctx, defender, attacker);

        assertThat(resolved).isTrue();
        // The KO'd defender and its attached cards are discarded.
        assertThat(p2Board.getActive()).isNull();
        assertThat(p2Board.getDiscardPile()).contains("kd-1", "kd-energy");
        // Non-EX KO → attacker's owner takes exactly 1 Prize card.
        assertThat(p1Board.getPrizesCount()).isEqualTo(5);
        assertThat(p1Board.getHand()).hasSize(1);
        assertThat(ctx.getKoExperienceByPlayerId().get(PLAYER1)).isEqualTo(2);
        // Owner must replace the Active from the Bench.
        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getAwaitingReplacementPlayerId()).isEqualTo(PLAYER2);

        // --- EX variant: a Pokemon-EX KO yields 2 Prize cards ---
        InPlayPokemon exAttacker = mapper.toInPlay(basicPokemon("xa-1", "ExAttacker", 60, null));
        InPlayPokemon exDefender = mapper.toInPlay(basicExPokemon("xd-1", "ExDefender", 60, "Colorless"));
        InPlayPokemon exBench = mapper.toInPlay(basicPokemon("xb-1", "ExBenched", 60, null));

        PlayerBoard ex1 = PlayerBoard.builder().userId(PLAYER1)
            .active(exAttacker)
            .prizes(new ArrayList<>(List.of("e1", "e2", "e3", "e4", "e5", "e6")))
            .prizesCount(6)
            .build();
        PlayerBoard ex2 = PlayerBoard.builder().userId(PLAYER2)
            .active(exDefender)
            .bench(new ArrayList<>(List.of(exBench)))
            .build();
        GameContext exCtx = GameContext.builder()
            .gameId(GAME_ID).player1Id(PLAYER1).player2Id(PLAYER2).matchType("PVP")
            .board(GameBoard.builder().player1Board(ex1).player2Board(ex2).build())
            .build();

        exDefender.applyDamage(60);
        assertThat(exDefender.isEx()).isTrue();
        new KnockOutResolver(new VictoryConditionChecker(), registry)
            .resolveIfKnockedOutImmediate(exCtx, exDefender, exAttacker);
        assertThat(ex1.getPrizesCount())
            .as("knocking out a Pokemon-EX awards 2 Prize cards")
            .isEqualTo(4);
    }

    // ---- 4) Victoria por premios -------------------------------------------

    @Test
    void victoryByPrizes_lastPrizeTaken_gameFinished() {
        CardMapper mapper = new CardMapper();
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of());

        InPlayPokemon attacker = mapper.toInPlay(basicPokemon("va-1", "Attacker", 60, null));
        InPlayPokemon defender = mapper.toInPlay(basicPokemon("vd-1", "Defender", 60, "Colorless"));
        InPlayPokemon benched = mapper.toInPlay(basicPokemon("vb-1", "Benched", 60, null));

        PlayerBoard p1Board = PlayerBoard.builder().userId(PLAYER1)
            .active(attacker)
            .prizes(new ArrayList<>(List.of("lastPrize")))
            .prizesCount(1) // one Prize left → this KO wins the game
            .build();
        PlayerBoard p2Board = PlayerBoard.builder().userId(PLAYER2)
            .active(defender)
            .bench(new ArrayList<>(List.of(benched)))
            .build();

        GameContext ctx = GameContext.builder()
            .gameId(GAME_ID).player1Id(PLAYER1).player2Id(PLAYER2).matchType("PVP")
            .board(GameBoard.builder().player1Board(p1Board).player2Board(p2Board).build())
            .build();

        defender.applyDamage(60);
        new KnockOutResolver(new VictoryConditionChecker(), registry)
            .resolveIfKnockedOutImmediate(ctx, defender, attacker);

        assertThat(ctx.isFinished()).isTrue();
        assertThat(ctx.getWinnerId()).isEqualTo(PLAYER1);
        assertThat(ctx.getLoserId()).isEqualTo(PLAYER2);
        assertThat(ctx.getEndReason()).isEqualTo("PRIZES");
        assertThat(p1Board.getPrizesCount()).isZero();

        List<String> eventTypes = ctx.drainEvents().stream()
            .map(GameEvent::getEventType)
            .collect(Collectors.toList());
        assertThat(eventTypes).contains("GAME_OVER");
    }

    // ---- 5) (extra) Victoria por nocaut sin Banca --------------------------

    @Test
    void victoryByKnockout_noBenchedPokemon_opponentWins() {
        CardMapper mapper = new CardMapper();
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of());

        InPlayPokemon attacker = mapper.toInPlay(basicPokemon("na-1", "Attacker", 60, null));
        InPlayPokemon defender = mapper.toInPlay(basicPokemon("nd-1", "Defender", 60, "Colorless"));

        PlayerBoard p1Board = PlayerBoard.builder().userId(PLAYER1)
            .active(attacker)
            .prizes(new ArrayList<>(List.of("p1", "p2", "p3", "p4", "p5", "p6")))
            .prizesCount(6)
            .build();
        // p2 has no Benched Pokemon → losing its Active ends the game.
        PlayerBoard p2Board = PlayerBoard.builder().userId(PLAYER2)
            .active(defender)
            .build();

        GameContext ctx = GameContext.builder()
            .gameId(GAME_ID).player1Id(PLAYER1).player2Id(PLAYER2).matchType("PVP")
            .board(GameBoard.builder().player1Board(p1Board).player2Board(p2Board).build())
            .build();

        defender.applyDamage(60);
        new KnockOutResolver(new VictoryConditionChecker(), registry)
            .resolveIfKnockedOut(ctx, defender, attacker);

        assertThat(ctx.isFinished()).isTrue();
        assertThat(ctx.getWinnerId()).isEqualTo(PLAYER1);
        assertThat(ctx.getEndReason()).isEqualTo("NO_POKEMON");
    }
}
