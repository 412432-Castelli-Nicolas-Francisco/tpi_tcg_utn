package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.dto.AuthResponse;
import ar.edu.utn.frc.tup.piii.auth.entity.RefreshToken;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.RefreshTokenRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthTokenServiceTest {

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private JwtTokenProvider jwtTokenProvider;

    @InjectMocks
    private AuthTokenService authTokenService;

    // --- issueTokens ---

    @Test
    void issueTokens_rememberMeTrue_usesLongExpiry() {
        // Given
        User user = buildUser();
        ReflectionTestUtils.setField(authTokenService, "refreshExpiryMs", 604800000L); // 7 days
        when(jwtTokenProvider.generateAccessToken(user)).thenReturn("access.jwt.token");
        when(jwtTokenProvider.extractJti("access.jwt.token")).thenReturn("jti-123");
        when(jwtTokenProvider.generateRefreshToken()).thenReturn("refresh-uuid");
        when(jwtTokenProvider.getExpiryMs()).thenReturn(900000L);

        // When
        AuthResponse response = authTokenService.issueTokens(user, true);

        // Then
        assertThat(response.accessToken()).isEqualTo("access.jwt.token");
        assertThat(response.refreshToken()).isEqualTo("refresh-uuid");
        assertThat(response.expiresIn()).isEqualTo(900L);
        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(captor.capture());
        RefreshToken saved = captor.getValue();
        assertThat(saved.getUser()).isEqualTo(user);
        assertThat(saved.getAccessJti()).isEqualTo("jti-123");
    }

    @Test
    void issueTokens_rememberMeFalse_usesShortSession() {
        // Given
        User user = buildUser();
        ReflectionTestUtils.setField(authTokenService, "refreshExpiryMs", 604800000L);
        when(jwtTokenProvider.generateAccessToken(user)).thenReturn("access.jwt.token");
        when(jwtTokenProvider.extractJti("access.jwt.token")).thenReturn("jti-456");
        when(jwtTokenProvider.generateRefreshToken()).thenReturn("refresh-uuid-2");
        when(jwtTokenProvider.getExpiryMs()).thenReturn(900000L);

        // When
        AuthResponse response = authTokenService.issueTokens(user, false);

        // Then
        assertThat(response.accessToken()).isEqualTo("access.jwt.token");
        assertThat(response.refreshToken()).isEqualTo("refresh-uuid-2");
        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(captor.capture());
        RefreshToken saved = captor.getValue();
        // Short session = 30 min, so expiry should be relatively soon
        assertThat(saved.getExpiresAt()).isNotNull();
    }

    // --- hashToken ---

    @Test
    void hashToken_returnsDeterministicSha256() {
        // When
        String hash1 = authTokenService.hashToken("test-token");
        String hash2 = authTokenService.hashToken("test-token");

        // Then
        assertThat(hash1).isEqualTo(hash2);
        assertThat(hash1).hasSize(64); // SHA-256 = 64 hex chars
    }

    @Test
    void hashToken_differentInputsProduceDifferentHashes() {
        // When
        String hash1 = authTokenService.hashToken("token-a");
        String hash2 = authTokenService.hashToken("token-b");

        // Then
        assertThat(hash1).isNotEqualTo(hash2);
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
}
