package ar.edu.utn.frc.tup.piii.shop.controller;

import ar.edu.utn.frc.tup.piii.shop.dto.CoinPackageResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.CreatePreferenceResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.PaymentHistoryResponse;
import ar.edu.utn.frc.tup.piii.shop.service.MpPaymentService;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.shared.security.JwtAuthenticationFilter;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = MpPaymentController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = JwtAuthenticationFilter.class
        )
)
@AutoConfigureMockMvc(addFilters = false)
class MpPaymentControllerAdditionalTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private MpPaymentService mpPaymentService;

    @MockBean
    private RateLimitService rateLimitService;

    @BeforeEach
    void setupAuth() {
        var userDetails = User.withUsername("1").password("").roles("USER").build();
        var auth = new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    @AfterEach
    void clearAuth() {
        SecurityContextHolder.clearContext();
    }

    // ── getCoinPackages ─────────────────────────────────────────────────

    @Test
    void getCoinPackages_returnsPackageList() throws Exception {
        CoinPackageResponse pkg = new CoinPackageResponse("starter", "Starter", 100, BigDecimal.valueOf(500));
        when(mpPaymentService.getCoinPackages()).thenReturn(List.of(pkg));

        mockMvc.perform(get("/api/payments/coin-packages"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("starter"))
                .andExpect(jsonPath("$[0].name").value("Starter"))
                .andExpect(jsonPath("$[0].coins").value(100));
    }

    // ── createPreference ────────────────────────────────────────────────

    @Test
    void createPreference_returnsCheckoutUrl() throws Exception {
        CreatePreferenceResponse response = new CreatePreferenceResponse("https://mp.com/checkout", 10L);
        when(mpPaymentService.createPreference(eq(1L), eq("starter"))).thenReturn(response);

        mockMvc.perform(post("/api/payments/preference")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"coinPackageId\":\"starter\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.checkoutUrl").value("https://mp.com/checkout"))
                .andExpect(jsonPath("$.localPaymentId").value(10));
    }

    // ── webhook ─────────────────────────────────────────────────────────

    @Test
    void webhook_callsHandleWebhook_whenTypeIsPayment() throws Exception {
        doNothing().when(mpPaymentService).handleWebhook(12345L);

        mockMvc.perform(post("/api/payments/webhook")
                        .param("type", "payment")
                        .param("data.id", "12345"))
                .andExpect(status().isOk());

        verify(mpPaymentService).handleWebhook(12345L);
    }

    @Test
    void webhook_returnsOk_whenTypeIsNotPayment() throws Exception {
        mockMvc.perform(post("/api/payments/webhook")
                        .param("type", "plan")
                        .param("data.id", "12345"))
                .andExpect(status().isOk());
    }

    @Test
    void webhook_returnsOk_whenDataIdIsNull() throws Exception {
        mockMvc.perform(post("/api/payments/webhook")
                        .param("type", "payment"))
                .andExpect(status().isOk());
    }

    @Test
    void webhook_returnsOk_whenDataIdIsInvalid() throws Exception {
        mockMvc.perform(post("/api/payments/webhook")
                        .param("type", "payment")
                        .param("data.id", "not-a-number"))
                .andExpect(status().isOk());
    }

    @Test
    void webhook_returnsOk_whenNoParams() throws Exception {
        mockMvc.perform(post("/api/payments/webhook"))
                .andExpect(status().isOk());
    }

    // ── confirmPayment ──────────────────────────────────────────────────

    @Test
    void confirmPayment_callsHandleWebhook() throws Exception {
        doNothing().when(mpPaymentService).handleWebhook(999L);

        mockMvc.perform(post("/api/payments/confirm")
                        .param("paymentId", "999"))
                .andExpect(status().isOk());

        verify(mpPaymentService).handleWebhook(999L);
    }

    // ── confirmPending ──────────────────────────────────────────────────

    @Test
    void confirmPending_callsConfirmByExternalRef() throws Exception {
        doNothing().when(mpPaymentService).confirmByExternalRef(1L, 50L);

        mockMvc.perform(post("/api/payments/confirm-pending")
                        .param("localPaymentId", "50"))
                .andExpect(status().isOk());

        verify(mpPaymentService).confirmByExternalRef(1L, 50L);
    }

    // ── getPaymentHistory ───────────────────────────────────────────────

    @Test
    void getPaymentHistory_returnsPagedResults() throws Exception {
        PaymentHistoryResponse item = new PaymentHistoryResponse(
                10L, "Starter Pack", 100L, BigDecimal.valueOf(500),
                LocalDateTime.of(2025, 1, 15, 10, 0));
        Page<PaymentHistoryResponse> page = new PageImpl<>(List.of(item));
        when(mpPaymentService.getPaymentHistory(eq(1L), any())).thenReturn(page);

        mockMvc.perform(get("/api/payments/history")
                        .param("page", "0")
                        .param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(10))
                .andExpect(jsonPath("$.content[0].packageName").value("Starter Pack"));
    }

    @Test
    void getPaymentHistory_usesDefaultPagination() throws Exception {
        Page<PaymentHistoryResponse> page = new PageImpl<>(List.of());
        when(mpPaymentService.getPaymentHistory(eq(1L), any())).thenReturn(page);

        mockMvc.perform(get("/api/payments/history"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
    }
}
