package ar.edu.utn.frc.tup.piii.shop.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.shop.dto.CoinPackageResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.CreatePreferenceRequest;
import ar.edu.utn.frc.tup.piii.shop.dto.CreatePreferenceResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.PaymentHistoryResponse;
import ar.edu.utn.frc.tup.piii.shop.service.MpPaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
@Slf4j
public class MpPaymentController {

    private final MpPaymentService mpPaymentService;

    @GetMapping("/coin-packages")
    public List<CoinPackageResponse> getCoinPackages() {
        return mpPaymentService.getCoinPackages();
    }

    @PostMapping("/preference")
    @PreAuthorize("isAuthenticated()")
    public CreatePreferenceResponse createPreference(
            @AuthenticationPrincipal UserDetails principal,
            @Valid @RequestBody CreatePreferenceRequest request) {
        return mpPaymentService.createPreference(extractUserId(principal), request.coinPackageId());
    }

    /**
     * Mercado Pago IPN webhook — must remain public (no JWT).
     * MP sends: POST /api/payments/webhook?type=payment&data.id=<paymentId>
     */
    @PostMapping("/webhook")
    public ResponseEntity<Void> webhook(
            @RequestParam(value = "type", required = false) String type,
            @RequestParam(value = "data.id", required = false) String dataId) {

        log.info("MP webhook received: type={} dataId={}", type, dataId);

        if ("payment".equals(type) && dataId != null) {
            try {
                mpPaymentService.handleWebhook(Long.parseLong(dataId));
            } catch (NumberFormatException e) {
                log.warn("Invalid MP payment id in webhook: {}", dataId);
            }
        }

        // Always return 200 so MP does not retry
        return ResponseEntity.ok().build();
    }

    /**
     * Fallback for local/dev environments where Mercado Pago cannot reach the
     * localhost webhook. Mercado Pago redirects back with payment_id after
     * checkout, and the authenticated client can ask the API to verify it.
     */
    @PostMapping("/confirm")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Void> confirmPayment(
            @RequestParam("paymentId") Long paymentId) {
        mpPaymentService.handleWebhook(paymentId);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/confirm-pending")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Void> confirmPending(
            @AuthenticationPrincipal UserDetails principal,
            @RequestParam("localPaymentId") Long localPaymentId) {
        mpPaymentService.confirmByExternalRef(extractUserId(principal), localPaymentId);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/history")
    @PreAuthorize("isAuthenticated()")
    public Page<PaymentHistoryResponse> getPaymentHistory(
            @AuthenticationPrincipal UserDetails principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        Pageable pageable = PageRequest.of(page, size);
        return mpPaymentService.getPaymentHistory(extractUserId(principal), pageable);
    }

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
