package ar.edu.utn.frc.tup.piii.game.adapter.observer;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.persistence.GameEventLogRepository;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.GameEventLog;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class GameLogEventListenerTest {

    private GameEventLogRepository repo;
    private ObjectMapper objectMapper;
    private GameLogEventListener listener;

    @BeforeEach
    void setUp() {
        repo = mock(GameEventLogRepository.class);
        objectMapper = new ObjectMapper();
        listener = new GameLogEventListener(repo, objectMapper);
    }

    @Test
    void onGameEvent_persistsAsLogEntry() {
        GameEvent event = GameEvent.builder()
            .eventType("CARD_DRAWN")
            .gameId(7L)
            .payload(Map.of("playerId", 42, "cardId", "xy1-1"))
            .privateEvent(true)
            .privateTargetUserId(42L)
            .build();

        listener.onGameEvent(new GameEventApplicationEvent(this, event));

        ArgumentCaptor<GameEventLog> captor = ArgumentCaptor.forClass(GameEventLog.class);
        verify(repo).saveAndFlush(captor.capture());
        GameEventLog saved = captor.getValue();
        assertThat(saved.getGameId()).isEqualTo(7L);
        assertThat(saved.getEventType()).isEqualTo("CARD_DRAWN");
        assertThat(saved.getPayload()).contains("playerId").contains("42");
    }

    @Test
    void onGameEvent_serializationError_doesNotPersist() throws Exception {
        ObjectMapper badMapper = mock(ObjectMapper.class);
        when(badMapper.writeValueAsString(any()))
            .thenThrow(new com.fasterxml.jackson.core.JsonProcessingException("boom") {});
        GameLogEventListener listenerWithBadMapper = new GameLogEventListener(repo, badMapper);

        GameEvent event = GameEvent.builder().eventType("X").gameId(1L).build();

        // Must NOT propagate the exception — it's logged and swallowed
        listenerWithBadMapper.onGameEvent(new GameEventApplicationEvent(this, event));

        verify(repo, never()).save(any());
    }
}
