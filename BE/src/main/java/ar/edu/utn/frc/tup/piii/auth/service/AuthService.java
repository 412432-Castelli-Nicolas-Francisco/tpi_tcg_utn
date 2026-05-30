package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.dto.AuthResponse;
import ar.edu.utn.frc.tup.piii.auth.dto.LoginRequest;
import ar.edu.utn.frc.tup.piii.auth.dto.LoginResponse;
import ar.edu.utn.frc.tup.piii.auth.dto.RegisterRequest;
import ar.edu.utn.frc.tup.piii.auth.entity.RefreshToken;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.RefreshTokenRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.decks.service.DeckService;
import ar.edu.utn.frc.tup.piii.shared.exception.EmailNotVerifiedException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtTokenProvider jwtTokenProvider;
    private final PasswordEncoder passwordEncoder;
    private final DeckService deckService;
    private final EmailVerificationService emailVerificationService;
    private final TwoFactorService twoFactorService;

    @Value("${codemon.jwt.refresh-expiry-ms}")
    private long refreshExpiryMs;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (!request.password().equals(request.confirmPassword())) {
            throw new BadCredentialsException("Passwords do not match");
        }
        if (userRepository.existsByEmail(request.email())) {
            throw new IllegalArgumentException("Email already registered");
        }
        if (userRepository.existsByUsername(request.username())) {
            throw new IllegalArgumentException("Username already taken");
        }

        User user = User.builder()
                .username(request.username())
                .email(request.email())
                .passwordHash(passwordEncoder.encode(request.password()))
                .emailVerified(false)
                .build();
        userRepository.save(user);
        log.info("Registered new user: {}", user.getUsername());
        emailVerificationService.initiateVerification(user);
        deckService.assignStarterDecksToUser(user.getId());

        return buildAuthResponse(user, true);
    }

    @Transactional
    public LoginResponse login(LoginRequest request) {
        User user = resolveUser(request.usernameOrEmail());

        if (user.getPasswordHash() == null) {
            throw new BadCredentialsException("This account uses social login. Please sign in with Google or GitHub.");
        }
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid credentials");
        }
        if (!user.isEmailVerified()) {
            throw new EmailNotVerifiedException("Email not verified");
        }

        if (user.isTwoFactorEnabled()) {
            String verificationToken = twoFactorService.initiateChallenge(user);
            log.info("2FA challenge issued for user: {}", user.getUsername());
            return LoginResponse.challenge(verificationToken);
        }

        log.info("User logged in: {}", user.getUsername());
        return LoginResponse.tokens(buildAuthResponse(user, request.rememberMe()));
    }

    @Transactional
    public AuthResponse refresh(String rawRefreshToken) {
        String tokenHash = hashToken(rawRefreshToken);
        RefreshToken stored = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new BadCredentialsException("Refresh token not found"));

        if (stored.isRevoked()) {
            throw new BadCredentialsException("Refresh token has been revoked");
        }
        if (stored.isExpired()) {
            throw new BadCredentialsException("Refresh token has expired");
        }

        String newAccessToken = jwtTokenProvider.generateAccessToken(stored.getUser());
        return new AuthResponse(newAccessToken, rawRefreshToken,
                jwtTokenProvider.getExpiryMs() / 1000);
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        String tokenHash = hashToken(rawRefreshToken);
        refreshTokenRepository.findByTokenHash(tokenHash).ifPresent(token -> {
            token.setRevokedAt(LocalDateTime.now());
            refreshTokenRepository.save(token);
            log.info("Revoked refresh token for user id: {}", token.getUser().getId());
        });
    }

    private User resolveUser(String usernameOrEmail) {
        if (usernameOrEmail.contains("@")) {
            return userRepository.findByEmail(usernameOrEmail)
                    .orElseThrow(() -> new UsernameNotFoundException("User not found: " + usernameOrEmail));
        }
        return userRepository.findByUsername(usernameOrEmail)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + usernameOrEmail));
    }

    private static final long SHORT_SESSION_MS = 30 * 60 * 1000L;

    private AuthResponse buildAuthResponse(User user, boolean rememberMe) {
        String accessToken = jwtTokenProvider.generateAccessToken(user);
        String rawRefreshToken = jwtTokenProvider.generateRefreshToken();
        String tokenHash = hashToken(rawRefreshToken);

        long durationMs = rememberMe ? refreshExpiryMs : SHORT_SESSION_MS;
        LocalDateTime expiresAt = LocalDateTime.now().plusSeconds(durationMs / 1000);

        RefreshToken refreshToken = RefreshToken.builder()
                .user(user)
                .tokenHash(tokenHash)
                .expiresAt(expiresAt)
                .build();
        refreshTokenRepository.save(refreshToken);

        return new AuthResponse(accessToken, rawRefreshToken,
                jwtTokenProvider.getExpiryMs() / 1000);
    }

    @Transactional
    public AuthResponse issueTokens(User user) {
        return buildAuthResponse(user, true);
    }

    private String hashToken(String token) {
        // SHA-256 via MessageDigest to avoid storing raw tokens
        try {
            java.security.MessageDigest digest = java.security.MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : hash) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }
}
