package ar.edu.utn.frc.tup.piii.shop.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.shop.dto.BatchPackOpenResult;
import ar.edu.utn.frc.tup.piii.shop.dto.BoosterPackResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.OpenPackRequest;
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
        BatchPackOpenResult expected = new BatchPackOpenResult(List.of(new PackOpenResult(List.of(), 500L)), 500L);
        when(shopService.openPacks(1L, 5L, 1)).thenReturn(expected);

        ShopController controller = new ShopController(shopService);
        BatchPackOpenResult result = controller.openPack(1L, new OpenPackRequest(1), user);

        assertThat(result).isEqualTo(expected);
        verify(shopService).openPacks(1L, 5L, 1);
    }

    @Test
    void openPack_extracts_user_id_from_non_user_principal() {
        UserDetails principal = mock(UserDetails.class);
        when(principal.getUsername()).thenReturn("10");
        BatchPackOpenResult expected = new BatchPackOpenResult(List.of(new PackOpenResult(List.of(), 300L)), 300L);
        when(shopService.openPacks(2L, 10L, 1)).thenReturn(expected);

        ShopController controller = new ShopController(shopService);
        BatchPackOpenResult result = controller.openPack(2L, new OpenPackRequest(1), principal);

        assertThat(result).isEqualTo(expected);
        verify(shopService).openPacks(2L, 10L, 1);
    }
}
