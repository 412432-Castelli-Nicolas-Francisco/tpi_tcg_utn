package ar.edu.utn.frc.tup.piii.shared.seed.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;
import java.util.Map;

/**
 * DTO matching the structure of each element in seed/cards.json (xy1 set).
 * hp is a String in the source JSON and must be parsed to Integer before persisting.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record CardSeedDto(
        String id,
        String name,
        String supertype,
        List<String> subtypes,
        String hp,
        List<String> types,
        String evolvesFrom,
        List<String> evolvesTo,
        List<Map<String, Object>> attacks,
        List<Map<String, Object>> weaknesses,
        List<Map<String, Object>> resistances,
        List<Map<String, Object>> abilities,
        List<String> rules,
        List<String> retreatCost,
        Integer convertedRetreatCost,
        String number,
        String artist,
        String rarity,
        ImageUrls images,
        List<Integer> nationalPokedexNumbers,
        Map<String, Object> legalities,
        Map<String, Object> energyProfile
) {

    /**
     * Nested record representing the images object in the seed JSON.
     *
     * @param small URL to the small card image
     * @param large URL to the large card image
     */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ImageUrls(String small, String large) {
    }
}
