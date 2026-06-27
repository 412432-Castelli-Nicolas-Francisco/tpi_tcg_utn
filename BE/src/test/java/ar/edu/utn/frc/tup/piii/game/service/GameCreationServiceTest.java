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
import org.mockito.ArgumentCaptor;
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
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GameCreationServiceTest {

    static final Long BOT_USER_ID = 1L;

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
    void setupBotUser() {
        User botEasy = new User();
        botEasy.setId(BOT_USER_ID);
        User botMedium = new User();
        botMedium.setId(BOT_USER_ID + 1);
        User botHard = new User();
        botHard.setId(BOT_USER_ID + 2);
        when(userRepository.findByUsername("codemon_bot_easy")).thenReturn(Optional.of(botEasy));
        when(userRepository.findByUsername("codemon_bot_medium")).thenReturn(Optional.of(botMedium));
        when(userRepository.findByUsername("codemon_bot_hard")).thenReturn(Optional.of(botHard));
        service.resolveBotUserIds();
        lenient().doAnswer(invocation -> {
            invocation.<Runnable>getArgument(0).run();
            return null;
        }).when(afterCommitExecutor).execute(any(Runnable.class));
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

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
    // Tests
    // -------------------------------------------------------------------------

    @Test
    void createGame_pve_persistsGameAndInitializesEngine() {
        Long userId = 42L;
        when(deckRepository.findById(10L)).thenReturn(Optional.of(humanDeck(10L, userId)));
        stubDeckExpansion(10L, "xy1-1", 2);

        Deck starter = starterDeck(99L, "Grass Starter");
        when(deckRepository.findByUserIdAndIsStarterTrue(BOT_USER_ID)).thenReturn(List.of(starter));
        when(deckCardRepository.findByDeckId(99L))
            .thenReturn(List.of(DeckCard.builder().deckId(99L).cardId("xy1-2").quantity(1).build()));
        when(cardRepository.findAllById(List.of("xy1-2"))).thenReturn(List.of(card("xy1-2")));

        when(gameRepository.save(any(Game.class)))
            .thenAnswer(inv -> { Game g = inv.getArgument(0); g.setId(7L); return g; });

        CreateGameResponse response = service.createGame(userId,
            new CreateGameRequest(10L, "PVE", "EASY", null, null, null, null));

        assertThat(response.gameId()).isEqualTo(7L);
        assertThat(response.status()).isEqualTo("ACTIVE");

        ArgumentCaptor<Game> gameCaptor = ArgumentCaptor.forClass(Game.class);
        verify(gameRepository).save(gameCaptor.capture());
        Game saved = gameCaptor.getValue();
        assertThat(saved.getMatchType()).isEqualTo("PVE");
        assertThat(saved.getPlayer1Id()).isEqualTo(userId);
        assertThat(saved.getPlayer1DeckId()).isEqualTo(10L);
        assertThat(saved.getPlayer2Id()).isEqualTo(BOT_USER_ID);
        assertThat(saved.getPlayer2DeckId()).isEqualTo(99L);
        assertThat(saved.getStatus()).isEqualTo("ACTIVE");
        assertThat(saved.getBotDifficulty()).isEqualTo("EASY");
        assertThat(saved.getBotPersonality()).isIn(
            "HERNAN", "SANTORO", "RAMIRO", "JOAQUIN", "FABIO", "JUANSE", "MARTIN");

        // Engine must be invoked AFTER the game row is persisted
        verify(gameEngine).initializeGame(eq(7L), eq(userId),
            eq(BOT_USER_ID), eq("PVE"), anyString(), eq("EASY"), any(), any());
        verify(botChatService).onGameCreated(saved);
    }

    @Test
    void createGame_queue_missingPlayer2_throws400() {
        assertThatThrownBy(() -> service.createGame(42L,
                new CreateGameRequest(10L, "QUEUE", null, null, null, null, null)))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));

        verify(gameRepository, never()).save(any());
        verify(gameEngine, never()).initializeGame(anyLong(), anyLong(), anyLong(), anyString(), any(), any());
    }

    @Test
    void createGame_deckNotFound_throws404() {
        when(deckRepository.findById(404L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.createGame(42L,
                new CreateGameRequest(404L, "PVE", "EASY", null, null, null, null)))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));

        verify(gameRepository, never()).save(any());
    }

    @Test
    void createGame_pve_botDeckSelectedFromStarters() {
        when(deckRepository.findById(10L)).thenReturn(Optional.of(humanDeck(10L, 42L)));

        Deck grass = starterDeck(91L, "Grass");
        Deck fire = starterDeck(92L, "Fire");
        Deck water = starterDeck(93L, "Water");
        when(deckRepository.findByUserIdAndIsStarterTrue(BOT_USER_ID)).thenReturn(List.of(grass, fire, water));

        // Same DeckCard list regardless of deck id — keeps stubs minimal
        when(deckCardRepository.findByDeckId(anyLong()))
            .thenReturn(List.of(DeckCard.builder().cardId("xy1-1").quantity(1).build()));
        when(cardRepository.findAllById(List.of("xy1-1"))).thenReturn(List.of(card("xy1-1")));

        when(gameRepository.save(any(Game.class)))
            .thenAnswer(inv -> { Game g = inv.getArgument(0); g.setId(1L); return g; });

        service.createGame(42L, new CreateGameRequest(10L, "PVE", "EASY", null, null, null, null));

        ArgumentCaptor<Game> captor = ArgumentCaptor.forClass(Game.class);
        verify(gameRepository).save(captor.capture());
        assertThat(captor.getValue().getPlayer2DeckId()).isIn(91L, 92L, 93L);
    }

    @Test
    void createGame_noStarters_throws503() {
        when(deckRepository.findById(10L)).thenReturn(Optional.of(humanDeck(10L, 42L)));
        stubDeckExpansion(10L, "xy1-1", 1);
        when(deckRepository.findByUserIdAndIsStarterTrue(BOT_USER_ID)).thenReturn(List.of());

        assertThatThrownBy(() -> service.createGame(42L,
                new CreateGameRequest(10L, "PVE", "EASY", null, null, null, null)))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }

    @Test
    void createGame_deckBelongsToAnotherUser_throws403() {
        when(deckRepository.findById(10L)).thenReturn(Optional.of(humanDeck(10L, 99L)));

        assertThatThrownBy(() -> service.createGame(42L,
                new CreateGameRequest(10L, "PVE", "EASY", null, null, null, null)))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void createGame_pve_medium_routesToMediumBot() {
        Long mediumBotId = BOT_USER_ID + 1;
        when(deckRepository.findById(10L)).thenReturn(Optional.of(humanDeck(10L, 42L)));
        stubDeckExpansion(10L, "xy1-1", 1);

        Deck botDeck = starterDeck(50L, "Grass");
        when(deckRepository.findByUserIdAndIsStarterTrue(mediumBotId)).thenReturn(List.of(botDeck));
        when(deckCardRepository.findByDeckId(50L))
            .thenReturn(List.of(DeckCard.builder().cardId("xy1-1").quantity(1).build()));
        when(cardRepository.findAllById(List.of("xy1-1"))).thenReturn(List.of(card("xy1-1")));
        when(gameRepository.save(any(Game.class)))
            .thenAnswer(inv -> { Game g = inv.getArgument(0); g.setId(2L); return g; });

        service.createGame(42L, new CreateGameRequest(10L, "PVE", "MEDIUM", null, null, null, null));

        ArgumentCaptor<Game> captor = ArgumentCaptor.forClass(Game.class);
        verify(gameRepository).save(captor.capture());
        assertThat(captor.getValue().getPlayer2Id()).isEqualTo(mediumBotId);
        assertThat(captor.getValue().getBotDifficulty()).isEqualTo("MEDIUM");
    }

    @Test
    void createGame_pve_hard_routesToHardBot() {
        Long hardBotId = BOT_USER_ID + 2;
        when(deckRepository.findById(10L)).thenReturn(Optional.of(humanDeck(10L, 42L)));
        stubDeckExpansion(10L, "xy1-1", 1);

        Deck hardDeck = starterDeck(60L, "HARD - Yveltal Darkness");
        when(deckRepository.findByUserIdAndIsStarterTrue(hardBotId)).thenReturn(List.of(hardDeck));
        when(deckCardRepository.findByDeckId(60L))
            .thenReturn(List.of(DeckCard.builder().cardId("xy1-79").quantity(1).build()));
        when(cardRepository.findAllById(List.of("xy1-79"))).thenReturn(List.of(card("xy1-79")));
        when(gameRepository.save(any(Game.class)))
            .thenAnswer(inv -> { Game g = inv.getArgument(0); g.setId(3L); return g; });

        service.createGame(42L, new CreateGameRequest(10L, "PVE", "HARD", null, null, null, null));

        ArgumentCaptor<Game> captor = ArgumentCaptor.forClass(Game.class);
        verify(gameRepository).save(captor.capture());
        assertThat(captor.getValue().getPlayer2Id()).isEqualTo(hardBotId);
        assertThat(captor.getValue().getBotDifficulty()).isEqualTo("HARD");
    }

    @Test
    void createGame_pve_invalidDifficulty_throws422() {
        assertThatThrownBy(() -> service.createGame(42L,
                new CreateGameRequest(10L, "PVE", "ULTRA_HARD", null, null, null, null)))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY));

        verify(gameRepository, never()).save(any());
    }
}
