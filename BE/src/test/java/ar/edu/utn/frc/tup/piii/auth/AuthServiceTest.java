package ar.edu.utn.frc.tup.piii.auth;

import ar.edu.utn.frc.tup.piii.auth.dto.AuthResponse;
import ar.edu.utn.frc.tup.piii.auth.dto.LoginRequest;
import ar.edu.utn.frc.tup.piii.auth.dto.LoginResponse;
import ar.edu.utn.frc.tup.piii.auth.dto.RegisterRequest;
import ar.edu.utn.frc.tup.piii.auth.entity.RefreshToken;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.RefreshTokenRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.auth.service.AuthService;
import ar.edu.utn.frc.tup.piii.auth.service.EmailVerificationService;
import ar.edu.utn.frc.tup.piii.auth.service.JwtTokenProvider;
import ar.edu.utn.frc.tup.piii.auth.service.TwoFactorService;
import ar.edu.utn.frc.tup.piii.decks.service.DeckService;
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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private JwtTokenProvider jwtTokenProvider;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private DeckService deckService;

    @Mock
    private EmailVerificationService emailVerificationService;

    @Mock
    private TwoFactorService twoFactorService;

    @InjectMocks
    private AuthService authService;

    private void injectRefreshExpiry() {
        ReflectionTestUtils.setField(authService, "refreshExpiryMs", 604800000L);
    }

    @Test
    void register_success_emailVerifiedTrue() {
        // Given
        injectRefreshExpiry();
        RegisterRequest request = new RegisterRequest("ash", "ash@test.com", "Test123!", "Test123!");
        when(userRepository.existsByEmail("ash@test.com")).thenReturn(false);
        when(userRepository.existsByUsername("ash")).thenReturn(false);
        when(passwordEncoder.encode("Test123!")).thenReturn("hashed");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            ReflectionTestUtils.setField(u, "id", 1L);
            return u;
        });
        when(jwtTokenProvider.generateAccessToken(any())).thenReturn("access.token");
        when(jwtTokenProvider.generateRefreshToken()).thenReturn("refresh-uuid");
        when(jwtTokenProvider.getExpiryMs()).thenReturn(900000L);
        when(refreshTokenRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // When
        AuthResponse response = authService.register(request);

        // Then
        assertNotNull(response);
        assertEquals("access.token", response.accessToken());
        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertTrue(userCaptor.getValue().isEmailVerified(), "emailVerified should be true in Sprint 1");
        verify(deckService).assignStarterDecksToUser(1L);
    }

    @Test
    void login_success_with_email() {
        // Given
        injectRefreshExpiry();
        LoginRequest request = new LoginRequest("ash@test.com", "Test123!", true);
        User user = buildUser();
        when(userRepository.findByEmail("ash@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(jwtTokenProvider.generateAccessToken(user)).thenReturn("access.token");
        when(jwtTokenProvider.generateRefreshToken()).thenReturn("refresh-uuid");
        when(jwtTokenProvider.getExpiryMs()).thenReturn(900000L);
        when(refreshTokenRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // When
        LoginResponse response = authService.login(request);

        // Then
        assertNotNull(response);
        assertEquals("access.token", response.accessToken());
        assertEquals(900L, response.expiresIn());
    }

    @Test
    void login_success_with_username() {
        // Given
        injectRefreshExpiry();
        LoginRequest request = new LoginRequest("ash", "Test123!", false);
        User user = buildUser();
        when(userRepository.findByUsername("ash")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Test123!", "hashed")).thenReturn(true);
        when(jwtTokenProvider.generateAccessToken(user)).thenReturn("access.token");
        when(jwtTokenProvider.generateRefreshToken()).thenReturn("refresh-uuid");
        when(jwtTokenProvider.getExpiryMs()).thenReturn(900000L);
        when(refreshTokenRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // When
        LoginResponse response = authService.login(request);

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
        assertThrows(BadCredentialsException.class, () -> authService.login(request));
    }

    @Test
    void register_duplicate_email_throws_illegalArgument() {
        // Given
        RegisterRequest request = new RegisterRequest("ash2", "ash@test.com", "Test123!", "Test123!");
        when(userRepository.existsByEmail("ash@test.com")).thenReturn(true);

        // When / Then
        assertThrows(IllegalArgumentException.class, () -> authService.register(request));
    }

    @Test
    void refresh_valid_token_returns_new_access_token() {
        // Given
        injectRefreshExpiry();
        User user = buildUser();
        RefreshToken stored = RefreshToken.builder()
                .user(user)
                .tokenHash(sha256("valid-uuid"))
                .expiresAt(LocalDateTime.now().plusDays(7))
                .build();
        when(refreshTokenRepository.findByTokenHash(anyString())).thenReturn(Optional.of(stored));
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
        when(refreshTokenRepository.findByTokenHash(anyString())).thenReturn(Optional.empty());

        // When / Then
        assertThrows(BadCredentialsException.class, () -> authService.refresh("unknown-token"));
    }

    @Test
    void refresh_revoked_token_throws_badCredentials() {
        // Given
        User user = buildUser();
        RefreshToken stored = RefreshToken.builder()
                .user(user)
                .tokenHash(sha256("revoked-uuid"))
                .expiresAt(LocalDateTime.now().plusDays(7))
                .revokedAt(LocalDateTime.now().minusHours(1))
                .build();
        when(refreshTokenRepository.findByTokenHash(anyString())).thenReturn(Optional.of(stored));

        // When / Then
        assertThrows(BadCredentialsException.class, () -> authService.refresh("revoked-uuid"));
    }

    @Test
    void register_deckCreationFails_propagatesException() {
        // Given
        injectRefreshExpiry();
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
        assertThatThrownBy(() -> authService.register(request))
            .isInstanceOf(IllegalStateException.class);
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
