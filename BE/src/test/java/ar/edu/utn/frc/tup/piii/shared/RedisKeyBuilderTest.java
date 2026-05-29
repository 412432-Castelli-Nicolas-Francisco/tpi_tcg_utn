package ar.edu.utn.frc.tup.piii.shared;

import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

class RedisKeyBuilderTest {

    private RedisKeyBuilder builder;

    @BeforeEach
    void setUp() {
        builder = new RedisKeyBuilder();
        ReflectionTestUtils.setField(builder, "env", "dev");
    }

    @Test
    void build_twoSegments() {
        assertThat(builder.build("matchmaking", "queue")).isEqualTo("dev:matchmaking:queue");
    }

    @Test
    void build_threeSegments() {
        assertThat(builder.build("matchmaking", "timestamp", "42"))
                .isEqualTo("dev:matchmaking:timestamp:42");
    }

    @Test
    void build_singleSegment() {
        assertThat(builder.build("presence")).isEqualTo("dev:presence");
    }

    @Test
    void build_lockKey() {
        assertThat(builder.build("lock", "matchmaking", "tick"))
                .isEqualTo("dev:lock:matchmaking:tick");
    }
}
