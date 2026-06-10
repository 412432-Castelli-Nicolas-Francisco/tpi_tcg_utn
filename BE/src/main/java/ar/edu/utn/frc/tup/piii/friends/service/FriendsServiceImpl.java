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
import ar.edu.utn.frc.tup.piii.friends.dto.FriendChallengeNotification;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendChallengeResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.PresenceChangedNotification;
import ar.edu.utn.frc.tup.piii.lobby.service.RoomService;
import ar.edu.utn.frc.tup.piii.friends.entity.Friendship;
import ar.edu.utn.frc.tup.piii.friends.entity.FriendshipStatus;
import ar.edu.utn.frc.tup.piii.friends.repository.FriendshipRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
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
    private final SimpMessagingTemplate messagingTemplate;
    private final PresenceService presenceService;
    private final RoomService roomService;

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
        messagingTemplate.convertAndSendToUser(target.getUsername(), "/queue/social", notification);
        log.info("FRIEND_REQUEST_RECEIVED sent to userId={}", target.getId());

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

        friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED)
                .forEach(f -> userRepository.findById(f.getReceiverId()).ifPresent(friend ->
                        messagingTemplate.convertAndSendToUser(friend.getUsername(), "/queue/social", notification)));

        friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED)
                .forEach(f -> userRepository.findById(f.getRequesterId()).ifPresent(friend ->
                        messagingTemplate.convertAndSendToUser(friend.getUsername(), "/queue/social", notification)));

        log.debug("PRESENCE_CHANGED broadcast userId={} status={}", userId, presenceStatus);
    }

    @Override
    @Transactional
    public FriendChallengeResponse challengeFriend(Long challengerId, Long friendshipId, Long deckId) {
        log.debug("challengeFriend challengerId={} friendshipId={} deckId={}", challengerId, friendshipId, deckId);

        Friendship friendship = findOrThrow(friendshipId);

        if (friendship.getStatus() != FriendshipStatus.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Friendship is not accepted");
        }
        if (!friendship.getRequesterId().equals(challengerId) && !friendship.getReceiverId().equals(challengerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not part of this friendship");
        }

        Long friendId = friendship.getRequesterId().equals(challengerId)
                ? friendship.getReceiverId()
                : friendship.getRequesterId();

        User challenger = userRepository.findById(challengerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Challenger not found"));
        User friend = userRepository.findById(friendId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Friend not found"));

        String roomCode = roomService.createRoom(challengerId, deckId).code();

        String initials = challenger.getUsername().substring(0, Math.min(2, challenger.getUsername().length())).toUpperCase();
        FriendChallengeNotification notification = new FriendChallengeNotification(
                "FRIEND_CHALLENGE",
                challenger.getUsername(),
                initials,
                roomCode,
                java.time.LocalDateTime.now().toString()
        );
        messagingTemplate.convertAndSendToUser(friend.getUsername(), "/queue/social", notification);
        log.info("FRIEND_CHALLENGE sent from userId={} to userId={} roomCode={}", challengerId, friendId, roomCode);

        return new FriendChallengeResponse(roomCode);
    }

    private FriendSummary toSummary(User user) {
        return new FriendSummary(user.getId(), user.getUsername(), user.getSkillRating(),
                presenceService.getPresence(user.getId()));
    }
}
