package ar.edu.utn.frc.tup.piii.shared.ratelimit;

import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;

@Slf4j
@Service
@RequiredArgsConstructor
public class RateLimitService {

    private final StringRedisTemplate redisTemplate;
    private final RedisKeyBuilder keyBuilder;

    /**
     * Increments the request counter for the given endpoint+ip pair.
     *
     * @param endpoint short label (e.g. "login", "register", "payments")
     * @param ip       client IP address
     * @param limit    max requests allowed in the window
     * @param windowSeconds sliding window duration in seconds
     * @return true if the request is allowed, false if the limit is exceeded
     */
    public boolean isAllowed(String endpoint, String ip, int limit, int windowSeconds) {
        String key = keyBuilder.build("ratelimit", endpoint, ip);
        Long count = redisTemplate.opsForValue().increment(key);
        if (count == null) return true;
        if (count == 1) {
            redisTemplate.expire(key, Duration.ofSeconds(windowSeconds));
        }
        if (count > limit) {
            log.warn("Rate limit exceeded: endpoint={} ip={} count={}", endpoint, ip, count);
            return false;
        }
        return true;
    }
}
