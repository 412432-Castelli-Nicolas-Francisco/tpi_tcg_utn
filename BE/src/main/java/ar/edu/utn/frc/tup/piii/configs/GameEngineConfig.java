package ar.edu.utn.frc.tup.piii.configs;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class GameEngineConfig {

    @Bean
    public CardHandlerRegistry cardHandlerRegistry(List<CardHandler> allHandlers) {
        return new CardHandlerRegistry(allHandlers);
    }
}
