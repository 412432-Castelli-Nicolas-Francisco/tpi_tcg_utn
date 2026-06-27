package ar.edu.utn.frc.tup.piii.shared.presence;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Duration;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PresenceServiceTest {

    @Mock
    private StringRedisTemplate redis;

    @Mock
    private ValueOperations<String, String> valueOps;

    @Mock
    private Cursor<String> cursor;

    private PresenceService service;

    @BeforeEach
    void setUp() {
        service = new PresenceService(redis);
        ReflectionTestUtils.setField(service, "env", "test");
    }

    // ── markOnline ──────────────────────────────────────────────────────

    @Test
    void markOnline_setsPresenceKeyWithTtl() {
        when(redis.opsForValue()).thenReturn(valueOps);

        service.markOnline(42L);

        verify(valueOps).set(
                eq("test:presence:42"),
                eq("1"),
                eq(Duration.ofSeconds(PresenceConstants.PRESENCE_TTL_SECONDS))
        );
    }

    @Test
    void markOnline_doesNothing_whenUserIdIsNull() {
        service.markOnline(null);

        verify(redis, never()).opsForValue();
    }

    // ── markOffline ─────────────────────────────────────────────────────

    @Test
    void markOffline_deletesPresenceKey() {
        service.markOffline(42L);

        verify(redis).delete("test:presence:42");
    }

    @Test
    void markOffline_doesNothing_whenUserIdIsNull() {
        service.markOffline(null);

        verify(redis, never()).delete(any(String.class));
    }

    // ── isOnline ────────────────────────────────────────────────────────

    @Test
    void isOnline_returnsTrue_whenKeyExists() {
        when(redis.hasKey("test:presence:42")).thenReturn(Boolean.TRUE);

        assertThat(service.isOnline(42L)).isTrue();
    }

    @Test
    void isOnline_returnsFalse_whenKeyDoesNotExist() {
        when(redis.hasKey("test:presence:42")).thenReturn(Boolean.FALSE);

        assertThat(service.isOnline(42L)).isFalse();
    }

    @Test
    void isOnline_returnsFalse_whenUserIdIsNull() {
        assertThat(service.isOnline(null)).isFalse();
    }

    // ── recordHeartbeat ─────────────────────────────────────────────────

    @Test
    void recordHeartbeat_setsValidState() {
        when(redis.opsForValue()).thenReturn(valueOps);

        service.recordHeartbeat(10L, PresenceConstants.STATE_ACTIVE);

        verify(valueOps).set(
                eq("test:hbstate:10"),
                eq(PresenceConstants.STATE_ACTIVE),
                eq(Duration.ofSeconds(PresenceConstants.PRESENCE_TTL_SECONDS))
        );
    }

    @Test
    void recordHeartbeat_setsAwayState() {
        when(redis.opsForValue()).thenReturn(valueOps);

        service.recordHeartbeat(10L, PresenceConstants.STATE_AWAY);

        verify(valueOps).set(
                eq("test:hbstate:10"),
                eq(PresenceConstants.STATE_AWAY),
                eq(Duration.ofSeconds(PresenceConstants.PRESENCE_TTL_SECONDS))
        );
    }

    @Test
    void recordHeartbeat_setsInGameState() {
        when(redis.opsForValue()).thenReturn(valueOps);

        service.recordHeartbeat(10L, PresenceConstants.STATE_IN_GAME);

        verify(valueOps).set(
                eq("test:hbstate:10"),
                eq(PresenceConstants.STATE_IN_GAME),
                eq(Duration.ofSeconds(PresenceConstants.PRESENCE_TTL_SECONDS))
        );
    }

    @Test
    void recordHeartbeat_defaultsToActive_whenInvalidState() {
        when(redis.opsForValue()).thenReturn(valueOps);

        service.recordHeartbeat(10L, "invalid_state");

        verify(valueOps).set(
                eq("test:hbstate:10"),
                eq(PresenceConstants.STATE_ACTIVE),
                eq(Duration.ofSeconds(PresenceConstants.PRESENCE_TTL_SECONDS))
        );
    }

    @Test
    void recordHeartbeat_defaultsToActive_whenStateIsNull() {
        when(redis.opsForValue()).thenReturn(valueOps);

        service.recordHeartbeat(10L, null);

        verify(valueOps).set(
                eq("test:hbstate:10"),
                eq(PresenceConstants.STATE_ACTIVE),
                eq(Duration.ofSeconds(PresenceConstants.PRESENCE_TTL_SECONDS))
        );
    }

    @Test
    void recordHeartbeat_doesNothing_whenUserIdIsNull() {
        service.recordHeartbeat(null, PresenceConstants.STATE_ACTIVE);

        verify(redis, never()).opsForValue();
    }

    // ── isOnline: Redis devuelve null (distinto de false) ────────────────

    @Test
    void isOnline_returnsFalse_whenRedisHasKeyReturnsNull() {
        when(redis.hasKey("test:presence:42")).thenReturn(null);

        // Boolean.TRUE.equals(null) == false
        assertThat(service.isOnline(42L)).isFalse();
    }

    // ── getHeartbeatState ───────────────────────────────────────────────

    @Test
    void getHeartbeatState_nullUserId_returnsActive() {
        String state = service.getHeartbeatState(null);

        assertThat(state).isEqualTo("active");
        verify(redis, never()).opsForValue();
    }

    @Test
    void getHeartbeatState_stateFoundInRedis_returnsStoredValue() {
        when(redis.opsForValue()).thenReturn(valueOps);
        when(valueOps.get("test:hbstate:7")).thenReturn("away");

        assertThat(service.getHeartbeatState(7L)).isEqualTo("away");
    }

    @Test
    void getHeartbeatState_keyNotInRedis_returnsActive() {
        when(redis.opsForValue()).thenReturn(valueOps);
        when(valueOps.get("test:hbstate:7")).thenReturn(null);

        assertThat(service.getHeartbeatState(7L)).isEqualTo("active");
    }

    // ── countHeartbeatState ─────────────────────────────────────────────

    @Test
    void countHeartbeatState_countsMatchingValues() {
        List<String> keys = List.of("test:hbstate:1", "test:hbstate:2", "test:hbstate:3");

        when(redis.scan(any(ScanOptions.class))).thenReturn(cursor);
        when(cursor.hasNext()).thenReturn(true, true, true, false);
        when(cursor.next()).thenReturn(keys.get(0), keys.get(1), keys.get(2));

        when(redis.opsForValue()).thenReturn(valueOps);
        when(valueOps.multiGet(keys)).thenReturn(List.of("active", "away", "active"));

        long count = service.countHeartbeatState("active");

        assertThat(count).isEqualTo(2);
    }

    @Test
    void countHeartbeatState_returnsZero_whenNoKeysExist() {
        when(redis.scan(any(ScanOptions.class))).thenReturn(cursor);
        when(cursor.hasNext()).thenReturn(false);

        long count = service.countHeartbeatState("active");

        assertThat(count).isZero();
    }

    @Test
    void countHeartbeatState_returnsZero_whenMultiGetReturnsNull() {
        when(redis.scan(any(ScanOptions.class))).thenReturn(cursor);
        when(cursor.hasNext()).thenReturn(true, false);
        when(cursor.next()).thenReturn("test:hbstate:1");

        when(redis.opsForValue()).thenReturn(valueOps);
        when(valueOps.multiGet(List.of("test:hbstate:1"))).thenReturn(null);

        long count = service.countHeartbeatState("active");

        assertThat(count).isZero();
    }

    @Test
    void countHeartbeatState_returnsZero_whenNoValuesMatch() {
        when(redis.scan(any(ScanOptions.class))).thenReturn(cursor);
        when(cursor.hasNext()).thenReturn(true, false);
        when(cursor.next()).thenReturn("test:hbstate:1");

        when(redis.opsForValue()).thenReturn(valueOps);
        when(valueOps.multiGet(List.of("test:hbstate:1"))).thenReturn(List.of("away"));

        long count = service.countHeartbeatState("active");

        assertThat(count).isZero();
    }
}
