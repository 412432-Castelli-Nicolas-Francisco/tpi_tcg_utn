package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.entity.PasswordReset;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.PasswordResetRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.shared.exception.EmailCodeExpiredException;
import ar.edu.utn.frc.tup.piii.shared.exception.TooManyVerificationAttemptsException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PasswordResetServiceAdditionalTest {

    @Mock private PasswordResetRepository passwordResetRepository;
    @Mock private UserRepository userRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private EmailService emailService;

    @InjectMocks private PasswordResetService service;

    // -- verifyCode --

    @Test
    void verifyCode_unknownEmail_throwsBadCredentials() {
        when(userRepository.findByEmail("unknown@test.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.verifyCode("unknown@test.com", "123456"))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void verifyCode_noResetRecord_throwsBadCredentials() {
        User user = buildUser(1L, "ash@test.com");
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.verifyCode("ash@test.com", "123456"))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void verifyCode_blocked_throwsTooManyAttempts() {
        User user = buildUser(1L, "ash@test.com");
        PasswordReset reset = PasswordReset.builder()
                .user(user)
                .codeHash("hash")
                .codeExpiresAt(LocalDateTime.now().plusMinutes(20))
                .blockedUntil(LocalDateTime.now().plusMinutes(10))
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(reset));

        assertThatThrownBy(() -> service.verifyCode("ash@test.com", "123456"))
                .isInstanceOf(TooManyVerificationAttemptsException.class);
    }

    @Test
    void verifyCode_expired_throwsEmailCodeExpired() {
        User user = buildUser(1L, "ash@test.com");
        PasswordReset reset = PasswordReset.builder()
                .user(user)
                .codeHash("hash")
                .codeExpiresAt(LocalDateTime.now().minusMinutes(1))
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(reset));

        assertThatThrownBy(() -> service.verifyCode("ash@test.com", "123456"))
                .isInstanceOf(EmailCodeExpiredException.class);
    }

    @Test
    void verifyCode_wrongCode_incrementsAttempts() {
        User user = buildUser(1L, "ash@test.com");
        PasswordReset reset = PasswordReset.builder()
                .user(user)
                .codeHash("hashed")
                .codeExpiresAt(LocalDateTime.now().plusMinutes(20))
                .attemptsCount(0)
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(reset));
        when(passwordEncoder.matches("wrong", "hashed")).thenReturn(false);

        assertThatThrownBy(() -> service.verifyCode("ash@test.com", "wrong"))
                .isInstanceOf(BadCredentialsException.class);

        assertThat(reset.getAttemptsCount()).isEqualTo(1);
        verify(passwordResetRepository).save(reset);
    }

    @Test
    void verifyCode_maxAttempts_blocksAccount() {
        User user = buildUser(1L, "ash@test.com");
        PasswordReset reset = PasswordReset.builder()
                .user(user)
                .codeHash("hashed")
                .codeExpiresAt(LocalDateTime.now().plusMinutes(20))
                .attemptsCount(4)
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(reset));
        when(passwordEncoder.matches("wrong", "hashed")).thenReturn(false);

        assertThatThrownBy(() -> service.verifyCode("ash@test.com", "wrong"))
                .isInstanceOf(TooManyVerificationAttemptsException.class);

        assertThat(reset.getBlockedUntil()).isNotNull();
        assertThat(reset.getBlockedUntil()).isAfter(LocalDateTime.now());
    }

    @Test
    void verifyCode_validCode_succeeds() {
        User user = buildUser(1L, "ash@test.com");
        PasswordReset reset = PasswordReset.builder()
                .user(user)
                .codeHash("hashed")
                .codeExpiresAt(LocalDateTime.now().plusMinutes(20))
                .attemptsCount(0)
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(reset));
        when(passwordEncoder.matches("123456", "hashed")).thenReturn(true);

        assertThatCode(() -> service.verifyCode("ash@test.com", "123456"))
                .doesNotThrowAnyException();
    }

    @Test
    void initiateReset_existingWithNullLastResendAt_doesNotThrottle() {
        User user = buildUser(1L, "ash@test.com");
        PasswordReset existing = PasswordReset.builder()
                .user(user)
                .codeHash("old")
                .codeExpiresAt(LocalDateTime.now().plusMinutes(10))
                .lastResendAt(null)
                .build();

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordResetRepository.findByUserId(1L)).thenReturn(Optional.of(existing));
        when(passwordEncoder.encode(anyString())).thenReturn("new_hash");
        when(passwordResetRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        assertThatCode(() -> service.initiateReset("ash@test.com"))
                .doesNotThrowAnyException();

        verify(passwordResetRepository).deleteByUserId(1L);
        verify(emailService).sendPasswordResetCode(anyString(), anyString(), anyString());
    }

    private User buildUser(Long id, String email) {
        User user = new User();
        user.setId(id);
        user.setUsername("user" + id);
        user.setEmail(email);
        return user;
    }
}
