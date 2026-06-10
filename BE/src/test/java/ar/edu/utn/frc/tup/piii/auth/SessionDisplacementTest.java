package ar.edu.utn.frc.tup.piii.auth;

import ar.edu.utn.frc.tup.piii.auth.dto.AuthResponse;
import ar.edu.utn.frc.tup.piii.auth.dto.LoginRequest;
import ar.edu.utn.frc.tup.piii.auth.dto.LoginResponse;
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
import ar.edu.utn.frc.tup.piii.auth.service.TwoFactorService;
import ar.edu.utn.frc.tup.piii.decks.service.DeckService;
import ar.edu.utn.frc.tup.piii.shared.exception.SessionDisplacedException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Collections;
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
class SessionDisplacementTest {

    @Mock private UserRepository userRepository;
    @Mock private RefreshTokenRepository refreshTokenRepository;
    @Mock private JwtTokenProvider jwtTokenProvider;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private DeckService deckService;
    @Mock private EmailVerificationService emailVerificationService;
    @Mock private TwoFactorService twoFactorService;
    @Mock private TrustedIpRepository trustedIpRepository;
    @Mock private AuthTokenService authTokenService;
    @Mock private JwtBlacklistService jwtBlacklistService;
    @Mock private ar.edu.utn.frc.tup.piii.auth.service.LoginEventService loginEventService;

    @InjectMocks
    private AuthService authService;

    private static final AuthResponse FAKE_AUTH = new AuthResponse("access.token", "refresh-uuid", 900L);

    @Test
    void login_trustedIp_displacesActiveSessions() {
        User user = buildUser();
        RefreshToken activeToken = buildActiveToken(user, "jti-old");
        LoginRequest request = new LoginRequest("ash@test.com", "Test123!", false);

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), anyString(), any()))
                .thenReturn(Optional.of(buildTrustedIp(user)));
        when(refreshTokenRepository.findActiveByUserId(eq(1L), any()))
                .thenReturn(List.of(activeToken));
        when(jwtTokenProvider.getExpiryMs()).thenReturn(900000L);
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        authService.login(request, "1.2.3.4", "Mozilla/5.0", null);

        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(captor.capture());
        assertThat(captor.getValue().getRevokedAt()).isNotNull();
        assertThat(captor.getValue().getRevocationReason()).isEqualTo(RefreshToken.REASON_DISPLACED);
        verify(jwtBlacklistService).blacklist(eq("jti-old"), eq(900000L), eq("DISPLACED"));
    }

    @Test
    void login_noActiveSessions_noBlacklistCalls() {
        User user = buildUser();
        LoginRequest request = new LoginRequest("ash@test.com", "Test123!", false);

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), anyString(), any()))
                .thenReturn(Optional.of(buildTrustedIp(user)));
        when(refreshTokenRepository.findActiveByUserId(eq(1L), any()))
                .thenReturn(Collections.emptyList());
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        authService.login(request, "1.2.3.4", "Mozilla/5.0", null);

        verify(jwtBlacklistService, never()).blacklist(anyString(), anyLong());
        verify(refreshTokenRepository, never()).save(any(RefreshToken.class));
    }

    @Test
    void verify2FA_displacesActiveSessions() {
        User user = buildUser();
        RefreshToken activeToken = buildActiveToken(user, "jti-2fa");

        when(twoFactorService.verifyChallenge("token", "123456")).thenReturn(user);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), eq("5.5.5.5"), any()))
                .thenReturn(Optional.empty());
        when(trustedIpRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(refreshTokenRepository.findActiveByUserId(eq(1L), any()))
                .thenReturn(List.of(activeToken));
        when(jwtTokenProvider.getExpiryMs()).thenReturn(900000L);
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        authService.verify2FA("token", "123456", "5.5.5.5", "Mozilla/5.0", null);

        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(captor.capture());
        assertThat(captor.getValue().getRevocationReason()).isEqualTo(RefreshToken.REASON_DISPLACED);
        verify(jwtBlacklistService).blacklist(eq("jti-2fa"), eq(900000L), eq("DISPLACED"));
    }

    @Test
    void refresh_displacedToken_throwsSessionDisplacedException() {
        User user = buildUser();
        String hash = "hashed-token";
        RefreshToken displaced = RefreshToken.builder()
                .user(user)
                .tokenHash(hash)
                .expiresAt(LocalDateTime.now().plusDays(7))
                .revokedAt(LocalDateTime.now().minusMinutes(1))
                .revocationReason(RefreshToken.REASON_DISPLACED)
                .build();

        when(authTokenService.hashToken("displaced-uuid")).thenReturn(hash);
        when(refreshTokenRepository.findByTokenHash(hash)).thenReturn(Optional.of(displaced));

        assertThatThrownBy(() -> authService.refresh("displaced-uuid"))
                .isInstanceOf(SessionDisplacedException.class)
                .hasMessageContaining("otro dispositivo");
    }

    @Test
    void refresh_normallyRevokedToken_throwsBadCredentials() {
        User user = buildUser();
        String hash = "hashed-normal";
        RefreshToken revoked = RefreshToken.builder()
                .user(user)
                .tokenHash(hash)
                .expiresAt(LocalDateTime.now().plusDays(7))
                .revokedAt(LocalDateTime.now().minusMinutes(1))
                .build();

        when(authTokenService.hashToken("normal-uuid")).thenReturn(hash);
        when(refreshTokenRepository.findByTokenHash(hash)).thenReturn(Optional.of(revoked));

        assertThatThrownBy(() -> authService.refresh("normal-uuid"))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void displaceExistingSessions_tokenWithNullJti_noBlacklistCall() {
        User user = buildUser();
        RefreshToken tokenWithoutJti = RefreshToken.builder()
                .user(user)
                .tokenHash("hash")
                .expiresAt(LocalDateTime.now().plusDays(7))
                .accessJti(null)
                .build();
        LoginRequest request = new LoginRequest("ash@test.com", "Test123!", false);

        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(trustedIpRepository.findActiveByUserIdAndIpAddress(eq(1L), anyString(), any()))
                .thenReturn(Optional.of(buildTrustedIp(user)));
        when(refreshTokenRepository.findActiveByUserId(eq(1L), any()))
                .thenReturn(List.of(tokenWithoutJti));
        when(authTokenService.issueTokens(any(), anyBoolean())).thenReturn(FAKE_AUTH);

        authService.login(request, "1.2.3.4", "Mozilla/5.0", null);

        verify(jwtBlacklistService, never()).blacklist(anyString(), anyLong());
        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(captor.capture());
        assertThat(captor.getValue().getRevocationReason()).isEqualTo(RefreshToken.REASON_DISPLACED);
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

    private RefreshToken buildActiveToken(User user, String jti) {
        return RefreshToken.builder()
                .user(user)
                .tokenHash("hash-" + jti)
                .expiresAt(LocalDateTime.now().plusDays(7))
                .accessJti(jti)
                .build();
    }
}
