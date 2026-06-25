package ar.edu.utn.frc.tup.piii.shop.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.shop.service.ShopService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserWalletControllerTest {

    @Mock
    private ShopService shopService;

    @Test
    void getBalance_returns_balance_for_user_principal() {
        User user = new User();
        user.setId(1L);
        when(shopService.getBalance(1L)).thenReturn(500L);

        UserWalletController controller = new UserWalletController(shopService);
        Map<String, Long> result = controller.getBalance(user);

        assertThat(result).containsEntry("balance", 500L);
    }

    @Test
    void getBalance_extracts_id_from_non_user_principal() {
        UserDetails principal = mock(UserDetails.class);
        when(principal.getUsername()).thenReturn("3");
        when(shopService.getBalance(3L)).thenReturn(200L);

        UserWalletController controller = new UserWalletController(shopService);
        Map<String, Long> result = controller.getBalance(principal);

        assertThat(result).containsEntry("balance", 200L);
    }

    @Test
    void getPayments_returns_page_for_user_principal() {
        User user = new User();
        user.setId(2L);
        Page<ar.edu.utn.frc.tup.piii.shop.dto.UserPaymentResponse> emptyPage = new PageImpl<>(List.of());
        PageRequest pageable = PageRequest.of(0, 10);
        when(shopService.getPayments(2L, pageable)).thenReturn(emptyPage);

        UserWalletController controller = new UserWalletController(shopService);
        Page<ar.edu.utn.frc.tup.piii.shop.dto.UserPaymentResponse> result = controller.getPayments(user, pageable);

        assertThat(result).isEmpty();
    }
}
