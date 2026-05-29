package ar.edu.utn.frc.tup.piii.lobby.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.lobby.dto.JoinQueueRequest;
import ar.edu.utn.frc.tup.piii.lobby.dto.QueueStatusResponse;
import ar.edu.utn.frc.tup.piii.lobby.entity.QueueEntry;
import ar.edu.utn.frc.tup.piii.lobby.service.MatchmakingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/games/queue")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class MatchmakingController {

    private final MatchmakingService matchmakingService;

    @PostMapping("/join")
    @ResponseStatus(HttpStatus.CREATED)
    public QueueEntry join(@AuthenticationPrincipal UserDetails principal,
                           @RequestBody JoinQueueRequest request) {
        return matchmakingService.joinQueue(extractUserId(principal), request.deckId());
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leave(@AuthenticationPrincipal UserDetails principal) {
        matchmakingService.leaveQueue(extractUserId(principal));
    }

    @GetMapping("/status")
    public QueueStatusResponse status(@AuthenticationPrincipal UserDetails principal) {
        return matchmakingService.getStatus(extractUserId(principal));
    }

    // -------------------------------------------------------------------------

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
