package ar.edu.utn.frc.tup.piii.game.repository;

import ar.edu.utn.frc.tup.piii.game.entity.GameChatMessage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GameChatMessageRepository extends JpaRepository<GameChatMessage, Long> {

    Page<GameChatMessage> findByGameId(Long gameId, Pageable pageable);
}
