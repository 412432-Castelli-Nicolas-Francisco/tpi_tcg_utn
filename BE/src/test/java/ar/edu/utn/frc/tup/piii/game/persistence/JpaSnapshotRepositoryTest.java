package ar.edu.utn.frc.tup.piii.game.persistence;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.service.GameSnapshotService;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.GameStateSnapshot;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class JpaSnapshotRepositoryTest {

    private GameStateSnapshotRepository jpa;
    private GameSnapshotService snapshotService;
    private JpaSnapshotRepository repo;

    @BeforeEach
    void setUp() {
        jpa = mock(GameStateSnapshotRepository.class);
        snapshotService = mock(GameSnapshotService.class);
        repo = new JpaSnapshotRepository(jpa, snapshotService);
    }

    @Test
    void save_serializesAndPersists() {
        GameContext ctx = GameContext.builder().gameId(7L).turnNumber(3).build();
        when(snapshotService.serialize(ctx)).thenReturn("{\"gameId\":7}");

        repo.save(7L, ctx);

        ArgumentCaptor<GameStateSnapshot> captor = ArgumentCaptor.forClass(GameStateSnapshot.class);
        verify(jpa).save(captor.capture());
        GameStateSnapshot saved = captor.getValue();
        assertThat(saved.getGameId()).isEqualTo(7L);
        assertThat(saved.getTurnNumber()).isEqualTo(3);
        assertThat(saved.getStateJson()).isEqualTo("{\"gameId\":7}");
    }

    @Test
    void loadLatest_returnsDeserializedContext() {
        GameStateSnapshot row = GameStateSnapshot.builder()
            .gameId(7L).turnNumber(5).stateJson("{\"gameId\":7,\"turnNumber\":5}").build();
        GameContext expected = GameContext.builder().gameId(7L).turnNumber(5).build();
        when(jpa.findTopByGameIdOrderByTurnNumberDesc(7L)).thenReturn(Optional.of(row));
        when(snapshotService.deserialize("{\"gameId\":7,\"turnNumber\":5}")).thenReturn(expected);

        Optional<GameContext> result = repo.loadLatest(7L);

        assertThat(result).containsSame(expected);
    }

    @Test
    void loadLatest_noSnapshot_returnsEmpty() {
        when(jpa.findTopByGameIdOrderByTurnNumberDesc(eq(99L))).thenReturn(Optional.empty());
        assertThat(repo.loadLatest(99L)).isEmpty();
    }
}
