package ar.edu.utn.frc.tup.piii.game.engine.jobs;

import ar.edu.utn.frc.tup.piii.game.service.WeeklyActivePokemonUsageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class WeeklyActivePokemonUsageJob {

    private final WeeklyActivePokemonUsageService weeklyActivePokemonUsageService;

    @Scheduled(cron = "0 10 0 * * MON", zone = "America/Argentina/Cordoba")
    public void tick() {
        try {
            weeklyActivePokemonUsageService.rebuildPreviousClosedWeek();
        } catch (RuntimeException ex) {
            log.error("WeeklyActivePokemonUsageJob tick failed", ex);
        }
    }
}
