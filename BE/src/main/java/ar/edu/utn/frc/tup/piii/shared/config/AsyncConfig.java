package ar.edu.utn.frc.tup.piii.shared.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration
@EnableAsync
@EnableScheduling
public class AsyncConfig {
    // Default async executor — Spring's SimpleAsyncTaskExecutor.
    // For production, replace with a ThreadPoolTaskExecutor bean.
}
