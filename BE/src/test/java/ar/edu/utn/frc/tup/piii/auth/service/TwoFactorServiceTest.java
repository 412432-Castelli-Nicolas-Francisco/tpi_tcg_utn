package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.entity.TwoFactorChallenge;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.TwoFactorChallengeRepository;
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
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TwoFactorServiceTest {

    @Mock
    private TwoFactorChallengeRepository challengeRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private EmailService emailService;

    @InjectMocks
    private TwoFactorService twoFactorService;

    // --- initiateChallenge ---

    @Test
    void initiateChallenge_deletesOldAndSavesNewChallenge() {
        // Given
        User user = buildUser();
        when(passwordEncoder.encode(anyString())).thenReturn("hashed-code");

        // When
        String rawToken = twoFactorService.initiateChallenge(user);

        // Then
        verify(challengeRepository).deleteByUserId(1L);
        ArgumentCaptor<TwoFactorChallenge> captor = ArgumentCaptor.forClass(TwoFactorChallenge.class);
        verify(challengeRepository).save(captor.capture());
        TwoFactorChallenge saved = captor.getValue();
        assertThat(saved.getUser()).isEqualTo(user);
        assertThat(saved.getCodeHash()).isEqualTo("hashed-code");
        assertThat(saved.getTokenHash()).isNotBlank();
        assertThat(saved.getExpiresAt()).isAfter(LocalDateTime.now());
        assertThat(rawToken).isNotBlank();
    }

    @Test
    void initiateChallenge_sends2FAEmail() {
        // Given
        User user = buildUser();
        when(passwordEncoder.encode(anyString())).thenReturn("hashed-code");

        // When
        twoFactorService.initiateChallenge(user);

        // Then
        ArgumentCaptor<String> codeCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService).send2FACode(eq("ash@test.com"), codeCaptor.capture());
        assertThat(codeCaptor.getValue()).matches("\\d{6}");
    }

    // --- verifyChallenge ---

    @Test
    void verifyChallenge_validCode_returnsUserAndDeletesChallenge() {
        // Given
        User user = buildUser();
        TwoFactorChallenge challenge = buildChallenge(user, "token-hash");
        when(challengeRepository.findByTokenHash(anyString())).thenReturn(Optional.of(challenge));
        when(passwordEncoder.matches("123456", "hashed-code")).thenReturn(true);

        // When
        User result = twoFactorService.verifyChallenge("raw-token", "123456");

        // Then
        assertThat(result).isEqualTo(user);
        verify(challengeRepository).deleteByUserId(1L);
    }

    @Test
    void verifyChallenge_invalidToken_throwsBadCredentials() {
        // Given
        when(challengeRepository.findByTokenHash(anyString())).thenReturn(Optional.empty());

        // When / Then
        assertThatThrownBy(() -> twoFactorService.verifyChallenge("invalid-token", "123456"))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void verifyChallenge_blocked_throwsTooManyAttempts() {
        // Given
        User user = buildUser();
        TwoFactorChallenge challenge = buildChallenge(user, "token-hash");
        challenge.setBlockedUntil(LocalDateTime.now().plusMinutes(10));
        when(challengeRepository.findByTokenHash(anyString())).thenReturn(Optional.of(challenge));

        // When / Then
        assertThatThrownBy(() -> twoFactorService.verifyChallenge("raw-token", "123456"))
                .isInstanceOf(TooManyVerificationAttemptsException.class);
    }

    @Test
    void verifyChallenge_expired_throwsEmailCodeExpired() {
        // Given
        User user = buildUser();
        TwoFactorChallenge challenge = buildChallenge(user, "token-hash");
        challenge.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        when(challengeRepository.findByTokenHash(anyString())).thenReturn(Optional.of(challenge));

        // When / Then
        assertThatThrownBy(() -> twoFactorService.verifyChallenge("raw-token", "123456"))
                .isInstanceOf(EmailCodeExpiredException.class);
    }

    @Test
    void verifyChallenge_wrongCode_incrementsAttempts() {
        // Given
        User user = buildUser();
        TwoFactorChallenge challenge = buildChallenge(user, "token-hash");
        challenge.setAttemptsCount(0);
        when(challengeRepository.findByTokenHash(anyString())).thenReturn(Optional.of(challenge));
        when(passwordEncoder.matches("999999", "hashed-code")).thenReturn(false);

        // When / Then
        assertThatThrownBy(() -> twoFactorService.verifyChallenge("raw-token", "999999"))
                .isInstanceOf(BadCredentialsException.class);
        assertThat(challenge.getAttemptsCount()).isEqualTo(1);
        verify(challengeRepository).save(challenge);
    }

    @Test
    void verifyChallenge_wrongCodeReachesMax_blocksAndThrows() {
        // Given
        User user = buildUser();
        TwoFactorChallenge challenge = buildChallenge(user, "token-hash");
        challenge.setAttemptsCount(4);
        when(challengeRepository.findByTokenHash(anyString())).thenReturn(Optional.of(challenge));
        when(passwordEncoder.matches("999999", "hashed-code")).thenReturn(false);

        // When / Then
        assertThatThrownBy(() -> twoFactorService.verifyChallenge("raw-token", "999999"))
                .isInstanceOf(TooManyVerificationAttemptsException.class);
        assertThat(challenge.getAttemptsCount()).isEqualTo(5);
        assertThat(challenge.getBlockedUntil()).isAfter(LocalDateTime.now());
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

    private TwoFactorChallenge buildChallenge(User user, String tokenHash) {
        return TwoFactorChallenge.builder()
                .id(1L)
                .user(user)
                .tokenHash(tokenHash)
                .codeHash("hashed-code")
                .expiresAt(LocalDateTime.now().plusMinutes(5))
                .attemptsCount(0)
                .build();
    }
}
