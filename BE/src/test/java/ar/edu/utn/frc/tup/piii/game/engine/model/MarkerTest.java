package ar.edu.utn.frc.tup.piii.game.engine.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class MarkerTest {

    @Test
    void addMarker_does_not_duplicate_same_name_and_source() {
        // Given
        Marker marker = new Marker();

        // When
        marker.addMarker("KAKUNA_HARDEN", "xy1-4");
        marker.addMarker("KAKUNA_HARDEN", "xy1-4");

        // Then
        assertThat(marker.getMarkers()).hasSize(1);
    }

    @Test
    void removeMarker_removes_only_exact_pair() {
        // Given
        Marker marker = new Marker();
        marker.addMarker("BLOCK_ITEMS", "xy1-55");
        marker.addMarker("BLOCK_ITEMS", "xy1-71");

        // When
        marker.removeMarker("BLOCK_ITEMS", "xy1-55");

        // Then
        assertThat(marker.hasMarker("BLOCK_ITEMS", "xy1-55")).isFalse();
        assertThat(marker.hasMarker("BLOCK_ITEMS", "xy1-71")).isTrue();
    }
}
