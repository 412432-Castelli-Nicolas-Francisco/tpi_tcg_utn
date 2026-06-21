package ar.edu.utn.frc.tup.piii.shop.service;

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
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MpPaymentServiceImplDeepTest {

    @Mock private CoinPackageRepository coinPackageRepository;
    @Mock private MpPaymentRepository mpPaymentRepository;
    @Mock private ShopService shopService;
    @Mock private CodemonMetrics metrics;

    @InjectMocks private MpPaymentServiceImpl service;

    // -- confirmByExternalRef: delegates to handleWebhook when mpPaymentId present --

    @Test
    void confirmByExternalRef_delegatesToHandleWebhook_whenMpPaymentIdPresent() {
        MpPayment payment = MpPayment.builder()
                .id(10L).userId(1L).coinPackageId("starter")
                .status("PENDING").coinsAmount(100L)
                .priceArs(BigDecimal.valueOf(500))
                .mpPaymentId(5555L)
                .build();
        when(mpPaymentRepository.findById(10L)).thenReturn(Optional.of(payment));

        // handleWebhook will look up by mpPaymentId first - already approved => skip
        MpPayment alreadyApproved = MpPayment.builder()
                .id(10L).userId(1L).coinPackageId("starter")
                .status("APPROVED").coinsAmount(100L)
                .priceArs(BigDecimal.valueOf(500))
                .mpPaymentId(5555L)
                .build();
        when(mpPaymentRepository.findByMpPaymentId(5555L))
                .thenReturn(Optional.of(alreadyApproved));

        service.confirmByExternalRef(1L, 10L);

        // handleWebhook skipped because already APPROVED
        verify(shopService, never()).addMpCoins(anyLong(), anyLong(), anyLong());
    }

    // -- getPaymentHistory: duplicate coin package IDs in map (merge function) --

    @Test
    void getPaymentHistory_handlesDuplicateCoinPackageIds() {
        Long userId = 1L;
        CoinPackage pkg1 = new CoinPackage("starter", "Starter Pack", 100, BigDecimal.valueOf(500), true);
        CoinPackage pkg2 = new CoinPackage("starter", "Starter Pack v2", 150, BigDecimal.valueOf(600), true);

        MpPayment payment = MpPayment.builder()
                .id(10L).userId(userId).coinPackageId("starter")
                .status("APPROVED").coinsAmount(100L)
                .priceArs(BigDecimal.valueOf(500))
                .build();
        ReflectionTestUtils.setField(payment, "createdAt", LocalDateTime.of(2025, 5, 1, 10, 0));

        when(coinPackageRepository.findAll()).thenReturn(List.of(pkg1, pkg2));
        when(mpPaymentRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, "APPROVED"))
                .thenReturn(List.of(payment));

        List<PaymentHistoryResponse> result = service.getPaymentHistory(userId);

        assertThat(result).hasSize(1);
        // merge function keeps first: "Starter Pack"
        assertThat(result.get(0).packageName()).isEqualTo("Starter Pack");
    }

    // -- getPaymentHistory: multiple payments --

    @Test
    void getPaymentHistory_returnsMultiplePaymentsInOrder() {
        Long userId = 1L;
        CoinPackage pkg1 = new CoinPackage("starter", "Starter", 100, BigDecimal.valueOf(500), true);
        CoinPackage pkg2 = new CoinPackage("mega", "Mega", 500, BigDecimal.valueOf(2000), true);

        MpPayment p1 = MpPayment.builder()
                .id(10L).userId(userId).coinPackageId("starter")
                .status("APPROVED").coinsAmount(100L)
                .priceArs(BigDecimal.valueOf(500))
                .build();
        ReflectionTestUtils.setField(p1, "createdAt", LocalDateTime.of(2025, 1, 1, 10, 0));

        MpPayment p2 = MpPayment.builder()
                .id(11L).userId(userId).coinPackageId("mega")
                .status("APPROVED").coinsAmount(500L)
                .priceArs(BigDecimal.valueOf(2000))
                .build();
        ReflectionTestUtils.setField(p2, "createdAt", LocalDateTime.of(2025, 2, 1, 10, 0));

        when(coinPackageRepository.findAll()).thenReturn(List.of(pkg1, pkg2));
        when(mpPaymentRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, "APPROVED"))
                .thenReturn(List.of(p2, p1));

        List<PaymentHistoryResponse> result = service.getPaymentHistory(userId);

        assertThat(result).hasSize(2);
        assertThat(result.get(0).packageName()).isEqualTo("Mega");
        assertThat(result.get(1).packageName()).isEqualTo("Starter");
    }

    // -- getCoinPackages: maps all fields correctly --

    @Test
    void getCoinPackages_mapsAllFieldsCorrectly() {
        CoinPackage pkg = new CoinPackage("ultra", "Ultra Pack", 1000, BigDecimal.valueOf(5000), true);
        when(coinPackageRepository.findAllByActiveTrue()).thenReturn(List.of(pkg));

        var result = service.getCoinPackages();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).id()).isEqualTo("ultra");
        assertThat(result.get(0).name()).isEqualTo("Ultra Pack");
        assertThat(result.get(0).coins()).isEqualTo(1000);
        assertThat(result.get(0).priceArs()).isEqualByComparingTo(BigDecimal.valueOf(5000));
    }
}
