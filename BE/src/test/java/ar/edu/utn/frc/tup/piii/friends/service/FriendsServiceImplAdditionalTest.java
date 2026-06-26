package ar.edu.utn.frc.tup.piii.friends.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendListItemResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestBody;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestsResponse;
import ar.edu.utn.frc.tup.piii.friends.entity.Friendship;
import ar.edu.utn.frc.tup.piii.friends.entity.FriendshipStatus;
import ar.edu.utn.frc.tup.piii.friends.repository.FriendshipRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FriendsServiceImplAdditionalTest {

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
    // sendRequest: already friends
    // -------------------------------------------------------------------------

    @Test
    void sendRequest_alreadyFriends_throwsConflict() {
        Long requesterId = 1L;
        Long receiverId = 2L;

        User receiver = User.builder().id(receiverId).username("misty").build();
        Friendship existing = Friendship.builder()
            .requesterId(requesterId).receiverId(receiverId)
            .status(FriendshipStatus.ACCEPTED).build();

        when(userRepository.findByUsername("misty")).thenReturn(Optional.of(receiver));
        when(friendshipRepository.findBetweenUsers(requesterId, receiverId))
            .thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> service.sendRequest(requesterId, new FriendRequestBody("misty")))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex -> {
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
                assertThat(ex.getReason()).isEqualTo("Already friends");
            });
    }

    // -------------------------------------------------------------------------
    // sendRequest: Redis transport failure
    // -------------------------------------------------------------------------

    @Test
    void sendRequest_redisTransportFails_propagates() {
        Long requesterId = 1L;
        Long receiverId = 2L;

        User requester = User.builder().id(requesterId).username("ash").skillRating(1000).build();
        User receiver = User.builder().id(receiverId).username("misty").skillRating(950).build();

        Friendship saved = Friendship.builder()
            .requesterId(requesterId).receiverId(receiverId)
            .status(FriendshipStatus.PENDING)
            .createdAt(LocalDateTime.now()).updatedAt(LocalDateTime.now())
            .build();

        when(userRepository.findByUsername("misty")).thenReturn(Optional.of(receiver));
        when(userRepository.findById(requesterId)).thenReturn(Optional.of(requester));
        when(friendshipRepository.findBetweenUsers(requesterId, receiverId)).thenReturn(Optional.empty());
        when(friendshipRepository.save(any())).thenReturn(saved);
        when(presenceService.getPresence(requesterId)).thenReturn("ONLINE");

        // Simulate Redis transport failure. Production only swallows JsonProcessingException
        // (serialization), so a runtime Redis failure propagates out of sendRequest.
        doThrow(new RuntimeException("Redis down"))
            .when(stringRedisTemplate).convertAndSend(eq(TOPIC), anyString());

        assertThatThrownBy(() -> service.sendRequest(requesterId, new FriendRequestBody("misty")))
            .isInstanceOf(RuntimeException.class)
            .hasMessage("Redis down");
    }

    // -------------------------------------------------------------------------
    // getFriends: both directions
    // -------------------------------------------------------------------------

    @Test
    void getFriends_returnsBothDirections() {
        Long userId = 1L;
        Long friend1Id = 2L;
        Long friend2Id = 3L;

        User friend1 = User.builder().id(friend1Id).username("misty").skillRating(950).build();
        User friend2 = User.builder().id(friend2Id).username("brock").skillRating(1100).build();

        Friendship asRequester = Friendship.builder()
            .id(10L).requesterId(userId).receiverId(friend1Id)
            .status(FriendshipStatus.ACCEPTED).build();

        Friendship asReceiver = Friendship.builder()
            .id(11L).requesterId(friend2Id).receiverId(userId)
            .status(FriendshipStatus.ACCEPTED).build();

        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED))
            .thenReturn(List.of(asRequester));
        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED))
            .thenReturn(List.of(asReceiver));
        when(userRepository.findById(friend1Id)).thenReturn(Optional.of(friend1));
        when(userRepository.findById(friend2Id)).thenReturn(Optional.of(friend2));
        when(presenceService.getPresence(friend1Id)).thenReturn("ONLINE");
        when(presenceService.getPresence(friend2Id)).thenReturn("OFFLINE");

        List<FriendListItemResponse> result = service.getFriends(userId);

        assertThat(result).hasSize(2);
        assertThat(result.get(0).friend().username()).isEqualTo("misty");
        assertThat(result.get(1).friend().username()).isEqualTo("brock");
    }

    @Test
    void getFriends_noFriends_returnsEmpty() {
        Long userId = 1L;
        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED))
            .thenReturn(List.of());
        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED))
            .thenReturn(List.of());

        List<FriendListItemResponse> result = service.getFriends(userId);
        assertThat(result).isEmpty();
    }

    @Test
    void getFriends_userNotFound_skipped() {
        Long userId = 1L;
        Long ghostId = 99L;

        Friendship friendship = Friendship.builder()
            .id(10L).requesterId(userId).receiverId(ghostId)
            .status(FriendshipStatus.ACCEPTED).build();

        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED))
            .thenReturn(List.of(friendship));
        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED))
            .thenReturn(List.of());
        when(userRepository.findById(ghostId)).thenReturn(Optional.empty());

        List<FriendListItemResponse> result = service.getFriends(userId);
        assertThat(result).isEmpty();
    }

    // -------------------------------------------------------------------------
    // getPendingRequests
    // -------------------------------------------------------------------------

    @Test
    void getPendingRequests_returnsReceivedAndSent() {
        Long userId = 1L;
        Long senderId = 2L;
        Long targetId = 3L;

        User sender = User.builder().id(senderId).username("misty").skillRating(950).build();
        User target = User.builder().id(targetId).username("brock").skillRating(1100).build();

        Friendship received = Friendship.builder()
            .id(10L).requesterId(senderId).receiverId(userId)
            .status(FriendshipStatus.PENDING)
            .createdAt(LocalDateTime.now()).build();
        Friendship sent = Friendship.builder()
            .id(11L).requesterId(userId).receiverId(targetId)
            .status(FriendshipStatus.PENDING)
            .createdAt(LocalDateTime.now()).build();

        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.PENDING))
            .thenReturn(List.of(received));
        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.PENDING))
            .thenReturn(List.of(sent));
        when(userRepository.findById(senderId)).thenReturn(Optional.of(sender));
        when(userRepository.findById(targetId)).thenReturn(Optional.of(target));
        when(presenceService.getPresence(senderId)).thenReturn("ONLINE");
        when(presenceService.getPresence(targetId)).thenReturn("OFFLINE");

        FriendRequestsResponse result = service.getPendingRequests(userId);

        assertThat(result.received()).hasSize(1);
        assertThat(result.sent()).hasSize(1);
        assertThat(result.received().get(0).from().username()).isEqualTo("misty");
        assertThat(result.sent().get(0).from().username()).isEqualTo("brock");
    }

    @Test
    void getPendingRequests_userNotFound_filtered() {
        Long userId = 1L;
        Long ghostId = 99L;

        Friendship received = Friendship.builder()
            .id(10L).requesterId(ghostId).receiverId(userId)
            .status(FriendshipStatus.PENDING)
            .createdAt(LocalDateTime.now()).build();

        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.PENDING))
            .thenReturn(List.of(received));
        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.PENDING))
            .thenReturn(List.of());
        when(userRepository.findById(ghostId)).thenReturn(Optional.empty());

        FriendRequestsResponse result = service.getPendingRequests(userId);
        assertThat(result.received()).isEmpty();
    }

    // -------------------------------------------------------------------------
    // rejectRequest
    // -------------------------------------------------------------------------

    @Test
    void rejectRequest_notReceiver_throwsForbidden() {
        Long friendshipId = 10L;
        Friendship friendship = Friendship.builder()
            .id(friendshipId).requesterId(1L).receiverId(2L)
            .status(FriendshipStatus.PENDING).build();

        when(friendshipRepository.findById(friendshipId)).thenReturn(Optional.of(friendship));

        assertThatThrownBy(() -> service.rejectRequest(friendshipId, 99L))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void rejectRequest_success_deletesFriendship() {
        Long friendshipId = 10L;
        Long receiverId = 2L;
        Friendship friendship = Friendship.builder()
            .id(friendshipId).requesterId(1L).receiverId(receiverId)
            .status(FriendshipStatus.PENDING).build();

        when(friendshipRepository.findById(friendshipId)).thenReturn(Optional.of(friendship));

        Map<String, String> result = service.rejectRequest(friendshipId, receiverId);

        assertThat(result).containsEntry("status", "REJECTED");
        verify(friendshipRepository).delete(friendship);
    }

    @Test
    void rejectRequest_notFound_throws404() {
        when(friendshipRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.rejectRequest(999L, 1L))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    // -------------------------------------------------------------------------
    // removeFriend
    // -------------------------------------------------------------------------

    @Test
    void removeFriend_asRequester_deletesFriendship() {
        Long friendshipId = 10L;
        Friendship friendship = Friendship.builder()
            .id(friendshipId).requesterId(1L).receiverId(2L)
            .status(FriendshipStatus.ACCEPTED).build();

        when(friendshipRepository.findById(friendshipId)).thenReturn(Optional.of(friendship));

        service.removeFriend(friendshipId, 1L);

        verify(friendshipRepository).delete(friendship);
    }

    @Test
    void removeFriend_asReceiver_deletesFriendship() {
        Long friendshipId = 10L;
        Friendship friendship = Friendship.builder()
            .id(friendshipId).requesterId(1L).receiverId(2L)
            .status(FriendshipStatus.ACCEPTED).build();

        when(friendshipRepository.findById(friendshipId)).thenReturn(Optional.of(friendship));

        service.removeFriend(friendshipId, 2L);

        verify(friendshipRepository).delete(friendship);
    }

    @Test
    void removeFriend_notPartOfFriendship_throwsForbidden() {
        Long friendshipId = 10L;
        Friendship friendship = Friendship.builder()
            .id(friendshipId).requesterId(1L).receiverId(2L)
            .status(FriendshipStatus.ACCEPTED).build();

        when(friendshipRepository.findById(friendshipId)).thenReturn(Optional.of(friendship));

        assertThatThrownBy(() -> service.removeFriend(friendshipId, 99L))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void removeFriend_notFound_throws404() {
        when(friendshipRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.removeFriend(999L, 1L))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    // -------------------------------------------------------------------------
    // acceptRequest: not found
    // -------------------------------------------------------------------------

    @Test
    void acceptRequest_notFound_throws404() {
        when(friendshipRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.acceptRequest(999L, 1L))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    // -------------------------------------------------------------------------
    // broadcastPresenceToFriends: Redis transport failure
    // -------------------------------------------------------------------------

    @Test
    void broadcastPresenceToFriends_redisTransportFails_propagates() {
        Long userId = 1L;
        User user = User.builder().id(userId).username("ash").build();

        Friendship friendship = Friendship.builder()
            .requesterId(userId).receiverId(2L)
            .status(FriendshipStatus.ACCEPTED).build();

        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED))
            .thenReturn(List.of(friendship));
        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED))
            .thenReturn(List.of());
        doThrow(new RuntimeException("Redis down"))
            .when(stringRedisTemplate).convertAndSend(eq(TOPIC), anyString());

        // Production only swallows JsonProcessingException; a runtime Redis failure propagates.
        assertThatThrownBy(() -> service.broadcastPresenceToFriends(userId, "ONLINE"))
            .isInstanceOf(RuntimeException.class)
            .hasMessage("Redis down");
    }

    @Test
    void broadcastPresenceToFriends_bothDirections_collectsFriendIds() {
        Long userId = 1L;
        Long friend1Id = 2L;
        Long friend2Id = 3L;

        User user = User.builder().id(userId).username("ash").build();

        Friendship asRequester = Friendship.builder()
            .requesterId(userId).receiverId(friend1Id)
            .status(FriendshipStatus.ACCEPTED).build();
        Friendship asReceiver = Friendship.builder()
            .requesterId(friend2Id).receiverId(userId)
            .status(FriendshipStatus.ACCEPTED).build();

        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED))
            .thenReturn(List.of(asRequester));
        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED))
            .thenReturn(List.of(asReceiver));

        service.broadcastPresenceToFriends(userId, "IN_GAME");

        verify(stringRedisTemplate).convertAndSend(eq(TOPIC), anyString());
    }

    // -------------------------------------------------------------------------
    // sendRequest: requester desaparece de la BD después de guardar la amistad
    // -------------------------------------------------------------------------

    @Test
    void sendRequest_requesterNotFoundAfterSave_throwsInternalServerError() {
        Long requesterId = 1L;
        Long receiverId = 2L;

        User receiver = User.builder().id(receiverId).username("misty").skillRating(950).build();
        Friendship saved = Friendship.builder()
            .requesterId(requesterId).receiverId(receiverId)
            .status(FriendshipStatus.PENDING)
            .createdAt(java.time.LocalDateTime.now()).updatedAt(java.time.LocalDateTime.now())
            .build();

        when(userRepository.findByUsername("misty")).thenReturn(Optional.of(receiver));
        when(friendshipRepository.findBetweenUsers(requesterId, receiverId)).thenReturn(Optional.empty());
        when(friendshipRepository.save(any())).thenReturn(saved);
        // El requester no se encuentra en la segunda consulta
        when(userRepository.findById(requesterId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.sendRequest(requesterId, new FriendRequestBody("misty")))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR));
    }

    // -------------------------------------------------------------------------
    // acceptRequest: accepter desaparece de la BD después de actualizar la amistad
    // -------------------------------------------------------------------------

    @Test
    void acceptRequest_accepterNotFoundAfterSave_throwsInternalServerError() {
        Long requesterId = 1L;
        Long receiverId = 2L;
        Long friendshipId = 10L;

        Friendship friendship = Friendship.builder()
            .id(friendshipId)
            .requesterId(requesterId)
            .receiverId(receiverId)
            .status(FriendshipStatus.PENDING)
            .build();

        when(friendshipRepository.findById(friendshipId)).thenReturn(Optional.of(friendship));
        // El accepter no se encuentra en la segunda consulta
        when(userRepository.findById(receiverId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.acceptRequest(friendshipId, receiverId))
            .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR));
    }
}
