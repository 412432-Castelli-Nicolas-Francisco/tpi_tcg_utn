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

import ar.edu.utn.frc.tup.piii.shop.dto.CoinPackageResponse;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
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

    @Mock
    private CodemonMetrics metrics;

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

    @Test
    void getCoinPackages_maps_active_packages() {
        CoinPackage pkg = new CoinPackage();
        pkg.setId("starter"); pkg.setName("Starter"); pkg.setCoins(100L); pkg.setPriceArs(BigDecimal.TEN);
        when(coinPackageRepository.findAllByActiveTrue()).thenReturn(List.of(pkg));

        List<CoinPackageResponse> result = mpPaymentService.getCoinPackages();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).id()).isEqualTo("starter");
        assertThat(result.get(0).coins()).isEqualTo(100L);
    }

    @Test
    void getCoinPackages_returns_empty_when_no_active_packages() {
        when(coinPackageRepository.findAllByActiveTrue()).thenReturn(List.of());
        assertThat(mpPaymentService.getCoinPackages()).isEmpty();
    }

    @Test
    void getPaymentHistory_pageable_returns_page_of_history() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);
        CoinPackage pkg = new CoinPackage();
        pkg.setId("starter"); pkg.setName("Starter");
        MpPayment payment = MpPayment.builder()
            .id(1L).userId(userId).coinPackageId("starter")
            .status("APPROVED").coinsAmount(100L)
            .priceArs(BigDecimal.TEN).build();
        org.springframework.test.util.ReflectionTestUtils.setField(payment, "createdAt",
            LocalDateTime.of(2025, 1, 1, 0, 0));
        when(coinPackageRepository.findAll()).thenReturn(List.of(pkg));
        when(mpPaymentRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, "APPROVED", pageable))
            .thenReturn(new PageImpl<>(List.of(payment)));

        Page<PaymentHistoryResponse> result = mpPaymentService.getPaymentHistory(userId, pageable);

        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.getContent().get(0).packageName()).isEqualTo("Starter");
    }

    @Test
    void confirmByExternalRef_returns_early_when_already_approved() {
        Long userId = 1L; Long localId = 5L;
        MpPayment approved = MpPayment.builder().id(localId).userId(userId)
            .status("APPROVED").coinPackageId("starter").coinsAmount(100L)
            .priceArs(BigDecimal.TEN).build();
        when(mpPaymentRepository.findById(localId)).thenReturn(Optional.of(approved));

        mpPaymentService.confirmByExternalRef(userId, localId);

        verify(mpPaymentRepository, never()).save(any());
    }

    @Test
    void confirmByExternalRef_throws_not_found_when_payment_missing() {
        when(mpPaymentRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> mpPaymentService.confirmByExternalRef(1L, 99L))
            .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void confirmByExternalRef_throws_not_found_when_wrong_user() {
        MpPayment other = MpPayment.builder().id(1L).userId(99L).status("PENDING")
            .coinPackageId("starter").coinsAmount(100L).priceArs(BigDecimal.TEN).build();
        when(mpPaymentRepository.findById(1L)).thenReturn(Optional.of(other));

        assertThatThrownBy(() -> mpPaymentService.confirmByExternalRef(1L, 1L))
            .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void createPreference_throws_not_found_when_package_inactive() {
        CoinPackage pkg = new CoinPackage();
        pkg.setId("inactive"); pkg.setActive(false);
        when(coinPackageRepository.findById("inactive")).thenReturn(Optional.of(pkg));

        assertThatThrownBy(() -> mpPaymentService.createPreference(1L, "inactive"))
            .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void createPreference_throws_not_found_when_package_missing() {
        when(coinPackageRepository.findById("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> mpPaymentService.createPreference(1L, "missing"))
            .isInstanceOf(ResponseStatusException.class);
    }
}
