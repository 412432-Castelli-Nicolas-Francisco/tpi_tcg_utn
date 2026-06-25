package ar.edu.utn.frc.tup.piii.booster.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.booster.dto.CooldownStatusResponse;
import ar.edu.utn.frc.tup.piii.booster.dto.OpenBoosterResult;
import ar.edu.utn.frc.tup.piii.booster.service.BoosterPackService;
import ar.edu.utn.frc.tup.piii.shop.dto.BoosterPackResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BoosterPackControllerTest {

    @Mock
    private BoosterPackService boosterPackService;

    @Test
    void listPacks_delegates_to_service() {
        BoosterPackResponse pack = new BoosterPackResponse(1L, "Fire Pack", "desc", 200, 5, "Fire");
        when(boosterPackService.listPacks()).thenReturn(List.of(pack));

        BoosterPackController controller = new BoosterPackController(boosterPackService);
        List<BoosterPackResponse> result = controller.listPacks();

        assertThat(result).hasSize(1);
    }

    @Test
    void openPack_extracts_user_id_from_user_principal() {
        User user = new User();
        user.setId(1L);
        OpenBoosterResult openResult = new OpenBoosterResult(List.of(), "2025-01-01T12:00:00");
        when(boosterPackService.openBoosterPack(1L, 5L)).thenReturn(openResult);

        BoosterPackController controller = new BoosterPackController(boosterPackService);
        ResponseEntity<OpenBoosterResult> response = controller.openPack(5L, user);

        assertThat(response.getStatusCodeValue()).isEqualTo(200);
        verify(boosterPackService).openBoosterPack(1L, 5L);
    }

    @Test
    void openPack_extracts_user_id_from_non_user_principal() {
        UserDetails principal = mock(UserDetails.class);
        when(principal.getUsername()).thenReturn("3");
        OpenBoosterResult openResult = new OpenBoosterResult(List.of(), null);
        when(boosterPackService.openBoosterPack(3L, 7L)).thenReturn(openResult);

        BoosterPackController controller = new BoosterPackController(boosterPackService);
        controller.openPack(7L, principal);

        verify(boosterPackService).openBoosterPack(3L, 7L);
    }

    @Test
    void getCooldownStatus_delegates_to_service() {
        User user = new User();
        user.setId(2L);
        CooldownStatusResponse cooldown = new CooldownStatusResponse(true, 0L);
        when(boosterPackService.getCooldownStatus(2L)).thenReturn(cooldown);

        BoosterPackController controller = new BoosterPackController(boosterPackService);
        ResponseEntity<CooldownStatusResponse> response = controller.getCooldownStatus(user);

        assertThat(response.getStatusCodeValue()).isEqualTo(200);
        assertThat(response.getBody()).isEqualTo(cooldown);
    }
}
