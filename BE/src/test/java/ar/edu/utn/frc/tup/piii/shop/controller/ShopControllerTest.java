package ar.edu.utn.frc.tup.piii.shop.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.shop.dto.BoosterPackResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.PackOpenResult;
import ar.edu.utn.frc.tup.piii.shop.service.ShopService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// PackOpenResult is a record (final), so we use real instances instead of mocks

@ExtendWith(MockitoExtension.class)
class ShopControllerTest {

    @Mock
    private ShopService shopService;

    @Test
    void getPacks_delegates_to_service() {
        BoosterPackResponse pack = new BoosterPackResponse(1L, "Fire Pack", "A fiery pack", 200, 5, "Fire");
        when(shopService.getPacks()).thenReturn(List.of(pack));

        ShopController controller = new ShopController(shopService);
        List<BoosterPackResponse> result = controller.getPacks();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).name()).isEqualTo("Fire Pack");
    }

    @Test
    void openPack_extracts_user_id_from_user_principal() {
        User user = new User();
        user.setId(5L);
        PackOpenResult expectedResult = new PackOpenResult(List.of(), 500L);
        when(shopService.openPack(1L, 5L)).thenReturn(expectedResult);

        ShopController controller = new ShopController(shopService);
        PackOpenResult result = controller.openPack(1L, user);

        assertThat(result).isEqualTo(expectedResult);
        verify(shopService).openPack(1L, 5L);
    }

    @Test
    void openPack_extracts_user_id_from_non_user_principal() {
        UserDetails principal = mock(UserDetails.class);
        when(principal.getUsername()).thenReturn("10");
        PackOpenResult expectedResult = new PackOpenResult(List.of(), 300L);
        when(shopService.openPack(2L, 10L)).thenReturn(expectedResult);

        ShopController controller = new ShopController(shopService);
        PackOpenResult result = controller.openPack(2L, principal);

        assertThat(result).isEqualTo(expectedResult);
    }
}
