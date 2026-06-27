package ar.edu.utn.frc.tup.piii.lobby.repository;

import ar.edu.utn.frc.tup.piii.lobby.entity.QueueEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface QueueEntryRepository extends JpaRepository<QueueEntry, Long> {

    List<QueueEntry> findAllByUserIdAndStatus(Long userId, String status);

    List<QueueEntry> findAllByStatus(String status);

    Optional<QueueEntry> findFirstByUserIdAndStatusOrderByJoinTimeDesc(Long userId, String status);

    Optional<QueueEntry> findFirstByUserIdAndStatusOrderByJoinTimeAsc(Long userId, String status);
}
