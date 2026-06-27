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
import ar.edu.utn.frc.tup.piii.shared.util.MessageSanitizer;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class DirectMessageService {

    private static final int MAX_MESSAGE_LENGTH = 200;

    private final FriendshipRepository friendshipRepository;
    private final DirectMessageRepository directMessageRepository;
    private final UserRepository userRepository;
    private final RateLimitService rateLimitService;
    private final StringRedisTemplate stringRedisTemplate;
    private final ChannelTopic socialEventsTopic;
    private final ObjectMapper objectMapper;

    @Transactional
    public DirectMessageResponse sendMessage(Long friendshipId, Long senderId, String rawContent) {
        Friendship friendship = requireParticipant(friendshipId, senderId);

        if (!rateLimitService.isAllowed("direct-chat-" + friendshipId, senderId.toString(), 1, 1)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                "Only one chat message per second is allowed");
        }

        String content = MessageSanitizer.sanitize(rawContent, MAX_MESSAGE_LENGTH);

        User sender = userRepository.findById(senderId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "User not found: " + senderId));

        DirectMessage saved = directMessageRepository.save(DirectMessage.builder()
            .friendshipId(friendshipId)
            .senderId(senderId)
            .content(content)
            .build());

        DirectMessageResponse response = toResponse(saved, sender.getUsername());

        Long otherUserId = friendship.getRequesterId().equals(senderId)
            ? friendship.getReceiverId()
            : friendship.getRequesterId();

        broadcast(response, List.of(senderId, otherUserId));

        return response;
    }

    @Transactional(readOnly = true)
    public DirectMessageHistoryResponse getHistory(Long friendshipId, Long userId, int page, int size) {
        Friendship friendship = requireParticipant(friendshipId, userId);

        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(50, size));
        Page<DirectMessage> result = directMessageRepository.findByFriendshipId(
            friendshipId,
            PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt", "id"))
        );

        Map<Long, String> usernames = new HashMap<>();
        userRepository.findById(friendship.getRequesterId())
            .ifPresent(u -> usernames.put(u.getId(), u.getUsername()));
        userRepository.findById(friendship.getReceiverId())
            .ifPresent(u -> usernames.put(u.getId(), u.getUsername()));

        List<DirectMessage> chronological = new ArrayList<>(result.getContent());
        Collections.reverse(chronological);
        return new DirectMessageHistoryResponse(
            chronological.stream()
                .map(m -> toResponse(m, usernames.getOrDefault(m.getSenderId(), "")))
                .toList(),
            result.getNumber(),
            result.getSize(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public Map<Long, Long> getUnreadCounts(Long userId) {
        List<Long> friendshipIds = new ArrayList<>();
        friendshipRepository.findByRequesterIdAndStatus(userId, FriendshipStatus.ACCEPTED)
            .forEach(f -> friendshipIds.add(f.getId()));
        friendshipRepository.findByReceiverIdAndStatus(userId, FriendshipStatus.ACCEPTED)
            .forEach(f -> friendshipIds.add(f.getId()));

        Map<Long, Long> result = new HashMap<>();
        for (Long friendshipId : friendshipIds) {
            long count = directMessageRepository.countByFriendshipIdAndSenderIdNotAndReadAtIsNull(friendshipId, userId);
            if (count > 0) {
                result.put(friendshipId, count);
            }
        }
        return result;
    }

    @Transactional
    public void markAsRead(Long friendshipId, Long userId) {
        requireParticipant(friendshipId, userId);
        directMessageRepository.markAsRead(friendshipId, userId, LocalDateTime.now());
    }

    private void broadcast(DirectMessageResponse message, List<Long> recipientUserIds) {
        DirectMessageNotification notification = new DirectMessageNotification("DIRECT_MESSAGE", message);
        SocialBroadcastMessage broadcast = new SocialBroadcastMessage(objectMapper.valueToTree(notification), recipientUserIds);
        try {
            stringRedisTemplate.convertAndSend(socialEventsTopic.getTopic(), objectMapper.writeValueAsString(broadcast));
        } catch (JsonProcessingException ex) {
            log.warn("Failed to serialize direct message broadcast for friendshipId={}: {}",
                message.friendshipId(), ex.getMessage());
        }
    }

    private Friendship requireParticipant(Long friendshipId, Long userId) {
        Friendship friendship = friendshipRepository.findById(friendshipId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Friendship not found"));
        if (!userId.equals(friendship.getRequesterId()) && !userId.equals(friendship.getReceiverId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not part of this friendship");
        }
        if (friendship.getStatus() != FriendshipStatus.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Friendship is not accepted");
        }
        return friendship;
    }

    private DirectMessageResponse toResponse(DirectMessage message, String senderUsername) {
        return new DirectMessageResponse(
            message.getId(),
            message.getFriendshipId(),
            message.getSenderId(),
            senderUsername,
            message.getContent(),
            message.getCreatedAt()
        );
    }
}
