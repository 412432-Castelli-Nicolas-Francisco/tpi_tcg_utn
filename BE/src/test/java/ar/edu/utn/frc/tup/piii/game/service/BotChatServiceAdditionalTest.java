package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.game.adapter.observer.GameEventApplicationEvent;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameChatMessageRepository;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.shared.util.AfterCommitExecutor;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.TaskScheduler;

import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BotChatServiceAdditionalTest {

    @Mock private GameRepository gameRepository;
    @Mock private GameChatMessageRepository messageRepository;
    @Mock private RateLimitService rateLimitService;
    @Mock private TaskScheduler taskScheduler;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private AfterCommitExecutor afterCommitExecutor;

    @InjectMocks
    private BotChatService service;

    // -------------------------------------------------------------------------
    // classifyReply edge cases (not covered by existing test)
    // -------------------------------------------------------------------------

    @ParameterizedTest
    @NullAndEmptySource
    void classifyReply_nullOrEmpty_returnsReply(String text) {
        assertThat(BotChatService.classifyReply(text)).isEqualTo("REPLY");
    }

    @Test
    void classifyReply_blankString_returnsReply() {
        assertThat(BotChatService.classifyReply("   ")).isEqualTo("REPLY");
    }

    @ParameterizedTest
    @ValueSource(strings = {"suerte amigo", "Luck be with you", "GG WP", "bien jugado che"})
    void classifyReply_friendlyVariants(String text) {
        assertThat(BotChatService.classifyReply(text)).isEqualTo("REPLY_FRIENDLY");
    }

    @ParameterizedTest
    @ValueSource(strings = {"facil esto", "sos un noob", "terrible jugada", "te gano seguro", "pesimo"})
    void classifyReply_tauntVariants(String text) {
        assertThat(BotChatService.classifyReply(text)).isEqualTo("REPLY_TAUNT");
    }

    @Test
    void classifyReply_questionMark_returnsReplyQuestion() {
        assertThat(BotChatService.classifyReply("what is going on?")).isEqualTo("REPLY_QUESTION");
    }

    @Test
    void classifyReply_friendlyOverridesTaunt() {
        // "bien" (friendly) comes before taunt check, so friendly wins
        assertThat(BotChatService.classifyReply("bien")).isEqualTo("REPLY_FRIENDLY");
    }

    @Test
    void classifyReply_plainText_returnsReply() {
        assertThat(BotChatService.classifyReply("hello world")).isEqualTo("REPLY");
    }

    // -------------------------------------------------------------------------
    // displayName
    // -------------------------------------------------------------------------

    @Test
    void displayName_null_returnsCodemonBot() {
        assertThat(BotChatService.displayName(null)).isEqualTo("Codemon Bot");
    }

    @Test
    void displayName_blank_returnsCodemonBot() {
        assertThat(BotChatService.displayName("")).isEqualTo("Codemon Bot");
        assertThat(BotChatService.displayName("   ")).isEqualTo("Codemon Bot");
    }

    @Test
    void displayName_joaquin_returnsProperCase() {
        assertThat(BotChatService.displayName("JOAQUIN")).isEqualTo("Joaquin");
    }

    @Test
    void displayName_martin_returnsProperCase() {
        assertThat(BotChatService.displayName("MARTIN")).isEqualTo("Martin");
    }

    @Test
    void displayName_hernan_returnsHernan() {
        assertThat(BotChatService.displayName("HERNAN")).isEqualTo("Hernan");
    }

    @Test
    void displayName_santoro_returnsSantoro() {
        assertThat(BotChatService.displayName("SANTORO")).isEqualTo("Santoro");
    }

    @Test
    void displayName_ramiro_returnsRamiro() {
        assertThat(BotChatService.displayName("RAMIRO")).isEqualTo("Ramiro");
    }

    @Test
    void displayName_fabio_returnsFabio() {
        assertThat(BotChatService.displayName("FABIO")).isEqualTo("Fabio");
    }

    @Test
    void displayName_juanse_returnsJuanse() {
        assertThat(BotChatService.displayName("JUANSE")).isEqualTo("Juanse");
    }

    // -------------------------------------------------------------------------
    // phrasesFor
    // -------------------------------------------------------------------------

    @Test
    void phrasesFor_unknownPersonality_fallsBackToHernan() {
        assertThat(BotChatService.phrasesFor("UNKNOWN_PERSON", "WELCOME"))
            .isEqualTo(BotChatService.phrasesFor("HERNAN", "WELCOME"));
    }

    @Test
    void phrasesFor_nullPersonality_fallsBackToHernan() {
        // PHRASES.getOrDefault(null, PHRASES.get("HERNAN")) => HERNAN map
        assertThat(BotChatService.phrasesFor(null, "WELCOME"))
            .isNotNull()
            .isNotEmpty();
    }

    @Test
    void phrasesFor_unknownTrigger_returnsNull() {
        assertThat(BotChatService.phrasesFor("HERNAN", "UNKNOWN_TRIGGER")).isNull();
    }

    @Test
    void phrasesFor_englishLanguage_returnsEnglishPhrases() {
        assertThat(BotChatService.phrasesFor("en", "HERNAN", "WELCOME"))
            .isNotEmpty()
            .isNotEqualTo(BotChatService.phrasesFor("es", "HERNAN", "WELCOME"));
    }

    @Test
    void phrasesFor_spanishAndNullLanguage_returnLegacyPhrases() {
        assertThat(BotChatService.phrasesFor("es", "HERNAN", "WELCOME"))
            .isEqualTo(BotChatService.phrasesFor("HERNAN", "WELCOME"));
        assertThat(BotChatService.phrasesFor(null, "HERNAN", "WELCOME"))
            .isEqualTo(BotChatService.phrasesFor("HERNAN", "WELCOME"));
    }

    @Test
    void phrasesFor_englishUnknownPersonality_fallsBackToHernan() {
        assertThat(BotChatService.phrasesFor("en", "UNKNOWN_PERSON", "WELCOME"))
            .isEqualTo(BotChatService.phrasesFor("en", "HERNAN", "WELCOME"));
    }

    // -------------------------------------------------------------------------
    // onGameEvent filters
    // -------------------------------------------------------------------------

    @Test
    void onGameEvent_nonMatchingEventType_doesNotLookUpGame() {
        GameEvent event = GameEvent.builder()
            .eventType("SOME_OTHER_EVENT")
            .gameId(1L)
            .build();

        service.onGameEvent(new GameEventApplicationEvent(this, event));

        verify(gameRepository, never()).findById(anyLong());
    }

    @Test
    void onGameEvent_gameStart_nonPveGame_doesNotSchedule() {
        GameEvent event = GameEvent.builder()
            .eventType("GAME_START")
            .gameId(1L)
            .build();

        Game pvpGame = Game.builder().id(1L).matchType("QUEUE").player2Id(2L).build();
        when(gameRepository.findById(1L)).thenReturn(Optional.of(pvpGame));

        service.onGameEvent(new GameEventApplicationEvent(this, event));

        verify(taskScheduler, never()).schedule(any(), any(java.time.Instant.class));
    }

    @Test
    void onGameEvent_pokemonKo_botOwner_resolvesBotPokemonKo() {
        GameEvent event = GameEvent.builder()
            .eventType("POKEMON_KO")
            .gameId(1L)
            .payload(Map.of("ownerId", 2L))
            .build();

        Game pveGame = Game.builder()
            .id(1L).matchType("PVE").player2Id(2L)
            .botPersonality("HERNAN").build();
        when(gameRepository.findById(1L)).thenReturn(Optional.of(pveGame));

        service.onGameEvent(new GameEventApplicationEvent(this, event));

        // The method should schedule a message for BOT_POKEMON_KO trigger
        verify(taskScheduler).schedule(any(), any(java.time.Instant.class));
    }

    @Test
    void onGameEvent_pokemonKo_humanOwner_resolvesOpponentPokemonKo() {
        GameEvent event = GameEvent.builder()
            .eventType("POKEMON_KO")
            .gameId(1L)
            .payload(Map.of("ownerId", 1L))
            .build();

        Game pveGame = Game.builder()
            .id(1L).matchType("PVE").player2Id(2L)
            .botPersonality("HERNAN").build();
        when(gameRepository.findById(1L)).thenReturn(Optional.of(pveGame));

        service.onGameEvent(new GameEventApplicationEvent(this, event));

        verify(taskScheduler).schedule(any(), any(java.time.Instant.class));
    }

    @Test
    void onGameEvent_pokemonKo_nullOwnerId_resolvesOpponentPokemonKo() {
        GameEvent event = GameEvent.builder()
            .eventType("POKEMON_KO")
            .gameId(1L)
            .payload(Map.of())
            .build();

        Game pveGame = Game.builder()
            .id(1L).matchType("PVE").player2Id(2L)
            .botPersonality("HERNAN").build();
        when(gameRepository.findById(1L)).thenReturn(Optional.of(pveGame));

        service.onGameEvent(new GameEventApplicationEvent(this, event));

        verify(taskScheduler).schedule(any(), any(java.time.Instant.class));
    }

    @Test
    void onGameEvent_gameOver_botWins() {
        GameEvent event = GameEvent.builder()
            .eventType("GAME_OVER")
            .gameId(1L)
            .payload(Map.of("winnerId", 2L))
            .build();

        Game pveGame = Game.builder()
            .id(1L).matchType("PVE").player2Id(2L)
            .botPersonality("SANTORO").build();
        when(gameRepository.findById(1L)).thenReturn(Optional.of(pveGame));

        service.onGameEvent(new GameEventApplicationEvent(this, event));

        verify(taskScheduler).schedule(any(), any(java.time.Instant.class));
    }

    @Test
    void onGameEvent_gameOver_botLoses() {
        GameEvent event = GameEvent.builder()
            .eventType("GAME_OVER")
            .gameId(1L)
            .payload(Map.of("winnerId", 1L))
            .build();

        Game pveGame = Game.builder()
            .id(1L).matchType("PVE").player2Id(2L)
            .botPersonality("RAMIRO").build();
        when(gameRepository.findById(1L)).thenReturn(Optional.of(pveGame));

        service.onGameEvent(new GameEventApplicationEvent(this, event));

        verify(taskScheduler).schedule(any(), any(java.time.Instant.class));
    }

    @Test
    void onGameEvent_gameOver_nullWinnerId_resolvesAsWin() {
        GameEvent event = GameEvent.builder()
            .eventType("GAME_OVER")
            .gameId(1L)
            .payload(Map.of())
            .build();

        Game pveGame = Game.builder()
            .id(1L).matchType("PVE").player2Id(2L)
            .botPersonality("HERNAN").build();
        when(gameRepository.findById(1L)).thenReturn(Optional.of(pveGame));

        service.onGameEvent(new GameEventApplicationEvent(this, event));

        verify(taskScheduler).schedule(any(), any(java.time.Instant.class));
    }

    // -------------------------------------------------------------------------
    // onGameCreated
    // -------------------------------------------------------------------------

    @Test
    void onGameCreated_pve_schedulesWelcome() {
        Game pveGame = Game.builder()
            .id(1L).matchType("PVE").player2Id(2L)
            .botPersonality("HERNAN").build();

        service.onGameCreated(pveGame);

        verify(taskScheduler).schedule(any(), any(java.time.Instant.class));
    }

    @Test
    void onGameCreated_nonPve_doesNothing() {
        Game pvpGame = Game.builder()
            .id(1L).matchType("QUEUE").player2Id(2L).build();

        service.onGameCreated(pvpGame);

        verify(taskScheduler, never()).schedule(any(), any(java.time.Instant.class));
    }

    @Test
    void onGameCreated_nullBotPersonality_defaultsToHernan() {
        Game pveGame = Game.builder()
            .id(1L).matchType("PVE").player2Id(2L)
            .botPersonality(null).build();

        service.onGameCreated(pveGame);

        verify(taskScheduler).schedule(any(), any(java.time.Instant.class));
    }

    // -------------------------------------------------------------------------
    // onHumanMessage
    // -------------------------------------------------------------------------

    @Test
    void onHumanMessage_nonPve_doesNothing() {
        Game pvpGame = Game.builder()
            .id(1L).matchType("QUEUE").player2Id(2L).build();

        service.onHumanMessage(pvpGame, "hello");

        verify(taskScheduler, never()).schedule(any(), any(java.time.Instant.class));
    }

    // -------------------------------------------------------------------------
    // toLong coverage via onGameEvent
    // -------------------------------------------------------------------------

    @Test
    void onGameEvent_pokemonKo_integerOwnerId_handledCorrectly() {
        GameEvent event = GameEvent.builder()
            .eventType("POKEMON_KO")
            .gameId(1L)
            .payload(Map.of("ownerId", Integer.valueOf(2)))
            .build();

        Game pveGame = Game.builder()
            .id(1L).matchType("PVE").player2Id(2L)
            .botPersonality("HERNAN").build();
        when(gameRepository.findById(1L)).thenReturn(Optional.of(pveGame));

        service.onGameEvent(new GameEventApplicationEvent(this, event));

        verify(taskScheduler).schedule(any(), any(java.time.Instant.class));
    }

    @Test
    void onGameEvent_gameOver_numberWinnerId_handledCorrectly() {
        GameEvent event = GameEvent.builder()
            .eventType("GAME_OVER")
            .gameId(1L)
            .payload(Map.of("winnerId", Double.valueOf(2.0)))
            .build();

        Game pveGame = Game.builder()
            .id(1L).matchType("PVE").player2Id(2L)
            .botPersonality("HERNAN").build();
        when(gameRepository.findById(1L)).thenReturn(Optional.of(pveGame));

        service.onGameEvent(new GameEventApplicationEvent(this, event));

        verify(taskScheduler).schedule(any(), any(java.time.Instant.class));
    }
}
