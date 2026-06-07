package ar.edu.utn.frc.tup.piii.game.engine.model;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Briefing § 2.9 / Restricción Absoluta #3:
 *   "Marker nunca lleva @Transient. Si se agrega, los markers desaparecen al
 *    deserializar en reconexión."
 *
 * This test pins that contract with two checks:
 *   1. Reflection — Marker.markers MUST NOT carry @Transient (or any JPA/Jackson
 *      annotation that would silently exclude it from serialization).
 *   2. Round-trip — a populated Marker inside an InPlayPokemon serializes through
 *      Jackson and deserializes back with equal entries (name + sourceCardId).
 */
class MarkerRoundTripTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void marker_field_is_not_transient() throws NoSuchFieldException {
        // InPlayPokemon's marker field
        Field markerField = InPlayPokemon.class.getDeclaredField("marker");
        assertThat(markerField.getDeclaredAnnotations())
            .as("InPlayPokemon.marker must NOT carry @Transient — markers would be lost on reconnect")
            .extracting(annotation -> annotation.annotationType().getSimpleName())
            .doesNotContain("Transient", "JsonIgnore");

        // Marker.markers field
        Field markersField = Marker.class.getDeclaredField("markers");
        assertThat(markersField.getDeclaredAnnotations())
            .as("Marker.markers must NOT carry @Transient or @JsonIgnore")
            .extracting(annotation -> annotation.annotationType().getSimpleName())
            .doesNotContain("Transient", "JsonIgnore");
    }

    @Test
    void marker_round_trip_preserves_all_entries() throws Exception {
        Marker original = new Marker();
        original.addMarker("PARALYZED_NEXT_TURN", "xy1-44");
        original.addMarker("CANT_USE_X_BLAST", "xy1-97");
        original.addMarker("KINGS_SHIELD_PREVENT", "xy1-86");

        String json = mapper.writeValueAsString(original);
        Marker roundTripped = mapper.readValue(json, Marker.class);

        assertThat(roundTripped.getMarkers())
            .as("all marker entries must survive serialize -> deserialize")
            .hasSize(3)
            .containsExactlyInAnyOrderElementsOf(original.getMarkers());
        assertThat(roundTripped.hasMarker("PARALYZED_NEXT_TURN")).isTrue();
        assertThat(roundTripped.hasMarker("KINGS_SHIELD_PREVENT", "xy1-86")).isTrue();
    }

    @Test
    void marker_round_trip_inside_in_play_pokemon() throws Exception {
        InPlayPokemon p = new InPlayPokemon();
        p.setCardId("xy1-44");
        p.setName("Voltorb");
        p.setMaxHp(70);
        p.setCurrentHp(70);
        p.getMarker().addMarker("DESTINY_BURST_ARMED", "xy1-44");
        p.getMarker().addMarker("CANT_RETREAT_NEXT_TURN", "xy1-73");

        String json = mapper.writeValueAsString(p);
        InPlayPokemon back = mapper.readValue(json, InPlayPokemon.class);

        assertThat(back.getMarker()).isNotNull();
        assertThat(back.getMarker().getMarkers())
            .as("markers inside InPlayPokemon must survive snapshot round-trip")
            .hasSize(2)
            .containsExactlyInAnyOrderElementsOf(p.getMarker().getMarkers());
    }
}
