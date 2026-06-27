package ar.edu.utn.frc.tup.piii.friends.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.friends.dto.DirectMessageHistoryResponse;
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
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DirectMessageServiceAdditionalTest {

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
                friendshipRepository, directMessageRepository, userRepository,
                rateLimitService, stringRedisTemplate,
                new ChannelTopic(TOPIC), objectMapper);
    }

    @Test
    void getUnreadCounts_returnsCountsForFriendshipsWithUnread() {
        Long userId = 1L;
        Friendship f1 = Friendship.builder().id(10L).requesterId(1L).receiverId(2L)
                .status(FriendshipStatus.ACCEPTED).build();
        Friendship f2 = Friendship.builder().id(20L).requesterId(3L).receiverId(1L)
                .status(FriendshipStatus.ACCEPTED).build();

        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED))
                .thenReturn(List.of(f1));
        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED))
                .thenReturn(List.of(f2));
        when(directMessageRepository.countByFriendshipIdAndSenderIdNotAndReadAtIsNull(10L, userId))
                .thenReturn(3L);
        when(directMessageRepository.countByFriendshipIdAndSenderIdNotAndReadAtIsNull(20L, userId))
                .thenReturn(0L);

        Map<Long, Long> result = service.getUnreadCounts(userId);

        assertThat(result).hasSize(1);
        assertThat(result.get(10L)).isEqualTo(3L);
    }

    @Test
    void getUnreadCounts_returnsEmptyMap_whenNoUnread() {
        Long userId = 1L;
        when(friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED))
                .thenReturn(List.of());
        when(friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED))
                .thenReturn(List.of());

        Map<Long, Long> result = service.getUnreadCounts(userId);

        assertThat(result).isEmpty();
    }

    @Test
    void markAsRead_callsRepositoryMethod() {
        Friendship friendship = Friendship.builder()
                .id(10L).requesterId(1L).receiverId(2L)
                .status(FriendshipStatus.ACCEPTED).build();
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(friendship));

        service.markAsRead(10L, 1L);

        verify(directMessageRepository).markAsRead(eq(10L), eq(1L), any(LocalDateTime.class));
    }

    @Test
    void markAsRead_notParticipant_throwsForbidden() {
        Friendship friendship = Friendship.builder()
                .id(10L).requesterId(1L).receiverId(2L)
                .status(FriendshipStatus.ACCEPTED).build();
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(friendship));

        assertThatThrownBy(() -> service.markAsRead(10L, 99L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void sendMessage_senderIsReceiver_broadcastsToRequester() {
        Friendship friendship = Friendship.builder()
                .id(10L).requesterId(1L).receiverId(2L)
                .status(FriendshipStatus.ACCEPTED).build();
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(friendship));
        when(rateLimitService.isAllowed(eq("direct-chat-10"), eq("2"), eq(1), eq(1))).thenReturn(true);
        when(userRepository.findById(2L)).thenReturn(Optional.of(
                User.builder().id(2L).username("misty").build()));
        when(directMessageRepository.save(any(DirectMessage.class))).thenAnswer(inv -> {
            DirectMessage msg = inv.getArgument(0);
            msg.setId(100L);
            msg.setCreatedAt(LocalDateTime.now());
            return msg;
        });

        var response = service.sendMessage(10L, 2L, "hello");

        assertThat(response.senderId()).isEqualTo(2L);
        assertThat(response.senderUsername()).isEqualTo("misty");
    }

    @Test
    void sendMessage_senderNotFound_throwsNotFound() {
        Friendship friendship = Friendship.builder()
                .id(10L).requesterId(1L).receiverId(2L)
                .status(FriendshipStatus.ACCEPTED).build();
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(friendship));
        when(rateLimitService.isAllowed(eq("direct-chat-10"), eq("1"), eq(1), eq(1))).thenReturn(true);
        when(userRepository.findById(1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.sendMessage(10L, 1L, "hello"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void getHistory_clampsNegativePageAndOversizedSize() {
        Friendship friendship = Friendship.builder()
                .id(10L).requesterId(1L).receiverId(2L)
                .status(FriendshipStatus.ACCEPTED).build();
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(friendship));
        when(userRepository.findById(1L)).thenReturn(Optional.of(
                User.builder().id(1L).username("ash").build()));
        when(userRepository.findById(2L)).thenReturn(Optional.of(
                User.builder().id(2L).username("misty").build()));
        when(directMessageRepository.findByFriendshipId(eq(10L), any()))
                .thenReturn(new PageImpl<>(List.of()));

        DirectMessageHistoryResponse history = service.getHistory(10L, 1L, -5, 999);

        assertThat(history.messages()).isEmpty();
        assertThat(history.page()).isZero();
        assertThat(history.size()).isLessThanOrEqualTo(50);
    }
}
