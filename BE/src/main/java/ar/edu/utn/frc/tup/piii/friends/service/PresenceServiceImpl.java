package ar.edu.utn.frc.tup.piii.friends.service;

import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;

@Service
@RequiredArgsConstructor
@Slf4j
public class PresenceServiceImpl implements PresenceService {

    private static final String ONLINE = "ONLINE";
    private static final long TTL_SECONDS = 90L;

    private final StringRedisTemplate redisTemplate;
    private final RedisKeyBuilder redisKeyBuilder;

    @Override
    public void setOnline(Long userId) {
        String key = key(userId);
        redisTemplate.opsForValue().set(key, ONLINE, Duration.ofSeconds(TTL_SECONDS));
        log.debug("Presence ONLINE set for userId={}", userId);
    }

    @Override
    public void setOffline(Long userId) {
        redisTemplate.delete(key(userId));
        log.debug("Presence key deleted for userId={}", userId);
    }

    @Override
    public void renewPresence(Long userId) {
        String key = key(userId);
        redisTemplate.opsForValue().set(key, ONLINE, Duration.ofSeconds(TTL_SECONDS));
        log.debug("Presence TTL renewed for userId={}", userId);
    }

    @Override
    public String getPresence(Long userId) {
        String value = redisTemplate.opsForValue().get(key(userId));
        return value != null ? value : "OFFLINE";
    }

    private String key(Long userId) {
        return redisKeyBuilder.build("presence", userId.toString());
    }
}
