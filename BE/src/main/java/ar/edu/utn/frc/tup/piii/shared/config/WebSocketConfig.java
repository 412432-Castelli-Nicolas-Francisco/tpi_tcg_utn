package ar.edu.utn.frc.tup.piii.shared.config;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.shared.security.WebSocketAuthInterceptor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.lang.NonNull;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.core.Authentication;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.security.Principal;

@Slf4j
@Configuration
@EnableWebSocketMessageBroker
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Value("${codemon.cors.allowed-origins:http://localhost:8088}")
    private String allowedOrigins;

    private final WebSocketAuthInterceptor webSocketAuthInterceptor;

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns(allowedOrigins)
                .withSockJS();
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue");
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    /**
     * Frente C bug-fix — Spring's user-destination resolver matches messages routed
     * via {@code convertAndSendToUser(userId, ...)} against {@code Principal.getName()}
     * of the subscriber. The JWT filter sets the principal to a {@link User} entity
     * whose {@code getUsername()} returns the username (e.g. "master"), so when the
     * engine calls {@code convertAndSendToUser("96", ...)} (the numeric user id) the
     * routing fails silently and the client never receives the message.
     *
     * On STOMP CONNECT we wrap the principal with one whose {@code getName()} returns
     * the user id as String, so STATE_SYNC / CARD_DRAWN / etc. are delivered correctly.
     */
    @Override
    public void configureClientInboundChannel(@NonNull ChannelRegistration registration) {
        registration.interceptors(webSocketAuthInterceptor, new ChannelInterceptor() {
            @Override
            public Message<?> preSend(@NonNull Message<?> message, @NonNull MessageChannel channel) {
                StompHeaderAccessor accessor =
                    MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (accessor != null && StompCommand.CONNECT.equals(accessor.getCommand())) {
                    Principal current = accessor.getUser();
                    if (current instanceof Authentication auth
                            && auth.getPrincipal() instanceof User user
                            && user.getId() != null) {
                        String userIdName = user.getId().toString();
                        accessor.setUser(new UserIdPrincipal(userIdName, auth));
                        log.info("[FRENTE-C] STOMP CONNECT: remapped principal '{}' → '{}'",
                            current.getName(), userIdName);
                    } else if (current != null) {
                        log.warn("[FRENTE-C] STOMP CONNECT: unexpected principal type {} (name={})",
                            current.getClass().getSimpleName(), current.getName());
                    }
                }
                return message;
            }
        });
    }

    /**
     * Lightweight Principal whose {@code getName()} returns the numeric user id.
     * Backed by the original {@link Authentication} so authorization checks downstream
     * can still read authorities via {@code SecurityContextHolder}.
     */
    private record UserIdPrincipal(String name, Authentication delegate) implements Principal {
        @Override
        public String getName() {
            return name;
        }
    }
}
