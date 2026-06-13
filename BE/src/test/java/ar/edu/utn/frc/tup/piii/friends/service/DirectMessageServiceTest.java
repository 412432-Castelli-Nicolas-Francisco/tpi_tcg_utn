package ar.edu.utn.frc.tup.piii.friends.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.friends.dto.DirectMessageHistoryResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.DirectMessageNotification;
import ar.edu.utn.frc.tup.piii.friends.dto.DirectMessageResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.SocialBroadcastMessage;
import ar.edu.utn.frc.tup.piii.friends.entity.DirectMessage;
import ar.edu.utn.frc.tup.piii.friends.entity.Friendship;
import ar.edu.utn.frc.tup.piii.friends.entity.FriendshipStatus;
import ar.edu.utn.frc.tup.piii.friends.repository.DirectMessageRepository;
import ar.edu.utn.frc.tup.piii.friends.repository.FriendshipRepository;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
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
class DirectMessageServiceTest {

    private static final String TOPIC = "test:social:events";

    @Mock private FriendshipRepository friendshipRepository;
    @Mock private DirectMessageRepository directMessageRepository;
    @Mock private UserRepository userRepository;
    @Mock private RateLimitService rateLimitService;
    @Mock private StringRedisTemplate stringRedisTemplate;

    private DirectMessageService service;
    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper().registerModule(new JavaTimeModule());
        service = new DirectMessageService(
            friendshipRepository,
            directMessageRepository,
            userRepository,
            rateLimitService,
            stringRedisTemplate,
            new ChannelTopic(TOPIC),
            objectMapper
        );
    }

    // -------------------------------------------------------------------------
    // sendMessage
    // -------------------------------------------------------------------------

    @Test
    void sendMessage_validBetweenAcceptedFriends_persistsAndBroadcasts() throws Exception {
        Friendship friendship = acceptedFriendship();
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(friendship));
        when(rateLimitService.isAllowed(eq("direct-chat-10"), eq("1"), eq(1), eq(1))).thenReturn(true);
        when(userRepository.findById(1L)).thenReturn(Optional.of(
            User.builder().id(1L).username("ash").build()));
        when(directMessageRepository.save(any(DirectMessage.class))).thenAnswer(invocation -> {
            DirectMessage message = invocation.getArgument(0);
            message.setId(100L);
            message.setCreatedAt(LocalDateTime.now());
            return message;
        });

        DirectMessageResponse response = service.sendMessage(10L, 1L, "  hello   world  ");

        assertThat(response.content()).isEqualTo("hello world");
        assertThat(response.friendshipId()).isEqualTo(10L);
        assertThat(response.senderId()).isEqualTo(1L);
        assertThat(response.senderUsername()).isEqualTo("ash");

        ArgumentCaptor<String> payloadCaptor = ArgumentCaptor.forClass(String.class);
        verify(stringRedisTemplate).convertAndSend(eq(TOPIC), payloadCaptor.capture());

        SocialBroadcastMessage broadcast = objectMapper.readValue(payloadCaptor.getValue(), SocialBroadcastMessage.class);
        DirectMessageNotification notification = objectMapper.treeToValue(broadcast.notification(), DirectMessageNotification.class);
        assertThat(notification.eventType()).isEqualTo("DIRECT_MESSAGE");
        assertThat(notification.message().content()).isEqualTo("hello world");
        assertThat(broadcast.recipientUserIds()).containsExactlyInAnyOrder(1L, 2L);
    }

    @Test
    void sendMessage_friendshipNotFound_throwsNotFound() {
        when(friendshipRepository.findById(10L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.sendMessage(10L, 1L, "hello"))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.NOT_FOUND);

        verify(directMessageRepository, never()).save(any());
    }

    @Test
    void sendMessage_userNotParticipant_throwsForbidden() {
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(acceptedFriendship()));

        assertThatThrownBy(() -> service.sendMessage(10L, 99L, "hello"))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.FORBIDDEN);

        verify(directMessageRepository, never()).save(any());
    }

    @Test
    void sendMessage_friendshipNotAccepted_throwsForbidden() {
        Friendship pending = Friendship.builder()
            .id(10L)
            .requesterId(1L)
            .receiverId(2L)
            .status(FriendshipStatus.PENDING)
            .build();
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> service.sendMessage(10L, 1L, "hello"))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.FORBIDDEN);

        verify(directMessageRepository, never()).save(any());
    }

    @Test
    void sendMessage_blankContent_throwsBadRequest() {
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(acceptedFriendship()));
        when(rateLimitService.isAllowed(eq("direct-chat-10"), eq("1"), eq(1), eq(1))).thenReturn(true);

        assertThatThrownBy(() -> service.sendMessage(10L, 1L, "   "))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        verify(directMessageRepository, never()).save(any());
    }

    @Test
    void sendMessage_contentTooLong_throwsBadRequest() {
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(acceptedFriendship()));
        when(rateLimitService.isAllowed(eq("direct-chat-10"), eq("1"), eq(1), eq(1))).thenReturn(true);

        String tooLong = "a".repeat(201);

        assertThatThrownBy(() -> service.sendMessage(10L, 1L, tooLong))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        verify(directMessageRepository, never()).save(any());
    }

    @Test
    void sendMessage_rateLimited_throwsTooManyRequests() {
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(acceptedFriendship()));
        when(rateLimitService.isAllowed(eq("direct-chat-10"), eq("1"), eq(1), eq(1))).thenReturn(false);

        assertThatThrownBy(() -> service.sendMessage(10L, 1L, "hello"))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.TOO_MANY_REQUESTS);

        verify(directMessageRepository, never()).save(any());
        verify(stringRedisTemplate, never()).convertAndSend(anyString(), any());
    }

    // -------------------------------------------------------------------------
    // getHistory
    // -------------------------------------------------------------------------

    @Test
    void getHistory_returnsMessagesInChronologicalOrder() {
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(acceptedFriendship()));
        when(userRepository.findById(1L)).thenReturn(Optional.of(
            User.builder().id(1L).username("ash").build()));
        when(userRepository.findById(2L)).thenReturn(Optional.of(
            User.builder().id(2L).username("misty").build()));

        DirectMessage older = directMessage(1L, 1L, "first", LocalDateTime.now().minusSeconds(1));
        DirectMessage newer = directMessage(2L, 2L, "second", LocalDateTime.now());
        when(directMessageRepository.findByFriendshipId(eq(10L), any()))
            .thenReturn(new PageImpl<>(List.of(newer, older)));

        DirectMessageHistoryResponse history = service.getHistory(10L, 1L, 0, 50);

        assertThat(history.messages()).extracting(DirectMessageResponse::content)
            .containsExactly("first", "second");
        assertThat(history.messages()).extracting(DirectMessageResponse::senderUsername)
            .containsExactly("ash", "misty");
    }

    @Test
    void getHistory_userNotParticipant_throwsForbidden() {
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(acceptedFriendship()));

        assertThatThrownBy(() -> service.getHistory(10L, 99L, 0, 50))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.FORBIDDEN);

        verify(directMessageRepository, never()).findByFriendshipId(any(), any());
    }

    // -------------------------------------------------------------------------

    private Friendship acceptedFriendship() {
        return Friendship.builder()
            .id(10L)
            .requesterId(1L)
            .receiverId(2L)
            .status(FriendshipStatus.ACCEPTED)
            .build();
    }

    private DirectMessage directMessage(Long id, Long senderId, String content, LocalDateTime createdAt) {
        return DirectMessage.builder()
            .id(id)
            .friendshipId(10L)
            .senderId(senderId)
            .content(content)
            .createdAt(createdAt)
            .build();
    }
}
