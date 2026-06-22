package ar.edu.utn.frc.tup.piii.world.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.world.dto.WorldLobbyStatusResponse;
import ar.edu.utn.frc.tup.piii.world.service.WorldLobbyService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;

@RestController
@RequestMapping("/world")
@RequiredArgsConstructor
public class WorldLobbyController {

    private final WorldLobbyService lobbyService;
    private final UserRepository userRepository;

    @GetMapping("/{lobbyId}/status")
    public ResponseEntity<WorldLobbyStatusResponse> status(
            @PathVariable String lobbyId,
            Principal principal) {

        String username = resolveUsername(principal);
        int active = lobbyService.activeCount(lobbyId);
        int max = lobbyService.maxCapacity(lobbyId);
        boolean full = lobbyService.isFull(lobbyId, username);

        return ResponseEntity.ok(new WorldLobbyStatusResponse(lobbyId, active, max, full));
    }

    private String resolveUsername(Principal principal) {
        if (principal == null) return "";
        try {
            long userId = Long.parseLong(principal.getName());
            return userRepository.findById(userId)
                    .map(User::getUsername)
                    .orElse("");
        } catch (NumberFormatException e) {
            return "";
        }
    }
}
