package ar.edu.utn.frc.tup.piii.shop.service;

import ar.edu.utn.frc.tup.piii.shop.dto.CoinPackageResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.CreatePreferenceResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.PaymentHistoryResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface MpPaymentService {

    List<CoinPackageResponse> getCoinPackages();

    CreatePreferenceResponse createPreference(Long userId, String coinPackageId);

    void handleWebhook(Long mpPaymentId);

    void confirmByExternalRef(Long userId, Long localPaymentId);

    List<PaymentHistoryResponse> getPaymentHistory(Long userId);

    Page<PaymentHistoryResponse> getPaymentHistory(Long userId, Pageable pageable);
}
