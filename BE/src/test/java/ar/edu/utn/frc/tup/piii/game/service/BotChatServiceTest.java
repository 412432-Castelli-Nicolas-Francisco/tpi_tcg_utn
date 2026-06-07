package ar.edu.utn.frc.tup.piii.game.service;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class BotChatServiceTest {

    private static final String[] TRIGGERS = {
        "WELCOME", "GAME_START", "ATTACK_DECLARED", "POKEMON_KO", "GAME_OVER", "REPLY"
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
}
