package ar.edu.utn.frc.tup.piii.game.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.util.function.Consumer;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.MockitoAnnotations.openMocks;

@MockitoSettings(strictness = Strictness.LENIENT)
class WeeklyActivePokemonUsageServiceTest {

    private static final long LOCK_ID = 2026061601L;

    @Mock private JdbcTemplate jdbcTemplate;
    @Mock private TransactionTemplate transactionTemplate;

    private WeeklyActivePokemonUsageService service;

    @BeforeEach
    void setUp() {
        openMocks(this);
        service = new WeeklyActivePokemonUsageService(jdbcTemplate, transactionTemplate);
        doAnswer(invocation -> {
            @SuppressWarnings("unchecked")
            Consumer<TransactionStatus> callback = invocation.getArgument(0, Consumer.class);
            callback.accept(mock(TransactionStatus.class));
            return null;
        }).when(transactionTemplate).executeWithoutResult(any());
    }

    @Test
    void rebuildWeek_replacesOnlyRequestedWeekInsideAdvisoryLock() {
        LocalDate weekStart = LocalDate.of(2026, 6, 8);
        LocalDate weekEnd = LocalDate.of(2026, 6, 15);
        when(jdbcTemplate.queryForObject("SELECT pg_try_advisory_lock(?)", Boolean.class, LOCK_ID))
            .thenReturn(true);
        when(jdbcTemplate.queryForObject("SELECT pg_advisory_unlock(?)", Boolean.class, LOCK_ID))
            .thenReturn(true);
        when(jdbcTemplate.update(contains("INSERT INTO weekly_active_pokemon_usage"),
            eq(weekStart), eq(weekEnd), eq(weekStart.atStartOfDay()), eq(weekEnd.atStartOfDay())))
            .thenReturn(2);

        service.rebuildWeek(weekStart, weekEnd);

        verify(jdbcTemplate).update(
            "DELETE FROM weekly_active_pokemon_usage WHERE week_start = ?", weekStart);
        verify(jdbcTemplate).update(contains("event_type = 'ACTIVE_POKEMON_ENTERED'"),
            eq(weekStart), eq(weekEnd), eq(weekStart.atStartOfDay()), eq(weekEnd.atStartOfDay()));
        verify(jdbcTemplate).queryForObject("SELECT pg_advisory_unlock(?)", Boolean.class, LOCK_ID);
    }

    @Test
    void rebuildWeek_skipsWhenLockIsOwnedByAnotherNode() {
        LocalDate weekStart = LocalDate.of(2026, 6, 8);
        LocalDate weekEnd = LocalDate.of(2026, 6, 15);
        when(jdbcTemplate.queryForObject("SELECT pg_try_advisory_lock(?)", Boolean.class, LOCK_ID))
            .thenReturn(false);

        service.rebuildWeek(weekStart, weekEnd);

        verify(transactionTemplate, never()).executeWithoutResult(any());
    }
}
