package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.dto.AuthResponse;
import ar.edu.utn.frc.tup.piii.auth.dto.LoginRequest;
import ar.edu.utn.frc.tup.piii.auth.dto.LoginResponse;
import ar.edu.utn.frc.tup.piii.auth.dto.RegisterRequest;
import ar.edu.utn.frc.tup.piii.auth.entity.RefreshToken;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.RefreshTokenRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.TrustedIpRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.decks.service.DeckService;
import ar.edu.utn.frc.tup.piii.shared.exception.EmailNotVerifiedException;
import ar.edu.utn.frc.tup.piii.shared.exception.SessionDisplacedException;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Date;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceAdditionalTest {

    @Mock private UserRepository userRepository;
    @Mock private RefreshTokenRepository refreshTokenRepository;
    @Mock private TrustedIpRepository trustedIpRepository;
    @Mock private JwtTokenProvider jwtTokenProvider;
    @Mock private AuthTokenService authTokenService;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private DeckService deckService;
    @Mock private EmailVerificationService emailVerificationService;
    @Mock private TwoFactorService twoFactorService;
    @Mock private JwtBlacklistService jwtBlacklistService;
    @Mock private LoginEventService loginEventService;
    @Mock private CodemonMetrics metrics;

    @InjectMocks private AuthService authService;

    private static final AuthResponse FAKE_AUTH =
            new AuthResponse("access.token", "refresh-uuid", 900L);

    // -- login: social login account --

    @Test
    void login_socialLoginAccount_throwsBadCredentials() {
        User user = buildUser();
        user.setPasswordHash(null);
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> authService.login(
                new LoginRequest("ash@test.com", "pass", false), "1.2.3.4", "UA", "en"))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessageContaining("social login");
    }

    // -- login: email not verified --

    @Test
    void login_emailNotVerified_throwsEmailNotVerified() {
        User user = buildUser();
        user.setEmailVerified(false);
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);

        assertThatThrownBy(() -> authService.login(
                new LoginRequest("ash@test.com", "Test123!", false), "1.2.3.4", "UA", "en"))
                .isInstanceOf(EmailNotVerifiedException.class);
    }

    // -- logout: null access token --

    @Test
    void logout_nullAccessToken_doesNotBlacklist() {
        when(authTokenService.hashToken("refresh-uuid")).thenReturn("hash");
        when(refreshTokenRepository.findByTokenHash("hash")).thenReturn(Optional.empty());

        authService.logout("refresh-uuid", null);

        verify(jwtBlacklistService, never()).blacklist(anyString(), anyLong());
    }

    // -- logout: invalid access token --

    @Test
    void logout_invalidAccessToken_doesNotBlacklist() {
        when(authTokenService.hashToken("refresh-uuid")).thenReturn("hash");
        when(refreshTokenRepository.findByTokenHash("hash")).thenReturn(Optional.empty());
        when(jwtTokenProvider.validateToken("invalid.token")).thenReturn(false);

        authService.logout("refresh-uuid", "invalid.token");

        verify(jwtBlacklistService, never()).blacklist(anyString(), anyLong());
    }

    // -- logout: refresh token not found --

    @Test
    void logout_refreshTokenNotFound_noOp() {
        when(authTokenService.hashToken("unknown")).thenReturn("hash");
        when(refreshTokenRepository.findByTokenHash("hash")).thenReturn(Optional.empty());

        authService.logout("unknown", null);

        verify(refreshTokenRepository, never()).save(any());
    }

    // -- refresh: expired token --

    @Test
    void refresh_expiredToken_throwsBadCredentials() {
        RefreshToken expired = RefreshToken.builder()
                .user(buildUser())
                .tokenHash("hash")
                .expiresAt(LocalDateTime.now().minusDays(1))
                .build();

        when(authTokenService.hashToken("expired-uuid")).thenReturn("hash");
        when(refreshTokenRepository.findByTokenHash("hash")).thenReturn(Optional.of(expired));

        assertThatThrownBy(() -> authService.refresh("expired-uuid"))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessageContaining("expired");
    }

    // -- refresh: displaced token --

    @Test
    void refresh_displacedToken_throwsSessionDisplaced() {
        RefreshToken displaced = RefreshToken.builder()
                .user(buildUser())
                .tokenHash("hash")
                .expiresAt(LocalDateTime.now().plusDays(1))
                .revokedAt(LocalDateTime.now())
                .revocationReason(RefreshToken.REASON_DISPLACED)
                .build();

        when(authTokenService.hashToken("displaced-uuid")).thenReturn("hash");
        when(refreshTokenRepository.findByTokenHash("hash")).thenReturn(Optional.of(displaced));

        assertThatThrownBy(() -> authService.refresh("displaced-uuid"))
                .isInstanceOf(SessionDisplacedException.class);
    }

    // -- issueTokens(User) --

    @Test
    void issueTokens_delegatesToAuthTokenService() {
        User user = buildUser();
        when(authTokenService.issueTokens(user, true)).thenReturn(FAKE_AUTH);

        AuthResponse result = authService.issueTokens(user);

        assertThat(result.accessToken()).isEqualTo("access.token");
        verify(authTokenService).issueTokens(user, true);
    }

    // -- issueTokensAndTrustIp --

    @Test
    void issueTokensAndTrustIp_savesIpAndIssuesTokens() {
        User user = buildUser();
        when(trustedIpRepository.findByUserIdAndIpAddress(1L, "5.5.5.5"))
                .thenReturn(Optional.empty());
        when(authTokenService.issueTokens(user, true)).thenReturn(FAKE_AUTH);

        AuthResponse result = authService.issueTokensAndTrustIp(user, "5.5.5.5", "UA", "en");

        assertThat(result.accessToken()).isEqualTo("access.token");
        verify(trustedIpRepository).save(any());
        verify(loginEventService).record(eq(user), eq("5.5.5.5"), anyString(), eq("UA"), eq("en"));
    }

    // -- verify2FA --

    @Test
    void verify2FA_delegatesAndTrustsIp() {
        User user = buildUser();
        when(twoFactorService.verifyChallenge("token", "123456")).thenReturn(user);
        when(trustedIpRepository.findByUserIdAndIpAddress(1L, "6.6.6.6"))
                .thenReturn(Optional.empty());
        when(refreshTokenRepository.findActiveByUserId(eq(1L), any())).thenReturn(List.of());
        when(authTokenService.issueTokens(user, true)).thenReturn(FAKE_AUTH);

        AuthResponse result = authService.verify2FA("token", "123456", "6.6.6.6", "UA", "en");

        assertThat(result.accessToken()).isEqualTo("access.token");
        verify(trustedIpRepository).save(any());
    }

    // -- register: passwords no coinciden --

    @Test
    void register_passwordMismatch_throwsBadCredentials() {
        RegisterRequest request = new RegisterRequest("ash", "ash@test.com", "Test123!", "Different!");

        assertThatThrownBy(() -> authService.register(request, "1.2.3.4", "UA", "en"))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessageContaining("Passwords do not match");
    }

    // -- register: username ya tomado --

    @Test
    void register_duplicateUsername_throwsIllegalArgument() {
        RegisterRequest request = new RegisterRequest("ash", "ash@test.com", "Test123!", "Test123!");
        when(userRepository.existsByEmail("ash@test.com")).thenReturn(false);
        when(userRepository.existsByUsername("ash")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(request, "1.2.3.4", "UA", "en"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Username already taken");
    }

    // -- resolveUser: usuario no encontrado (email) --

    @Test
    void login_userNotFoundByEmail_throwsUsernameNotFound() {
        when(userRepository.findByEmail("ghost@test.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.login(
                new LoginRequest("ghost@test.com", "pass", false), "1.2.3.4", "UA", "en"))
                .isInstanceOf(UsernameNotFoundException.class);
    }

    // -- resolveUser: usuario no encontrado (username) --

    @Test
    void login_userNotFoundByUsername_throwsUsernameNotFound() {
        when(userRepository.findByUsername("ghost")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.login(
                new LoginRequest("ghost", "pass", false), "1.2.3.4", "UA", "en"))
                .isInstanceOf(UsernameNotFoundException.class);
    }

    // -- login con skipUntrustedIp2fa=true: IP nueva pero bypass activo --

    @Test
    void login_skipUntrustedIp2fa_newIp_returnsTokensDirectly() {
        // Con el flag activo (perfil e2e), la IP nueva no requiere 2FA
        ReflectionTestUtils.setField(authService, "skipUntrustedIp2fa", true);

        User user = buildUser(); // twoFactorEnabled = false
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        // IP no confiable
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), anyString(), any()))
                .thenReturn(Optional.empty());
        when(trustedIpRepository.findByUserIdAndIpAddress(eq(1L), anyString()))
                .thenReturn(Optional.empty());
        when(refreshTokenRepository.findActiveByUserId(eq(1L), any())).thenReturn(List.of());
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        LoginResponse response = authService.login(
                new LoginRequest("ash@test.com", "Test123!", false), "9.9.9.9", "UA", "en");

        // No debe emitir challenge, debe ir directo a tokens
        assertThat(response.requires2FA()).isFalse();
        assertThat(response.accessToken()).isEqualTo("access.token");
        verify(twoFactorService, never()).initiateChallenge(any());
    }

    // -- logout: refresh token encontrado + access token válido → revoca Y blacklistea --

    @Test
    void logout_foundRefreshAndValidAccessToken_revokesAndBlacklists() {
        User user = buildUser();
        RefreshToken token = RefreshToken.builder()
                .user(user)
                .tokenHash("refresh-hash")
                .expiresAt(LocalDateTime.now().plusDays(7))
                .build();

        when(authTokenService.hashToken("refresh-raw")).thenReturn("refresh-hash");
        when(refreshTokenRepository.findByTokenHash("refresh-hash")).thenReturn(Optional.of(token));
        when(jwtTokenProvider.validateToken("valid.access.token")).thenReturn(true);
        when(jwtTokenProvider.extractJti("valid.access.token")).thenReturn("jti-123");
        when(jwtTokenProvider.extractExpiration("valid.access.token"))
                .thenReturn(new Date(System.currentTimeMillis() + 60_000));

        authService.logout("refresh-raw", "valid.access.token");

        verify(refreshTokenRepository).save(token);
        assertThat(token.getRevokedAt()).isNotNull();
        verify(jwtBlacklistService).blacklist(eq("jti-123"), anyLong());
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
}
