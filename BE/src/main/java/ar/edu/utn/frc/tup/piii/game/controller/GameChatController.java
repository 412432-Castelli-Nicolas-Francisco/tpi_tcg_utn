package ar.edu.utn.frc.tup.piii.game.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.game.dto.ChatHistoryResponse;
import ar.edu.utn.frc.tup.piii.game.dto.ChatMessageResponse;
import ar.edu.utn.frc.tup.piii.game.dto.SendChatMessageRequest;
import ar.edu.utn.frc.tup.piii.game.service.GameChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/games/{gameId}/chat")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class GameChatController {

    private final GameChatService gameChatService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessageResponse send(@PathVariable Long gameId,
                                    @AuthenticationPrincipal UserDetails principal,
                                    @Valid @RequestBody SendChatMessageRequest request) {
        return gameChatService.sendHumanMessage(
            gameId, extractUserId(principal), request.message());
    }

    @GetMapping
    public ChatHistoryResponse history(@PathVariable Long gameId,
                                       @AuthenticationPrincipal UserDetails principal,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "50") int size) {
        return gameChatService.getHistory(gameId, extractUserId(principal), page, size);
    }

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
