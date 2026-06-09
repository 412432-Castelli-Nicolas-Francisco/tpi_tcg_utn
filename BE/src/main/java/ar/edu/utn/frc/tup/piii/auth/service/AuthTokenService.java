package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.dto.AuthResponse;
import ar.edu.utn.frc.tup.piii.auth.entity.RefreshToken;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.RefreshTokenRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AuthTokenService {

    private static final long SHORT_SESSION_MS = 30 * 60 * 1000L;

    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtTokenProvider jwtTokenProvider;

    @Value("${codemon.jwt.refresh-expiry-ms}")
    private long refreshExpiryMs;

    public AuthResponse issueTokens(User user, boolean rememberMe) {
        String accessToken = jwtTokenProvider.generateAccessToken(user);
        String jti = jwtTokenProvider.extractJti(accessToken);
        String rawRefreshToken = jwtTokenProvider.generateRefreshToken();
        String tokenHash = hashToken(rawRefreshToken);

        long durationMs = rememberMe ? refreshExpiryMs : SHORT_SESSION_MS;
        LocalDateTime expiresAt = LocalDateTime.now().plusSeconds(durationMs / 1000);

        RefreshToken refreshToken = RefreshToken.builder()
                .user(user)
                .tokenHash(tokenHash)
                .expiresAt(expiresAt)
                .accessJti(jti)
                .build();
        refreshTokenRepository.save(refreshToken);

        return new AuthResponse(accessToken, rawRefreshToken,
                jwtTokenProvider.getExpiryMs() / 1000);
    }

    public String hashToken(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(token.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : hash) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }
}
