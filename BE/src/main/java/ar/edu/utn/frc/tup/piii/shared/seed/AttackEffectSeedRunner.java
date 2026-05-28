package ar.edu.utn.frc.tup.piii.shared.seed;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.game.engine.cards.importer.AttackEffectParser;
import ar.edu.utn.frc.tup.piii.game.persistence.AttackEffectRepository;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@Order(3)
@Profile("!test")
@Slf4j
@RequiredArgsConstructor
public class AttackEffectSeedRunner implements CommandLineRunner {

    private final CardRepository cardRepository;
    private final AttackEffectRepository attackEffectRepository;
    private final ObjectMapper objectMapper;

    @Override
    public void run(String... args) {
        if (attackEffectRepository.count() > 0) {
            log.info("Attack effects already seeded — skipping.");
            return;
        }

        AttackEffectParser parser = new AttackEffectParser(objectMapper);

        List<AttackEffect> effects = cardRepository.findAll().stream()
            .flatMap(card -> parseCard(parser, card))
            .toList();

        attackEffectRepository.saveAll(effects);
        log.info("{} attack effects loaded from real card data.", effects.size());
    }

    private java.util.stream.Stream<AttackEffect> parseCard(AttackEffectParser parser, Card card) {
        return parser.parse(card.getId(), card.getAttacks()).stream()
            .map(effect -> AttackEffect.builder()
                .cardId(effect.cardId())
                .attackName(effect.attackName())
                .effectType(effect.effectType())
                .params(effect.params())
                .build());
    }
}
