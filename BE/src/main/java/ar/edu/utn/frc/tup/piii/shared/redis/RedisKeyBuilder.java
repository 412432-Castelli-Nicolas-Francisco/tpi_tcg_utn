package ar.edu.utn.frc.tup.piii.shared.redis;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class RedisKeyBuilder {

    @Value("${spring.profiles.active:dev}")
    private String env;

    public String build(String... parts) {
        return env + ":" + String.join(":", parts);
    }
}
