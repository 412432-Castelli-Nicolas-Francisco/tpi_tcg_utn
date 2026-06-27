package ar.edu.utn.frc.tup.piii.friends.controller;

import ar.edu.utn.frc.tup.piii.friends.service.FriendsService;
import ar.edu.utn.frc.tup.piii.friends.service.PresenceService;
import ar.edu.utn.frc.tup.piii.shared.presence.PresenceConstants;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Controller;

import java.security.Principal;

@Controller
@RequiredArgsConstructor
@Slf4j
public class PresenceWsController {

    /** Presencia online/offline para el estado de amigos. */
    private final PresenceService presenceService;

    /** Estado del dashboard (active/away/in_game), clave {env}:hbstate:{userId}. */
    private final ar.edu.utn.frc.tup.piii.shared.presence.PresenceService dashboardPresence;

    private final FriendsService friendsService;

    /** Cuerpo opcional del heartbeat. {@code state} = active / away / in_game. */
    public record HeartbeatPayload(String state) {}

    @MessageMapping("/presence/heartbeat")
    public void heartbeat(Principal principal, @Payload(required = false) HeartbeatPayload payload) {
        if (principal == null) {
            return;
        }
        try {
            Long userId = Long.parseLong(principal.getName());

            String previousState = dashboardPresence.getHeartbeatState(userId);
            presenceService.renewPresence(userId);
            String state = payload != null ? payload.state() : PresenceConstants.STATE_ACTIVE;
            dashboardPresence.recordHeartbeat(userId, state);

            if ("in_game".equals(state) && !"in_game".equals(previousState)) {
                friendsService.broadcastPresenceToFriends(userId, friendsService.resolvePlayingStatus(userId));
            } else if (!"in_game".equals(state) && "in_game".equals(previousState)) {
                friendsService.broadcastPresenceToFriends(userId, "ONLINE");
            }

            log.debug("Heartbeat received: userId={} state={} previousState={}", userId, state, previousState);
        } catch (NumberFormatException ex) {
            log.warn("Heartbeat received with invalid principal name: {}", principal.getName());
        }
    }
}
