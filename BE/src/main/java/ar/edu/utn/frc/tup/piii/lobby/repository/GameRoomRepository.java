package ar.edu.utn.frc.tup.piii.lobby.repository;

import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoom;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface GameRoomRepository extends JpaRepository<GameRoom, Long> {

    Optional<GameRoom> findByRoomCode(String roomCode);

    List<GameRoom> findByStatusAndExpiresAtBefore(String status, LocalDateTime threshold);
}
