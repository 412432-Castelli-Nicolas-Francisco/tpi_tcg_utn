package ar.edu.utn.frc.tup.piii.game.engine.port;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;

import java.util.Optional;

public interface SnapshotRepositoryPort {

    void save(Long gameId, GameContext ctx);

    Optional<GameContext> loadLatest(Long gameId);
}
