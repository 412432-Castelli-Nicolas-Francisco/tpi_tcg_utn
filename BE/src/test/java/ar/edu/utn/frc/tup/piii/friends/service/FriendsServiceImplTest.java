package ar.edu.utn.frc.tup.piii.friends.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendListItemResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestBody;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestNotification;
import ar.edu.utn.frc.tup.piii.friends.dto.PresenceChangedNotification;
import ar.edu.utn.frc.tup.piii.friends.entity.Friendship;
import ar.edu.utn.frc.tup.piii.friends.entity.FriendshipStatus;
import ar.edu.utn.frc.tup.piii.friends.repository.FriendshipRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FriendsServiceImplTest {

    @Mock private FriendshipRepository friendshipRepository;
    @Mock private UserRepository userRepository;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private PresenceService presenceService;

    @InjectMocks private FriendsServiceImpl service;

    // -------------------------------------------------------------------------
    // sendRequest
    // -------------------------------------------------------------------------

    @Test
    void sendRequest_emitsNotificationToReceiver() {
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
        ArgumentCaptor<FriendRequestNotification> captor =
                ArgumentCaptor.forClass(FriendRequestNotification.class);
        verify(messagingTemplate).convertAndSendToUser(
                eq("misty"),
                eq("/queue/social"),
                captor.capture()
        );

        FriendRequestNotification notification = captor.getValue();
        assertThat(notification.eventType()).isEqualTo("FRIEND_REQUEST_RECEIVED");
        assertThat(notification.from().username()).isEqualTo("ash");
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

        verify(messagingTemplate, never()).convertAndSendToUser(any(), any(), any());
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

        verify(messagingTemplate, never()).convertAndSendToUser(any(), any(), any());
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

        verify(messagingTemplate, never()).convertAndSendToUser(any(), any(), any());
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
    void broadcastPresenceToFriends_sendsToAllAcceptedFriends() {
        // Given
        Long userId   = 1L;
        Long friendId = 2L;

        User user   = User.builder().id(userId).username("ash").build();
        User friend = User.builder().id(friendId).username("misty").build();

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
        when(userRepository.findById(friendId)).thenReturn(Optional.of(friend));

        // When
        service.broadcastPresenceToFriends(userId, "ONLINE");

        // Then
        ArgumentCaptor<PresenceChangedNotification> captor =
                ArgumentCaptor.forClass(PresenceChangedNotification.class);
        verify(messagingTemplate).convertAndSendToUser(
                eq("misty"), eq("/queue/social"), captor.capture());

        PresenceChangedNotification notification = captor.getValue();
        assertThat(notification.eventType()).isEqualTo("PRESENCE_CHANGED");
        assertThat(notification.username()).isEqualTo("ash");
        assertThat(notification.presenceStatus()).isEqualTo("ONLINE");
    }

    @Test
    void broadcastPresenceToFriends_userNotFound_doesNothing() {
        // Given
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        // When
        service.broadcastPresenceToFriends(99L, "ONLINE");

        // Then
        verify(messagingTemplate, never()).convertAndSendToUser(any(), any(), any());
    }
}
