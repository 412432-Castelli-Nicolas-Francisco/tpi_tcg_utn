package ar.edu.utn.frc.tup.piii.game.engine;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GameEvent {

    private String eventType;
    private Long gameId;

    @Builder.Default
    private String timestamp = Instant.now().toString();

    @Builder.Default
    private Map<String, Object> payload = new HashMap<>();

    @JsonProperty("private")
    private boolean privateEvent;

    private Long privateTargetUserId;

    @JsonProperty("private")
    public boolean isPrivate() {
        return privateEvent;
    }

    public String getEventType() {
        return eventType;
    }

    public void setEventType(String eventType) {
        this.eventType = eventType;
    }

    public Long getGameId() {
        return gameId;
    }

    public void setGameId(Long gameId) {
        this.gameId = gameId;
    }

    public String getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(String timestamp) {
        this.timestamp = timestamp;
    }

    public Map<String, Object> getPayload() {
        return payload;
    }

    public void setPayload(Map<String, Object> payload) {
        this.payload = payload;
    }

    public void setPrivateEvent(boolean privateEvent) {
        this.privateEvent = privateEvent;
    }

    public Long getPrivateTargetUserId() {
        return privateTargetUserId;
    }

    public void setPrivateTargetUserId(Long privateTargetUserId) {
        this.privateTargetUserId = privateTargetUserId;
    }
}
