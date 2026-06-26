package ar.edu.utn.frc.tup.piii.friends.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendListItemResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestBody;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestNotification;
import ar.edu.utn.frc.tup.piii.friends.dto.PresenceChangedNotification;
import ar.edu.utn.frc.tup.piii.friends.dto.SocialBroadcastMessage;
import ar.edu.utn.frc.tup.piii.friends.entity.Friendship;
import ar.edu.utn.frc.tup.piii.friends.entity.FriendshipStatus;
import ar.edu.utn.frc.tup.piii.friends.repository.FriendshipRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FriendsServiceImplTest {

    private static final String TOPIC = "test:social:events";

    @Mock private FriendshipRepository friendshipRepository;
    @Mock private UserRepository userRepository;
    @Mock private PresenceService presenceService;
    @Mock private ar.edu.utn.frc.tup.piii.game.repository.GameRepository gameRepository;
    @Mock private StringRedisTemplate stringRedisTemplate;

    private FriendsServiceImpl service;
    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        service = new FriendsServiceImpl(
                friendshipRepository,
                userRepository,
                presenceService,
                gameRepository,
                stringRedisTemplate,
                new ChannelTopic(TOPIC),
                objectMapper
        );
    }

    // -------------------------------------------------------------------------
    // sendRequest
    // -------------------------------------------------------------------------

    @Test
    void sendRequest_emitsNotificationToReceiver() throws Exception {
        // Given
        Long requesterId = 1L;
        Long receiverId  = 2L;

        User requester = User.builder().id(requesterId).username("ash").skillRating(1000).build();
        User receiver  = User.builder().id(receiverId).username("misty").skillRating(950).build();

        Friendship saved = Friendship.builder()
                .requesterId(requesterId)
                .receiverId(receiverId)
                .status(FriendshipStatus.PENDING)
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();

        when(userRepository.findByUsername("misty")).thenReturn(Optional.of(receiver));
        when(userRepository.findById(requesterId)).thenReturn(Optional.of(requester));
        when(friendshipRepository.findBetweenUsers(requesterId, receiverId)).thenReturn(Optional.empty());
        when(friendshipRepository.save(any())).thenReturn(saved);
        when(presenceService.getPresence(requesterId)).thenReturn("ONLINE");

        // When
        service.sendRequest(requesterId, new FriendRequestBody("misty"));

        // Then
        ArgumentCaptor<String> payloadCaptor = ArgumentCaptor.forClass(String.class);
        verify(stringRedisTemplate).convertAndSend(eq(TOPIC), payloadCaptor.capture());

        SocialBroadcastMessage broadcast = objectMapper.readValue(payloadCaptor.getValue(), SocialBroadcastMessage.class);
        FriendRequestNotification notification =
                objectMapper.treeToValue(broadcast.notification(), FriendRequestNotification.class);

        assertThat(notification.eventType()).isEqualTo("FRIEND_REQUEST_RECEIVED");
        assertThat(notification.from().username()).isEqualTo("ash");
        assertThat(broadcast.recipientUserIds()).containsExactly(receiverId);
    }

    @Test
    void sendRequest_selfFriendship_throws() {
        // Given
        Long userId = 1L;
        User self = User.builder().id(userId).username("ash").build();

        when(userRepository.findByUsername("ash")).thenReturn(Optional.of(self));

        // When / Then
        assertThatThrownBy(() -> service.sendRequest(userId, new FriendRequestBody("ash")))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        verify(stringRedisTemplate, never()).convertAndSend(anyString(), any());
    }

    @Test
    void sendRequest_duplicate_throws() {
        // Given
        Long requesterId = 1L;
        Long receiverId  = 2L;

        User receiver = User.builder().id(receiverId).username("misty").build();
        Friendship existing = Friendship.builder()
                .requesterId(requesterId)
                .receiverId(receiverId)
                .status(FriendshipStatus.PENDING)
                .build();

        when(userRepository.findByUsername("misty")).thenReturn(Optional.of(receiver));
        when(friendshipRepository.findBetweenUsers(requesterId, receiverId))
                .thenReturn(Optional.of(existing));

        // When / Then
        assertThatThrownBy(() -> service.sendRequest(requesterId, new FriendRequestBody("misty")))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);

        verify(stringRedisTemplate, never()).convertAndSend(anyString(), any());
    }

    @Test
    void sendRequest_targetNotFound_throws() {
        // Given
        when(userRepository.findByUsername("ghost")).thenReturn(Optional.empty());

        // When / Then
        assertThatThrownBy(() -> service.sendRequest(1L, new FriendRequestBody("ghost")))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);

        verify(stringRedisTemplate, never()).convertAndSend(anyString(), any());
    }

    // -------------------------------------------------------------------------
    // acceptRequest
    // -------------------------------------------------------------------------

    @Test
    void acceptRequest_notifiesRequester() throws Exception {
        // Given
        Long requesterId = 1L;
        Long receiverId  = 2L;
        Long friendshipId = 10L;

        User accepter = User.builder().id(receiverId).username("misty").skillRating(950).build();
        Friendship friendship = Friendship.builder()
                .id(friendshipId)
                .requesterId(requesterId)
                .receiverId(receiverId)
                .status(FriendshipStatus.PENDING)
                .build();

        when(friendshipRepository.findById(friendshipId)).thenReturn(Optional.of(friendship));
        when(userRepository.findById(receiverId)).thenReturn(Optional.of(accepter));
        when(presenceService.getPresence(receiverId)).thenReturn("ONLINE");

        // When
        service.acceptRequest(friendshipId, receiverId);

        // Then
        ArgumentCaptor<String> payloadCaptor = ArgumentCaptor.forClass(String.class);
        verify(stringRedisTemplate).convertAndSend(eq(TOPIC), payloadCaptor.capture());

        SocialBroadcastMessage broadcast = objectMapper.readValue(payloadCaptor.getValue(), SocialBroadcastMessage.class);
        FriendRequestNotification notification =
                objectMapper.treeToValue(broadcast.notification(), FriendRequestNotification.class);

        assertThat(notification.eventType()).isEqualTo("FRIEND_REQUEST_ACCEPTED");
        assertThat(notification.from().username()).isEqualTo("misty");
        assertThat(broadcast.recipientUserIds()).containsExactly(requesterId);
    }

    @Test
    void acceptRequest_notReceiver_throws() {
        // Given
        Long friendshipId = 10L;
        Friendship friendship = Friendship.builder()
                .id(friendshipId)
                .requesterId(1L)
                .receiverId(2L)
                .status(FriendshipStatus.PENDING)
                .build();

        when(friendshipRepository.findById(friendshipId)).thenReturn(Optional.of(friendship));

        // When / Then
        assertThatThrownBy(() -> service.acceptRequest(friendshipId, 99L))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);

        verify(stringRedisTemplate, never()).convertAndSend(anyString(), any());
    }

    // -------------------------------------------------------------------------
    // getFriends — presenceStatus from Redis
    // -------------------------------------------------------------------------

    @Test
    void getFriends_returnsOnlineStatusFromRedis() {
        // Given
        Long userId   = 1L;
        Long friendId = 2L;

        User friend = User.builder().id(friendId).username("misty").skillRating(950).build();
        Friendship friendship = Friendship.builder()
                .id(10L)
                .requesterId(userId)
                .receiverId(friendId)
                .status(FriendshipStatus.ACCEPTED)
                .build();

        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED))
                .thenReturn(List.of(friendship));
        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED))
                .thenReturn(List.of());
        when(userRepository.findById(friendId)).thenReturn(Optional.of(friend));
        when(presenceService.getPresence(friendId)).thenReturn("ONLINE");

        // When
        List<FriendListItemResponse> result = service.getFriends(userId);

        // Then
        assertThat(result).hasSize(1);
        assertThat(result.get(0).friend().presenceStatus()).isEqualTo("ONLINE");
    }

    @Test
    void getFriends_returnsOfflineWhenNotInRedis() {
        // Given
        Long userId   = 1L;
        Long friendId = 2L;

        User friend = User.builder().id(friendId).username("misty").skillRating(950).build();
        Friendship friendship = Friendship.builder()
                .id(10L)
                .requesterId(userId)
                .receiverId(friendId)
                .status(FriendshipStatus.ACCEPTED)
                .build();

        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED))
                .thenReturn(List.of(friendship));
        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED))
                .thenReturn(List.of());
        when(userRepository.findById(friendId)).thenReturn(Optional.of(friend));
        when(presenceService.getPresence(friendId)).thenReturn("OFFLINE");

        // When
        List<FriendListItemResponse> result = service.getFriends(userId);

        // Then
        assertThat(result).hasSize(1);
        assertThat(result.get(0).friend().presenceStatus()).isEqualTo("OFFLINE");
    }

    // -------------------------------------------------------------------------
    // broadcastPresenceToFriends
    // -------------------------------------------------------------------------

    @Test
    void broadcastPresenceToFriends_sendsToAllAcceptedFriends() throws Exception {
        // Given
        Long userId   = 1L;
        Long friendId = 2L;

        User user = User.builder().id(userId).username("ash").build();

        Friendship friendship = Friendship.builder()
                .requesterId(userId)
                .receiverId(friendId)
                .status(FriendshipStatus.ACCEPTED)
                .build();

        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED))
                .thenReturn(List.of(friendship));
        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED))
                .thenReturn(List.of());

        // When
        service.broadcastPresenceToFriends(userId, "ONLINE");

        // Then
        ArgumentCaptor<String> payloadCaptor = ArgumentCaptor.forClass(String.class);
        verify(stringRedisTemplate).convertAndSend(eq(TOPIC), payloadCaptor.capture());

        SocialBroadcastMessage broadcast = objectMapper.readValue(payloadCaptor.getValue(), SocialBroadcastMessage.class);
        PresenceChangedNotification notification =
                objectMapper.treeToValue(broadcast.notification(), PresenceChangedNotification.class);

        assertThat(notification.eventType()).isEqualTo("PRESENCE_CHANGED");
        assertThat(notification.username()).isEqualTo("ash");
        assertThat(notification.presenceStatus()).isEqualTo("ONLINE");
        assertThat(broadcast.recipientUserIds()).containsExactly(friendId);
    }

    @Test
    void broadcastPresenceToFriends_userNotFound_doesNothing() {
        // Given
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        // When
        service.broadcastPresenceToFriends(99L, "ONLINE");

        // Then
        verify(stringRedisTemplate, never()).convertAndSend(anyString(), any());
    }
}
