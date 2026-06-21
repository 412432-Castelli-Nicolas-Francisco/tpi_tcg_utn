package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.game.dto.WeeklyActivePokemonResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.util.Optional;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.MockitoAnnotations.openMocks;

@MockitoSettings(strictness = Strictness.LENIENT)
class WeeklyActivePokemonUsageServiceAdditionalTest {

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
    void rebuildPreviousClosedWeek_callsRebuildWeekWithCorrectDates() {
        when(jdbcTemplate.queryForObject("SELECT pg_try_advisory_lock(?)", Boolean.class, LOCK_ID))
                .thenReturn(true);
        when(jdbcTemplate.queryForObject("SELECT pg_advisory_unlock(?)", Boolean.class, LOCK_ID))
                .thenReturn(true);
        when(jdbcTemplate.update(contains("INSERT INTO weekly_active_pokemon_usage"),
                any(), any(), any(), any()))
                .thenReturn(0);

        service.rebuildPreviousClosedWeek();

        verify(jdbcTemplate).update(eq("DELETE FROM weekly_active_pokemon_usage WHERE week_start = ?"),
                any(LocalDate.class));
    }

    @Test
    void findLatestTopCard_returnsEmpty_whenEmptyResultException() {
        when(jdbcTemplate.queryForObject(anyString(), any(RowMapper.class)))
                .thenThrow(new EmptyResultDataAccessException(1));

        Optional<WeeklyActivePokemonResponse> result = service.findLatestTopCard();

        assertThat(result).isEmpty();
    }

    @Test
    void findLatestTopCard_returnsEmpty_whenQueryReturnsNull() {
        when(jdbcTemplate.queryForObject(anyString(), any(RowMapper.class)))
                .thenReturn(null);

        Optional<WeeklyActivePokemonResponse> result = service.findLatestTopCard();

        assertThat(result).isEmpty();
    }

    @Test
    void findLatestTopCard_returnsResult_whenDataExists() {
        WeeklyActivePokemonResponse expected = new WeeklyActivePokemonResponse(
                LocalDate.of(2026, 6, 8), LocalDate.of(2026, 6, 15),
                "xy1-1", "Pikachu", "small.png", "large.png",
                "Pokemon", java.util.List.of("Electric"), 42L);

        when(jdbcTemplate.queryForObject(anyString(), any(RowMapper.class)))
                .thenReturn(expected);

        Optional<WeeklyActivePokemonResponse> result = service.findLatestTopCard();

        assertThat(result).isPresent();
        assertThat(result.get().cardId()).isEqualTo("xy1-1");
        assertThat(result.get().uses()).isEqualTo(42L);
    }

    @Test
    void rebuildWeek_releasesLock_evenWhenTransactionFails() {
        LocalDate weekStart = LocalDate.of(2026, 6, 8);
        LocalDate weekEnd = LocalDate.of(2026, 6, 15);

        when(jdbcTemplate.queryForObject("SELECT pg_try_advisory_lock(?)", Boolean.class, LOCK_ID))
                .thenReturn(true);
        when(jdbcTemplate.queryForObject("SELECT pg_advisory_unlock(?)", Boolean.class, LOCK_ID))
                .thenReturn(true);
        doThrow(new RuntimeException("TX failed"))
                .when(transactionTemplate).executeWithoutResult(any());

        assertThatThrownBy(() -> service.rebuildWeek(weekStart, weekEnd))
                .isInstanceOf(RuntimeException.class)
                .hasMessage("TX failed");

        verify(jdbcTemplate).queryForObject("SELECT pg_advisory_unlock(?)", Boolean.class, LOCK_ID);
    }
}
