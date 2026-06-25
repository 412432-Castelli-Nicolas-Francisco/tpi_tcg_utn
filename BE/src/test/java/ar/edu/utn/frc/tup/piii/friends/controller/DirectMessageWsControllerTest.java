package ar.edu.utn.frc.tup.piii.friends.controller;

import ar.edu.utn.frc.tup.piii.friends.dto.SendDirectMessageRequest;
import ar.edu.utn.frc.tup.piii.friends.service.DirectMessageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.security.Principal;

import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class DirectMessageWsControllerTest {

    @Mock
    private DirectMessageService directMessageService;

    @Test
    void send_delegates_to_service_with_valid_principal() {
        DirectMessageWsController controller = new DirectMessageWsController(directMessageService);
        controller.send(5L, () -> "1", new SendDirectMessageRequest("Hello!"));

        verify(directMessageService).sendMessage(5L, 1L, "Hello!");
    }

    @Test
    void send_does_nothing_when_principal_is_null() {
        DirectMessageWsController controller = new DirectMessageWsController(directMessageService);
        controller.send(5L, null, new SendDirectMessageRequest("Hello!"));

        verify(directMessageService, never()).sendMessage(org.mockito.ArgumentMatchers.anyLong(),
            org.mockito.ArgumentMatchers.anyLong(), org.mockito.ArgumentMatchers.anyString());
    }

    @Test
    void send_does_nothing_when_principal_name_is_not_numeric() {
        DirectMessageWsController controller = new DirectMessageWsController(directMessageService);
        Principal invalidPrincipal = () -> "not-a-number";
        controller.send(5L, invalidPrincipal, new SendDirectMessageRequest("Hello!"));

        verify(directMessageService, never()).sendMessage(
            org.mockito.ArgumentMatchers.anyLong(),
            org.mockito.ArgumentMatchers.anyLong(),
            org.mockito.ArgumentMatchers.anyString());
    }
}
