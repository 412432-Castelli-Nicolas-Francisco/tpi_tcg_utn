package ar.edu.utn.frc.tup.piii.game.service;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class BotChatServiceTest {

    private static final String[] TRIGGERS = {
        "WELCOME", "GAME_START", "ATTACK_DECLARED",
        "OPPONENT_POKEMON_KO", "BOT_POKEMON_KO",
        "GAME_OVER_WIN", "GAME_OVER_LOSS",
        "REPLY", "REPLY_FRIENDLY", "REPLY_TAUNT", "REPLY_QUESTION"
    };

    @ParameterizedTest
    @ValueSource(strings = {
        "HERNAN", "SANTORO", "RAMIRO", "JOAQUIN", "FABIO", "JUANSE", "MARTIN"
    })
    void everyPersonalityHasPhrasesForEverySupportedTrigger(String personality) {
        for (String trigger : TRIGGERS) {
            assertThat(BotChatService.phrasesFor(personality, trigger))
                .as("%s phrases for %s", trigger, personality)
                .isNotEmpty();
        }
    }

    @ParameterizedTest
    @CsvSource({
        "good luck,          REPLY_FRIENDLY",
        "gg bro,             REPLY_FRIENDLY",
        "nice play!,         REPLY_FRIENDLY",
        "well played,        REPLY_FRIENDLY",
        "buen juego,         REPLY_FRIENDLY",
        "easy win for me,    REPLY_TAUNT",
        "you're a noob,      REPLY_TAUNT",
        "te gano seguro,     REPLY_TAUNT",
        "you suck,           REPLY_TAUNT",
        "how does that work?,REPLY_QUESTION",
        "are you sure?,      REPLY_QUESTION",
        "hello there,        REPLY",
        "lets go,            REPLY"
    })
    void classifyReplyMapsMessagesToCorrectTrigger(String message, String expectedTrigger) {
        assertThat(BotChatService.classifyReply(message.trim()))
            .isEqualTo(expectedTrigger.trim());
    }
}
