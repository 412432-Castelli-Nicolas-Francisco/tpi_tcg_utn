package ar.edu.utn.frc.tup.piii.shop;

import ar.edu.utn.frc.tup.piii.shop.dto.PaymentHistoryResponse;
import ar.edu.utn.frc.tup.piii.shop.entity.CoinPackage;
import ar.edu.utn.frc.tup.piii.shop.entity.MpPayment;
import ar.edu.utn.frc.tup.piii.shop.repository.CoinPackageRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.MpPaymentRepository;
import ar.edu.utn.frc.tup.piii.shop.service.MpPaymentServiceImpl;
import ar.edu.utn.frc.tup.piii.shop.service.ShopService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MpPaymentServiceTest {

    @Mock
    private CoinPackageRepository coinPackageRepository;

    @Mock
    private MpPaymentRepository mpPaymentRepository;

    @Mock
    private ShopService shopService;

    @InjectMocks
    private MpPaymentServiceImpl mpPaymentService;

    @Test
    void getPaymentHistory_returnsApprovedPaymentsOrderedByDate() {
        // Given
        Long userId = 1L;
        CoinPackage pkg = new CoinPackage();
        pkg.setId("starter");
        pkg.setName("Starter Pack");

        MpPayment payment = MpPayment.builder()
                .id(10L)
                .userId(userId)
                .coinPackageId("starter")
                .status("APPROVED")
                .coinsAmount(100L)
                .priceArs(BigDecimal.valueOf(500))
                .build();
        // inject createdAt via reflection since it has insertable=false
        org.springframework.test.util.ReflectionTestUtils.setField(payment, "createdAt",
                LocalDateTime.of(2025, 1, 15, 10, 0));

        when(coinPackageRepository.findAll()).thenReturn(List.of(pkg));
        when(mpPaymentRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, "APPROVED"))
                .thenReturn(List.of(payment));

        // When
        List<PaymentHistoryResponse> result = mpPaymentService.getPaymentHistory(userId);

        // Then
        assertThat(result).hasSize(1);
        assertThat(result.get(0).id()).isEqualTo(10L);
        assertThat(result.get(0).packageName()).isEqualTo("Starter Pack");
        assertThat(result.get(0).coinsAmount()).isEqualTo(100L);
        assertThat(result.get(0).priceArs()).isEqualByComparingTo(BigDecimal.valueOf(500));
    }

    @Test
    void getPaymentHistory_returnsEmpty_whenNoApprovedPayments() {
        // Given
        Long userId = 2L;
        when(coinPackageRepository.findAll()).thenReturn(List.of());
        when(mpPaymentRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, "APPROVED"))
                .thenReturn(List.of());

        // When
        List<PaymentHistoryResponse> result = mpPaymentService.getPaymentHistory(userId);

        // Then
        assertThat(result).isEmpty();
    }

    @Test
    void getPaymentHistory_usesPackageIdAsFallback_whenPackageNotFound() {
        // Given
        Long userId = 3L;
        MpPayment payment = MpPayment.builder()
                .id(20L)
                .userId(userId)
                .coinPackageId("deleted-package")
                .status("APPROVED")
                .coinsAmount(50L)
                .priceArs(BigDecimal.valueOf(250))
                .build();
        org.springframework.test.util.ReflectionTestUtils.setField(payment, "createdAt",
                LocalDateTime.of(2025, 2, 1, 9, 0));

        when(coinPackageRepository.findAll()).thenReturn(List.of());
        when(mpPaymentRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, "APPROVED"))
                .thenReturn(List.of(payment));

        // When
        List<PaymentHistoryResponse> result = mpPaymentService.getPaymentHistory(userId);

        // Then
        assertThat(result).hasSize(1);
        assertThat(result.get(0).packageName()).isEqualTo("deleted-package");
    }

    @Test
    void handleWebhook_isIdempotent_whenAlreadyApproved() {
        // Given: el registro ya fue procesado y está APPROVED
        Long mpPaymentId = 9999L;
        MpPayment approved = MpPayment.builder()
                .id(1L).userId(42L).coinPackageId("starter")
                .status("APPROVED").coinsAmount(150L)
                .priceArs(BigDecimal.valueOf(1000)).mpPaymentId(mpPaymentId)
                .build();
        when(mpPaymentRepository.findByMpPaymentId(mpPaymentId))
                .thenReturn(Optional.of(approved));

        // When: el mismo webhook llega de nuevo (replay)
        mpPaymentService.handleWebhook(mpPaymentId);

        // Then: no se acreditan coins ni se persiste nada
        verify(shopService, never()).addMpCoins(anyLong(), anyLong(), anyLong());
        verify(mpPaymentRepository, never()).save(any());
    }
}
