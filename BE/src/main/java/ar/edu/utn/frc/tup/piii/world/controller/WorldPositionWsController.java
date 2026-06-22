package ar.edu.utn.frc.tup.piii.world.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.world.dto.WorldPositionEvent;
import ar.edu.utn.frc.tup.piii.world.dto.WorldPositionRequest;
import ar.edu.utn.frc.tup.piii.world.service.WorldLobbyService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;

@Controller
@RequiredArgsConstructor
@Slf4j
public class WorldPositionWsController {

    /** Posiciones a 10 fps desde el FE; 20/s da margen para ráfagas. */
    private static final int RATE_LIMIT = 20;

    private final SimpMessagingTemplate messaging;
    private final UserRepository userRepository;
    private final RateLimitService rateLimitService;
    private final WorldLobbyService lobbyService;

    @MessageMapping("/world/{lobbyId}/position")
    public void position(@DestinationVariable String lobbyId,
                         Principal principal,
                         @Payload WorldPositionRequest body) {
        if (principal == null) return;

        Long userId;
        try {
            userId = Long.parseLong(principal.getName());
        } catch (NumberFormatException ex) {
            return;
        }

        if (!rateLimitService.isAllowed("world-pos-" + lobbyId, userId.toString(), RATE_LIMIT, 1)) {
            return;
        }

        User user = userRepository.findById(userId).orElse(null);
        if (user == null) return;

        // Sanitizar trainerModel: solo letras, dígitos, guiones y .glb (max 80 chars)
        String model = body.trainerModel() != null
                ? body.trainerModel().replaceAll("[^a-zA-Z0-9\\-_.]", "").substring(
                    0, Math.min(body.trainerModel().length(), 80))
                : "";
        lobbyService.heartbeat(lobbyId, user.getUsername());

        WorldPositionEvent event = WorldPositionEvent.of(
                user.getUsername(), body.x(), body.y(), body.z(), body.heading(), model);
        messaging.convertAndSend("/topic/world/" + lobbyId, event);
    }
}
