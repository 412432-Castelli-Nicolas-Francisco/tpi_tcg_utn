package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtBlacklistServiceTest {

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private RedisKeyBuilder keyBuilder;

    @Mock
    private ValueOperations<String, String> valueOperations;

    @InjectMocks
    private JwtBlacklistService jwtBlacklistService;

    // --- blacklist(jti, remainingMs, reason) ---

    @Test
    void blacklist_positiveRemaining_setsKeyWithTTL() {
        // Given
        when(keyBuilder.build("blacklist", "jwt", "jti-1")).thenReturn("dev:blacklist:jwt:jti-1");
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);

        // When
        jwtBlacklistService.blacklist("jti-1", 60000L, "LOGOUT");

        // Then
        verify(valueOperations).set("dev:blacklist:jwt:jti-1", "LOGOUT", Duration.ofMillis(60000L));
    }

    @Test
    void blacklist_zeroRemaining_doesNothing() {
        // When
        jwtBlacklistService.blacklist("jti-1", 0L, "LOGOUT");

        // Then
        verify(redisTemplate, never()).opsForValue();
    }

    @Test
    void blacklist_negativeRemaining_doesNothing() {
        // When
        jwtBlacklistService.blacklist("jti-1", -100L, "LOGOUT");

        // Then
        verify(redisTemplate, never()).opsForValue();
    }

    // --- blacklist(jti, remainingMs) - default reason ---

    @Test
    void blacklist_twoArgs_usesRevokedAsDefaultReason() {
        // Given
        when(keyBuilder.build("blacklist", "jwt", "jti-2")).thenReturn("dev:blacklist:jwt:jti-2");
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);

        // When
        jwtBlacklistService.blacklist("jti-2", 30000L);

        // Then
        verify(valueOperations).set("dev:blacklist:jwt:jti-2", "REVOKED", Duration.ofMillis(30000L));
    }

    // --- isBlacklisted ---

    @Test
    void isBlacklisted_keyExists_returnsTrue() {
        // Given
        when(keyBuilder.build("blacklist", "jwt", "jti-3")).thenReturn("dev:blacklist:jwt:jti-3");
        when(redisTemplate.hasKey("dev:blacklist:jwt:jti-3")).thenReturn(true);

        // When
        boolean result = jwtBlacklistService.isBlacklisted("jti-3");

        // Then
        assertThat(result).isTrue();
    }

    @Test
    void isBlacklisted_keyDoesNotExist_returnsFalse() {
        // Given
        when(keyBuilder.build("blacklist", "jwt", "jti-4")).thenReturn("dev:blacklist:jwt:jti-4");
        when(redisTemplate.hasKey("dev:blacklist:jwt:jti-4")).thenReturn(false);

        // When
        boolean result = jwtBlacklistService.isBlacklisted("jti-4");

        // Then
        assertThat(result).isFalse();
    }

    @Test
    void isBlacklisted_hasKeyReturnsNull_returnsFalse() {
        // Given
        when(keyBuilder.build("blacklist", "jwt", "jti-5")).thenReturn("dev:blacklist:jwt:jti-5");
        when(redisTemplate.hasKey("dev:blacklist:jwt:jti-5")).thenReturn(null);

        // When
        boolean result = jwtBlacklistService.isBlacklisted("jti-5");

        // Then
        assertThat(result).isFalse();
    }

    // --- getBlacklistReason ---

    @Test
    void getBlacklistReason_keyExists_returnsReason() {
        // Given
        when(keyBuilder.build("blacklist", "jwt", "jti-6")).thenReturn("dev:blacklist:jwt:jti-6");
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get("dev:blacklist:jwt:jti-6")).thenReturn("LOGOUT");

        // When
        String reason = jwtBlacklistService.getBlacklistReason("jti-6");

        // Then
        assertThat(reason).isEqualTo("LOGOUT");
    }

    @Test
    void getBlacklistReason_keyDoesNotExist_returnsNull() {
        // Given
        when(keyBuilder.build("blacklist", "jwt", "jti-7")).thenReturn("dev:blacklist:jwt:jti-7");
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get("dev:blacklist:jwt:jti-7")).thenReturn(null);

        // When
        String reason = jwtBlacklistService.getBlacklistReason("jti-7");

        // Then
        assertThat(reason).isNull();
    }
}
