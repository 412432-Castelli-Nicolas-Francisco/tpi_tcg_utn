package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;

@Slf4j
@Service
@RequiredArgsConstructor
public class JwtBlacklistService {

    private final StringRedisTemplate redisTemplate;
    private final RedisKeyBuilder keyBuilder;

    public void blacklist(String jti, long remainingMs, String reason) {
        if (remainingMs <= 0) return;
        String key = keyBuilder.build("blacklist", "jwt", jti);
        redisTemplate.opsForValue().set(key, reason, Duration.ofMillis(remainingMs));
        log.debug("Blacklisted JWT jti={} ttl={}ms reason={}", jti, remainingMs, reason);
    }

    public void blacklist(String jti, long remainingMs) {
        blacklist(jti, remainingMs, "REVOKED");
    }

    public boolean isBlacklisted(String jti) {
        return Boolean.TRUE.equals(redisTemplate.hasKey(keyBuilder.build("blacklist", "jwt", jti)));
    }

    public String getBlacklistReason(String jti) {
        return redisTemplate.opsForValue().get(keyBuilder.build("blacklist", "jwt", jti));
    }
}
