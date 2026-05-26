package ar.edu.utn.frc.tup.piii.shared.seed;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPack;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPackCard;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackCardRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackRepository;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

/**
 * Populates booster_pack_cards linking each pack to cards in cards_catalog
 * that match the rarities declared in the pack's rarity_distribution JSON.
 * Runs after CardSeedRunner (Order 3). Idempotent — skips if rows already exist.
 */
@Component
@Order(3)
@Profile("!test")
@Slf4j
@RequiredArgsConstructor
public class BoosterPackSeedRunner implements CommandLineRunner {

    private final BoosterPackRepository boosterPackRepository;
    private final BoosterPackCardRepository boosterPackCardRepository;
    private final CardRepository cardRepository;

    @Override
    public void run(String... args) {
        if (boosterPackCardRepository.count() > 0) {
            log.info("booster_pack_cards already seeded — skipping.");
            return;
        }

        List<BoosterPack> packs = boosterPackRepository.findAll();
        if (packs.isEmpty()) {
            log.warn("No booster packs found — skipping booster_pack_cards seed.");
            return;
        }

        List<Card> allCards = cardRepository.findAll();
        if (allCards.isEmpty()) {
            log.warn("No cards found — skipping booster_pack_cards seed.");
            return;
        }

        log.info("Seeding booster_pack_cards for {} packs with {} available cards...", packs.size(), allCards.size());
        int total = 0;

        for (BoosterPack pack : packs) {
            JsonNode dist = pack.getRarityDistribution();
            if (dist == null || dist.isEmpty()) continue;

            List<BoosterPackCard> toInsert = new ArrayList<>();
            Iterator<Map.Entry<String, JsonNode>> fields = dist.fields();

            while (fields.hasNext()) {
                String rarity = fields.next().getKey();
                for (Card card : allCards) {
                    if (rarity.equalsIgnoreCase(card.getRarity())) {
                        toInsert.add(BoosterPackCard.builder()
                                .boosterPackId(pack.getId())
                                .cardId(card.getId())
                                .rarity(card.getRarity())
                                .build());
                    }
                }
            }

            boosterPackCardRepository.saveAll(toInsert);
            total += toInsert.size();
            log.info("Pack '{}': {} card links inserted.", pack.getName(), toInsert.size());
        }

        log.info("booster_pack_cards seed complete — {} rows inserted.", total);
    }
}
