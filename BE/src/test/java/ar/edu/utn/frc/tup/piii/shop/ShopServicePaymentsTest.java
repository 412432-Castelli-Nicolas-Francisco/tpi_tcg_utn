package ar.edu.utn.frc.tup.piii.shop;

import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.cards.repository.UserCollectionRepository;
import ar.edu.utn.frc.tup.piii.shop.dto.UserPaymentResponse;
import ar.edu.utn.frc.tup.piii.shop.entity.CoinPackage;
import ar.edu.utn.frc.tup.piii.shop.entity.MpPayment;
import ar.edu.utn.frc.tup.piii.shop.entity.WalletTransaction;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackCardRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.CoinPackageRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.MpPaymentRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.UserBoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.WalletTransactionRepository;
import ar.edu.utn.frc.tup.piii.shop.service.ShopServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ShopServicePaymentsTest {

    @Mock WalletTransactionRepository walletTransactionRepository;
    @Mock MpPaymentRepository mpPaymentRepository;
    @Mock CoinPackageRepository coinPackageRepository;
    @Mock BoosterPackRepository boosterPackRepository;
    @Mock BoosterPackCardRepository boosterPackCardRepository;
    @Mock UserBoosterPackRepository userBoosterPackRepository;
    @Mock UserRepository userRepository;
    @Mock UserCollectionRepository userCollectionRepository;
    @Mock CardRepository cardRepository;

    @InjectMocks ShopServiceImpl shopService;

    @Test
    void getPayments_returnsMpAndPackPurchasesPagedByDate() {
        // Given
        Long userId = 1L;
        PageRequest pageable = PageRequest.of(0, 10, Sort.by("createdAt").descending());

        WalletTransaction mpTx = buildTx(1L, userId, 100L, "MP_PURCHASE", "mp_payments", 10L,
                "Mercado Pago purchase: +100 coins", LocalDateTime.of(2025, 2, 1, 12, 0));
        WalletTransaction packTx = buildTx(2L, userId, -50L, "PACK_PURCHASE", "booster_packs", 3L,
                "Opened pack: Fire Pack", LocalDateTime.of(2025, 1, 15, 9, 0));

        when(walletTransactionRepository.findByUserIdAndReasonIn(eq(userId), anyList(), eq(pageable)))
                .thenReturn(new PageImpl<>(List.of(mpTx, packTx), pageable, 2));

        MpPayment mp = MpPayment.builder()
                .id(10L).userId(userId).coinPackageId("starter")
                .status("APPROVED").coinsAmount(100L)
                .priceArs(BigDecimal.valueOf(500)).mpPaymentId(9999L)
                .build();
        when(mpPaymentRepository.findAllById(List.of(10L))).thenReturn(List.of(mp));

        CoinPackage pkg = new CoinPackage();
        pkg.setId("starter");
        pkg.setName("Starter Pack");
        when(coinPackageRepository.findAll()).thenReturn(List.of(pkg));

        // When
        Page<UserPaymentResponse> result = shopService.getPayments(userId, pageable);

        // Then
        assertThat(result.getContent()).hasSize(2);

        UserPaymentResponse mpRow = result.getContent().get(0);
        assertThat(mpRow.currency()).isEqualTo("ARS");
        assertThat(mpRow.amount()).isEqualTo(500L);
        assertThat(mpRow.status()).isEqualTo("APPROVED");
        assertThat(mpRow.mpEventId()).isEqualTo("9999");
        assertThat(mpRow.description()).contains("Starter Pack");

        UserPaymentResponse packRow = result.getContent().get(1);
        assertThat(packRow.currency()).isEqualTo("COINS");
        assertThat(packRow.amount()).isEqualTo(50L);
        assertThat(packRow.status()).isEqualTo("COMPLETED");
        assertThat(packRow.mpEventId()).isNull();
        assertThat(packRow.description()).contains("Fire Pack");
    }

    @Test
    void getPayments_returnsEmpty_whenNoTransactions() {
        // Given
        Long userId = 2L;
        PageRequest pageable = PageRequest.of(0, 10, Sort.by("createdAt").descending());

        when(walletTransactionRepository.findByUserIdAndReasonIn(eq(userId), anyList(), eq(pageable)))
                .thenReturn(Page.empty(pageable));
        when(coinPackageRepository.findAll()).thenReturn(List.of());

        // When
        Page<UserPaymentResponse> result = shopService.getPayments(userId, pageable);

        // Then
        assertThat(result.getContent()).isEmpty();
    }

    private WalletTransaction buildTx(Long id, Long userId, long delta, String reason,
                                       String refTable, Long refId, String description,
                                       LocalDateTime createdAt) {
        WalletTransaction tx = WalletTransaction.builder()
                .id(id).userId(userId).delta(delta).reason(reason)
                .refTable(refTable).refId(refId).balanceAfter(1000L)
                .description(description).build();
        ReflectionTestUtils.setField(tx, "createdAt", createdAt);
        return tx;
    }
}
