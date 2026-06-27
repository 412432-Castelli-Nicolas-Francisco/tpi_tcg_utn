package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.bot.BotTurnService;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.port.AttackEffectRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.EventPublisherPort;
import ar.edu.utn.frc.tup.piii.game.engine.port.MatchClosurePort;
import ar.edu.utn.frc.tup.piii.game.engine.port.SnapshotRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.state.PendingMulliganReveal;
import ar.edu.utn.frc.tup.piii.game.engine.state.SetupSubPhase;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.integration.support.locks.LockRegistry;
import org.springframework.scheduling.TaskScheduler;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.*;
import java.util.concurrent.locks.Lock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
public class GameEngineDriveBotTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;
    private static final Long GAME_ID = 1L;

    @Mock private SnapshotRepositoryPort snapshotRepo;
    @Mock private EventPublisherPort eventPublisher;
    @Mock private LockRegistry lockRegistry;
    @Mock private GameRepository gameRepository;
    @Mock private MatchClosurePort matchClosurePort;
    @Mock private AttackEffectRepositoryPort attackEffectRepo;
    @Mock private TaskScheduler taskScheduler;
    @Mock private BotTurnService botTurnService;

    private GameEngine engine;

    @BeforeEach
    void setUp() throws Exception {
        Lock mockLock = mock(Lock.class);
        when(lockRegistry.obtain(anyString())).thenReturn(mockLock);

        engine = new GameEngine(
            new CardHandlerRegistry(List.of()),
            snapshotRepo,
            eventPublisher,
            lockRegistry,
            attackEffectRepo,
            matchClosurePort,
            gameRepository,
            taskScheduler,
            "test"
        );

        // Inject the mocked BotTurnService using reflection
        Field field = GameEngine.class.getDeclaredField("botTurnService");
        field.setAccessible(true);
        field.set(engine, botTurnService);

        // Stub the default game lookup
        Game game = Game.builder()
            .id(GAME_ID)
            .player1Id(P1)
            .player2Id(P2)
            .status("ACTIVE")
            .consecutiveTimeoutsP1(0)
            .consecutiveTimeoutsP2(0)
            .build();
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(game));
    }

    private void invokeDriveBot(Long gameId) throws Exception {
        Method method = GameEngine.class.getDeclaredMethod("driveBot", Long.class);
        method.setAccessible(true);
        method.invoke(engine, gameId);
    }

    private boolean invokeIsBasicPokemon(Card card) throws Exception {
        Method method = GameEngine.class.getDeclaredMethod("isBasicPokemon", Card.class);
        method.setAccessible(true);
        return (Boolean) method.invoke(engine, card);
    }

    private GameContext buildPveContext(String stateName) {
        return GameContext.builder()
            .gameId(GAME_ID)
            .player1Id(P1)
            .player2Id(P2)
            .matchType("PVE")
            .currentStateName(stateName)
            .cardLookup(new HashMap<>())
            .board(GameBoard.builder()
                .player1Board(PlayerBoard.builder().userId(P1).hand(new ArrayList<>()).deck(new ArrayList<>()).prizes(new ArrayList<>()).build())
                .player2Board(PlayerBoard.builder().userId(P2).hand(new ArrayList<>()).deck(new ArrayList<>()).prizes(new ArrayList<>()).build())
                .build())
            .build();
    }

    @Test
    void testIsBasicPokemon() throws Exception {
        // card == null
        assertThat(invokeIsBasicPokemon(null)).isFalse();

        // not Pokemon supertype
        Card card = new Card();
        card.setSupertype("Trainer");
        assertThat(invokeIsBasicPokemon(card)).isFalse();

        // supertype Pokemon, null subtypes
        card.setSupertype("Pokemon");
        card.setSubtypes(null);
        assertThat(invokeIsBasicPokemon(card)).isFalse();

        // supertype Pokemon, empty subtypes
        card.setSubtypes(List.of());
        assertThat(invokeIsBasicPokemon(card)).isFalse();

        // supertype Pokemon, basic but also restored
        card.setSubtypes(List.of("Basic", "Restored"));
        assertThat(invokeIsBasicPokemon(card)).isFalse();

        // supertype Pokemon, basic, not restored, has pre-evolution
        card.setSubtypes(List.of("Basic"));
        card.setEvolvesFrom("Pikachu");
        assertThat(invokeIsBasicPokemon(card)).isFalse();

        // supertype Pokemon, basic, not restored, no pre-evolution (blank)
        card.setEvolvesFrom(" ");
        assertThat(invokeIsBasicPokemon(card)).isTrue();

        // supertype Pokemon, basic, not restored, no pre-evolution (null)
        card.setEvolvesFrom(null);
        assertThat(invokeIsBasicPokemon(card)).isTrue();
    }

    @Test
    void testDriveBot_nullContext() throws Exception {
        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.empty());
        invokeDriveBot(GAME_ID);
        verify(snapshotRepo, times(1)).loadLatest(GAME_ID);
        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_finishedGame() throws Exception {
        GameContext ctx = GameContext.builder().gameId(GAME_ID).finished(true).build();
        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx));
        invokeDriveBot(GAME_ID);
        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_nonPveMatch() throws Exception {
        GameContext ctx = GameContext.builder().gameId(GAME_ID).finished(false).matchType("PVP").build();
        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx));
        invokeDriveBot(GAME_ID);
        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_setup_awaitingClientReady_botNotReady() throws Exception {
        GameContext ctx1 = buildPveContext("SETUP");
        ctx1.setSetupSubPhase(SetupSubPhase.AWAITING_CLIENT_READY);
        ctx1.setClientReadyPlayerIds(new HashSet<>(List.of(P1))); // only P1 is ready

        // We return ctx1 for the initial load and the load inside processActionInternal, then Optional.empty()
        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1), Optional.of(ctx1), Optional.empty());

        invokeDriveBot(GAME_ID);

        // We verify that the bot sent CLIENT_READY
        verify(snapshotRepo, atLeastOnce()).save(eq(GAME_ID), eq(ctx1));
        assertThat(ctx1.getClientReadyPlayerIds()).contains(P2);
    }

    @Test
    void testDriveBot_setup_mulliganRevealPending_noReveals() throws Exception {
        GameContext ctx1 = buildPveContext("SETUP");
        ctx1.setSetupSubPhase(SetupSubPhase.MULLIGAN_REVEAL_PENDING);
        ctx1.setPendingMulliganReveals(null);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        // Should return early and not crash
        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_setup_mulliganRevealPending_ackPendingReveals() throws Exception {
        GameContext ctx1 = buildPveContext("SETUP");
        ctx1.setSetupSubPhase(SetupSubPhase.MULLIGAN_REVEAL_PENDING);

        PendingMulliganReveal reveal = PendingMulliganReveal.builder()
            .revealId("rev-1")
            .playerId(P1) // hand of P1 is revealed to P2 (bot)
            .acknowledged(false)
            .build();

        Map<Long, PendingMulliganReveal> reveals = new HashMap<>();
        reveals.put(P1, reveal);
        ctx1.setPendingMulliganReveals(reveals);

        // When loadLatest is called:
        // 1. Initial load
        // 2. processActionInternal loads it
        // 3. Post-action check loads it
        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1), Optional.of(ctx1), Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        // Bot should have acknowledged the reveal
        assertThat(reveal.isAcknowledged()).isTrue();
    }

    @Test
    void testDriveBot_setup_mulliganRevealPending_ackOurselves_skipped() throws Exception {
        GameContext ctx1 = buildPveContext("SETUP");
        ctx1.setSetupSubPhase(SetupSubPhase.MULLIGAN_REVEAL_PENDING);

        PendingMulliganReveal reveal = PendingMulliganReveal.builder()
            .revealId("rev-1")
            .playerId(P2) // hand of P2 (bot) is revealed to P1, so P1 needs to ack it
            .acknowledged(false)
            .build();

        Map<Long, PendingMulliganReveal> reveals = new HashMap<>();
        reveals.put(P2, reveal);
        ctx1.setPendingMulliganReveals(reveals);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        // Bot should NOT acknowledge its own reveal
        assertThat(reveal.isAcknowledged()).isFalse();
    }

    @Test
    void testDriveBot_setup_runBotSetup_noBasics() throws Exception {
        GameContext ctx1 = buildPveContext("SETUP");
        ctx1.setSetupSubPhase(SetupSubPhase.PLACEMENT);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        // Since hand is empty (no basics), it logs error and returns
        assertThat(ctx1.getSetupConfirmedPlayerIds()).doesNotContain(P2);
    }

    @Test
    void testDriveBot_setup_runBotSetup_hasBasics() throws Exception {
        GameContext ctx1 = buildPveContext("SETUP");
        ctx1.setSetupSubPhase(SetupSubPhase.PLACEMENT);

        // Hand has 7 cards to cover loops and limit of 5 bench cards
        PlayerBoard botBoard = ctx1.getPlayerBoard(P2);
        for (int i = 1; i <= 7; i++) {
            String cardId = "card-" + i;
            botBoard.getHand().add(cardId);

            Card basicCard = new Card();
            basicCard.setId(cardId);
            basicCard.setSupertype("Pokemon");
            basicCard.setSubtypes(List.of("Basic"));
            ctx1.getCardLookup().put(cardId, basicCard);
        }

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        // Bot should place active, place up to 5 bench, and confirm setup
        assertThat(botBoard.getActive()).isNotNull();
        assertThat(botBoard.getActive().getCardId()).isEqualTo("card-1");
        assertThat(botBoard.getBench()).hasSize(5); // limit is 5
        assertThat(ctx1.getSetupConfirmedPlayerIds()).contains(P2);
    }

    @Test
    void testDriveBot_awaitFirstPlayerChoice_botIsWinner() throws Exception {
        GameContext ctx1 = buildPveContext("AWAIT_FIRST_PLAYER_CHOICE");
        ctx1.setCoinFlipWinnerId(P2); // bot is coin flip winner

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1), Optional.of(ctx1), Optional.empty());

        invokeDriveBot(GAME_ID);

        // Bot should have completed CHOOSE_FIRST_PLAYER action
        verify(snapshotRepo, atLeastOnce()).save(eq(GAME_ID), eq(ctx1));
    }

    @Test
    void testDriveBot_turn_awaitingBenchSelection_botAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingBenchSelection(true);
        ctx1.setAwaitingBenchSelectionPlayerId(P2); // bot is awaiting

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verify(botTurnService, times(1)).executeBotTurn(any());
    }

    @Test
    void testDriveBot_turn_awaitingBenchSelection_humanAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingBenchSelection(true);
        ctx1.setAwaitingBenchSelectionPlayerId(P1); // human is awaiting

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_turn_awaitingAttachSelection_botAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingAttachSelection(true);
        ctx1.setAwaitingAttachSelectionPlayerId(P2);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verify(botTurnService, times(1)).executeBotTurn(any());
    }

    @Test
    void testDriveBot_turn_awaitingAttachSelection_humanAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingAttachSelection(true);
        ctx1.setAwaitingAttachSelectionPlayerId(P1);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_turn_awaitingEnergyMoveSelection_botAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingEnergyMoveSelection(true);
        ctx1.setAwaitingEnergyMovePlayerId(P2);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verify(botTurnService, times(1)).executeBotTurn(any());
    }

    @Test
    void testDriveBot_turn_awaitingEnergyMoveSelection_humanAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingEnergyMoveSelection(true);
        ctx1.setAwaitingEnergyMovePlayerId(P1);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_turn_awaitingSwitchSelection_botAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingSwitchSelection(true);
        ctx1.setAwaitingSwitchPlayerId(P2);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verify(botTurnService, times(1)).executeBotTurn(any());
    }

    @Test
    void testDriveBot_turn_awaitingSwitchSelection_humanAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingSwitchSelection(true);
        ctx1.setAwaitingSwitchPlayerId(P1);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_turn_awaitingDeckSearchSelection_botAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingDeckSearchSelection(true);
        ctx1.setAwaitingDeckSearchPlayerId(P2);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verify(botTurnService, times(1)).executeBotTurn(any());
    }

    @Test
    void testDriveBot_turn_awaitingDeckSearchSelection_humanAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingDeckSearchSelection(true);
        ctx1.setAwaitingDeckSearchPlayerId(P1);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_turn_awaitingReplacement_botAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingReplacement(true);
        ctx1.setAwaitingReplacementPlayerId(P2);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verify(botTurnService, times(1)).executeBotTurn(any());
    }

    @Test
    void testDriveBot_turn_awaitingReplacement_humanAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingReplacement(true);
        ctx1.setAwaitingReplacementPlayerId(P1);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_turn_awaitingPrize_botAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingPrize(true);
        ctx1.setAwaitingPrizePlayerId(P2);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verify(botTurnService, times(1)).executeBotTurn(any());
    }

    @Test
    void testDriveBot_turn_awaitingPrize_humanAwaiting() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setAwaitingPrize(true);
        ctx1.setAwaitingPrizePlayerId(P1);

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_turn_normal_botTurn() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setCurrentTurnPlayerId(P2); // bot turn

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verify(botTurnService, times(1)).executeBotTurn(any());
    }

    @Test
    void testDriveBot_turn_normal_humanTurn() throws Exception {
        GameContext ctx1 = buildPveContext("MAIN_PHASE");
        ctx1.setCurrentTurnPlayerId(P1); // human turn

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verifyNoInteractions(botTurnService);
    }

    @Test
    void testDriveBot_turn_botTurnButSetupState() throws Exception {
        GameContext ctx1 = buildPveContext("SETUP");
        ctx1.setCurrentTurnPlayerId(P2); // bot turn, but setup state

        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx1));

        invokeDriveBot(GAME_ID);

        verifyNoInteractions(botTurnService);
    }

    private List<Card> buildDummyDeck(int size) {
        List<Card> deck = new ArrayList<>();
        for (int i = 0; i < size; i++) {
            Card card = new Card();
            card.setId("card-" + UUID.randomUUID().toString());
            card.setName("Dummy Card");
            card.setSupertype("Energy");
            deck.add(card);
        }
        return deck;
    }

    @Test
    void testInitializeGame_overloads() {
        List<Card> p1Deck = buildDummyDeck(60);
        List<Card> p2Deck = buildDummyDeck(60);

        // 1. First overload: 6 parameters
        GameContext ctx1 = engine.initializeGame(GAME_ID, P1, P2, "PVE", p1Deck, p2Deck);
        assertThat(ctx1).isNotNull();
        assertThat(ctx1.getGameId()).isEqualTo(GAME_ID);
        assertThat(ctx1.getPlayer1Id()).isEqualTo(P1);
        assertThat(ctx1.getPlayer2Id()).isEqualTo(P2);
        assertThat(ctx1.getMatchType()).isEqualTo("PVE");
        assertThat(ctx1.getBotPersonality()).isNull();
        assertThat(ctx1.getBotDifficulty()).isNull();

        // 2. Second overload: 7 parameters
        GameContext ctx2 = engine.initializeGame(GAME_ID, P1, P2, "PVE", "Aggressive", p1Deck, p2Deck);
        assertThat(ctx2).isNotNull();
        assertThat(ctx2.getBotPersonality()).isEqualTo("Aggressive");
        assertThat(ctx2.getBotDifficulty()).isNull();

        // 3. Third overload: 8 parameters
        GameContext ctx3 = engine.initializeGame(GAME_ID, P1, P2, "PVE", "Aggressive", "Hard", p1Deck, p2Deck);
        assertThat(ctx3).isNotNull();
        assertThat(ctx3.getBotPersonality()).isEqualTo("Aggressive");
        assertThat(ctx3.getBotDifficulty()).isEqualTo("Hard");
    }

    @Test
    void testLoadContextForBot() throws Exception {
        // case A: context is null
        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.empty());
        Method loadContextForBotMethod = GameEngine.class.getDeclaredMethod("loadContextForBot", long.class);
        loadContextForBotMethod.setAccessible(true);
        Object resultNull = loadContextForBotMethod.invoke(engine, GAME_ID);
        assertThat(resultNull).isNull();

        // case B: context exists
        GameContext ctx = buildPveContext("MAIN_PHASE");
        when(snapshotRepo.loadLatest(GAME_ID)).thenReturn(Optional.of(ctx));
        Object resultNonNull = loadContextForBotMethod.invoke(engine, GAME_ID);
        assertThat(resultNonNull).isNotNull();
        assertThat(((GameContext) resultNonNull).getRandomizer()).isNotNull();
    }

    @Test
    void testPublishStateSyncToBothPlayers_simple() throws Exception {
        GameContext ctx = buildPveContext("MAIN_PHASE");
        Method publishMethod = GameEngine.class.getDeclaredMethod("publishStateSyncToBothPlayers", GameContext.class);
        publishMethod.setAccessible(true);
        publishMethod.invoke(engine, ctx);

        // verify state sync events were published
        verify(eventPublisher, atLeastOnce()).publish(any());
    }
}
