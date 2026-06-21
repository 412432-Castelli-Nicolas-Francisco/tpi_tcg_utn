package ar.edu.utn.frc.tup.piii.shared.ratelimit;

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
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RateLimitServiceTest {

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private RedisKeyBuilder keyBuilder;

    @Mock
    private ValueOperations<String, String> valueOperations;

    @InjectMocks
    private RateLimitService rateLimitService;

    private void setupMocks(String key, Long incrementResult) {
        when(keyBuilder.build("ratelimit", "login", "192.168.1.1")).thenReturn(key);
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.increment(key)).thenReturn(incrementResult);
    }

    @Test
    void isAllowed_returnsTrue_whenFirstRequest() {
        String key = "dev:ratelimit:login:192.168.1.1";
        setupMocks(key, 1L);

        boolean result = rateLimitService.isAllowed("login", "192.168.1.1", 5, 60);

        assertThat(result).isTrue();
        verify(redisTemplate).expire(key, Duration.ofSeconds(60));
    }

    @Test
    void isAllowed_returnsTrue_whenUnderLimit() {
        String key = "dev:ratelimit:login:192.168.1.1";
        setupMocks(key, 3L);

        boolean result = rateLimitService.isAllowed("login", "192.168.1.1", 5, 60);

        assertThat(result).isTrue();
        verify(redisTemplate, never()).expire(eq(key), any(Duration.class));
    }

    @Test
    void isAllowed_returnsTrue_whenAtLimit() {
        String key = "dev:ratelimit:login:192.168.1.1";
        setupMocks(key, 5L);

        boolean result = rateLimitService.isAllowed("login", "192.168.1.1", 5, 60);

        assertThat(result).isTrue();
    }

    @Test
    void isAllowed_returnsFalse_whenOverLimit() {
        String key = "dev:ratelimit:login:192.168.1.1";
        setupMocks(key, 6L);

        boolean result = rateLimitService.isAllowed("login", "192.168.1.1", 5, 60);

        assertThat(result).isFalse();
    }

    @Test
    void isAllowed_returnsTrue_whenIncrementReturnsNull() {
        String key = "dev:ratelimit:login:192.168.1.1";
        when(keyBuilder.build("ratelimit", "login", "192.168.1.1")).thenReturn(key);
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.increment(key)).thenReturn(null);

        boolean result = rateLimitService.isAllowed("login", "192.168.1.1", 5, 60);

        assertThat(result).isTrue();
    }

    @Test
    void isAllowed_setsExpiry_onlyOnFirstIncrement() {
        String key = "dev:ratelimit:login:192.168.1.1";
        setupMocks(key, 2L);

        rateLimitService.isAllowed("login", "192.168.1.1", 5, 60);

        // Expire should NOT be called when count != 1
        verify(redisTemplate, never()).expire(eq(key), any(Duration.class));
    }

    @Test
    void isAllowed_setsExpiry_withCorrectDuration() {
        String key = "dev:ratelimit:login:192.168.1.1";
        setupMocks(key, 1L);

        rateLimitService.isAllowed("login", "192.168.1.1", 10, 120);

        verify(redisTemplate).expire(key, Duration.ofSeconds(120));
    }

    @Test
    void isAllowed_returnsFalse_whenFarOverLimit() {
        String key = "dev:ratelimit:login:192.168.1.1";
        setupMocks(key, 100L);

        boolean result = rateLimitService.isAllowed("login", "192.168.1.1", 5, 60);

        assertThat(result).isFalse();
    }
}
