package ar.edu.utn.frc.tup.piii.shop;

import ar.edu.utn.frc.tup.piii.shop.controller.UserWalletController;
import ar.edu.utn.frc.tup.piii.shop.dto.UserPaymentResponse;
import ar.edu.utn.frc.tup.piii.shop.service.ShopService;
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
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = UserWalletController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = JwtAuthenticationFilter.class
        )
)
@AutoConfigureMockMvc(addFilters = false)
class UserWalletControllerTest {

    @Autowired MockMvc mockMvc;
    @MockBean ShopService shopService;
    @MockBean RateLimitService rateLimitService;

    @BeforeEach
    void setupAuth() {
        var ud = User.withUsername("1").password("").roles("USER").build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(ud, null, ud.getAuthorities()));
    }

    @AfterEach
    void clearAuth() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void getPayments_returnsPageForAuthenticatedUser() throws Exception {
        // Given
        UserPaymentResponse item = new UserPaymentResponse(
                1L, 500L, "ARS", "APPROVED",
                LocalDateTime.of(2025, 1, 15, 10, 0),
                "9999", "Starter Pack (100 coins)");

        when(shopService.getPayments(anyLong(), any()))
                .thenReturn(new PageImpl<>(List.of(item), PageRequest.of(0, 10), 1));

        // When / Then
        mockMvc.perform(get("/api/users/me/payments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].paymentId").value(1))
                .andExpect(jsonPath("$.content[0].currency").value("ARS"))
                .andExpect(jsonPath("$.content[0].amount").value(500))
                .andExpect(jsonPath("$.content[0].status").value("APPROVED"));
    }

    @Test
    void getPayments_returnsEmptyPage_whenNoHistory() throws Exception {
        // Given
        when(shopService.getPayments(anyLong(), any()))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 10), 0));

        // When / Then
        mockMvc.perform(get("/api/users/me/payments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.content").isEmpty());
    }
}
