package ar.edu.utn.frc.tup.piii.world.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.shared.util.MessageSanitizer;
import ar.edu.utn.frc.tup.piii.world.dto.WorldChatEvent;
import ar.edu.utn.frc.tup.piii.world.dto.WorldChatRequest;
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
public class WorldChatWsController {

    private static final int MAX_LENGTH = 120;

    private final SimpMessagingTemplate messaging;
    private final UserRepository userRepository;
    private final RateLimitService rateLimitService;

    /**
     * Recibe un mensaje de chat del mundo 3D y lo rebroadcastea a todos los
     * suscriptores del lobby. Un mensaje por segundo por usuario.
     */
    @MessageMapping("/world/{lobbyId}/chat")
    public void chat(@DestinationVariable String lobbyId,
                     Principal principal,
                     @Payload WorldChatRequest body) {
        if (principal == null) return;

        Long userId;
        try {
            userId = Long.parseLong(principal.getName());
        } catch (NumberFormatException ex) {
            log.warn("WorldChat: invalid principal '{}'", principal.getName());
            return;
        }

        if (!rateLimitService.isAllowed("world-chat-" + lobbyId, userId.toString(), 1, 1)) {
            log.debug("WorldChat: rate-limited user {} in lobby {}", userId, lobbyId);
            return;
        }

        String content;
        try {
            content = MessageSanitizer.sanitize(body.content(), MAX_LENGTH);
        } catch (Exception ex) {
            return;
        }

        User user = userRepository.findById(userId).orElse(null);
        if (user == null) return;

        WorldChatEvent event = WorldChatEvent.of(user.getUsername(), content);
        messaging.convertAndSend("/topic/world/" + lobbyId, event);
        log.debug("WorldChat: {} → lobby {}: {}", user.getUsername(), lobbyId, content);
    }
}
