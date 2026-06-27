package ar.edu.utn.frc.tup.piii.booster.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.booster.dto.CooldownStatusResponse;
import ar.edu.utn.frc.tup.piii.booster.dto.OpenBoosterResult;
import ar.edu.utn.frc.tup.piii.booster.service.BoosterPackService;
import ar.edu.utn.frc.tup.piii.shop.dto.BoosterPackResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class BoosterPackController {

    private final BoosterPackService boosterPackService;

    @GetMapping("/booster-packs")
    public List<BoosterPackResponse> listPacks() {
        return boosterPackService.listPacks();
    }

    @PostMapping("/users/me/booster-packs/{id}/open")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<OpenBoosterResult> openPack(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal) {
        Long userId = extractUserId(principal);
        return ResponseEntity.ok(boosterPackService.openBoosterPack(userId, id));
    }

    @GetMapping("/users/me/booster-packs/cooldown")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<CooldownStatusResponse> getCooldownStatus(
            @AuthenticationPrincipal UserDetails principal) {
        Long userId = extractUserId(principal);
        return ResponseEntity.ok(boosterPackService.getCooldownStatus(userId));
    }

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
