package ar.edu.utn.frc.tup.piii.shop.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.cards.repository.UserCollectionRepository;
import ar.edu.utn.frc.tup.piii.shop.dto.BatchPackOpenResult;
import ar.edu.utn.frc.tup.piii.shop.dto.UserPaymentResponse;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPack;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPackCard;
import ar.edu.utn.frc.tup.piii.shop.entity.CoinPackage;
import ar.edu.utn.frc.tup.piii.shop.entity.MpPayment;
import ar.edu.utn.frc.tup.piii.shop.entity.WalletTransaction;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackCardRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.CoinPackageRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.MpPaymentRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.UserBoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.WalletTransactionRepository;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ShopServiceImplEdgeCasesTest {

    @Mock private BoosterPackRepository boosterPackRepository;
    @Mock private BoosterPackCardRepository boosterPackCardRepository;
    @Mock private UserBoosterPackRepository userBoosterPackRepository;
    @Mock private WalletTransactionRepository walletTransactionRepository;
    @Mock private UserRepository userRepository;
    @Mock private UserCollectionRepository userCollectionRepository;
    @Mock private CardRepository cardRepository;
    @Mock private MpPaymentRepository mpPaymentRepository;
    @Mock private CoinPackageRepository coinPackageRepository;
    @Mock private CodemonMetrics metrics;

    @InjectMocks
    private ShopServiceImpl shopService;

    private static final ObjectMapper MAPPER = new ObjectMapper();

    // ---- selectElementCards: pool insuficiente ----

    @Test
    void openPack_elementPack_poolSmallerThanCardsPerPack_throwsInternalServerError() {
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Fire Pack").priceCoins(100).cardsPerPack(5).elementType("Fire")
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(500L).build();

        // Solo 2 cartas Fire pero el pack necesita 5
        Card pokemon = Card.builder().id("xy1-10").name("Charmander").number("10")
                .supertype("Pokémon").types(List.of("Fire")).build();
        Card energy = Card.builder().id("xy1-130").name("Fire Energy").number("130")
                .supertype("Energy").types(List.of("Fire")).build();

        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(cardRepository.findAll()).thenReturn(List.of(pokemon, energy));

        assertThatThrownBy(() -> shopService.openPack(1L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR));
    }

    // ---- selectElementCards: switch default branch (supertype desconocido → false) ----

    @Test
    void openPack_elementPack_unknownSupertype_isExcludedFromPool() {
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Fire Pack").priceCoins(100).cardsPerPack(2).elementType("Fire")
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(500L).build();

        Card pokemon = Card.builder().id("xy1-10").name("Charmander").number("10")
                .supertype("Pokémon").types(List.of("Fire")).build();
        Card trainer = Card.builder().id("xy1-120").name("Letter").number("120")
                .supertype("Trainer").build();
        // supertype desconocido → default → false → excluido del pool
        Card special = Card.builder().id("xy1-999").name("Special Card").number("999")
                .supertype("Stadium").types(List.of("Fire")).build();

        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(cardRepository.findAll()).thenReturn(List.of(pokemon, trainer, special));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        // Pool válido = pokemon + trainer = 2 cartas, cardsPerPack=2 → éxito
        var result = shopService.openPack(1L, 1L);
        assertThat(result.cards()).hasSize(2);
        // La carta "Stadium" no debe aparecer
        assertThat(result.cards()).noneMatch(c -> c.name().equals("Special Card"));
    }

    // ---- selectElementCards: Pokémon sin tipo coincidente → excluido ----

    @Test
    void openPack_elementPack_pokemonWithoutMatchingType_isExcluded() {
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Fire Pack").priceCoins(100).cardsPerPack(1).elementType("Fire")
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(500L).build();

        // Pokémon Water → types no contiene "Fire" → hasType=false → excluido
        Card waterPokemon = Card.builder().id("xy1-1").name("Squirtle").number("1")
                .supertype("Pokémon").types(List.of("Water")).build();
        // Trainer siempre incluido (sin importar el tipo)
        Card trainer = Card.builder().id("xy1-120").name("Letter").number("120")
                .supertype("Trainer").build();

        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(cardRepository.findAll()).thenReturn(List.of(waterPokemon, trainer));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        var result = shopService.openPack(1L, 1L);
        assertThat(result.cards()).hasSize(1);
        assertThat(result.cards().get(0).name()).isEqualTo("Letter");
    }

    // ---- selectElementCards: Pokémon con types=null → hasType=false → excluido ----

    @Test
    void openPack_elementPack_pokemonWithNullTypes_isExcluded() {
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Fire Pack").priceCoins(100).cardsPerPack(1).elementType("Fire")
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(500L).build();

        // Pokémon con types=null → `types != null` es false → hasType=false → excluido
        Card noTypePokemon = Card.builder().id("xy1-1").name("MissingNo").number("1")
                .supertype("Pokémon").types(null).build();
        Card trainer = Card.builder().id("xy1-120").name("Letter").number("120")
                .supertype("Trainer").build();

        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(cardRepository.findAll()).thenReturn(List.of(noTypePokemon, trainer));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        var result = shopService.openPack(1L, 1L);
        assertThat(result.cards()).hasSize(1);
        assertThat(result.cards().get(0).name()).isEqualTo("Letter");
    }

    // ---- selectCards: count=0 en una rareza → continue, no llama al repo ----

    @Test
    void openPack_rarityPack_zeroCountRarity_isSkipped() {
        ObjectNode dist = MAPPER.createObjectNode();
        dist.put("Common", 0); // count=0 → continue
        dist.put("Rare", 1);

        BoosterPack pack = BoosterPack.builder()
                .id(2L).name("Classic Pack").priceCoins(100).cardsPerPack(1)
                .elementType(null).rarityDistribution(dist)
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(300L).build();

        BoosterPackCard rareCard = BoosterPackCard.builder()
                .id(1L).boosterPackId(2L).cardId("xy1-5").rarity("Rare").build();
        Card card = Card.builder().id("xy1-5").name("Charizard").number("5")
                .supertype("Pokémon").build();

        when(boosterPackRepository.findById(2L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(2L, "Rare"))
                .thenReturn(new ArrayList<>(List.of(rareCard)));
        when(cardRepository.findById("xy1-5")).thenReturn(Optional.of(card));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        var result = shopService.openPack(2L, 1L);

        assertThat(result.cards()).hasSize(1);
        // Common nunca debió llamar al repo (count=0)
        verify(boosterPackCardRepository, never()).findByBoosterPackIdAndRarity(2L, "Common");
    }

    // ---- selectCards: pool vacío para una rareza → continue → activa fallback ----

    @Test
    void openPack_rarityPack_emptyPoolForRarity_triggersCardFallback() {
        ObjectNode dist = MAPPER.createObjectNode();
        dist.put("Rare", 2);

        BoosterPack pack = BoosterPack.builder()
                .id(2L).name("Classic Pack").priceCoins(100).cardsPerPack(2)
                .elementType(null).rarityDistribution(dist)
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(300L).build();

        when(boosterPackRepository.findById(2L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        // Pool vacío para Rare → pool.isEmpty() → continue → result vacío → fallback
        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(2L, "Rare"))
                .thenReturn(List.of());
        // Fallback también vacío
        when(boosterPackCardRepository.findAll()).thenReturn(List.of());
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        var result = shopService.openPack(2L, 1L);
        assertThat(result.cards()).isEmpty();
        // Verificamos que el fallback fue llamado
        verify(boosterPackCardRepository).findAll();
    }

    // ---- selectCards: todas las rarezas con count=0 → result vacío → fallback ----

    @Test
    void openPack_rarityPack_allZeroCounts_fallsBackToAllCards() {
        ObjectNode dist = MAPPER.createObjectNode();
        dist.put("Common", 0);
        dist.put("Rare", 0);

        BoosterPack pack = BoosterPack.builder()
                .id(2L).name("Classic Pack").priceCoins(100).cardsPerPack(2)
                .elementType(null).rarityDistribution(dist)
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(300L).build();

        // Fallback retorna una carta
        BoosterPackCard bpc = BoosterPackCard.builder()
                .id(1L).boosterPackId(2L).cardId("xy1-1").rarity("Common").build();
        Card card = Card.builder().id("xy1-1").name("Bulbasaur").number("1")
                .supertype("Pokémon").build();

        when(boosterPackRepository.findById(2L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(boosterPackCardRepository.findAll()).thenReturn(List.of(bpc));
        when(cardRepository.findById("xy1-1")).thenReturn(Optional.of(card));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        var result = shopService.openPack(2L, 1L);

        assertThat(result.cards()).hasSize(1);
        assertThat(result.cards().get(0).name()).isEqualTo("Bulbasaur");
        // El repo de rareza nunca fue llamado porque todos los counts son 0
        verify(boosterPackCardRepository, never()).findByBoosterPackIdAndRarity(any(), any());
    }

    // ---- openPacks (batch): errores tempranos ----

    @Test
    void openPacks_packNotFound_throwsNotFound() {
        when(boosterPackRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> shopService.openPacks(99L, 1L, 3))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void openPacks_userNotFound_throwsNotFound() {
        BoosterPack pack = BoosterPack.builder().id(1L).priceCoins(100).build();
        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> shopService.openPacks(1L, 99L, 3))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void openPacks_insufficientCoins_throwsPaymentRequired() {
        BoosterPack pack = BoosterPack.builder().id(1L).priceCoins(500).build();
        // 3 * 500 = 1500, el usuario solo tiene 800
        User user = User.builder().id(1L).virtualCurrencyBalance(800L).build();
        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> shopService.openPacks(1L, 1L, 3))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.PAYMENT_REQUIRED));
    }

    // ---- openPacks (batch): camino feliz con elementType ----

    @Test
    void openPacks_elementPack_opensBatchSuccessfully() {
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Fire Pack").priceCoins(100).cardsPerPack(1).elementType("Fire")
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(500L).build();

        Card pokemon = Card.builder().id("xy1-10").name("Charmander").number("10")
                .supertype("Pokémon").types(List.of("Fire")).build();

        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(cardRepository.findAll()).thenReturn(List.of(pokemon));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        BatchPackOpenResult result = shopService.openPacks(1L, 1L, 3);

        assertThat(result.newBalance()).isEqualTo(200L); // 500 - 3*100
        assertThat(result.packs()).hasSize(3);
        verify(metrics, times(3)).recordBoosterBought();
        verify(walletTransactionRepository).save(any(WalletTransaction.class));
    }

    // ---- openPacks (batch): camino feliz con rarityDistribution ----

    @Test
    void openPacks_rarityPack_opensBatchSuccessfully() {
        ObjectNode dist = MAPPER.createObjectNode();
        dist.put("Common", 1);

        BoosterPack pack = BoosterPack.builder()
                .id(2L).name("Classic Pack").priceCoins(100).cardsPerPack(1)
                .elementType(null).rarityDistribution(dist)
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(500L).build();

        BoosterPackCard bpc = BoosterPackCard.builder()
                .id(1L).boosterPackId(2L).cardId("xy1-1").rarity("Common").build();
        Card card = Card.builder().id("xy1-1").name("Bulbasaur").number("1")
                .supertype("Pokémon").build();

        when(boosterPackRepository.findById(2L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(2L, "Common"))
                .thenReturn(new ArrayList<>(List.of(bpc)));
        when(cardRepository.findById("xy1-1")).thenReturn(Optional.of(card));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        BatchPackOpenResult result = shopService.openPacks(2L, 1L, 2);

        assertThat(result.newBalance()).isEqualTo(300L); // 500 - 2*100
        assertThat(result.packs()).hasSize(2);
        verify(metrics, times(2)).recordBoosterBought();
    }

    // ---- toUserPaymentResponse: MP_PURCHASE con registro no encontrado en el mapa ----

    @Test
    void getPayments_mpPurchase_recordNotInMap_fallsBackToCoinsResponse() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);

        WalletTransaction tx = WalletTransaction.builder()
                .id(10L).userId(userId).delta(500L).reason("MP_PURCHASE")
                .refTable("mp_payments").refId(5L).balanceAfter(600L)
                .description("Mercado Pago purchase: +500 coins")
                .createdAt(LocalDateTime.of(2025, 1, 1, 12, 0))
                .build();

        Page<WalletTransaction> page = new PageImpl<>(List.of(tx), pageable, 1);

        when(walletTransactionRepository.findByUserIdAndReasonIn(eq(userId), anyList(), eq(pageable)))
                .thenReturn(page);
        // refId=5 pero el repo no devuelve nada → mpById vacío → mp == null → fallback
        when(mpPaymentRepository.findAllById(List.of(5L))).thenReturn(List.of());
        when(coinPackageRepository.findAll()).thenReturn(List.of());

        Page<UserPaymentResponse> result = shopService.getPayments(userId, pageable);

        UserPaymentResponse payment = result.getContent().get(0);
        assertThat(payment.currency()).isEqualTo("COINS");
        assertThat(payment.status()).isEqualTo("COMPLETED");
        assertThat(payment.amount()).isEqualTo(500L);
    }

    // ---- selectElementCards: supertype "Pokemon" sin acento también es válido ----

    @Test
    void openPack_elementPack_pokemonSupertypeWithoutAccent_isIncluded() {
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Fire Pack").priceCoins(100).cardsPerPack(1).elementType("Fire")
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(500L).build();

        // "Pokemon" (sin acento) también cae en el case "Pokemon" → hasType se evalúa
        Card pokemon = Card.builder().id("xy1-10").name("Charmander").number("10")
                .supertype("Pokemon").types(List.of("Fire")).build();

        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(cardRepository.findAll()).thenReturn(List.of(pokemon));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        var result = shopService.openPack(1L, 1L);
        assertThat(result.cards()).hasSize(1);
        assertThat(result.cards().get(0).name()).isEqualTo("Charmander");
    }

    // ---- toUserPaymentResponse: MP_PURCHASE con refId=null → fallback genérico ----

    @Test
    void getPayments_mpPurchaseWithNullRefId_fallsBackToCoinsResponse() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);

        // reason=MP_PURCHASE pero refId=null → condición `tx.getRefId() != null` es false
        WalletTransaction tx = WalletTransaction.builder()
                .id(10L).userId(userId).delta(500L).reason("MP_PURCHASE")
                .refTable("mp_payments").refId(null).balanceAfter(600L)
                .description("Mercado Pago purchase: +500 coins")
                .createdAt(LocalDateTime.of(2025, 1, 1, 12, 0))
                .build();

        Page<WalletTransaction> page = new PageImpl<>(List.of(tx), pageable, 1);

        when(walletTransactionRepository.findByUserIdAndReasonIn(eq(userId), anyList(), eq(pageable)))
                .thenReturn(page);
        when(coinPackageRepository.findAll()).thenReturn(List.of());

        Page<UserPaymentResponse> result = shopService.getPayments(userId, pageable);

        UserPaymentResponse payment = result.getContent().get(0);
        assertThat(payment.currency()).isEqualTo("COINS");
        assertThat(payment.status()).isEqualTo("COMPLETED");
    }

    // ---- toUserPaymentResponse: MP_PURCHASE con mpPaymentId=null → mpEventId=null ----

    @Test
    void getPayments_mpPurchase_nullMpPaymentId_returnsNullEventId() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);

        WalletTransaction tx = WalletTransaction.builder()
                .id(10L).userId(userId).delta(500L).reason("MP_PURCHASE")
                .refTable("mp_payments").refId(5L).balanceAfter(600L)
                .createdAt(LocalDateTime.of(2025, 1, 1, 12, 0))
                .build();

        // MpPayment con mpPaymentId=null → la ternaria devuelve null
        MpPayment mp = MpPayment.builder()
                .id(5L).userId(userId).coinPackageId("starter")
                .status("APPROVED").priceArs(BigDecimal.valueOf(1000))
                .mpPaymentId(null).coinsAmount(500L)
                .build();

        CoinPackage coinPkg = CoinPackage.builder()
                .id("starter").name("Starter Pack").coins(500L)
                .priceArs(BigDecimal.valueOf(1000)).active(true)
                .build();

        Page<WalletTransaction> page = new PageImpl<>(List.of(tx), pageable, 1);

        when(walletTransactionRepository.findByUserIdAndReasonIn(eq(userId), anyList(), eq(pageable)))
                .thenReturn(page);
        when(mpPaymentRepository.findAllById(List.of(5L))).thenReturn(List.of(mp));
        when(coinPackageRepository.findAll()).thenReturn(List.of(coinPkg));

        Page<UserPaymentResponse> result = shopService.getPayments(userId, pageable);

        UserPaymentResponse payment = result.getContent().get(0);
        assertThat(payment.currency()).isEqualTo("ARS");
        assertThat(payment.mpEventId()).isNull();
        assertThat(payment.description()).contains("Starter Pack");
    }
}
