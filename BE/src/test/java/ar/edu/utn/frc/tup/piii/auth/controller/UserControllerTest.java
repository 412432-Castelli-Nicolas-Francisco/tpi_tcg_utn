package ar.edu.utn.frc.tup.piii.auth.controller;

import ar.edu.utn.frc.tup.piii.auth.dto.UserResponse;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.lobby.entity.SkillRating;
import ar.edu.utn.frc.tup.piii.lobby.repository.SkillRatingRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserControllerTest {

    @Mock private UserRepository userRepository;
    @Mock private SkillRatingRepository skillRatingRepository;

    @InjectMocks private UserController userController;

    private User buildPrincipal() {
        return User.builder()
                .id(1L)
                .username("ash")
                .email("ash@test.com")
                .emailVerified(true)
                .virtualCurrencyBalance(500L)
                .skillRating(1200)
                .wins(10)
                .losses(5)
                .draws(2)
                .experienceTotal(1500L)
                .build();
    }

    // --- GET /api/users/me ---

    @Test
    void getMe_returnsUserProfile() {
        User principal = buildPrincipal();
        when(userRepository.findById(1L)).thenReturn(Optional.of(principal));
        when(skillRatingRepository.findByUserId(1L))
                .thenReturn(Optional.of(SkillRating.builder().userId(1L).currentRating(1250).build()));

        ResponseEntity<UserResponse> response = userController.getMe(principal);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        UserResponse body = response.getBody();
        assertThat(body).isNotNull();
        assertThat(body.id()).isEqualTo(1L);
        assertThat(body.username()).isEqualTo("ash");
        assertThat(body.email()).isEqualTo("ash@test.com");
        assertThat(body.skillRating()).isEqualTo(1250);
        assertThat(body.wins()).isEqualTo(10);
        assertThat(body.losses()).isEqualTo(5);
        assertThat(body.draws()).isEqualTo(2);
        assertThat(body.experienceTotal()).isEqualTo(1500L);
        assertThat(body.virtualCurrencyBalance()).isEqualTo(500L);
    }

    @Test
    void getMe_usesDefaultRating_whenNoSkillRating() {
        User principal = buildPrincipal();
        when(userRepository.findById(1L)).thenReturn(Optional.of(principal));
        when(skillRatingRepository.findByUserId(1L)).thenReturn(Optional.empty());

        ResponseEntity<UserResponse> response = userController.getMe(principal);

        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().skillRating()).isEqualTo(1000);
    }

    @Test
    void getMe_includesLevelAndLeague() {
        User principal = buildPrincipal();
        when(userRepository.findById(1L)).thenReturn(Optional.of(principal));
        when(skillRatingRepository.findByUserId(1L)).thenReturn(Optional.empty());

        ResponseEntity<UserResponse> response = userController.getMe(principal);

        UserResponse body = response.getBody();
        assertThat(body).isNotNull();
        assertThat(body.accountLevel()).isPositive();
        assertThat(body.league()).isNotNull();
    }

    // --- PATCH /api/users/me/username ---

    @Test
    void updateUsername_success_returnsUpdatedProfile() {
        User principal = buildPrincipal();
        when(userRepository.existsByUsername("newname")).thenReturn(false);
        when(userRepository.findById(1L)).thenReturn(Optional.of(principal));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(skillRatingRepository.findByUserId(1L)).thenReturn(Optional.empty());

        var request = new ar.edu.utn.frc.tup.piii.auth.dto.UpdateUsernameRequest("newname");
        ResponseEntity<UserResponse> response = userController.updateUsername(principal, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().username()).isEqualTo("newname");
        verify(userRepository).save(any(User.class));
    }

    @Test
    void updateUsername_conflict_whenUsernameTaken() {
        User principal = buildPrincipal();
        when(userRepository.existsByUsername("taken")).thenReturn(true);

        var request = new ar.edu.utn.frc.tup.piii.auth.dto.UpdateUsernameRequest("taken");

        assertThatThrownBy(() -> userController.updateUsername(principal, request))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void updateUsername_allowsSameUsername() {
        User principal = buildPrincipal();
        when(userRepository.existsByUsername("ash")).thenReturn(true);
        when(userRepository.findById(1L)).thenReturn(Optional.of(principal));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(skillRatingRepository.findByUserId(1L)).thenReturn(Optional.empty());

        var request = new ar.edu.utn.frc.tup.piii.auth.dto.UpdateUsernameRequest("ash");
        ResponseEntity<UserResponse> response = userController.updateUsername(principal, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    // --- PATCH /api/users/me/avatar ---

    @Test
    void updateAvatar_success_returns204() {
        User principal = buildPrincipal();
        when(userRepository.findById(1L)).thenReturn(Optional.of(principal));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        var request = new ar.edu.utn.frc.tup.piii.auth.dto.UpdateAvatarRequest("data:image/png;base64,abc");
        ResponseEntity<Void> response = userController.updateAvatar(principal, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        verify(userRepository).save(any(User.class));
    }

    // --- POST /api/users/me/2fa ---

    @Test
    void toggle2FA_enable_returns200() {
        User principal = buildPrincipal();
        when(userRepository.findById(1L)).thenReturn(Optional.of(principal));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        var request = new ar.edu.utn.frc.tup.piii.auth.dto.Toggle2FARequest(true);
        ResponseEntity<Void> response = userController.toggle2FA(principal, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void toggle2FA_disable_returns200() {
        User principal = buildPrincipal();
        principal.setTwoFactorEnabled(true);
        when(userRepository.findById(1L)).thenReturn(Optional.of(principal));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        var request = new ar.edu.utn.frc.tup.piii.auth.dto.Toggle2FARequest(false);
        ResponseEntity<Void> response = userController.toggle2FA(principal, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    }
}
