package ar.edu.utn.frc.tup.piii.game.repository;

import ar.edu.utn.frc.tup.piii.game.entity.Game;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GameRepository extends JpaRepository<Game, Long> {

    Optional<Game> findByRoomCode(String roomCode);

    List<Game> findByPlayer1IdOrPlayer2Id(Long player1Id, Long player2Id);
}
