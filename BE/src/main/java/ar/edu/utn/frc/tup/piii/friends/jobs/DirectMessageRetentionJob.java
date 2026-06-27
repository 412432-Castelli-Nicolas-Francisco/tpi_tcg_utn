package ar.edu.utn.frc.tup.piii.friends.jobs;

import ar.edu.utn.frc.tup.piii.friends.repository.DirectMessageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Deletes direct messages older than 3 days. Runs once a day at 4am.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DirectMessageRetentionJob {

    private static final int RETENTION_DAYS = 3;

    private final DirectMessageRepository directMessageRepository;

    @Scheduled(cron = "0 0 4 * * *")
    @Transactional
    public void tick() {
        try {
            directMessageRepository.deleteByCreatedAtBefore(LocalDateTime.now().minusDays(RETENTION_DAYS));
        } catch (RuntimeException ex) {
            log.error("DirectMessageRetentionJob tick failed", ex);
        }
    }
}
