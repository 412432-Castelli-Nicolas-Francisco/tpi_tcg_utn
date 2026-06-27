package ar.edu.utn.frc.tup.piii.booster.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPack;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPackCard;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackCardRepository;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class CardGenerationService {

    private final BoosterPackCardRepository boosterPackCardRepository;
    private final CardRepository cardRepository;

    public List<Card> generate(BoosterPack pack) {
        JsonNode dist = pack.getRarityDistribution();
        List<Card> result = new ArrayList<>();

        Iterator<Map.Entry<String, JsonNode>> fields = dist.fields();
        while (fields.hasNext()) {
            Map.Entry<String, JsonNode> entry = fields.next();
            String rarity = entry.getKey();
            int count = entry.getValue().asInt(0);
            if (count == 0) continue;

            List<BoosterPackCard> pool = boosterPackCardRepository.findByBoosterPackIdAndRarity(pack.getId(), rarity);
            if (pool.isEmpty()) {
                log.debug("No cards found for rarity {} in pack {}", rarity, pack.getId());
                continue;
            }

            Collections.shuffle(pool);
            for (int i = 0; i < Math.min(count, pool.size()); i++) {
                cardRepository.findById(pool.get(i).getCardId()).ifPresent(result::add);
            }
        }

        if (result.isEmpty()) {
            log.warn("Rarity distribution yielded no cards for pack {} — using random fallback", pack.getId());
            List<BoosterPackCard> all = boosterPackCardRepository.findAll().stream()
                    .filter(bpc -> bpc.getBoosterPackId().equals(pack.getId()))
                    .collect(java.util.stream.Collectors.toList());
            Collections.shuffle(all);
            all.stream()
                    .limit(pack.getCardsPerPack())
                    .forEach(bpc -> cardRepository.findById(bpc.getCardId()).ifPresent(result::add));
        }

        log.debug("Generated {} cards for pack {}", result.size(), pack.getId());
        return result;
    }
}
