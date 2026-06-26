package ar.edu.utn.frc.tup.piii.friends.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendListItemResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestBody;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestNotification;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestsResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendSummary;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendshipCreatedResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.PendingRequestDto;
import ar.edu.utn.frc.tup.piii.friends.dto.PresenceChangedNotification;
import ar.edu.utn.frc.tup.piii.friends.dto.SocialBroadcastMessage;
import ar.edu.utn.frc.tup.piii.friends.entity.Friendship;
import ar.edu.utn.frc.tup.piii.friends.entity.FriendshipStatus;
import ar.edu.utn.frc.tup.piii.friends.repository.FriendshipRepository;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class FriendsServiceImpl implements FriendsService {

    private final FriendshipRepository friendshipRepository;
    private final UserRepository userRepository;
    private final PresenceService presenceService;
    private final GameRepository gameRepository;
    private final StringRedisTemplate stringRedisTemplate;
    private final ChannelTopic socialEventsTopic;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public FriendshipCreatedResponse sendRequest(Long requesterId, FriendRequestBody body) {
        log.debug("sendRequest requesterId={} targetUsername={}", requesterId, body.username());

        User target = userRepository.findByUsername(body.username())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (requesterId.equals(target.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot add yourself");
        }

        Optional<Friendship> existing = friendshipRepository.findBetweenUsers(requesterId, target.getId());
        if (existing.isPresent()) {
            Friendship f = existing.get();
            if (f.getStatus() == FriendshipStatus.ACCEPTED) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Already friends");
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Request already sent");
        }

        Friendship friendship = Friendship.builder()
                .requesterId(requesterId)
                .receiverId(target.getId())
                .build();

        friendship = friendshipRepository.save(friendship);
        log.info("Friend request created id={} from={} to={}", friendship.getId(), requesterId, target.getId());

        User requester = userRepository.findById(requesterId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Requester not found"));

        FriendRequestNotification notification = new FriendRequestNotification(
                "FRIEND_REQUEST_RECEIVED",
                friendship.getId(),
                toSummary(requester),
                friendship.getCreatedAt().toString()
        );

        // Published to Redis instead of calling convertAndSendToUser directly:
        // the target's STOMP session may live on a different backend instance
        // (e.g. teammates each running their own local backend against a shared
        // Redis). SocialEventSubscriber re-attempts local delivery on every
        // instance, so whichever one holds the session delivers it.
        SocialBroadcastMessage broadcast = new SocialBroadcastMessage(
                objectMapper.valueToTree(notification), List.of(target.getId()));
        try {
            stringRedisTemplate.convertAndSend(socialEventsTopic.getTopic(), objectMapper.writeValueAsString(broadcast));
            log.info("FRIEND_REQUEST_RECEIVED broadcast to userId={}", target.getId());
        } catch (JsonProcessingException ex) {
            log.warn("Failed to serialize friend request broadcast for userId={}: {}", target.getId(), ex.getMessage());
        }

        return new FriendshipCreatedResponse(friendship.getId(), friendship.getStatus().name());
    }

    @Override
    @Transactional(readOnly = true)
    public List<FriendListItemResponse> getFriends(Long userId) {
        log.debug("getFriends userId={}", userId);

        List<FriendListItemResponse> result = new ArrayList<>();

        for (Friendship f : friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED)) {
            userRepository.findById(f.getReceiverId()).ifPresent(u ->
                    result.add(new FriendListItemResponse(f.getId(), toSummary(u))));
        }

        for (Friendship f : friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED)) {
            userRepository.findById(f.getRequesterId()).ifPresent(u ->
                    result.add(new FriendListItemResponse(f.getId(), toSummary(u))));
        }

        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public FriendRequestsResponse getPendingRequests(Long userId) {
        log.debug("getPendingRequests userId={}", userId);

        List<PendingRequestDto> received = friendshipRepository
                .findByReceiverIdAndStatus(userId, FriendshipStatus.PENDING)
                .stream()
                .map(f -> userRepository.findById(f.getRequesterId())
                        .map(u -> new PendingRequestDto(f.getId(), toSummary(u), f.getCreatedAt().toString()))
                        .orElse(null))
                .filter(dto -> dto != null)
                .toList();

        List<PendingRequestDto> sent = friendshipRepository
                .findByRequesterIdAndStatus(userId, FriendshipStatus.PENDING)
                .stream()
                .map(f -> userRepository.findById(f.getReceiverId())
                        .map(u -> new PendingRequestDto(f.getId(), toSummary(u), f.getCreatedAt().toString()))
                        .orElse(null))
                .filter(dto -> dto != null)
                .toList();

        return new FriendRequestsResponse(received, sent);
    }

    @Override
    @Transactional
    public Map<String, String> acceptRequest(Long friendshipId, Long userId) {
        log.debug("acceptRequest friendshipId={} userId={}", friendshipId, userId);

        Friendship friendship = findOrThrow(friendshipId);

        if (!friendship.getReceiverId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the receiver can accept this request");
        }

        friendship.setStatus(FriendshipStatus.ACCEPTED);
        friendship.setUpdatedAt(LocalDateTime.now());
        friendshipRepository.save(friendship);

        log.info("Friendship accepted id={}", friendshipId);

        User accepter = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Accepter not found"));

        FriendRequestNotification notification = new FriendRequestNotification(
                "FRIEND_REQUEST_ACCEPTED",
                friendship.getId(),
                toSummary(accepter),
                friendship.getUpdatedAt().toString()
        );

        // Published to Redis instead of calling convertAndSendToUser directly:
        // the requester's STOMP session may live on a different backend instance
        // (e.g. teammates each running their own local backend against a shared
        // Redis). SocialEventSubscriber re-attempts local delivery on every
        // instance, so whichever one holds the session delivers it.
        SocialBroadcastMessage broadcast = new SocialBroadcastMessage(
                objectMapper.valueToTree(notification), List.of(friendship.getRequesterId()));
        try {
            stringRedisTemplate.convertAndSend(socialEventsTopic.getTopic(), objectMapper.writeValueAsString(broadcast));
            log.info("FRIEND_REQUEST_ACCEPTED broadcast to userId={}", friendship.getRequesterId());
        } catch (JsonProcessingException ex) {
            log.warn("Failed to serialize friend request accepted broadcast for userId={}: {}",
                    friendship.getRequesterId(), ex.getMessage());
        }

        return Map.of("status", "ACCEPTED");
    }

    @Override
    @Transactional
    public Map<String, String> rejectRequest(Long friendshipId, Long userId) {
        log.debug("rejectRequest friendshipId={} userId={}", friendshipId, userId);

        Friendship friendship = findOrThrow(friendshipId);

        if (!friendship.getReceiverId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the receiver can reject this request");
        }

        friendshipRepository.delete(friendship);
        log.info("Friendship rejected and deleted id={}", friendshipId);

        return Map.of("status", "REJECTED");
    }

    @Override
    @Transactional
    public void removeFriend(Long friendshipId, Long userId) {
        log.debug("removeFriend friendshipId={} userId={}", friendshipId, userId);

        Friendship friendship = findOrThrow(friendshipId);

        if (!friendship.getRequesterId().equals(userId) && !friendship.getReceiverId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not part of this friendship");
        }

        friendshipRepository.delete(friendship);
        log.info("Friendship removed id={}", friendshipId);
    }

    // -------------------------------------------------------------------------

    private Friendship findOrThrow(Long friendshipId) {
        return friendshipRepository.findById(friendshipId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Friendship not found"));
    }

    @Override
    @Transactional(readOnly = true)
    public void broadcastPresenceToFriends(Long userId, String presenceStatus) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            log.warn("broadcastPresenceToFriends: userId={} not found", userId);
            return;
        }

        PresenceChangedNotification notification = new PresenceChangedNotification(
                "PRESENCE_CHANGED", userId, user.getUsername(), presenceStatus);

        List<Long> friendUserIds = new ArrayList<>();
        friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED)
                .forEach(f -> friendUserIds.add(f.getReceiverId()));
        friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED)
                .forEach(f -> friendUserIds.add(f.getRequesterId()));

        // Published to Redis instead of calling convertAndSendToUser directly:
        // each friend's STOMP session may live on a different backend instance
        // (e.g. teammates each running their own local backend against a shared
        // Redis). SocialEventSubscriber re-attempts local delivery on every
        // instance, so whichever one holds the session delivers it.
        SocialBroadcastMessage broadcast = new SocialBroadcastMessage(
                objectMapper.valueToTree(notification), friendUserIds);
        try {
            stringRedisTemplate.convertAndSend(socialEventsTopic.getTopic(), objectMapper.writeValueAsString(broadcast));
        } catch (JsonProcessingException ex) {
            log.warn("Failed to serialize presence broadcast for userId={}: {}", userId, ex.getMessage());
            return;
        }

        log.debug("PRESENCE_CHANGED broadcast userId={} status={}", userId, presenceStatus);
    }

    private FriendSummary toSummary(User user) {
        String presence = presenceService.getPresence(user.getId());
        if ("ONLINE".equals(presence)) {
            presence = playingStatusFor(user.getId()).orElse(presence);
        }
        return new FriendSummary(user.getId(), user.getUsername(), user.getSkillRating(),
                presence, user.getAvatarUrl());
    }

    /**
     * Resolves the presence label to broadcast when a user enters a game:
     * {@code PLAYING_PVE} / {@code PLAYING_QUEUE} / {@code PLAYING_ROOM} based on
     * their active match, falling back to a plain {@code PLAYING} if the match
     * type cannot be resolved (e.g. heartbeat fired before the game row is
     * visible). Used by the presence heartbeat path.
     */
    @Override
    @Transactional(readOnly = true)
    public String resolvePlayingStatus(Long userId) {
        return playingStatusFor(userId).orElse("PLAYING");
    }

    /**
     * If the user has an ACTIVE game, returns its presence label
     * ({@code PLAYING_PVE} / {@code PLAYING_QUEUE} / {@code PLAYING_ROOM});
     * otherwise empty. Drives the "in game" status shown in the friends list.
     */
    private Optional<String> playingStatusFor(Long userId) {
        List<Game> active = gameRepository.findActiveByPlayer(userId);
        if (active.isEmpty()) {
            return Optional.empty();
        }
        return Optional.ofNullable(playingStatus(active.get(0).getMatchType()));
    }

    /** Maps a {@code Game.matchType} to its friends presence label, or null if unknown. */
    public static String playingStatus(String matchType) {
        if (matchType == null) {
            return null;
        }
        return switch (matchType) {
            case "PVE", "QUEUE", "ROOM" -> "PLAYING_" + matchType;
            default -> null;
        };
    }
}
