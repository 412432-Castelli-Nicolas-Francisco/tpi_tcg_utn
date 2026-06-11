package ar.edu.utn.frc.tup.piii.lobby.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.lobby.dto.CreateRoomRequest;
import ar.edu.utn.frc.tup.piii.lobby.dto.JoinRoomRequest;
import ar.edu.utn.frc.tup.piii.lobby.dto.RoomResponse;
import ar.edu.utn.frc.tup.piii.lobby.service.RoomService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/rooms")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class RoomController {

    private final RoomService roomService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomResponse create(@AuthenticationPrincipal UserDetails principal,
                               @RequestBody CreateRoomRequest request) {
        return roomService.createRoom(extractUserId(principal), request.deckId());
    }

    @PostMapping("/{code}/join")
    public RoomResponse join(@AuthenticationPrincipal UserDetails principal,
                             @PathVariable String code,
                             @RequestBody JoinRoomRequest request) {
        return roomService.joinRoom(extractUserId(principal), request.deckId(), code);
    }

    @GetMapping("/{code}")
    public RoomResponse get(@AuthenticationPrincipal UserDetails principal,
                            @PathVariable String code) {
        return roomService.getRoomByCode(extractUserId(principal), code);
    }

    @PostMapping("/{code}/ready")
    public RoomResponse ready(@AuthenticationPrincipal UserDetails principal,
                              @PathVariable String code) {
        return roomService.markReady(extractUserId(principal), code);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(@PathVariable Long id,
                       @AuthenticationPrincipal UserDetails principal) {
        roomService.cancelRoom(id, extractUserId(principal));
    }

    // -------------------------------------------------------------------------

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
