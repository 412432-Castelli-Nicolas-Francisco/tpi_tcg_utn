package ar.edu.utn.frc.tup.piii.auth;

import ar.edu.utn.frc.tup.piii.auth.dto.AuthResponse;
import ar.edu.utn.frc.tup.piii.auth.dto.LoginRequest;
import ar.edu.utn.frc.tup.piii.auth.dto.LoginResponse;
import ar.edu.utn.frc.tup.piii.auth.dto.RegisterRequest;
import ar.edu.utn.frc.tup.piii.auth.entity.RefreshToken;
import ar.edu.utn.frc.tup.piii.auth.entity.TrustedIp;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.RefreshTokenRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.TrustedIpRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.auth.service.AuthService;
import ar.edu.utn.frc.tup.piii.auth.service.AuthTokenService;
import ar.edu.utn.frc.tup.piii.auth.service.EmailVerificationService;
import ar.edu.utn.frc.tup.piii.auth.service.JwtBlacklistService;
import ar.edu.utn.frc.tup.piii.auth.service.JwtTokenProvider;
import ar.edu.utn.frc.tup.piii.auth.service.LoginEventService;
import ar.edu.utn.frc.tup.piii.auth.service.TwoFactorService;
import ar.edu.utn.frc.tup.piii.decks.service.DeckService;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.isNull;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private JwtTokenProvider jwtTokenProvider;

    @Mock
    private AuthTokenService authTokenService;

    @Mock
    private JwtBlacklistService jwtBlacklistService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private DeckService deckService;

    @Mock
    private EmailVerificationService emailVerificationService;

    @Mock
    private TwoFactorService twoFactorService;

    @Mock
    private TrustedIpRepository trustedIpRepository;

    @Mock
    private LoginEventService loginEventService;

    @Mock
    private CodemonMetrics metrics;

    @InjectMocks
    private AuthService authService;

    private static final AuthResponse FAKE_AUTH =
            new AuthResponse("access.token", "refresh-uuid", 900L);


    @Test
    void register_success_emailVerifiedFalse() {
        // Given
        RegisterRequest request = new RegisterRequest("ash", "ash@test.com", "Test123!", "Test123!");
        when(userRepository.existsByEmail("ash@test.com")).thenReturn(false);
        when(userRepository.existsByUsername("ash")).thenReturn(false);
        when(passwordEncoder.encode("Test123!")).thenReturn("hashed");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            ReflectionTestUtils.setField(u, "id", 1L);
            return u;
        });
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        AuthResponse response = authService.register(request, "10.0.0.1", "Mozilla/5.0", "es-AR,es;q=0.9");

        // Then
        assertNotNull(response);
        assertEquals("access.token", response.accessToken());
        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertFalse(userCaptor.getValue().isEmailVerified(), "emailVerified starts false until user verifies via email");
        assertThat(userCaptor.getValue().getRegistrationIp()).isEqualTo("10.0.0.1");
        verify(deckService).assignStarterDecksToUser(1L);
        verify(loginEventService).record(any(User.class), eq("10.0.0.1"), eq(LoginEventService.METHOD_PASSWORD), eq("Mozilla/5.0"), eq("es-AR,es;q=0.9"));
    }

    @Test
    void login_success_with_email() {
        // Given
        LoginRequest request = new LoginRequest("ash@test.com", "Test123!", true);
        User user = buildUser();
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), anyString(), any()))
                .thenReturn(Optional.of(buildTrustedIp(user)));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        LoginResponse response = authService.login(request, "1.2.3.4", "Mozilla/5.0", "es-AR");

        // Then
        assertNotNull(response);
        assertEquals("access.token", response.accessToken());
        assertEquals(900L, response.expiresIn());
    }

    @Test
    void login_success_with_username() {
        // Given
        LoginRequest request = new LoginRequest("ash", "Test123!", false);
        User user = buildUser();
        when(userRepository.findByUsername("ash")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), anyString(), any()))
                .thenReturn(Optional.of(buildTrustedIp(user)));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        LoginResponse response = authService.login(request, "1.2.3.4", "Mozilla/5.0", "es-AR");

        // Then
        assertNotNull(response);
        assertEquals("access.token", response.accessToken());
    }

    @Test
    void login_wrong_password_throws_badCredentials() {
        // Given
        LoginRequest request = new LoginRequest("ash@test.com", "wrong", false);
        User user = buildUser();
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong", "hashed")).thenReturn(false);

        // When / Then
        assertThrows(BadCredentialsException.class, () -> authService.login(request, "1.2.3.4", "Mozilla/5.0", null));
    }

    @Test
    void register_duplicate_email_throws_illegalArgument() {
        // Given
        RegisterRequest request = new RegisterRequest("ash2", "ash@test.com", "Test123!", "Test123!");
        when(userRepository.existsByEmail("ash@test.com")).thenReturn(true);

        // When / Then
        assertThrows(IllegalArgumentException.class, () -> authService.register(request, "1.2.3.4", "Mozilla/5.0", null));
    }

    @Test
    void refresh_valid_token_returns_new_access_token() {
        // Given
        User user = buildUser();
        String tokenHash = sha256("valid-uuid");
        RefreshToken stored = RefreshToken.builder()
                .user(user)
                .tokenHash(tokenHash)
                .expiresAt(LocalDateTime.now().plusDays(7))
                .build();
        when(authTokenService.hashToken("valid-uuid")).thenReturn(tokenHash);
        when(refreshTokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(stored));
        when(jwtTokenProvider.generateAccessToken(user)).thenReturn("new.access.token");
        when(jwtTokenProvider.getExpiryMs()).thenReturn(900000L);

        // When
        AuthResponse response = authService.refresh("valid-uuid");

        // Then
        assertEquals("new.access.token", response.accessToken());
        assertEquals("valid-uuid", response.refreshToken());
    }

    @Test
    void refresh_invalid_token_throws_badCredentials() {
        // Given
        when(authTokenService.hashToken("unknown-token")).thenReturn("some-hash");
        when(refreshTokenRepository.findByTokenHash("some-hash")).thenReturn(Optional.empty());

        // When / Then
        assertThrows(BadCredentialsException.class, () -> authService.refresh("unknown-token"));
    }

    @Test
    void refresh_revoked_token_throws_badCredentials() {
        // Given
        User user = buildUser();
        String tokenHash = sha256("revoked-uuid");
        RefreshToken stored = RefreshToken.builder()
                .user(user)
                .tokenHash(tokenHash)
                .expiresAt(LocalDateTime.now().plusDays(7))
                .revokedAt(LocalDateTime.now().minusHours(1))
                .build();
        when(authTokenService.hashToken("revoked-uuid")).thenReturn(tokenHash);
        when(refreshTokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(stored));

        // When / Then
        assertThrows(BadCredentialsException.class, () -> authService.refresh("revoked-uuid"));
    }

    @Test
    void register_deckCreationFails_propagatesException() {
        // Given
        RegisterRequest request = new RegisterRequest("ash", "ash@test.com", "Test123!", "Test123!");
        when(userRepository.existsByEmail(any())).thenReturn(false);
        when(userRepository.existsByUsername(any())).thenReturn(false);
        when(passwordEncoder.encode(any())).thenReturn("hashed");
        when(userRepository.save(any())).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            ReflectionTestUtils.setField(u, "id", 1L);
            return u;
        });
        doThrow(new IllegalStateException("No starter decks available"))
            .when(deckService).assignStarterDecksToUser(1L);

        // When / Then
        assertThatThrownBy(() -> authService.register(request, "1.2.3.4", "Mozilla/5.0", null))
            .isInstanceOf(IllegalStateException.class);
    }

    // --- Trusted IP tests ---

    @Test
    void register_savesTrustedIpForRegistrationAddress() {
        // Given
        RegisterRequest request = new RegisterRequest("ash", "ash@test.com", "Test123!", "Test123!");
        when(userRepository.existsByEmail(any())).thenReturn(false);
        when(userRepository.existsByUsername(any())).thenReturn(false);
        when(passwordEncoder.encode(any())).thenReturn("hashed");
        when(userRepository.save(any())).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            ReflectionTestUtils.setField(u, "id", 1L);
            return u;
        });
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), eq("10.0.0.1"), any()))
                .thenReturn(Optional.empty());
        when(trustedIpRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        authService.register(request, "10.0.0.1", "Mozilla/5.0", null);

        // Then
        ArgumentCaptor<TrustedIp> captor = ArgumentCaptor.forClass(TrustedIp.class);
        verify(trustedIpRepository).save(captor.capture());
        assertThat(captor.getValue().getIpAddress()).isEqualTo("10.0.0.1");
        assertThat(captor.getValue().getExpiresAt()).isAfter(LocalDateTime.now().plusDays(6));
    }

    @Test
    void issueTokensAndTrustIp_savesTrustedIp() {
        // Given
        User user = buildUser();
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), eq("2.2.2.2"), any()))
                .thenReturn(Optional.empty());
        when(trustedIpRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        AuthResponse response = authService.issueTokensAndTrustIp(user, "2.2.2.2", "Mozilla/5.0", null);

        // Then
        assertThat(response.accessToken()).isEqualTo("access.token");
        ArgumentCaptor<TrustedIp> captor = ArgumentCaptor.forClass(TrustedIp.class);
        verify(trustedIpRepository).save(captor.capture());
        assertThat(captor.getValue().getIpAddress()).isEqualTo("2.2.2.2");
    }

    @Test
    void issueTokensAndTrustIp_renewsExpiredTrustedIpInsteadOfInsertingDuplicate() {
        // Given
        User user = buildUser();
        TrustedIp expired = buildTrustedIp(user);
        expired.setIpAddress("2.2.2.2");
        expired.setExpiresAt(LocalDateTime.now().minusDays(1));
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), eq("2.2.2.2"), any()))
                .thenReturn(Optional.empty());
        when(trustedIpRepository.findByUserIdAndIpAddress(1L, "2.2.2.2"))
                .thenReturn(Optional.of(expired));
        when(trustedIpRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        authService.issueTokensAndTrustIp(user, "2.2.2.2", "Mozilla/5.0", null);

        // Then
        verify(trustedIpRepository).save(expired);
        assertThat(expired.getExpiresAt()).isAfter(LocalDateTime.now().plusDays(6));
    }

    @Test
    void login_fromTrustedIp_renewsTrustedIpExpiry() {
        // Given
        User user = buildUser();
        TrustedIp existing = buildTrustedIp(user);
        LoginRequest request = new LoginRequest("ash@test.com", "Test123!", false);
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), eq("1.2.3.4"), any()))
                .thenReturn(Optional.of(existing));
        when(trustedIpRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        authService.login(request, "1.2.3.4", "Mozilla/5.0", null);

        // Then: trustedIpRepository.save was called (renew)
        verify(trustedIpRepository).save(existing);
        assertThat(existing.getExpiresAt()).isAfter(LocalDateTime.now().plusDays(6));
    }

    @Test
    void login_fromNewIp_triggers2FA() {
        // Given
        LoginRequest request = new LoginRequest("ash@test.com", "Test123!", false);
        User user = buildUser();
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), anyString(), any()))
                .thenReturn(Optional.empty());
        when(twoFactorService.initiateChallenge(user)).thenReturn("challenge-token");

        // When
        LoginResponse response = authService.login(request, "9.9.9.9", "Mozilla/5.0", null);

        // Then
        assertThat(response.requires2FA()).isTrue();
        assertThat(response.verificationToken()).isEqualTo("challenge-token");
        verify(twoFactorService).initiateChallenge(user);
    }

    @Test
    void login_fromTrustedIp_twoFADisabled_returnsTokensDirectly() {
        // Given
        LoginRequest request = new LoginRequest("ash@test.com", "Test123!", false);
        User user = buildUser();
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), anyString(), any()))
                .thenReturn(Optional.of(buildTrustedIp(user)));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        LoginResponse response = authService.login(request, "1.2.3.4", "Mozilla/5.0", "es-AR");

        // Then
        assertThat(response.requires2FA()).isFalse();
        assertThat(response.accessToken()).isEqualTo("access.token");
        verify(twoFactorService, never()).initiateChallenge(any());
    }

    @Test
    void login_fromTrustedIp_twoFAEnabled_still_triggers2FA() {
        // Given
        LoginRequest request = new LoginRequest("ash@test.com", "Test123!", false);
        User user = User.builder()
                .id(1L).username("ash").email("ash@test.com")
                .passwordHash("hashed").emailVerified(true).twoFactorEnabled(true)
                .build();
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), anyString(), any()))
                .thenReturn(Optional.of(buildTrustedIp(user)));
        when(twoFactorService.initiateChallenge(user)).thenReturn("challenge-token");

        // When
        LoginResponse response = authService.login(request, "1.2.3.4", "Mozilla/5.0", "es-AR");

        // Then
        assertThat(response.requires2FA()).isTrue();
        verify(twoFactorService).initiateChallenge(user);
    }

    @Test
    void verify2FA_newIp_savesNewTrustedIp() {
        // Given
        User user = buildUser();
        when(twoFactorService.verifyChallenge("token", "123456")).thenReturn(user);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), eq("5.5.5.5"), any()))
                .thenReturn(Optional.empty());
        when(trustedIpRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        authService.verify2FA("token", "123456", "5.5.5.5", "Mozilla/5.0", null);

        // Then
        ArgumentCaptor<TrustedIp> captor = ArgumentCaptor.forClass(TrustedIp.class);
        verify(trustedIpRepository).save(captor.capture());
        assertThat(captor.getValue().getIpAddress()).isEqualTo("5.5.5.5");
        assertThat(captor.getValue().getExpiresAt()).isAfter(LocalDateTime.now().plusDays(6));
    }

    @Test
    void verify2FA_existingIp_renewsExpiry() {
        // Given
        User user = buildUser();
        TrustedIp existing = buildTrustedIp(user);
        when(twoFactorService.verifyChallenge("token", "123456")).thenReturn(user);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), eq("1.2.3.4"), any()))
                .thenReturn(Optional.of(existing));
        when(trustedIpRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        authService.verify2FA("token", "123456", "1.2.3.4", "Mozilla/5.0", null);

        // Then
        verify(trustedIpRepository).save(existing);
        assertThat(existing.getExpiresAt()).isAfter(LocalDateTime.now().plusDays(6));
    }

    // --- Login event tests ---

    @Test
    void login_fromTrustedIp_recordsLoginEvent() {
        // Given
        LoginRequest request = new LoginRequest("ash@test.com", "Test123!", false);
        User user = buildUser();
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), anyString(), any()))
                .thenReturn(Optional.of(buildTrustedIp(user)));
        when(trustedIpRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        authService.login(request, "1.2.3.4", "Chrome/120", "en-US");

        // Then
        verify(loginEventService).record(user, "1.2.3.4", LoginEventService.METHOD_PASSWORD, "Chrome/120", "en-US");
    }

    @Test
    void verify2FA_recordsLoginEvent() {
        // Given
        User user = buildUser();
        when(twoFactorService.verifyChallenge("token", "123456")).thenReturn(user);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), eq("5.5.5.5"), any()))
                .thenReturn(Optional.empty());
        when(trustedIpRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        authService.verify2FA("token", "123456", "5.5.5.5", "Firefox/120", "pt-BR");

        // Then
        verify(loginEventService).record(user, "5.5.5.5", LoginEventService.METHOD_PASSWORD, "Firefox/120", "pt-BR");
    }

    @Test
    void issueTokensAndTrustIp_recordsLoginEvent() {
        // Given
        User user = buildUser();
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), eq("3.3.3.3"), any()))
                .thenReturn(Optional.empty());
        when(trustedIpRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        // When
        authService.issueTokensAndTrustIp(user, "3.3.3.3", "Safari/17", "es-AR");

        // Then
        verify(loginEventService).record(user, "3.3.3.3", LoginEventService.METHOD_PASSWORD, "Safari/17", "es-AR");
    }

    private User buildUser() {
        return User.builder()
                .id(1L)
                .username("ash")
                .email("ash@test.com")
                .passwordHash("hashed")
                .emailVerified(true)
                .build();
    }

    private TrustedIp buildTrustedIp(User user) {
        return TrustedIp.builder()
                .id(1L)
                .user(user)
                .ipAddress("1.2.3.4")
                .expiresAt(LocalDateTime.now().plusDays(7))
                .build();
    }

    private String sha256(String input) {
        try {
            java.security.MessageDigest digest = java.security.MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : hash) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
