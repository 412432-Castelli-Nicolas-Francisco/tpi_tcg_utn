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
        AttackEffectParser parser = new AttackEffectParser(objectMapper);

        // Bulk seed once when the table is empty.
        if (attackEffectRepository.count() == 0) {
            List<AttackEffect> effects = cardRepository.findAll().stream()
                .flatMap(card -> parseCard(parser, card))
                .toList();
            attackEffectRepository.saveAll(effects);
            log.info("{} attack effects loaded from real card data.", effects.size());
            return;
        }

        // Additive migration: for already-seeded DBs, insert any rows the parser
        // now produces but that aren't in the table yet (new patterns added to
        // AttackEffectParser, e.g. ATTACH_DISCARD_ENERGY_ON_FLIP for Seafaring).
        int added = 0;
        for (Card card : cardRepository.findAll()) {
            for (var effect : parser.parse(card.getId(), card.getAttacks())) {
                boolean exists = attackEffectRepository
                    .findByCardIdAndAttackNameAndEffectType(
                        effect.cardId(), effect.attackName(), effect.effectType())
                    .isPresent();
                if (exists) continue;
                attackEffectRepository.save(AttackEffect.builder()
                    .cardId(effect.cardId())
                    .attackName(effect.attackName())
                    .effectType(effect.effectType())
                    .params(effect.params())
                    .build());
                added++;
            }
        }
        if (added > 0) {
            log.info("Backfilled {} new attack effect rows from parser updates.", added);
        }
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
