package ar.edu.utn.frc.tup.piii.shared.config;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.auth.service.JwtBlacklistService;
import ar.edu.utn.frc.tup.piii.auth.service.JwtTokenProvider;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoom;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomPlayerRepository;
import ar.edu.utn.frc.tup.piii.lobby.repository.GameRoomRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.lang.NonNull;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.core.Authentication;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.security.Principal;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    /**
     * Matches subscription destinations of the form {@code /topic/game/{gameId}}.
     * Captured in the SUBSCRIBE interceptor to enforce per-game membership
     * before Spring routes outbound public events to the subscriber.
     */
    private static final Pattern GAME_TOPIC_PATTERN =
        Pattern.compile("^/topic/game/(\\d+)(?:/chat)?$");
    private static final Pattern ROOM_TOPIC_PATTERN =
        Pattern.compile("^/topic/room/([A-Z0-9]{6})$");

    private final GameRepository gameRepository;
    private final GameRoomRepository roomRepository;
    private final GameRoomPlayerRepository roomPlayerRepository;
    private final JwtTokenProvider jwtTokenProvider;
    private final JwtBlacklistService jwtBlacklistService;
    private final UserRepository userRepository;

    @Value("${codemon.cors.allowed-origins:http://localhost:8088}")
    private String allowedOrigins;

    public WebSocketConfig(GameRepository gameRepository,
                           GameRoomRepository roomRepository,
                           GameRoomPlayerRepository roomPlayerRepository,
                           JwtTokenProvider jwtTokenProvider,
                           JwtBlacklistService jwtBlacklistService,
                           UserRepository userRepository) {
        this.gameRepository = gameRepository;
        this.roomRepository = roomRepository;
        this.roomPlayerRepository = roomPlayerRepository;
        this.jwtTokenProvider = jwtTokenProvider;
        this.jwtBlacklistService = jwtBlacklistService;
        this.userRepository = userRepository;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        String[] origins = allowedOrigins.split(",");
        for (int i = 0; i < origins.length; i++) {
            origins[i] = origins[i].trim();
        }
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns(origins)
                .withSockJS();
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue");
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void configureClientInboundChannel(@NonNull ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(@NonNull Message<?> message, @NonNull MessageChannel channel) {
                StompHeaderAccessor accessor =
                    MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (accessor == null) {
                    return message;
                }
                if (StompCommand.CONNECT.equals(accessor.getCommand())) {
                    authenticateConnect(accessor);
                } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
                    enforceSubscriptionMembership(accessor);
                }
                return message;
            }
        });
    }

    private void authenticateConnect(StompHeaderAccessor accessor) {
        String authorization = accessor.getFirstNativeHeader("Authorization");
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new MessagingException("Bearer token required on STOMP CONNECT");
        }
        String token = authorization.substring(7);
        if (!jwtTokenProvider.validateToken(token)
                || jwtBlacklistService.isBlacklisted(jwtTokenProvider.extractJti(token))) {
            throw new MessagingException("Invalid STOMP authentication token");
        }
        Long userId = jwtTokenProvider.extractUserId(token);
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new MessagingException("STOMP user not found"));
        Authentication authentication = new UsernamePasswordAuthenticationToken(
            user, null, user.getAuthorities());
        UserIdPrincipal principal = new UserIdPrincipal(userId.toString(), authentication);
        accessor.setUser(principal);
        // SockJS HTTP transport leaves WebSocketSession.getPrincipal() = null because
        // authentication lives in the STOMP CONNECT frame, not in the HTTP handshake.
        // Spring does NOT copy accessor.getUser() back to WebSocketSession after preSend,
        // so subsequent SUBSCRIBE frames arrive with accessor.getUser() == null.
        // We store the principal in session attributes so enforceSubscriptionMembership
        // can recover it for those frames.
        if (accessor.getSessionAttributes() != null) {
            accessor.getSessionAttributes().put("STOMP_PRINCIPAL", principal);
        }
        log.debug("STOMP CONNECT authenticated user {}", userId);
    }

    /**
     * Per-game subscription guard. Without this, any authenticated user could
     * subscribe to {@code /topic/game/{anyId}} and watch the public event stream
     * (ATTACK_DECLARED, DAMAGE_DEALT, TURN_STARTED, COIN_FLIP, GAME_OVER…) of a
     * match they have no business observing — a privacy leak in ranked play.
     *
     * Private events ({@code /user/queue/game}) are NOT affected: Spring routes
     * them by principal name and an attacker cannot impersonate another user's
     * principal. This guard closes the public channel only.
     *
     * Other destinations (lobby topics, matchmaking queues, etc.) are left
     * untouched — they handle their own auth.
     */
    private void enforceSubscriptionMembership(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (destination == null) {
            return;
        }
        Matcher gameMatcher = GAME_TOPIC_PATTERN.matcher(destination);
        if (gameMatcher.matches()) {
            enforceGameMembership(accessor, destination, gameMatcher);
            return;
        }
        Matcher roomMatcher = ROOM_TOPIC_PATTERN.matcher(destination);
        if (roomMatcher.matches()) {
            enforceRoomMembership(accessor, destination, roomMatcher.group(1));
        }
    }

    private void enforceGameMembership(StompHeaderAccessor accessor,
                                       String destination,
                                       Matcher matcher) {
        Long gameId;
        try {
            gameId = Long.parseLong(matcher.group(1));
        } catch (NumberFormatException ex) {
            throw new MessagingException("Invalid game id in subscription: " + destination);
        }
        Long userId = resolveUserId(accessor);
        if (userId == null) {
            log.warn("STOMP SUBSCRIBE rejected: no authenticated principal for {}", destination);
            throw new MessagingException("Authentication required to subscribe to " + destination);
        }
        Optional<Game> game = gameRepository.findById(gameId);
        if (game.isEmpty()) {
            // Treat unknown games as a flat denial — disclosing existence via a
            // distinct error gives attackers an enumeration oracle.
            log.warn("STOMP SUBSCRIBE rejected: game {} not found (user {})", gameId, userId);
            throw new MessagingException("Subscription denied for " + destination);
        }
        Game g = game.get();
        boolean member = userId.equals(g.getPlayer1Id()) || userId.equals(g.getPlayer2Id());
        if (!member) {
            log.warn("STOMP SUBSCRIBE rejected: user {} is not a player of game {}", userId, gameId);
            throw new MessagingException("Subscription denied for " + destination);
        }
        log.debug("STOMP SUBSCRIBE accepted: user {} → game {}", userId, gameId);
    }

    private void enforceRoomMembership(StompHeaderAccessor accessor,
                                       String destination,
                                       String roomCode) {
        Long userId = resolveUserId(accessor);
        if (userId == null) {
            throw new MessagingException("Authentication required to subscribe to " + destination);
        }
        Optional<GameRoom> room = roomRepository.findByRoomCode(roomCode);
        if (room.isEmpty()
                || !roomPlayerRepository.existsByRoomIdAndUserId(room.get().getId(), userId)) {
            log.warn("STOMP SUBSCRIBE rejected: user {} is not a member of room {}",
                userId, roomCode);
            throw new MessagingException("Subscription denied for " + destination);
        }
        log.debug("STOMP SUBSCRIBE accepted: user {} → room {}", userId, roomCode);
    }

    /**
     * Resolves the authenticated user id from a STOMP frame.
     *
     * Spring does NOT copy the principal set via {@code accessor.setUser()} in the CONNECT
     * interceptor back into {@code WebSocketSession.getPrincipal()}, so for frames that arrive
     * after CONNECT (e.g. SUBSCRIBE) {@code accessor.getUser()} returns null when using
     * SockJS HTTP transports. We fall back to the principal stored in session attributes
     * during {@link #authenticateConnect}.
     */
    private Long resolveUserId(StompHeaderAccessor accessor) {
        Principal principal = accessor.getUser();
        if (principal == null && accessor.getSessionAttributes() != null) {
            principal = (Principal) accessor.getSessionAttributes().get("STOMP_PRINCIPAL");
        }
        return extractUserId(principal);
    }

    private Long extractUserId(Principal principal) {
        if (principal == null) {
            return null;
        }
        // After remapPrincipalToUserId, the principal name is the user id as String.
        try {
            return Long.parseLong(principal.getName());
        } catch (NumberFormatException ex) {
            return null;
        }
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
