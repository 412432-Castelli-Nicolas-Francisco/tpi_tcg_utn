package ar.edu.utn.frc.tup.piii.cards.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;

/**
 * API response DTO for a single card — matches the contract in CONTRATOS_API.md section 2.
 *
 * @param id             canonical card ID, e.g. "xy1-1"
 * @param name           display name
 * @param number         set number
 * @param supertype      Pokemon / Trainer / Energy
 * @param subtypes       subtypes array
 * @param rarity         rarity string
 * @param hp             hit points (null for non-Pokemon)
 * @param types          energy types array
 * @param evolvesFrom    pre-evolution name (null if Basic)
 * @param imageSmallUrl  small image URL (MinIO or external)
 * @param imageLargeUrl  large image URL (MinIO or external)
 * @param attacks        attacks JSON array
 * @param weaknesses     weaknesses JSON array
 * @param resistances    resistances JSON array
 * @param abilities      abilities JSON array
 */
public record CardResponse(
        String id,
        String name,
        String number,
        String supertype,
        List<String> subtypes,
        String rarity,
        Integer hp,
        List<String> types,
        String evolvesFrom,
        String imageSmallUrl,
        String imageLargeUrl,
        JsonNode attacks,
        JsonNode weaknesses,
        JsonNode resistances,
        JsonNode abilities
) {
}
