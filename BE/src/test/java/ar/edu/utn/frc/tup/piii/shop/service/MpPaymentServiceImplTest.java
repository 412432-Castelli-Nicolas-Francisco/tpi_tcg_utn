package ar.edu.utn.frc.tup.piii.shop.service;

import ar.edu.utn.frc.tup.piii.shop.dto.CoinPackageResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.PaymentHistoryResponse;
import ar.edu.utn.frc.tup.piii.shop.entity.CoinPackage;
import ar.edu.utn.frc.tup.piii.shop.entity.MpPayment;
import ar.edu.utn.frc.tup.piii.shop.repository.CoinPackageRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.MpPaymentRepository;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MpPaymentServiceImplTest {

    @Mock
    private CoinPackageRepository coinPackageRepository;

    @Mock
    private MpPaymentRepository mpPaymentRepository;

    @Mock
    private ShopService shopService;

    @Mock
    private CodemonMetrics metrics;

    @InjectMocks
    private MpPaymentServiceImpl service;

    // ── getCoinPackages ─────────────────────────────────────────────────

    @Test
    void getCoinPackages_returnsAllActivePackages() {
        CoinPackage p1 = new CoinPackage("starter", "Starter", 100, BigDecimal.valueOf(500), true);
        CoinPackage p2 = new CoinPackage("mega", "Mega", 500, BigDecimal.valueOf(2000), true);
        when(coinPackageRepository.findAllByActiveTrue()).thenReturn(List.of(p1, p2));

        List<CoinPackageResponse> result = service.getCoinPackages();

        assertThat(result).hasSize(2);
        assertThat(result.get(0).id()).isEqualTo("starter");
        assertThat(result.get(0).name()).isEqualTo("Starter");
        assertThat(result.get(0).coins()).isEqualTo(100);
        assertThat(result.get(0).priceArs()).isEqualByComparingTo(BigDecimal.valueOf(500));
        assertThat(result.get(1).id()).isEqualTo("mega");
    }

    @Test
    void getCoinPackages_returnsEmptyList_whenNoActivePackages() {
        when(coinPackageRepository.findAllByActiveTrue()).thenReturn(List.of());

        List<CoinPackageResponse> result = service.getCoinPackages();

        assertThat(result).isEmpty();
    }

    // ── createPreference ────────────────────────────────────────────────

    @Test
    void createPreference_throwsNotFound_whenPackageDoesNotExist() {
        when(coinPackageRepository.findById("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.createPreference(1L, "missing"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Coin package not found");
    }

    @Test
    void createPreference_throwsNotFound_whenPackageIsInactive() {
        CoinPackage inactive = new CoinPackage("old", "Old Pack", 50, BigDecimal.TEN, false);
        when(coinPackageRepository.findById("old")).thenReturn(Optional.of(inactive));

        assertThatThrownBy(() -> service.createPreference(1L, "old"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Coin package not found");
    }

    // ── handleWebhook ───────────────────────────────────────────────────

    @Test
    void handleWebhook_skipsProcessing_whenAlreadyApproved() {
        Long mpPaymentId = 9999L;
        MpPayment approved = MpPayment.builder()
                .id(1L).userId(42L).coinPackageId("starter")
                .status("APPROVED").coinsAmount(150L)
                .priceArs(BigDecimal.valueOf(1000)).mpPaymentId(mpPaymentId)
                .build();
        when(mpPaymentRepository.findByMpPaymentId(mpPaymentId))
                .thenReturn(Optional.of(approved));

        service.handleWebhook(mpPaymentId);

        verify(shopService, never()).addMpCoins(anyLong(), anyLong(), anyLong());
        verify(mpPaymentRepository, never()).save(any());
    }

    // ── confirmByExternalRef ────────────────────────────────────────────

    @Test
    void confirmByExternalRef_throwsNotFound_whenPaymentDoesNotExist() {
        when(mpPaymentRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.confirmByExternalRef(1L, 999L))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Payment not found");
    }

    @Test
    void confirmByExternalRef_throwsNotFound_whenPaymentBelongsToDifferentUser() {
        MpPayment payment = MpPayment.builder()
                .id(10L).userId(42L).coinPackageId("starter")
                .status("PENDING").coinsAmount(100L)
                .priceArs(BigDecimal.valueOf(500))
                .build();
        when(mpPaymentRepository.findById(10L)).thenReturn(Optional.of(payment));

        assertThatThrownBy(() -> service.confirmByExternalRef(99L, 10L))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Payment not found");
    }

    @Test
    void confirmByExternalRef_skips_whenAlreadyApproved() {
        MpPayment payment = MpPayment.builder()
                .id(10L).userId(1L).coinPackageId("starter")
                .status("APPROVED").coinsAmount(100L)
                .priceArs(BigDecimal.valueOf(500))
                .build();
        when(mpPaymentRepository.findById(10L)).thenReturn(Optional.of(payment));

        service.confirmByExternalRef(1L, 10L);

        verify(mpPaymentRepository, never()).save(any());
    }

    // ── getPaymentHistory (List) ────────────────────────────────────────

    @Test
    void getPaymentHistory_returnsApprovedPayments() {
        Long userId = 1L;
        CoinPackage pkg = new CoinPackage("starter", "Starter Pack", 100, BigDecimal.valueOf(500), true);
        MpPayment payment = MpPayment.builder()
                .id(10L).userId(userId).coinPackageId("starter")
                .status("APPROVED").coinsAmount(100L)
                .priceArs(BigDecimal.valueOf(500))
                .build();
        ReflectionTestUtils.setField(payment, "createdAt", LocalDateTime.of(2025, 1, 15, 10, 0));

        when(coinPackageRepository.findAll()).thenReturn(List.of(pkg));
        when(mpPaymentRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, "APPROVED"))
                .thenReturn(List.of(payment));

        List<PaymentHistoryResponse> result = service.getPaymentHistory(userId);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).packageName()).isEqualTo("Starter Pack");
        assertThat(result.get(0).coinsAmount()).isEqualTo(100L);
    }

    @Test
    void getPaymentHistory_usesPackageIdAsFallback_whenPackageDeleted() {
        Long userId = 1L;
        MpPayment payment = MpPayment.builder()
                .id(20L).userId(userId).coinPackageId("deleted-pkg")
                .status("APPROVED").coinsAmount(50L)
                .priceArs(BigDecimal.valueOf(250))
                .build();
        ReflectionTestUtils.setField(payment, "createdAt", LocalDateTime.of(2025, 2, 1, 9, 0));

        when(coinPackageRepository.findAll()).thenReturn(List.of());
        when(mpPaymentRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, "APPROVED"))
                .thenReturn(List.of(payment));

        List<PaymentHistoryResponse> result = service.getPaymentHistory(userId);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).packageName()).isEqualTo("deleted-pkg");
    }

    @Test
    void getPaymentHistory_returnsEmpty_whenNoApprovedPayments() {
        when(coinPackageRepository.findAll()).thenReturn(List.of());
        when(mpPaymentRepository.findByUserIdAndStatusOrderByCreatedAtDesc(2L, "APPROVED"))
                .thenReturn(List.of());

        List<PaymentHistoryResponse> result = service.getPaymentHistory(2L);

        assertThat(result).isEmpty();
    }

    // ── getPaymentHistory (Page) ────────────────────────────────────────

    @Test
    void getPaymentHistory_paged_returnsPagedResults() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);
        CoinPackage pkg = new CoinPackage("starter", "Starter Pack", 100, BigDecimal.valueOf(500), true);
        MpPayment payment = MpPayment.builder()
                .id(10L).userId(userId).coinPackageId("starter")
                .status("APPROVED").coinsAmount(100L)
                .priceArs(BigDecimal.valueOf(500))
                .build();
        ReflectionTestUtils.setField(payment, "createdAt", LocalDateTime.of(2025, 3, 1, 12, 0));

        when(coinPackageRepository.findAll()).thenReturn(List.of(pkg));
        when(mpPaymentRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, "APPROVED", pageable))
                .thenReturn(new PageImpl<>(List.of(payment)));

        Page<PaymentHistoryResponse> result = service.getPaymentHistory(userId, pageable);

        assertThat(result.getContent()).hasSize(1);
        assertThat(result.getContent().get(0).packageName()).isEqualTo("Starter Pack");
    }

    @Test
    void getPaymentHistory_paged_returnsEmptyPage() {
        Long userId = 5L;
        Pageable pageable = PageRequest.of(0, 10);
        when(coinPackageRepository.findAll()).thenReturn(List.of());
        when(mpPaymentRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, "APPROVED", pageable))
                .thenReturn(Page.empty());

        Page<PaymentHistoryResponse> result = service.getPaymentHistory(userId, pageable);

        assertThat(result.getContent()).isEmpty();
    }
}
