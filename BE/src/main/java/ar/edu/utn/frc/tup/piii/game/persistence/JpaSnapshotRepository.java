package ar.edu.utn.frc.tup.piii.game.persistence;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.port.SnapshotRepositoryPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.GameSnapshotService;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.GameStateSnapshot;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Slf4j
@Repository
@RequiredArgsConstructor
public class JpaSnapshotRepository implements SnapshotRepositoryPort {

    private final GameStateSnapshotRepository snapshotJpaRepo;
    private final GameSnapshotService snapshotService;

    @Override
    public void save(Long gameId, GameContext ctx) {
        String json = snapshotService.serialize(ctx);
        GameStateSnapshot snapshot = GameStateSnapshot.builder()
            .gameId(gameId)
            .turnNumber(ctx.getTurnNumber())
            .stateJson(json)
            .build();
        snapshotJpaRepo.save(snapshot);
        log.debug("Snapshot saved for game {} turn {}", gameId, ctx.getTurnNumber());
    }

    @Override
    public Optional<GameContext> loadLatest(Long gameId) {
        return snapshotJpaRepo
            .findTopByGameIdOrderByTurnNumberDesc(gameId)
            .map(snapshot -> snapshotService.deserialize(snapshot.getStateJson()));
    }
}
