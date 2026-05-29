package ar.edu.utn.frc.tup.piii.auth.controller;

import ar.edu.utn.frc.tup.piii.auth.dto.Toggle2FARequest;
import ar.edu.utn.frc.tup.piii.auth.dto.UserResponse;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;

    @GetMapping("/me")
    public ResponseEntity<UserResponse> getMe(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.isEmailVerified(),
                user.isTwoFactorEnabled(),
                user.getVirtualCurrencyBalance(),
                user.getSkillRating(),
                user.getWins(),
                user.getLosses(),
                user.getDraws()
        ));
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
}
