package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import ar.edu.utn.frc.tup.piii.decks.service.CompetitiveDeckService;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameRequest;
import ar.edu.utn.frc.tup.piii.game.dto.CreateGameResponse;
import ar.edu.utn.frc.tup.piii.game.engine.GameEngine;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import ar.edu.utn.frc.tup.piii.shared.util.AfterCommitExecutor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GameCreationServiceAdditionalTest {

    static final Long BOT_EASY_ID = 1L;
    static final Long BOT_MEDIUM_ID = 2L;
    static final Long BOT_HARD_ID = 3L;

    @Mock private DeckRepository deckRepository;
    @Mock private DeckCardRepository deckCardRepository;
    @Mock private CardRepository cardRepository;
    @Mock private GameRepository gameRepository;
    @Mock private GameEngine gameEngine;
    @Mock private UserRepository userRepository;
    @Mock private CompetitiveDeckService competitiveDeckService;
    @Mock private BotChatService botChatService;
    @Mock private AfterCommitExecutor afterCommitExecutor;
    @Mock private CodemonMetrics metrics;

    @InjectMocks
    private GameCreationServiceImpl service;

    @BeforeEach
    void setUp() {
        User botEasy = new User(); botEasy.setId(BOT_EASY_ID);
        User botMedium = new User(); botMedium.setId(BOT_MEDIUM_ID);
        User botHard = new User(); botHard.setId(BOT_HARD_ID);
        when(userRepository.findByUsername("codemon_bot_easy")).thenReturn(Optional.of(botEasy));
        when(userRepository.findByUsername("codemon_bot_medium")).thenReturn(Optional.of(botMedium));
        when(userRepository.findByUsername("codemon_bot_hard")).thenReturn(Optional.of(botHard));
        service.resolveBotUserIds();
        lenient().doAnswer(invocation -> {
            invocation.<Runnable>getArgument(0).run();
            return null;
        }).when(afterCommitExecutor).execute(any(Runnable.class));
    }

    private Deck humanDeck(Long id, Long userId) {
        return Deck.builder().id(id).userId(userId).name("Human").isStarter(false).build();
    }

    private Deck starterDeck(Long id, String name) {
        return Deck.builder().id(id).userId(null).name(name).isStarter(true).build();
    }

    private Card card(String id) {
        return Card.builder().id(id).name(id).number("1").supertype("Pokémon").build();
    }

    private void stubDeckExpansion(Long deckId, String cardId, int qty) {
        when(deckCardRepository.findByDeckId(deckId))
            .thenReturn(List.of(DeckCard.builder().deckId(deckId).cardId(cardId).quantity(qty).build()));
        when(cardRepository.findAllById(List.of(cardId))).thenReturn(List.of(card(cardId)));
    }

    // -------------------------------------------------------------------------
    // createGame: null request / missing fields
    // -------------------------------------------------------------------------

    @Test
    void createGame_nullRequest_throws400() {
        assertThatThrownBy(() -> service.createGame(42L, null))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void createGame_nullDeckId_throws400() {
        assertThatThrownBy(() -> service.createGame(42L,
            new CreateGameRequest(null, "PVE", "EASY", null, null, null)))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void createGame_nullMatchType_throws400() {
        assertThatThrownBy(() -> service.createGame(42L,
            new CreateGameRequest(10L, null, "EASY", null, null, null)))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    // -------------------------------------------------------------------------
    // createGame: unsupported match type
    // -------------------------------------------------------------------------

    @Test
    void createGame_unsupportedMatchType_throws501() {
        assertThatThrownBy(() -> service.createGame(42L,
            new CreateGameRequest(10L, "TOURNAMENT", null, null, null, null)))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_IMPLEMENTED));
    }

    // -------------------------------------------------------------------------
    // PVE: null difficulty defaults to EASY
    // -------------------------------------------------------------------------

    @Test
    void createGame_pve_nullDifficulty_defaultsToEasy() {
        Long userId = 42L;
        when(deckRepository.findById(10L)).thenReturn(Optional.of(humanDeck(10L, userId)));
        stubDeckExpansion(10L, "xy1-1", 1);

        Deck botDeck = starterDeck(99L, "Starter");
        when(deckRepository.findByUserIdAndIsStarterTrue(BOT_EASY_ID)).thenReturn(List.of(botDeck));
        stubDeckExpansion(99L, "xy1-2", 1);

        when(gameRepository.save(any(Game.class)))
            .thenAnswer(inv -> { Game g = inv.getArgument(0); g.setId(7L); return g; });

        CreateGameResponse response = service.createGame(userId,
            new CreateGameRequest(10L, "PVE", null, null, null, null));

        assertThat(response.gameId()).isEqualTo(7L);
        verify(gameEngine).initializeGame(eq(7L), eq(userId),
            eq(BOT_EASY_ID), eq("PVE"), anyString(), eq("EASY"), any(), any());
    }

    // -------------------------------------------------------------------------
    // ROOM: missing fields
    // -------------------------------------------------------------------------

    @Test
    void createGame_room_missingPlayer2Id_throws400() {
        assertThatThrownBy(() -> service.createGame(42L,
            new CreateGameRequest(10L, "ROOM", null, null, 20L, "ABC123")))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void createGame_room_missingPlayer2DeckId_throws400() {
        assertThatThrownBy(() -> service.createGame(42L,
            new CreateGameRequest(10L, "ROOM", null, 43L, null, "ABC123")))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void createGame_room_missingRoomCode_throws400() {
        assertThatThrownBy(() -> service.createGame(42L,
            new CreateGameRequest(10L, "ROOM", null, 43L, 20L, null)))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    // -------------------------------------------------------------------------
    // ROOM: success path
    // -------------------------------------------------------------------------

    @Test
    void createGame_room_success() {
        Long userId = 42L;
        Long player2Id = 43L;

        Deck p1Deck = Deck.builder().id(10L).userId(userId).name("P1").build();
        Deck p2Deck = Deck.builder().id(20L).userId(player2Id).name("P2").build();
        when(competitiveDeckService.requireValidOwnedDeck(userId, 10L)).thenReturn(p1Deck);
        when(competitiveDeckService.requireValidOwnedDeck(player2Id, 20L)).thenReturn(p2Deck);

        stubDeckExpansion(10L, "xy1-1", 1);
        stubDeckExpansion(20L, "xy1-2", 1);

        when(gameRepository.save(any(Game.class)))
            .thenAnswer(inv -> { Game g = inv.getArgument(0); g.setId(8L); return g; });

        CreateGameResponse response = service.createGame(userId,
            new CreateGameRequest(10L, "ROOM", null, player2Id, 20L, "ABC123"));

        assertThat(response.gameId()).isEqualTo(8L);
        assertThat(response.status()).isEqualTo("ACTIVE");
        verify(gameEngine).initializeGame(eq(8L), eq(userId), eq(player2Id), eq("ROOM"), any(), any());
        verify(metrics).recordGameStarted("ROOM");
    }

    // -------------------------------------------------------------------------
    // QUEUE: missing fields
    // -------------------------------------------------------------------------

    @Test
    void createGame_queue_missingPlayer2DeckId_throws400() {
        assertThatThrownBy(() -> service.createGame(42L,
            new CreateGameRequest(10L, "QUEUE", null, 43L, null, null)))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    // -------------------------------------------------------------------------
    // QUEUE: success path
    // -------------------------------------------------------------------------

    @Test
    void createGame_queue_success() {
        Long userId = 42L;
        Long player2Id = 43L;

        Deck p1Deck = Deck.builder().id(10L).userId(userId).name("P1").build();
        Deck p2Deck = Deck.builder().id(20L).userId(player2Id).name("P2").build();
        when(competitiveDeckService.requireValidOwnedDeck(userId, 10L)).thenReturn(p1Deck);
        when(competitiveDeckService.requireValidOwnedDeck(player2Id, 20L)).thenReturn(p2Deck);

        stubDeckExpansion(10L, "xy1-1", 1);
        stubDeckExpansion(20L, "xy1-2", 1);

        when(gameRepository.save(any(Game.class)))
            .thenAnswer(inv -> { Game g = inv.getArgument(0); g.setId(9L); return g; });

        CreateGameResponse response = service.createGame(userId,
            new CreateGameRequest(10L, "QUEUE", null, player2Id, 20L, null));

        assertThat(response.gameId()).isEqualTo(9L);
        verify(gameEngine).initializeGame(eq(9L), eq(userId), eq(player2Id), eq("QUEUE"), any(), any());
        verify(metrics).recordGameStarted("QUEUE");
    }

    // -------------------------------------------------------------------------
    // expandDeck: empty deck
    // -------------------------------------------------------------------------

    @Test
    void expandDeck_emptyDeck_throws422() {
        when(deckCardRepository.findByDeckId(99L)).thenReturn(List.of());

        assertThatThrownBy(() -> service.expandDeck(99L))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY));
    }

    @Test
    void expandDeck_cardNotFound_throws422() {
        when(deckCardRepository.findByDeckId(99L))
            .thenReturn(List.of(DeckCard.builder().deckId(99L).cardId("missing").quantity(1).build()));
        when(cardRepository.findAllById(List.of("missing"))).thenReturn(List.of());

        assertThatThrownBy(() -> service.expandDeck(99L))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY));
    }

    @Test
    void expandDeck_expandsQuantity() {
        when(deckCardRepository.findByDeckId(10L))
            .thenReturn(List.of(DeckCard.builder().deckId(10L).cardId("xy1-1").quantity(3).build()));
        when(cardRepository.findAllById(List.of("xy1-1"))).thenReturn(List.of(card("xy1-1")));

        List<Card> result = service.expandDeck(10L);
        assertThat(result).hasSize(3);
        assertThat(result).allSatisfy(c -> assertThat(c.getId()).isEqualTo("xy1-1"));
    }

    // -------------------------------------------------------------------------
    // Deck ownership: userId null (global deck) passes
    // -------------------------------------------------------------------------

    @Test
    void createGame_pve_globalDeck_passes() {
        Long userId = 42L;
        Deck globalDeck = Deck.builder().id(10L).userId(null).name("Global").build();
        when(deckRepository.findById(10L)).thenReturn(Optional.of(globalDeck));
        stubDeckExpansion(10L, "xy1-1", 1);

        Deck botDeck = starterDeck(99L, "Starter");
        when(deckRepository.findByUserIdAndIsStarterTrue(BOT_EASY_ID)).thenReturn(List.of(botDeck));
        stubDeckExpansion(99L, "xy1-2", 1);

        when(gameRepository.save(any(Game.class)))
            .thenAnswer(inv -> { Game g = inv.getArgument(0); g.setId(5L); return g; });

        CreateGameResponse response = service.createGame(userId,
            new CreateGameRequest(10L, "PVE", "EASY", null, null, null));
        assertThat(response.gameId()).isEqualTo(5L);
    }

    // -------------------------------------------------------------------------
    // resolveBotUserIds: missing bot user
    // -------------------------------------------------------------------------

    @Test
    void resolveBotUserIds_missingBot_throwsIllegalState() {
        GameCreationServiceImpl freshService = new GameCreationServiceImpl(
            deckRepository, deckCardRepository, cardRepository, gameRepository,
            gameEngine, userRepository, metrics, competitiveDeckService,
            botChatService, afterCommitExecutor);

        when(userRepository.findByUsername("codemon_bot_easy")).thenReturn(Optional.empty());

        assertThatThrownBy(freshService::resolveBotUserIds)
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("codemon_bot_easy");
    }
}
