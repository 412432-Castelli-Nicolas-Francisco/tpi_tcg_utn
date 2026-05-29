package ar.edu.utn.frc.tup.piii.game.engine.port;

public interface MatchClosurePort {

    void closeMatch(Long gameId, Long winnerId, Long loserId, String matchType, boolean suddenDeath);
}
