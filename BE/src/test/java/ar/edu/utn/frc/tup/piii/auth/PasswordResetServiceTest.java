package ar.edu.utn.frc.tup.piii.auth;

import ar.edu.utn.frc.tup.piii.auth.entity.PasswordReset;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.PasswordResetRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.auth.service.EmailService;
import ar.edu.utn.frc.tup.piii.auth.service.PasswordResetService;
import ar.edu.utn.frc.tup.piii.shared.exception.EmailCodeExpiredException;
import ar.edu.utn.frc.tup.piii.shared.exception.TooManyVerificationAttemptsException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    @Mock private PasswordResetRepository passwordResetRepository;
    @Mock private UserRepository userRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private EmailService emailService;

    @InjectMocks
    private PasswordResetService passwordResetService;

    // ── initiateReset ────────────────────────────────────────────────────────

    @Test
    void initiateReset_unknownEmail_doesNothing() {
        when(userRepository.findByEmail("unknown@test.com")).thenReturn(Optional.empty());

        passwordResetService.initiateReset("unknown@test.com");

        verify(passwordResetRepository, never()).save(any());
        verify(emailService, never()).sendPasswordResetCode(anyString(), anyString(), anyString());
    }

    @Test
    void initiateReset_knownEmail_savesResetAndSendsEmail() {
        User user = buildUser(1L, "ash", "ash@test.com");
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.empty());
        when(passwordEncoder.encode(anyString())).thenReturn("hashed");
        when(passwordResetRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        passwordResetService.initiateReset("ash@test.com");

        ArgumentCaptor<PasswordReset> captor = ArgumentCaptor.forClass(PasswordReset.class);
        verify(passwordResetRepository).save(captor.capture());
        assertThat(captor.getValue().getCodeHash()).isEqualTo("hashed");
        assertThat(captor.getValue().getCodeExpiresAt()).isAfter(LocalDateTime.now());

        verify(emailService).sendPasswordResetCode(eq("ash@test.com"), eq("ash"), anyString());
    }

    @Test
    void initiateReset_withRecentResend_throwsIllegalState() {
        User user = buildUser(1L, "ash", "ash@test.com");
        PasswordReset existing = PasswordReset.builder()
                .user(user)
                .codeHash("hash")
                .codeExpiresAt(LocalDateTime.now().plusMinutes(25))
                .lastResendAt(LocalDateTime.now().minusSeconds(10))
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> passwordResetService.initiateReset("ash@test.com"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Please wait");
    }

    // ── resetPassword ────────────────────────────────────────────────────────

    @Test
    void resetPassword_validCode_updatesPasswordAndDeletesReset() {
        User user = buildUser(1L, "ash", "ash@test.com");
        PasswordReset reset = PasswordReset.builder()
                .user(user)
                .codeHash("hashed_code")
                .codeExpiresAt(LocalDateTime.now().plusMinutes(20))
                .attemptsCount(0)
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(reset));
        when(passwordEncoder.matches("123456", "hashed_code")).thenReturn(true);
        when(passwordEncoder.encode("NewPass1!")).thenReturn("new_hash");

        passwordResetService.resetPassword("ash@test.com", "123456", "NewPass1!");

        assertThat(user.getPasswordHash()).isEqualTo("new_hash");
        verify(userRepository).save(user);
        verify(passwordResetRepository).deleteByUserId(1L);
    }

    @Test
    void resetPassword_unknownEmail_throwsBadCredentials() {
        when(userRepository.findByEmail("ghost@test.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> passwordResetService.resetPassword("ghost@test.com", "123456", "NewPass1!"))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void resetPassword_noResetRecord_throwsBadCredentials() {
        User user = buildUser(1L, "ash", "ash@test.com");
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> passwordResetService.resetPassword("ash@test.com", "123456", "NewPass1!"))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void resetPassword_expiredCode_throwsEmailCodeExpired() {
        User user = buildUser(1L, "ash", "ash@test.com");
        PasswordReset reset = PasswordReset.builder()
                .user(user)
                .codeHash("hash")
                .codeExpiresAt(LocalDateTime.now().minusMinutes(1))
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(reset));

        assertThatThrownBy(() -> passwordResetService.resetPassword("ash@test.com", "123456", "NewPass1!"))
                .isInstanceOf(EmailCodeExpiredException.class);
    }

    @Test
    void resetPassword_wrongCode_incrementsAttemptsAndThrows() {
        User user = buildUser(1L, "ash", "ash@test.com");
        PasswordReset reset = PasswordReset.builder()
                .user(user)
                .codeHash("hashed_code")
                .codeExpiresAt(LocalDateTime.now().plusMinutes(20))
                .attemptsCount(0)
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(reset));
        when(passwordEncoder.matches("wrong", "hashed_code")).thenReturn(false);

        assertThatThrownBy(() -> passwordResetService.resetPassword("ash@test.com", "wrong", "NewPass1!"))
                .isInstanceOf(BadCredentialsException.class);

        assertThat(reset.getAttemptsCount()).isEqualTo(1);
        verify(passwordResetRepository).save(reset);
    }

    @Test
    void resetPassword_maxAttempts_blocksAndThrowsTooMany() {
        User user = buildUser(1L, "ash", "ash@test.com");
        PasswordReset reset = PasswordReset.builder()
                .user(user)
                .codeHash("hashed_code")
                .codeExpiresAt(LocalDateTime.now().plusMinutes(20))
                .attemptsCount(4)
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(reset));
        when(passwordEncoder.matches("wrong", "hashed_code")).thenReturn(false);

        assertThatThrownBy(() -> passwordResetService.resetPassword("ash@test.com", "wrong", "NewPass1!"))
                .isInstanceOf(TooManyVerificationAttemptsException.class);

        assertThat(reset.getBlockedUntil()).isNotNull();
        assertThat(reset.getBlockedUntil()).isAfter(LocalDateTime.now());
    }

    @Test
    void resetPassword_blockedAccount_throwsTooMany() {
        User user = buildUser(1L, "ash", "ash@test.com");
        PasswordReset reset = PasswordReset.builder()
                .user(user)
                .codeHash("hash")
                .codeExpiresAt(LocalDateTime.now().plusMinutes(20))
                .blockedUntil(LocalDateTime.now().plusMinutes(10))
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(reset));

        assertThatThrownBy(() -> passwordResetService.resetPassword("ash@test.com", "123456", "NewPass1!"))
                .isInstanceOf(TooManyVerificationAttemptsException.class);
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private User buildUser(Long id, String username, String email) {
        User user = new User();
        user.setId(id);
        user.setUsername(username);
        user.setEmail(email);
        user.setPasswordHash("old_hash");
        return user;
    }
}
