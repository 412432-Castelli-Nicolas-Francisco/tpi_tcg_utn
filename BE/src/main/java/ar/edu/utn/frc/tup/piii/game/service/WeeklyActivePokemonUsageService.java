package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.game.dto.WeeklyActivePokemonResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class WeeklyActivePokemonUsageService {

    private static final long REBUILD_LOCK_ID = 2026061601L;
    private static final ZoneId REPORT_ZONE = ZoneId.of("America/Argentina/Cordoba");

    private final JdbcTemplate jdbcTemplate;
    private final TransactionTemplate transactionTemplate;

    public void rebuildPreviousClosedWeek() {
        LocalDate currentWeekStart = LocalDate.now(REPORT_ZONE).with(DayOfWeek.MONDAY);
        rebuildWeek(currentWeekStart.minusWeeks(1), currentWeekStart);
    }

    public void rebuildWeek(LocalDate weekStart, LocalDate weekEnd) {
        boolean lockAcquired = Boolean.TRUE.equals(jdbcTemplate.queryForObject(
            "SELECT pg_try_advisory_lock(?)", Boolean.class, REBUILD_LOCK_ID));
        if (!lockAcquired) {
            log.info("Weekly active Pokemon usage rebuild skipped; another node owns the lock");
            return;
        }

        try {
            transactionTemplate.executeWithoutResult(status -> rebuildWeekLocked(weekStart, weekEnd));
        } finally {
            jdbcTemplate.queryForObject("SELECT pg_advisory_unlock(?)", Boolean.class, REBUILD_LOCK_ID);
        }
    }

    public Optional<WeeklyActivePokemonResponse> findLatestTopCard() {
        try {
            return Optional.ofNullable(jdbcTemplate.queryForObject("""
                SELECT
                    w.week_start,
                    w.week_end,
                    w.card_id,
                    c.name,
                    c.image_small_url,
                    c.image_large_url,
                    c.supertype,
                    c.types,
                    w.uses
                FROM weekly_active_pokemon_usage w
                JOIN cards_catalog c ON c.id = w.card_id
                WHERE w.week_start = (
                    SELECT MAX(week_start)
                    FROM weekly_active_pokemon_usage
                )
                ORDER BY w.uses DESC, w.card_id ASC
                LIMIT 1
                """, (rs, rowNum) -> mapTopCard(rs)));
        } catch (EmptyResultDataAccessException ex) {
            return Optional.empty();
        }
    }

    private void rebuildWeekLocked(LocalDate weekStart, LocalDate weekEnd) {
        jdbcTemplate.update("DELETE FROM weekly_active_pokemon_usage WHERE week_start = ?", weekStart);
        int inserted = jdbcTemplate.update("""
            INSERT INTO weekly_active_pokemon_usage (week_start, week_end, card_id, uses, calculated_at)
            SELECT
                ? AS week_start,
                ? AS week_end,
                ge.payload->>'cardId' AS card_id,
                COUNT(*) AS uses,
                CURRENT_TIMESTAMP AS calculated_at
            FROM game_events ge
            JOIN cards_catalog c ON c.id = ge.payload->>'cardId'
            WHERE ge.event_type = 'ACTIVE_POKEMON_ENTERED'
              AND ge.created_at >= ?
              AND ge.created_at < ?
              AND ge.payload->>'cardId' IS NOT NULL
              AND c.supertype IN ('Pokémon', 'Pokemon')
            GROUP BY ge.payload->>'cardId'
            """,
            weekStart,
            weekEnd,
            weekStart.atStartOfDay(),
            weekEnd.atStartOfDay()
        );
        log.info("Weekly active Pokemon usage rebuilt for {}..{} with {} rows",
            weekStart, weekEnd, inserted);
    }

    private WeeklyActivePokemonResponse mapTopCard(ResultSet rs) throws SQLException {
        return new WeeklyActivePokemonResponse(
            rs.getObject("week_start", LocalDate.class),
            rs.getObject("week_end", LocalDate.class),
            rs.getString("card_id"),
            rs.getString("name"),
            rs.getString("image_small_url"),
            rs.getString("image_large_url"),
            rs.getString("supertype"),
            readTextArray(rs.getArray("types")),
            rs.getLong("uses")
        );
    }

    private List<String> readTextArray(Array array) throws SQLException {
        if (array == null) {
            return List.of();
        }
        Object raw = array.getArray();
        if (raw instanceof String[] values) {
            return Arrays.asList(values);
        }
        if (raw instanceof Object[] values) {
            return Arrays.stream(values).map(String::valueOf).toList();
        }
        return List.of();
    }
}
