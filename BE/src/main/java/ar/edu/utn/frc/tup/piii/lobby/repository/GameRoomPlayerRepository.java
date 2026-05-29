package ar.edu.utn.frc.tup.piii.lobby.repository;

import ar.edu.utn.frc.tup.piii.lobby.entity.GameRoomPlayer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GameRoomPlayerRepository extends JpaRepository<GameRoomPlayer, Long> {

    List<GameRoomPlayer> findByRoomId(Long roomId);

    int countByRoomId(Long roomId);
}
