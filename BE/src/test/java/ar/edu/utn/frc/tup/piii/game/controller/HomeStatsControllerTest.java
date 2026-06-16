package ar.edu.utn.frc.tup.piii.game.controller;

import ar.edu.utn.frc.tup.piii.game.dto.WeeklyActivePokemonResponse;
import ar.edu.utn.frc.tup.piii.game.service.WeeklyActivePokemonUsageService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class HomeStatsControllerTest {

    @Test
    void getWeeklyActivePokemon_returnsTopCardWhenAvailable() {
        WeeklyActivePokemonUsageService service = mock(WeeklyActivePokemonUsageService.class);
        WeeklyActivePokemonResponse response = new WeeklyActivePokemonResponse(
            LocalDate.of(2026, 6, 8),
            LocalDate.of(2026, 6, 15),
            "xy1-25",
            "Pikachu",
            "small",
            "large",
            "Pokémon",
            List.of("Lightning"),
            37L
        );
        when(service.findLatestTopCard()).thenReturn(Optional.of(response));

        ResponseEntity<WeeklyActivePokemonResponse> result =
            new HomeStatsController(service).getWeeklyActivePokemon();

        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(result.getBody()).isEqualTo(response);
    }

    @Test
    void getWeeklyActivePokemon_returnsNoContentWhenNoSummaryExists() {
        WeeklyActivePokemonUsageService service = mock(WeeklyActivePokemonUsageService.class);
        when(service.findLatestTopCard()).thenReturn(Optional.empty());

        ResponseEntity<WeeklyActivePokemonResponse> result =
            new HomeStatsController(service).getWeeklyActivePokemon();

        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(result.getBody()).isNull();
    }
}
