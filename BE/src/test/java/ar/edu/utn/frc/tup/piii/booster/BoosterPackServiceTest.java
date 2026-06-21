package ar.edu.utn.frc.tup.piii.booster;

import ar.edu.utn.frc.tup.piii.booster.dto.CooldownStatusResponse;
import ar.edu.utn.frc.tup.piii.booster.dto.OpenBoosterResult;
import ar.edu.utn.frc.tup.piii.booster.service.BoosterPackService;
import ar.edu.utn.frc.tup.piii.booster.service.CardGenerationService;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.entity.UserCollection;
import ar.edu.utn.frc.tup.piii.cards.repository.UserCollectionRepository;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPack;
import ar.edu.utn.frc.tup.piii.shop.entity.UserBoosterPack;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.UserBoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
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
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BoosterPackServiceTest {

    @Mock private CardGenerationService cardGenerationService;
    @Mock private UserCollectionRepository userCollectionRepository;
    @Mock private BoosterPackRepository boosterPackRepository;
    @Mock private UserBoosterPackRepository userBoosterPackRepository;
    @Mock private RedisTemplate<String, String> redisTemplate;
    @Mock private ValueOperations<String, String> valueOps;
    @Mock private RedisKeyBuilder redisKeyBuilder;
    @Mock private CodemonMetrics metrics;

    @InjectMocks private BoosterPackService boosterPackService;

    private static final Long USER_ID = 1L;
    private static final Long PACK_ID = 1L;
    private static final String COOLDOWN_KEY = "dev:booster:cooldown:1";

    @BeforeEach
    void setUp() {
        when(redisKeyBuilder.build("booster", "cooldown", USER_ID.toString())).thenReturn(COOLDOWN_KEY);
    }

    @Test
    void openBoosterPack_returnsCorrectCardCount() {
        BoosterPack pack = buildPack(10);
        when(boosterPackRepository.findById(PACK_ID)).thenReturn(Optional.of(pack));
        when(redisTemplate.hasKey(COOLDOWN_KEY)).thenReturn(false);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(cardGenerationService.generate(pack)).thenReturn(buildCards(10));
        when(userCollectionRepository.findByUserId(USER_ID)).thenReturn(List.of());
        when(userBoosterPackRepository.save(any(UserBoosterPack.class))).thenAnswer(i -> i.getArgument(0));

        OpenBoosterResult result = boosterPackService.openBoosterPack(USER_ID, PACK_ID);

        assertThat(result.cards()).hasSize(10);
    }

    @Test
    void openBoosterPack_secondOpenSameDay_throws429() {
        BoosterPack pack = buildPack(10);
        when(boosterPackRepository.findById(PACK_ID)).thenReturn(Optional.of(pack));
        when(redisTemplate.hasKey(COOLDOWN_KEY)).thenReturn(true);
        when(redisTemplate.getExpire(COOLDOWN_KEY, TimeUnit.SECONDS)).thenReturn(3600L);

        assertThatThrownBy(() -> boosterPackService.openBoosterPack(USER_ID, PACK_ID))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.TOO_MANY_REQUESTS));

        verify(cardGenerationService, never()).generate(any());
    }

    @Test
    void openBoosterPack_setsRedisCooldownAfterOpen() {
        BoosterPack pack = buildPack(5);
        when(boosterPackRepository.findById(PACK_ID)).thenReturn(Optional.of(pack));
        when(redisTemplate.hasKey(COOLDOWN_KEY)).thenReturn(false);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(cardGenerationService.generate(pack)).thenReturn(buildCards(5));
        when(userCollectionRepository.findByUserId(USER_ID)).thenReturn(List.of());
        when(userBoosterPackRepository.save(any(UserBoosterPack.class))).thenAnswer(i -> i.getArgument(0));

        boosterPackService.openBoosterPack(USER_ID, PACK_ID);

        verify(valueOps).set(eq(COOLDOWN_KEY), eq("1"), eq(java.time.Duration.ofSeconds(86400L)));
    }

    @Test
    void openBoosterPack_updatesCollectionQuantity() {
        BoosterPack pack = buildPack(1);
        Card card = buildCard("xy1-1", "Venusaur");
        UserCollection existing = UserCollection.builder()
                .userId(USER_ID).cardId("xy1-1").quantity(1).build();

        when(boosterPackRepository.findById(PACK_ID)).thenReturn(Optional.of(pack));
        when(redisTemplate.hasKey(COOLDOWN_KEY)).thenReturn(false);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(cardGenerationService.generate(pack)).thenReturn(List.of(card));
        when(userCollectionRepository.findByUserId(USER_ID)).thenReturn(List.of(existing));
        when(userBoosterPackRepository.save(any(UserBoosterPack.class))).thenAnswer(i -> i.getArgument(0));

        boosterPackService.openBoosterPack(USER_ID, PACK_ID);

        ArgumentCaptor<UserCollection> captor = ArgumentCaptor.forClass(UserCollection.class);
        verify(userCollectionRepository, times(1)).save(captor.capture());
        assertThat(captor.getValue().getQuantity()).isEqualTo(2);
    }

    @Test
    void getCooldownStatus_available_whenNoRedisKey() {
        when(redisTemplate.getExpire(COOLDOWN_KEY, TimeUnit.SECONDS)).thenReturn(-2L);

        CooldownStatusResponse response = boosterPackService.getCooldownStatus(USER_ID);

        assertThat(response.available()).isTrue();
        assertThat(response.remainingSeconds()).isZero();
    }

    @Test
    void getCooldownStatus_blocked_withRemainingTime() {
        when(redisTemplate.getExpire(COOLDOWN_KEY, TimeUnit.SECONDS)).thenReturn(3600L);

        CooldownStatusResponse response = boosterPackService.getCooldownStatus(USER_ID);

        assertThat(response.available()).isFalse();
        assertThat(response.remainingSeconds()).isEqualTo(3600L);
    }

    private BoosterPack buildPack(int cardsPerPack) {
        BoosterPack pack = new BoosterPack();
        pack.setId(PACK_ID);
        pack.setName("XY1 Basic Pack");
        pack.setCardsPerPack(cardsPerPack);
        pack.setPriceCoins(500L);
        return pack;
    }

    private List<Card> buildCards(int count) {
        return java.util.stream.IntStream.range(0, count)
                .mapToObj(i -> buildCard("xy1-" + (i + 1), "Card " + (i + 1)))
                .toList();
    }

    private Card buildCard(String id, String name) {
        Card card = new Card();
        card.setId(id);
        card.setName(name);
        card.setNumber(id.split("-")[1]);
        card.setSupertype("Pokémon");
        card.setRarity("Common");
        return card;
    }
}
