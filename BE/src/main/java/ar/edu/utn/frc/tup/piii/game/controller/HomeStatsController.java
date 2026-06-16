package ar.edu.utn.frc.tup.piii.game.controller;

import ar.edu.utn.frc.tup.piii.game.dto.WeeklyActivePokemonResponse;
import ar.edu.utn.frc.tup.piii.game.service.WeeklyActivePokemonUsageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/home")
@RequiredArgsConstructor
public class HomeStatsController {

    private final WeeklyActivePokemonUsageService weeklyActivePokemonUsageService;

    @GetMapping("/weekly-active-pokemon")
    public ResponseEntity<WeeklyActivePokemonResponse> getWeeklyActivePokemon() {
        return weeklyActivePokemonUsageService.findLatestTopCard()
            .map(ResponseEntity::ok)
            .orElseGet(() -> ResponseEntity.noContent().build());
    }
}
