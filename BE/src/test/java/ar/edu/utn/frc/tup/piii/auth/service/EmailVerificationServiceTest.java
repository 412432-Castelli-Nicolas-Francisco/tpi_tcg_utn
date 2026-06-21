package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.entity.EmailVerification;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.EmailVerificationRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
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
class EmailVerificationServiceTest {

    @Mock
    private EmailVerificationRepository emailVerificationRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private EmailService emailService;

    @InjectMocks
    private EmailVerificationService emailVerificationService;

    // --- initiateVerification ---

    @Test
    void initiateVerification_deletesOldAndSavesNewVerification() {
        // Given
        User user = buildUser();
        when(passwordEncoder.encode(anyString())).thenReturn("hashed-code");

        // When
        emailVerificationService.initiateVerification(user);

        // Then
        verify(emailVerificationRepository).deleteByUserId(1L);
        ArgumentCaptor<EmailVerification> captor = ArgumentCaptor.forClass(EmailVerification.class);
        verify(emailVerificationRepository).save(captor.capture());
        EmailVerification saved = captor.getValue();
        assertThat(saved.getUser()).isEqualTo(user);
        assertThat(saved.getCodeHash()).isEqualTo("hashed-code");
        assertThat(saved.getCodeExpiresAt()).isAfter(LocalDateTime.now());
    }

    @Test
    void initiateVerification_sendsEmailWithCode() {
        // Given
        User user = buildUser();
        when(passwordEncoder.encode(anyString())).thenReturn("hashed-code");

        // When
        emailVerificationService.initiateVerification(user);

        // Then
        ArgumentCaptor<String> codeCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService).sendVerificationCode(eq("ash@test.com"), codeCaptor.capture());
        assertThat(codeCaptor.getValue()).matches("\\d{6}");
    }

    // --- verifyCode ---

    @Test
    void verifyCode_validCode_marksEmailVerifiedAndReturnsUser() {
        // Given
        User user = buildUser();
        EmailVerification ev = buildVerification(user);
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(emailVerificationRepository.findByUserId(1L)).thenReturn(Optional.of(ev));
        when(passwordEncoder.matches("123456", "hashed-code")).thenReturn(true);

        // When
        User result = emailVerificationService.verifyCode("ash@test.com", "123456");

        // Then
        assertThat(result.isEmailVerified()).isTrue();
        verify(userRepository).save(user);
        verify(emailVerificationRepository).deleteByUserId(1L);
    }

    @Test
    void verifyCode_userNotFound_throwsBadCredentials() {
        // Given
        when(userRepository.findByEmail("unknown@test.com")).thenReturn(Optional.empty());

        // When / Then
        assertThatThrownBy(() -> emailVerificationService.verifyCode("unknown@test.com", "123456"))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void verifyCode_noVerificationRecord_throwsBadCredentials() {
        // Given
        User user = buildUser();
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(emailVerificationRepository.findByUserId(1L)).thenReturn(Optional.empty());

        // When / Then
        assertThatThrownBy(() -> emailVerificationService.verifyCode("ash@test.com", "123456"))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void verifyCode_blocked_throwsTooManyAttempts() {
        // Given
        User user = buildUser();
        EmailVerification ev = buildVerification(user);
        ev.setBlockedUntil(LocalDateTime.now().plusMinutes(10));
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(emailVerificationRepository.findByUserId(1L)).thenReturn(Optional.of(ev));

        // When / Then
        assertThatThrownBy(() -> emailVerificationService.verifyCode("ash@test.com", "123456"))
                .isInstanceOf(TooManyVerificationAttemptsException.class);
    }

    @Test
    void verifyCode_expired_throwsEmailCodeExpired() {
        // Given
        User user = buildUser();
        EmailVerification ev = buildVerification(user);
        ev.setCodeExpiresAt(LocalDateTime.now().minusMinutes(1));
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(emailVerificationRepository.findByUserId(1L)).thenReturn(Optional.of(ev));

        // When / Then
        assertThatThrownBy(() -> emailVerificationService.verifyCode("ash@test.com", "123456"))
                .isInstanceOf(EmailCodeExpiredException.class);
    }

    @Test
    void verifyCode_wrongCode_incrementsAttemptsAndThrowsBadCredentials() {
        // Given
        User user = buildUser();
        EmailVerification ev = buildVerification(user);
        ev.setAttemptsCount(0);
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(emailVerificationRepository.findByUserId(1L)).thenReturn(Optional.of(ev));
        when(passwordEncoder.matches("999999", "hashed-code")).thenReturn(false);

        // When / Then
        assertThatThrownBy(() -> emailVerificationService.verifyCode("ash@test.com", "999999"))
                .isInstanceOf(BadCredentialsException.class);
        assertThat(ev.getAttemptsCount()).isEqualTo(1);
        verify(emailVerificationRepository).save(ev);
    }

    @Test
    void verifyCode_wrongCodeReachesMaxAttempts_blocksAndThrowsTooMany() {
        // Given
        User user = buildUser();
        EmailVerification ev = buildVerification(user);
        ev.setAttemptsCount(4);
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(emailVerificationRepository.findByUserId(1L)).thenReturn(Optional.of(ev));
        when(passwordEncoder.matches("999999", "hashed-code")).thenReturn(false);

        // When / Then
        assertThatThrownBy(() -> emailVerificationService.verifyCode("ash@test.com", "999999"))
                .isInstanceOf(TooManyVerificationAttemptsException.class);
        assertThat(ev.getAttemptsCount()).isEqualTo(5);
        assertThat(ev.getBlockedUntil()).isAfter(LocalDateTime.now());
    }

    // --- resendCode ---

    @Test
    void resendCode_validUser_resetsAndSendsNewCode() {
        // Given
        User user = buildUser();
        user.setEmailVerified(false);
        EmailVerification ev = buildVerification(user);
        ev.setAttemptsCount(3);
        ev.setBlockedUntil(LocalDateTime.now().plusMinutes(5));
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(emailVerificationRepository.findByUserId(1L)).thenReturn(Optional.of(ev));
        when(passwordEncoder.encode(anyString())).thenReturn("new-hashed-code");

        // When
        emailVerificationService.resendCode("ash@test.com");

        // Then
        assertThat(ev.getAttemptsCount()).isZero();
        assertThat(ev.getBlockedUntil()).isNull();
        assertThat(ev.getCodeHash()).isEqualTo("new-hashed-code");
        verify(emailVerificationRepository).save(ev);
        verify(emailService).sendVerificationCode(eq("ash@test.com"), anyString());
    }

    @Test
    void resendCode_userNotFound_doesNothing() {
        // Given
        when(userRepository.findByEmail("unknown@test.com")).thenReturn(Optional.empty());

        // When
        emailVerificationService.resendCode("unknown@test.com");

        // Then
        verify(emailVerificationRepository, never()).save(any());
        verify(emailService, never()).sendVerificationCode(anyString(), anyString());
    }

    @Test
    void resendCode_alreadyVerified_doesNothing() {
        // Given
        User user = buildUser();
        user.setEmailVerified(true);
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));

        // When
        emailVerificationService.resendCode("ash@test.com");

        // Then
        verify(emailVerificationRepository, never()).save(any());
    }

    @Test
    void resendCode_noVerificationRecord_doesNothing() {
        // Given
        User user = buildUser();
        user.setEmailVerified(false);
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(emailVerificationRepository.findByUserId(1L)).thenReturn(Optional.empty());

        // When
        emailVerificationService.resendCode("ash@test.com");

        // Then
        verify(emailVerificationRepository, never()).save(any());
    }

    @Test
    void resendCode_withinCooldown_throwsIllegalState() {
        // Given
        User user = buildUser();
        user.setEmailVerified(false);
        EmailVerification ev = buildVerification(user);
        ev.setLastResendAt(LocalDateTime.now().minusSeconds(10));
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(emailVerificationRepository.findByUserId(1L)).thenReturn(Optional.of(ev));

        // When / Then
        assertThatThrownBy(() -> emailVerificationService.resendCode("ash@test.com"))
                .isInstanceOf(IllegalStateException.class);
    }

    // --- helpers ---

    private User buildUser() {
        return User.builder()
                .id(1L)
                .username("ash")
                .email("ash@test.com")
                .passwordHash("hashed")
                .emailVerified(true)
                .build();
    }

    private EmailVerification buildVerification(User user) {
        return EmailVerification.builder()
                .id(1L)
                .user(user)
                .codeHash("hashed-code")
                .codeExpiresAt(LocalDateTime.now().plusMinutes(30))
                .attemptsCount(0)
                .build();
    }
}
