package ar.edu.utn.frc.tup.piii.friends.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.friends.dto.DirectMessageHistoryResponse;
import ar.edu.utn.frc.tup.piii.friends.service.DirectMessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/friends")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class DirectMessageController {

    private final DirectMessageService directMessageService;

    @GetMapping("/{friendshipId}/messages")
    public DirectMessageHistoryResponse history(@PathVariable Long friendshipId,
                                                 @AuthenticationPrincipal UserDetails principal,
                                                 @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "50") int size) {
        return directMessageService.getHistory(friendshipId, extractUserId(principal), page, size);
    }

    @GetMapping("/messages/unread")
    public Map<Long, Long> unreadCounts(@AuthenticationPrincipal UserDetails principal) {
        return directMessageService.getUnreadCounts(extractUserId(principal));
    }

    @PostMapping("/{friendshipId}/messages/read")
    public void markAsRead(@PathVariable Long friendshipId, @AuthenticationPrincipal UserDetails principal) {
        directMessageService.markAsRead(friendshipId, extractUserId(principal));
    }

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
