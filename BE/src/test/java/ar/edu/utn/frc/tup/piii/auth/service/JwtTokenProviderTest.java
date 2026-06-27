package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

import static org.assertj.core.api.Assertions.assertThat;

class JwtTokenProviderTest {

    private static final String SECRET = "this-is-a-very-long-secret-key-for-hmac-sha256-at-least-32-bytes!!";
    private static final long EXPIRY_MS = 3600000L; // 1 hour

    private JwtTokenProvider provider;
    private SecretKey secretKey;

    @BeforeEach
    void setUp() {
        provider = new JwtTokenProvider(SECRET, EXPIRY_MS);
        secretKey = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
    }

    // ── generateAccessToken ─────────────────────────────────────────────

    @Test
    void generateAccessToken_returnsNonNullToken() {
        User user = User.builder().id(42L).username("ash").email("ash@pokemon.com")
                .emailVerified(true).passwordHash("hashed").build();

        String token = provider.generateAccessToken(user);

        assertThat(token).isNotNull().isNotBlank();
    }

    @Test
    void generateAccessToken_containsUserIdAsSubject() {
        User user = User.builder().id(99L).username("misty").email("misty@pokemon.com")
                .emailVerified(true).passwordHash("hashed").build();

        String token = provider.generateAccessToken(user);

        assertThat(provider.extractUserId(token)).isEqualTo(99L);
    }

    @Test
    void generateAccessToken_containsJti() {
        User user = User.builder().id(1L).username("brock").email("brock@pokemon.com")
                .emailVerified(true).passwordHash("hashed").build();

        String token = provider.generateAccessToken(user);

        assertThat(provider.extractJti(token)).isNotNull().isNotBlank();
    }

    @Test
    void generateAccessToken_hasExpiration() {
        User user = User.builder().id(1L).username("oak").email("oak@pokemon.com")
                .emailVerified(true).passwordHash("hashed").build();

        String token = provider.generateAccessToken(user);
        Date expiration = provider.extractExpiration(token);

        assertThat(expiration).isNotNull();
        assertThat(expiration.getTime()).isGreaterThan(System.currentTimeMillis());
    }

    @Test
    void generateAccessToken_uniqueJtiPerCall() {
        User user = User.builder().id(1L).username("may").email("may@pokemon.com")
                .emailVerified(true).passwordHash("hashed").build();

        String token1 = provider.generateAccessToken(user);
        String token2 = provider.generateAccessToken(user);

        assertThat(provider.extractJti(token1)).isNotEqualTo(provider.extractJti(token2));
    }

    // ── generateRefreshToken ────────────────────────────────────────────

    @Test
    void generateRefreshToken_returnsNonNullUuid() {
        String refresh = provider.generateRefreshToken();

        assertThat(refresh).isNotNull().isNotBlank();
        assertThat(refresh).matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");
    }

    @Test
    void generateRefreshToken_uniquePerCall() {
        String r1 = provider.generateRefreshToken();
        String r2 = provider.generateRefreshToken();

        assertThat(r1).isNotEqualTo(r2);
    }

    // ── validateToken ───────────────────────────────────────────────────

    @Test
    void validateToken_returnsTrue_forValidToken() {
        User user = User.builder().id(1L).username("dawn").email("dawn@pokemon.com")
                .emailVerified(true).passwordHash("hashed").build();

        String token = provider.generateAccessToken(user);

        assertThat(provider.validateToken(token)).isTrue();
    }

    @Test
    void validateToken_returnsFalse_forTamperedToken() {
        User user = User.builder().id(1L).username("serena").email("serena@pokemon.com")
                .emailVerified(true).passwordHash("hashed").build();

        String token = provider.generateAccessToken(user);
        String tampered = token.substring(0, token.length() - 5) + "XXXXX";

        assertThat(provider.validateToken(tampered)).isFalse();
    }

    @Test
    void validateToken_returnsFalse_forGarbageString() {
        assertThat(provider.validateToken("not.a.jwt")).isFalse();
    }

    @Test
    void validateToken_returnsFalse_forNull() {
        assertThat(provider.validateToken(null)).isFalse();
    }

    @Test
    void validateToken_returnsFalse_forExpiredToken() {
        // Build a token that is already expired
        String expired = Jwts.builder()
                .subject("1")
                .id("jti-expired")
                .issuedAt(new Date(System.currentTimeMillis() - 7200000))
                .expiration(new Date(System.currentTimeMillis() - 3600000))
                .signWith(secretKey)
                .compact();

        assertThat(provider.validateToken(expired)).isFalse();
    }

    @Test
    void validateToken_returnsFalse_forTokenSignedWithDifferentKey() {
        SecretKey otherKey = Keys.hmacShaKeyFor(
                "another-very-long-secret-key-for-hmac-sha256-at-least-32-bytes!!"
                        .getBytes(StandardCharsets.UTF_8));
        String token = Jwts.builder()
                .subject("1")
                .id("jti-other")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 3600000))
                .signWith(otherKey)
                .compact();

        assertThat(provider.validateToken(token)).isFalse();
    }

    // ── extractUserId ───────────────────────────────────────────────────

    @Test
    void extractUserId_returnsCorrectId() {
        User user = User.builder().id(777L).username("gary").email("gary@pokemon.com")
                .emailVerified(true).passwordHash("hashed").build();

        String token = provider.generateAccessToken(user);

        assertThat(provider.extractUserId(token)).isEqualTo(777L);
    }

    // ── extractJti ──────────────────────────────────────────────────────

    @Test
    void extractJti_returnsNonNull() {
        User user = User.builder().id(1L).username("iris").email("iris@pokemon.com")
                .emailVerified(true).passwordHash("hashed").build();

        String token = provider.generateAccessToken(user);

        assertThat(provider.extractJti(token)).isNotNull();
    }

    // ── extractExpiration ───────────────────────────────────────────────

    @Test
    void extractExpiration_returnsDateInFuture() {
        User user = User.builder().id(1L).username("cilan").email("cilan@pokemon.com")
                .emailVerified(true).passwordHash("hashed").build();

        String token = provider.generateAccessToken(user);
        Date exp = provider.extractExpiration(token);

        assertThat(exp).isAfter(new Date());
    }

    // ── getExpiryMs ─────────────────────────────────────────────────────

    @Test
    void getExpiryMs_returnsConfiguredValue() {
        assertThat(provider.getExpiryMs()).isEqualTo(EXPIRY_MS);
    }
}
