package ar.edu.utn.frc.tup.piii.friends.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import jakarta.validation.Valid;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendChallengeRequest;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendChallengeResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendListItemResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestBody;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestsResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendshipCreatedResponse;
import ar.edu.utn.frc.tup.piii.friends.service.FriendsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/friends")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
@Validated
public class FriendsController {

    private final FriendsService friendsService;

    @PostMapping("/request")
    @ResponseStatus(HttpStatus.CREATED)
    public FriendshipCreatedResponse sendRequest(@AuthenticationPrincipal UserDetails principal,
                                                 @Valid @RequestBody FriendRequestBody body) {
        return friendsService.sendRequest(extractUserId(principal), body);
    }

    @GetMapping
    public List<FriendListItemResponse> getFriends(@AuthenticationPrincipal UserDetails principal) {
        return friendsService.getFriends(extractUserId(principal));
    }

    @GetMapping("/requests")
    public FriendRequestsResponse getPendingRequests(@AuthenticationPrincipal UserDetails principal) {
        return friendsService.getPendingRequests(extractUserId(principal));
    }

    @PutMapping("/{friendshipId}/accept")
    public Map<String, String> acceptRequest(@PathVariable Long friendshipId,
                                             @AuthenticationPrincipal UserDetails principal) {
        return friendsService.acceptRequest(friendshipId, extractUserId(principal));
    }

    @PutMapping("/{friendshipId}/reject")
    public Map<String, String> rejectRequest(@PathVariable Long friendshipId,
                                             @AuthenticationPrincipal UserDetails principal) {
        return friendsService.rejectRequest(friendshipId, extractUserId(principal));
    }

    @DeleteMapping("/{friendshipId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeFriend(@PathVariable Long friendshipId,
                             @AuthenticationPrincipal UserDetails principal) {
        friendsService.removeFriend(friendshipId, extractUserId(principal));
    }

    @PostMapping("/{friendshipId}/challenge")
    @ResponseStatus(HttpStatus.CREATED)
    public FriendChallengeResponse challengeFriend(@PathVariable Long friendshipId,
                                                   @Valid @RequestBody FriendChallengeRequest body,
                                                   @AuthenticationPrincipal UserDetails principal) {
        return friendsService.challengeFriend(extractUserId(principal), friendshipId, body.deckId());
    }

    // -------------------------------------------------------------------------

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
