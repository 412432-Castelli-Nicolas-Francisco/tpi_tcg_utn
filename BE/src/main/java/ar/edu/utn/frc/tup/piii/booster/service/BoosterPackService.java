package ar.edu.utn.frc.tup.piii.booster.service;

import ar.edu.utn.frc.tup.piii.booster.dto.CooldownStatusResponse;
import ar.edu.utn.frc.tup.piii.booster.dto.OpenBoosterResult;
import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.EnergyProfileDto;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfileMapper;
import ar.edu.utn.frc.tup.piii.cards.entity.UserCollection;
import ar.edu.utn.frc.tup.piii.cards.repository.UserCollectionRepository;
import ar.edu.utn.frc.tup.piii.shop.dto.BoosterPackResponse;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPack;
import ar.edu.utn.frc.tup.piii.shop.entity.UserBoosterPack;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.UserBoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.TimeUnit;

@Service
@RequiredArgsConstructor
@Slf4j
public class BoosterPackService {

    private static final long COOLDOWN_SECONDS = 86400L;

    private final CardGenerationService cardGenerationService;
    private final UserCollectionRepository userCollectionRepository;
    private final BoosterPackRepository boosterPackRepository;
    private final UserBoosterPackRepository userBoosterPackRepository;
    private final RedisTemplate<String, String> redisTemplate;
    private final RedisKeyBuilder redisKeyBuilder;
    private final CodemonMetrics metrics;

    public List<BoosterPackResponse> listPacks() {
        return boosterPackRepository.findAll().stream()
                .map(p -> new BoosterPackResponse(p.getId(), p.getName(), p.getDescription(), p.getPriceCoins(), p.getCardsPerPack(), p.getElementType()))
                .toList();
    }

    @Transactional
    public OpenBoosterResult openBoosterPack(Long userId, Long packId) {
        BoosterPack pack = boosterPackRepository.findById(packId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booster pack not found: " + packId));

        String cooldownKey = redisKeyBuilder.build("booster", "cooldown", userId.toString());
        if (Boolean.TRUE.equals(redisTemplate.hasKey(cooldownKey))) {
            Long ttl = redisTemplate.getExpire(cooldownKey, TimeUnit.SECONDS);
            long hours = ttl != null && ttl > 0 ? (ttl / 3600) + 1 : 24;
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Ya abriste tu sobre hoy. Próximo disponible en " + hours + "h");
        }

        List<Card> cards = cardGenerationService.generate(pack);
        upsertCollection(userId, cards);

        userBoosterPackRepository.save(UserBoosterPack.builder()
                .userId(userId)
                .boosterPackId(packId)
                .obtainedAt(LocalDateTime.now())
                .openedAt(LocalDateTime.now())
                .obtainedFrom("DAILY_OPEN")
                .build());

        redisTemplate.opsForValue().set(cooldownKey, "1", Duration.ofSeconds(COOLDOWN_SECONDS));
        metrics.recordBoosterOpened();
        log.info("User {} opened pack {} — {} cards generated", userId, packId, cards.size());

        String nextCooldown = LocalDateTime.now().plusSeconds(COOLDOWN_SECONDS).toString();
        return new OpenBoosterResult(cards.stream().map(this::toCardResponse).toList(), nextCooldown);
    }

    public CooldownStatusResponse getCooldownStatus(Long userId) {
        String cooldownKey = redisKeyBuilder.build("booster", "cooldown", userId.toString());
        Long ttl = redisTemplate.getExpire(cooldownKey, TimeUnit.SECONDS);
        if (ttl == null || ttl <= 0) {
            return new CooldownStatusResponse(true, 0L);
        }
        return new CooldownStatusResponse(false, ttl);
    }

    private void upsertCollection(Long userId, List<Card> cards) {
        List<UserCollection> existing = userCollectionRepository.findByUserId(userId);
        for (Card card : cards) {
            existing.stream()
                    .filter(uc -> uc.getCardId().equals(card.getId()))
                    .findFirst()
                    .ifPresentOrElse(
                            uc -> {
                                uc.setQuantity(uc.getQuantity() + 1);
                                userCollectionRepository.save(uc);
                            },
                            () -> userCollectionRepository.save(UserCollection.builder()
                                    .userId(userId)
                                    .cardId(card.getId())
                                    .quantity(1)
                                    .build())
                    );
        }
    }

    private CardResponse toCardResponse(Card card) {
        return new CardResponse(
                card.getId(),
                card.getName(),
                card.getNumber(),
                card.getSupertype(),
                card.getSubtypes(),
                card.getRarity(),
                card.getHp(),
                card.getTypes(),
                card.getEvolvesFrom(),
                card.getImageSmallUrl(),
                card.getImageLargeUrl(),
                card.getAttacks(),
                card.getWeaknesses(),
                card.getResistances(),
                card.getAbilities(),
                card.getRetreatCost(),
                card.getConvertedRetreatCost(),
                EnergyProfileDto.from(EnergyProfileMapper.forCard(card)),
                card.getRules(),
                card.getLegalities(),
                card.getArtist(),
                card.getFlavorText(),
                card.getNationalPokedexNumbers()
        );
    }
}
