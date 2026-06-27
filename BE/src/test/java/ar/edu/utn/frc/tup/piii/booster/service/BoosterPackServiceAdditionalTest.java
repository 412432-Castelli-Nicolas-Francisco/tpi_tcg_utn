package ar.edu.utn.frc.tup.piii.booster.service;

import ar.edu.utn.frc.tup.piii.booster.dto.CooldownStatusResponse;
import ar.edu.utn.frc.tup.piii.booster.dto.OpenBoosterResult;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.entity.UserCollection;
import ar.edu.utn.frc.tup.piii.cards.repository.UserCollectionRepository;
import ar.edu.utn.frc.tup.piii.shop.dto.BoosterPackResponse;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPack;
import ar.edu.utn.frc.tup.piii.shop.entity.UserBoosterPack;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.UserBoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BoosterPackServiceAdditionalTest {

    @Mock private CardGenerationService cardGenerationService;
    @Mock private UserCollectionRepository userCollectionRepository;
    @Mock private BoosterPackRepository boosterPackRepository;
    @Mock private UserBoosterPackRepository userBoosterPackRepository;
    @Mock private RedisTemplate<String, String> redisTemplate;
    @Mock private ValueOperations<String, String> valueOps;
    @Mock private RedisKeyBuilder redisKeyBuilder;
    @Mock private CodemonMetrics metrics;

    @InjectMocks private BoosterPackService service;

    private static final Long USER_ID = 1L;
    private static final String COOLDOWN_KEY = "dev:booster:cooldown:1";

    private void setupCooldownKey() {
        when(redisKeyBuilder.build("booster", "cooldown", USER_ID.toString())).thenReturn(COOLDOWN_KEY);
    }

    @Test
    void openBoosterPack_packNotFound_throwsNotFound() {
        when(boosterPackRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.openBoosterPack(USER_ID, 99L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void openBoosterPack_cooldownWithNullTtl_throws429With24hMessage() {
        setupCooldownKey();
        BoosterPack pack = new BoosterPack();
        pack.setId(1L);
        pack.setCardsPerPack(5);
        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(redisTemplate.hasKey(COOLDOWN_KEY)).thenReturn(true);
        when(redisTemplate.getExpire(COOLDOWN_KEY, TimeUnit.SECONDS)).thenReturn(null);

        assertThatThrownBy(() -> service.openBoosterPack(USER_ID, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("24h");
    }

    @Test
    void openBoosterPack_cooldownWithZeroTtl_throws429With24hMessage() {
        setupCooldownKey();
        BoosterPack pack = new BoosterPack();
        pack.setId(1L);
        pack.setCardsPerPack(5);
        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(redisTemplate.hasKey(COOLDOWN_KEY)).thenReturn(true);
        when(redisTemplate.getExpire(COOLDOWN_KEY, TimeUnit.SECONDS)).thenReturn(0L);

        assertThatThrownBy(() -> service.openBoosterPack(USER_ID, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("24h");
    }

    @Test
    void openBoosterPack_newCardCreatesUserCollectionEntry() {
        setupCooldownKey();
        BoosterPack pack = new BoosterPack();
        pack.setId(1L);
        pack.setCardsPerPack(1);
        Card card = new Card();
        card.setId("xy1-1");
        card.setName("Venusaur");
        card.setSupertype("Pokemon");

        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(redisTemplate.hasKey(COOLDOWN_KEY)).thenReturn(false);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(cardGenerationService.generate(pack)).thenReturn(List.of(card));
        when(userCollectionRepository.findByUserId(USER_ID)).thenReturn(List.of());
        when(userBoosterPackRepository.save(any(UserBoosterPack.class))).thenAnswer(i -> i.getArgument(0));

        OpenBoosterResult result = service.openBoosterPack(USER_ID, 1L);

        assertThat(result.cards()).hasSize(1);
        verify(userCollectionRepository).save(any(UserCollection.class));
    }

    @Test
    void listPacks_returnsAllPacks() {
        BoosterPack pack = new BoosterPack();
        pack.setId(1L);
        pack.setName("XY1 Basic");
        pack.setDescription("Basic cards from XY1");
        pack.setPriceCoins(500L);
        pack.setCardsPerPack(10);
        pack.setElementType("Fire");
        when(boosterPackRepository.findAll()).thenReturn(List.of(pack));

        List<BoosterPackResponse> result = service.listPacks();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).name()).isEqualTo("XY1 Basic");
        assertThat(result.get(0).priceCoins()).isEqualTo(500L);
        assertThat(result.get(0).cardsPerPack()).isEqualTo(10);
    }

    @Test
    void getCooldownStatus_nullTtl_returnsAvailable() {
        setupCooldownKey();
        when(redisTemplate.getExpire(COOLDOWN_KEY, TimeUnit.SECONDS)).thenReturn(null);

        CooldownStatusResponse response = service.getCooldownStatus(USER_ID);

        assertThat(response.available()).isTrue();
        assertThat(response.remainingSeconds()).isZero();
    }

    @Test
    void openBoosterPack_hasKeyReturnsNull_noCooldownEnforced() {
        // Boolean.TRUE.equals(null) == false → se ignora el cooldown y se abre el sobre
        setupCooldownKey();
        BoosterPack pack = new BoosterPack();
        pack.setId(1L);
        pack.setCardsPerPack(2);
        Card card = new Card();
        card.setId("xy1-1");
        card.setName("Pikachu");
        card.setSupertype("Pokemon");

        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(redisTemplate.hasKey(COOLDOWN_KEY)).thenReturn(null);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(cardGenerationService.generate(pack)).thenReturn(List.of(card));
        when(userCollectionRepository.findByUserId(USER_ID)).thenReturn(List.of());
        when(userBoosterPackRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        OpenBoosterResult result = service.openBoosterPack(USER_ID, 1L);

        assertThat(result.cards()).hasSize(1);
    }
}
