package ar.edu.utn.frc.tup.piii.friends.controller;

import ar.edu.utn.frc.tup.piii.friends.service.PresenceService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.stereotype.Controller;

import java.security.Principal;

@Controller
@RequiredArgsConstructor
@Slf4j
public class PresenceWsController {

    private final PresenceService presenceService;

    @MessageMapping("/presence/heartbeat")
    public void heartbeat(Principal principal) {
        if (principal == null) {
            return;
        }
        try {
            Long userId = Long.parseLong(principal.getName());
            presenceService.renewPresence(userId);
            log.debug("Heartbeat received: userId={}", userId);
        } catch (NumberFormatException ex) {
            log.warn("Heartbeat received with invalid principal name: {}", principal.getName());
        }
    }
}
