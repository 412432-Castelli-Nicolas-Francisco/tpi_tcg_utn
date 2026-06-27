package ar.edu.utn.frc.tup.piii.friends.controller;

import ar.edu.utn.frc.tup.piii.friends.dto.SendDirectMessageRequest;
import ar.edu.utn.frc.tup.piii.friends.service.DirectMessageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Controller;

import java.security.Principal;

@Controller
@RequiredArgsConstructor
@Slf4j
public class DirectMessageWsController {

    private final DirectMessageService directMessageService;

    @MessageMapping("/chat/{friendshipId}/send")
    public void send(@DestinationVariable Long friendshipId,
                     Principal principal,
                     @Payload SendDirectMessageRequest body) {
        if (principal == null) {
            return;
        }
        try {
            Long userId = Long.parseLong(principal.getName());
            directMessageService.sendMessage(friendshipId, userId, body.content());
        } catch (NumberFormatException ex) {
            log.warn("Direct message received with invalid principal name: {}", principal.getName());
        }
    }
}
