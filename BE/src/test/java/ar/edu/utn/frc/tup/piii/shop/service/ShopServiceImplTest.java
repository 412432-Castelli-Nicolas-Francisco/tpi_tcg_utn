package ar.edu.utn.frc.tup.piii.shop.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.entity.UserCollection;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.cards.repository.UserCollectionRepository;
import ar.edu.utn.frc.tup.piii.shop.dto.BoosterPackResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.PackOpenResult;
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
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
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
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ShopServiceImplTest {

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

    // ---- getPacks ----

    @Test
    void getPacks_returnsAllPacks() {
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Fire Pack").description("Burn them all")
                .priceCoins(500).cardsPerPack(5).elementType("Fire")
                .build();
        when(boosterPackRepository.findAll()).thenReturn(List.of(pack));

        List<BoosterPackResponse> result = shopService.getPacks();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).id()).isEqualTo(1L);
        assertThat(result.get(0).name()).isEqualTo("Fire Pack");
        assertThat(result.get(0).priceCoins()).isEqualTo(500);
        assertThat(result.get(0).cardsPerPack()).isEqualTo(5);
        assertThat(result.get(0).elementType()).isEqualTo("Fire");
    }

    @Test
    void getPacks_emptyList_returnsEmpty() {
        when(boosterPackRepository.findAll()).thenReturn(List.of());

        List<BoosterPackResponse> result = shopService.getPacks();

        assertThat(result).isEmpty();
    }

    // ---- getBalance ----

    @Test
    void getBalance_existingUser_returnsBalance() {
        User user = User.builder().id(1L).virtualCurrencyBalance(1500L).build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));

        long balance = shopService.getBalance(1L);

        assertThat(balance).isEqualTo(1500L);
    }

    @Test
    void getBalance_userNotFound_throwsNotFound() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> shopService.getBalance(99L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    // ---- openPack ----

    @Test
    void openPack_packNotFound_throwsNotFound() {
        when(boosterPackRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> shopService.openPack(99L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void openPack_userNotFound_throwsNotFound() {
        BoosterPack pack = BoosterPack.builder().id(1L).priceCoins(100).build();
        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> shopService.openPack(1L, 99L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void openPack_insufficientCoins_throwsPaymentRequired() {
        BoosterPack pack = BoosterPack.builder().id(1L).priceCoins(1000).build();
        User user = User.builder().id(1L).virtualCurrencyBalance(500L).build();
        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> shopService.openPack(1L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.PAYMENT_REQUIRED));
    }

    @Test
    void openPack_elementPack_deductsCoinsAndReturnsCards() {
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Fire Pack").priceCoins(200).cardsPerPack(2).elementType("Fire")
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(500L).build();

        Card pokemon = Card.builder().id("xy1-10").name("Charmander").number("10")
                .supertype("Pokémon").types(List.of("Fire")).build();
        Card trainer = Card.builder().id("xy1-120").name("Professor's Letter").number("120")
                .supertype("Trainer").types(List.of("Fire")).build();
        Card energy = Card.builder().id("xy1-130").name("Fire Energy").number("130")
                .supertype("Energy").types(List.of("Fire")).build();

        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(cardRepository.findAll()).thenReturn(List.of(pokemon, trainer, energy));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        PackOpenResult result = shopService.openPack(1L, 1L);

        assertThat(result.newBalance()).isEqualTo(300L);
        assertThat(result.cards()).hasSize(2);

        verify(userRepository).save(any(User.class));
        verify(walletTransactionRepository).save(any(WalletTransaction.class));
        verify(userBoosterPackRepository).save(any());
        verify(metrics).recordBoosterBought();
    }

    @Test
    void openPack_rarityDistributionPack_deductsCoinsAndReturnsCards() {
        ObjectNode dist = MAPPER.createObjectNode();
        dist.put("Common", 2);

        BoosterPack pack = BoosterPack.builder()
                .id(2L).name("Classic Pack").priceCoins(100).cardsPerPack(2)
                .elementType(null).rarityDistribution(dist)
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(300L).build();

        BoosterPackCard bpc1 = BoosterPackCard.builder()
                .id(1L).boosterPackId(2L).cardId("xy1-1").rarity("Common").build();
        BoosterPackCard bpc2 = BoosterPackCard.builder()
                .id(2L).boosterPackId(2L).cardId("xy1-2").rarity("Common").build();

        Card card1 = Card.builder().id("xy1-1").name("Bulbasaur").number("1")
                .supertype("Pokémon").build();
        Card card2 = Card.builder().id("xy1-2").name("Ivysaur").number("2")
                .supertype("Pokémon").build();

        when(boosterPackRepository.findById(2L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(2L, "Common"))
                .thenReturn(new java.util.ArrayList<>(List.of(bpc1, bpc2)));
        when(cardRepository.findById("xy1-1")).thenReturn(Optional.of(card1));
        when(cardRepository.findById("xy1-2")).thenReturn(Optional.of(card2));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        PackOpenResult result = shopService.openPack(2L, 1L);

        assertThat(result.newBalance()).isEqualTo(200L);
        assertThat(result.cards()).hasSizeLessThanOrEqualTo(2);
        verify(metrics).recordBoosterBought();
    }

    @Test
    void openPack_upsertCollection_incrementsExistingCard() {
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Fire Pack").priceCoins(100).cardsPerPack(1).elementType("Fire")
                .build();
        User user = User.builder().id(1L).virtualCurrencyBalance(500L).build();

        Card pokemon = Card.builder().id("xy1-10").name("Charmander").number("10")
                .supertype("Pokémon").types(List.of("Fire")).build();

        UserCollection existing = UserCollection.builder()
                .id(1L).userId(1L).cardId("xy1-10").quantity(2).build();

        when(boosterPackRepository.findById(1L)).thenReturn(Optional.of(pack));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(cardRepository.findAll()).thenReturn(List.of(pokemon));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of(existing));

        shopService.openPack(1L, 1L);

        ArgumentCaptor<UserCollection> captor = ArgumentCaptor.forClass(UserCollection.class);
        verify(userCollectionRepository).save(captor.capture());
        assertThat(captor.getValue().getQuantity()).isEqualTo(3);
    }

    // ---- addMpCoins ----

    @Test
    void addMpCoins_validUser_creditsCoinsAndSavesTransaction() {
        User user = User.builder().id(1L).virtualCurrencyBalance(100L).build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));

        long newBalance = shopService.addMpCoins(1L, 500L, 42L);

        assertThat(newBalance).isEqualTo(600L);
        verify(userRepository).save(any(User.class));

        ArgumentCaptor<WalletTransaction> txCaptor = ArgumentCaptor.forClass(WalletTransaction.class);
        verify(walletTransactionRepository).save(txCaptor.capture());
        WalletTransaction tx = txCaptor.getValue();
        assertThat(tx.getDelta()).isEqualTo(500L);
        assertThat(tx.getReason()).isEqualTo("MP_PURCHASE");
        assertThat(tx.getRefId()).isEqualTo(42L);
        assertThat(tx.getBalanceAfter()).isEqualTo(600L);
    }

    @Test
    void addMpCoins_userNotFound_throwsNotFound() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> shopService.addMpCoins(99L, 500L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    // ---- getPayments ----

    @Test
    void getPayments_mpPurchase_resolvesPaymentDetails() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);

        WalletTransaction tx = WalletTransaction.builder()
                .id(10L).userId(userId).delta(500L).reason("MP_PURCHASE")
                .refTable("mp_payments").refId(5L).balanceAfter(600L)
                .createdAt(LocalDateTime.of(2025, 1, 1, 12, 0))
                .build();

        MpPayment mp = MpPayment.builder()
                .id(5L).userId(userId).coinPackageId("starter_pack")
                .status("APPROVED").priceArs(BigDecimal.valueOf(1000))
                .mpPaymentId(123456L).coinsAmount(500L)
                .build();

        CoinPackage coinPkg = CoinPackage.builder()
                .id("starter_pack").name("Starter Pack").coins(500L)
                .priceArs(BigDecimal.valueOf(1000)).active(true)
                .build();

        Page<WalletTransaction> page = new PageImpl<>(List.of(tx), pageable, 1);

        when(walletTransactionRepository.findByUserIdAndReasonIn(eq(userId), anyList(), eq(pageable)))
                .thenReturn(page);
        when(mpPaymentRepository.findAllById(List.of(5L))).thenReturn(List.of(mp));
        when(coinPackageRepository.findAll()).thenReturn(List.of(coinPkg));

        Page<UserPaymentResponse> result = shopService.getPayments(userId, pageable);

        assertThat(result.getContent()).hasSize(1);
        UserPaymentResponse payment = result.getContent().get(0);
        assertThat(payment.paymentId()).isEqualTo(10L);
        assertThat(payment.amount()).isEqualTo(1000L);
        assertThat(payment.currency()).isEqualTo("ARS");
        assertThat(payment.status()).isEqualTo("APPROVED");
        assertThat(payment.mpEventId()).isEqualTo("123456");
        assertThat(payment.description()).contains("Starter Pack");
    }

    @Test
    void getPayments_packPurchase_returnsCoinsFallback() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);

        WalletTransaction tx = WalletTransaction.builder()
                .id(20L).userId(userId).delta(-200L).reason("PACK_PURCHASE")
                .refTable("booster_packs").refId(1L).balanceAfter(300L)
                .description("Opened pack: Fire Pack")
                .createdAt(LocalDateTime.of(2025, 1, 2, 14, 0))
                .build();

        Page<WalletTransaction> page = new PageImpl<>(List.of(tx), pageable, 1);

        when(walletTransactionRepository.findByUserIdAndReasonIn(eq(userId), anyList(), eq(pageable)))
                .thenReturn(page);
        when(coinPackageRepository.findAll()).thenReturn(List.of());

        Page<UserPaymentResponse> result = shopService.getPayments(userId, pageable);

        assertThat(result.getContent()).hasSize(1);
        UserPaymentResponse payment = result.getContent().get(0);
        assertThat(payment.amount()).isEqualTo(200L);
        assertThat(payment.currency()).isEqualTo("COINS");
        assertThat(payment.status()).isEqualTo("COMPLETED");
        assertThat(payment.description()).isEqualTo("Opened pack: Fire Pack");
    }

    @Test
    void getPayments_emptyPage_returnsEmptyPage() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);
        Page<WalletTransaction> emptyPage = new PageImpl<>(List.of(), pageable, 0);

        when(walletTransactionRepository.findByUserIdAndReasonIn(eq(userId), anyList(), eq(pageable)))
                .thenReturn(emptyPage);
        when(coinPackageRepository.findAll()).thenReturn(List.of());

        Page<UserPaymentResponse> result = shopService.getPayments(userId, pageable);

        assertThat(result.getContent()).isEmpty();
        assertThat(result.getTotalElements()).isZero();
    }

    @Test
    void getPayments_mpPurchaseWithNullDescription_fallbacksToPackPurchase() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);

        WalletTransaction tx = WalletTransaction.builder()
                .id(30L).userId(userId).delta(-100L).reason("PACK_PURCHASE")
                .refTable("booster_packs").refId(2L).balanceAfter(400L)
                .description(null)
                .createdAt(LocalDateTime.of(2025, 2, 1, 10, 0))
                .build();

        Page<WalletTransaction> page = new PageImpl<>(List.of(tx), pageable, 1);

        when(walletTransactionRepository.findByUserIdAndReasonIn(eq(userId), anyList(), eq(pageable)))
                .thenReturn(page);
        when(coinPackageRepository.findAll()).thenReturn(List.of());

        Page<UserPaymentResponse> result = shopService.getPayments(userId, pageable);

        UserPaymentResponse payment = result.getContent().get(0);
        assertThat(payment.description()).isEqualTo("Pack purchase");
    }
}
