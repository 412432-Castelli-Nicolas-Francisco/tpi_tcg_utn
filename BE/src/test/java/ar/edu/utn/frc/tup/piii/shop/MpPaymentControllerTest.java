package ar.edu.utn.frc.tup.piii.shop;

import ar.edu.utn.frc.tup.piii.shop.controller.MpPaymentController;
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
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.test.web.servlet.MockMvc;

import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
class MpPaymentControllerTest {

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

    @Test
    void getHistory_returnsListForAuthenticatedUser() throws Exception {
        // Given
        PaymentHistoryResponse item = new PaymentHistoryResponse(
                10L, "Starter Pack", 100L, BigDecimal.valueOf(500),
                LocalDateTime.of(2025, 1, 15, 10, 0));

        when(mpPaymentService.getPaymentHistory(anyLong(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(item)));

        // When / Then
        mockMvc.perform(get("/api/payments/history"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(10))
                .andExpect(jsonPath("$.content[0].packageName").value("Starter Pack"))
                .andExpect(jsonPath("$.content[0].coinsAmount").value(100));
    }

    @Test
    void getHistory_returnsEmptyList_whenNoHistory() throws Exception {
        // Given
        when(mpPaymentService.getPaymentHistory(anyLong(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));

        // When / Then
        mockMvc.perform(get("/api/payments/history"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.content").isEmpty());
    }
}
