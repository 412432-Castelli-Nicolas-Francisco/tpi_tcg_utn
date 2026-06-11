package ar.edu.utn.frc.tup.piii.friends.service;

import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PresenceServiceImplTest {

    @Mock private StringRedisTemplate redisTemplate;
    @Mock private RedisKeyBuilder redisKeyBuilder;
    @Mock private ValueOperations<String, String> valueOps;

    @InjectMocks private PresenceServiceImpl presenceService;

    @BeforeEach
    void setUp() {
        when(redisKeyBuilder.build("presence", "1")).thenReturn("dev:presence:1");
    }

    @Test
    void setOnline_storesOnlineValueWithTtl() {
        // Given
        when(redisTemplate.opsForValue()).thenReturn(valueOps);

        // When
        presenceService.setOnline(1L);

        // Then
        verify(valueOps).set("dev:presence:1", "ONLINE", Duration.ofSeconds(90));
    }

    @Test
    void setOffline_deletesKey() {
        // When
        presenceService.setOffline(1L);

        // Then
        verify(redisTemplate).delete("dev:presence:1");
    }

    @Test
    void renewPresence_resetsOnlineWithTtl() {
        // Given
        when(redisTemplate.opsForValue()).thenReturn(valueOps);

        // When
        presenceService.renewPresence(1L);

        // Then
        verify(valueOps).set("dev:presence:1", "ONLINE", Duration.ofSeconds(90));
    }

    @Test
    void getPresence_returnsValueWhenKeyExists() {
        // Given
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.get("dev:presence:1")).thenReturn("ONLINE");

        // When
        String result = presenceService.getPresence(1L);

        // Then
        assertThat(result).isEqualTo("ONLINE");
    }

    @Test
    void getPresence_returnsOfflineWhenKeyAbsent() {
        // Given
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.get("dev:presence:1")).thenReturn(null);

        // When
        String result = presenceService.getPresence(1L);

        // Then
        assertThat(result).isEqualTo("OFFLINE");
    }
}
