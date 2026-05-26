package ar.edu.utn.frc.tup.piii.game.engine.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Data
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public class Marker {

    private List<MarkerEntry> markers = new ArrayList<>();

    public void addMarker(String name, String sourceCardId) {
        if (!hasMarker(name, sourceCardId)) {
            markers.add(new MarkerEntry(name, sourceCardId));
        }
    }

    public boolean hasMarker(String name) {
        return markers.stream().anyMatch(marker -> Objects.equals(marker.name(), name));
    }

    public boolean hasMarker(String name, String sourceCardId) {
        return markers.stream().anyMatch(marker ->
            Objects.equals(marker.name(), name) && Objects.equals(marker.sourceCardId(), sourceCardId));
    }

    public void removeMarker(String name, String sourceCardId) {
        markers.removeIf(marker ->
            Objects.equals(marker.name(), name) && Objects.equals(marker.sourceCardId(), sourceCardId));
    }

    public void clearMarkersWithName(String name) {
        markers.removeIf(marker -> Objects.equals(marker.name(), name));
    }

    public record MarkerEntry(String name, String sourceCardId) {
    }
}
