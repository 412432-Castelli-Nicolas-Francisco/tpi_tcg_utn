package ar.edu.utn.frc.tup.piii.auth.controller;

import ar.edu.utn.frc.tup.piii.auth.dto.Toggle2FARequest;
import ar.edu.utn.frc.tup.piii.auth.dto.UpdateAvatarRequest;
import ar.edu.utn.frc.tup.piii.auth.dto.UpdateUsernameRequest;
import ar.edu.utn.frc.tup.piii.auth.dto.UserResponse;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.game.progression.ProgressionCalculator;
import ar.edu.utn.frc.tup.piii.lobby.entity.SkillRating;
import ar.edu.utn.frc.tup.piii.lobby.repository.SkillRatingRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;
    private final SkillRatingRepository skillRatingRepository;

    @GetMapping("/me")
    public ResponseEntity<UserResponse> getMe(@AuthenticationPrincipal User principal) {
        User user = userRepository.findById(principal.getId()).orElseThrow();
        int rating = currentRatingFor(user.getId());
        return ResponseEntity.ok(new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.isEmailVerified(),
                user.isTwoFactorEnabled(),
                user.getVirtualCurrencyBalance(),
                rating,
                user.getWins(),
                user.getLosses(),
                user.getDraws(),
                user.getExperienceTotal(),
                ProgressionCalculator.levelFor(user.getExperienceTotal()),
                ProgressionCalculator.leagueFor(rating),
                user.getAvatarUrl()
        ));
    }

    @PatchMapping("/me/username")
    @Transactional
    public ResponseEntity<UserResponse> updateUsername(
            @AuthenticationPrincipal User principal,
            @Valid @RequestBody UpdateUsernameRequest request) {
        if (userRepository.existsByUsername(request.username()) &&
                !request.username().equals(principal.getUsername())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already taken");
        }
        User user = userRepository.findById(principal.getId()).orElseThrow();
        user.setUsername(request.username());
        userRepository.save(user);
        int rating = currentRatingFor(user.getId());
        return ResponseEntity.ok(new UserResponse(
                user.getId(), user.getUsername(), user.getEmail(),
                user.isEmailVerified(), user.isTwoFactorEnabled(),
                user.getVirtualCurrencyBalance(), rating,
                user.getWins(), user.getLosses(), user.getDraws(),
                user.getExperienceTotal(),
                ProgressionCalculator.levelFor(user.getExperienceTotal()),
                ProgressionCalculator.leagueFor(rating),
                user.getAvatarUrl()
        ));
    }

    @PatchMapping("/me/avatar")
    @Transactional
    public ResponseEntity<Void> updateAvatar(
            @AuthenticationPrincipal User principal,
            @Valid @RequestBody UpdateAvatarRequest request) {
        User user = userRepository.findById(principal.getId()).orElseThrow();
        user.setAvatarUrl(request.avatarDataUrl());
        userRepository.save(user);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/me/2fa")
    @Transactional
    public ResponseEntity<Void> toggle2FA(
            @AuthenticationPrincipal User principal,
            @Valid @RequestBody Toggle2FARequest request) {
        User user = userRepository.findById(principal.getId())
                .orElseThrow();
        user.setTwoFactorEnabled(request.enabled());
        userRepository.save(user);
        return ResponseEntity.ok().build();
    }

    private int currentRatingFor(Long userId) {
        return skillRatingRepository.findByUserId(userId)
            .map(SkillRating::getCurrentRating)
            .orElse(ProgressionCalculator.INITIAL_RATING);
    }
}
