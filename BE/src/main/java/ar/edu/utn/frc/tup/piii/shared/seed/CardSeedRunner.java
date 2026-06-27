package ar.edu.utn.frc.tup.piii.shared.seed;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.shared.seed.dto.CardSeedDto;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.util.List;

/**
 * Seeds the cards_catalog table from classpath:seed/cards.json (146 XY1 cards).
 * Runs only once — idempotent if cards already exist.
 * Excluded from the "test" profile to avoid hitting the DB in unit/integration tests.
 */
@Component
@Order(1)
@Profile("!test")
@Slf4j
@RequiredArgsConstructor
public class CardSeedRunner implements CommandLineRunner {

    private static final int LOG_INTERVAL = 10;
    private static final int RETRY_COUNT = 3;
    private static final int CONNECT_TIMEOUT_MS = 10_000;

    @Value("classpath:seed/cards.json")
    private Resource cardsJson;

    @Value("${codemon.minio.enabled:false}")
    private boolean minioEnabled;

    private final CardRepository cardRepository;
    private final MinioService minioService;
    private final ObjectMapper objectMapper;

    @Override
    public void run(String... args) throws Exception {
        List<CardSeedDto> dtos = objectMapper.readValue(
            cardsJson.getInputStream(),
            new TypeReference<List<CardSeedDto>>() { }
        );
        int expectedCount = dtos.size();

        if (cardRepository.count() == expectedCount) {
            log.info("Cards already seeded ({} cards) — skipping.", expectedCount);
            return;
        }

        log.warn("Card count mismatch: DB has {}, expected {}. Upserting all cards from JSON...",
            cardRepository.count(), expectedCount);

        RestTemplate restTemplate = buildRestTemplate();
        for (int i = 0; i < expectedCount; i++) {
            CardSeedDto dto = dtos.get(i);
            try {
                Card card = mapToEntity(dto, restTemplate);
                cardRepository.save(card);
            } catch (Exception ex) {
                log.warn("Failed to seed card {} ({}): {}", dto.id(), i + 1, ex.getMessage());
            }
            if ((i + 1) % LOG_INTERVAL == 0) {
                log.info("Seeding card {}/{}", i + 1, expectedCount);
            }
        }
        log.info("{} cards loaded successfully.", expectedCount);
    }

    private Card mapToEntity(CardSeedDto dto, RestTemplate restTemplate) {
        String smallUrl = resolveImageUrl(dto, restTemplate, true);
        String largeUrl = resolveImageUrl(dto, restTemplate, false);

        return Card.builder()
            .id(dto.id())
            .name(dto.name())
            .supertype(dto.supertype())
            .subtypes(dto.subtypes())
            .hp(dto.hp())
            .types(dto.types())
            .evolvesFrom(dto.evolvesFrom())
            .evolvesTo(dto.evolvesTo())
            .attacks(toJsonNode(dto.attacks()))
            .weaknesses(toJsonNode(dto.weaknesses()))
            .resistances(toJsonNode(dto.resistances()))
            .abilities(toJsonNode(dto.abilities()))
            .rules(toJsonNode(dto.rules()))
            .legalities(toJsonNode(dto.legalities()))
            .retreatCost(dto.retreatCost())
            .convertedRetreatCost(dto.convertedRetreatCost())
            .number(dto.number())
            .artist(dto.artist())
            .rarity(dto.rarity())
            .nationalPokedexNumbers(dto.nationalPokedexNumbers())
            .imageSmallUrl(smallUrl)
            .imageLargeUrl(largeUrl)
            .energyProfile(dto.energyProfile() != null ? objectMapper.valueToTree(dto.energyProfile()) : null)
            .build();
    }

    private String resolveImageUrl(CardSeedDto dto, RestTemplate restTemplate, boolean small) {
        if (dto.images() == null) {
            return null;
        }
        String externalUrl = small ? dto.images().small() : dto.images().large();
        if (externalUrl == null) {
            return null;
        }
        if (!minioEnabled) {
            return externalUrl;
        }
        String objectName = small
            ? dto.id().split("-")[0] + "/small/" + dto.id() + ".png"
            : dto.id().split("-")[0] + "/large/" + dto.id() + ".png";

        byte[] imageBytes = downloadWithRetry(restTemplate, externalUrl);
        if (imageBytes == null) {
            log.warn("Could not download image for {} — using external URL", dto.id());
            return externalUrl;
        }
        String uploaded = minioService.uploadFile(objectName, imageBytes, "image/png");
        return uploaded != null ? uploaded : externalUrl;
    }

    private byte[] downloadWithRetry(RestTemplate restTemplate, String url) {
        for (int attempt = 1; attempt <= RETRY_COUNT; attempt++) {
            try {
                return restTemplate.getForObject(url, byte[].class);
            } catch (Exception ex) {
                log.debug("Download attempt {}/{} failed for {}: {}", attempt, RETRY_COUNT, url, ex.getMessage());
            }
        }
        return null;
    }

    private JsonNode toJsonNode(Object value) {
        if (value == null) {
            return objectMapper.createArrayNode();
        }
        return objectMapper.valueToTree(value);
    }

    private RestTemplate buildRestTemplate() {
        org.springframework.http.client.SimpleClientHttpRequestFactory factory =
            new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(CONNECT_TIMEOUT_MS);
        factory.setReadTimeout(CONNECT_TIMEOUT_MS);
        return new RestTemplate(factory);
    }
}
