package ar.edu.utn.frc.tup.piii.shared.config;

import ar.edu.utn.frc.tup.piii.friends.service.ChatEventSubscriber;
import ar.edu.utn.frc.tup.piii.friends.service.PresenceEventSubscriber;
import ar.edu.utn.frc.tup.piii.shared.redis.RedisKeyBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.integration.redis.util.RedisLockRegistry;
import org.springframework.integration.support.locks.LockRegistry;

@Configuration
public class RedisConfig {

    private static final String REGISTRY_KEY = "codemon";
    private static final long LOCK_TTL_MS = 30_000L;

    @Bean
    public LockRegistry redisLockRegistry(RedisConnectionFactory connectionFactory) {
        return new RedisLockRegistry(connectionFactory, REGISTRY_KEY, LOCK_TTL_MS);
    }

    @Bean
    public ChannelTopic presenceEventsTopic(RedisKeyBuilder redisKeyBuilder) {
        return new ChannelTopic(redisKeyBuilder.build("presence", "events"));
    }

    @Bean
    public RedisMessageListenerContainer presenceEventsListenerContainer(
            RedisConnectionFactory connectionFactory,
            PresenceEventSubscriber presenceEventSubscriber,
            ChannelTopic presenceEventsTopic) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        container.addMessageListener(presenceEventSubscriber, presenceEventsTopic);
        return container;
    }

    @Bean
    public ChannelTopic chatEventsTopic(RedisKeyBuilder redisKeyBuilder) {
        return new ChannelTopic(redisKeyBuilder.build("chat", "events"));
    }

    @Bean
    public RedisMessageListenerContainer chatEventsListenerContainer(
            RedisConnectionFactory connectionFactory,
            ChatEventSubscriber chatEventSubscriber,
            ChannelTopic chatEventsTopic) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        container.addMessageListener(chatEventSubscriber, chatEventsTopic);
        return container;
    }
}
