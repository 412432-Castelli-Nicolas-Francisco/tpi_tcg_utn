package ar.edu.utn.frc.tup.piii.friends.repository;

import ar.edu.utn.frc.tup.piii.friends.entity.DirectMessage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;

public interface DirectMessageRepository extends JpaRepository<DirectMessage, Long> {

    Page<DirectMessage> findByFriendshipId(Long friendshipId, Pageable pageable);

    void deleteByCreatedAtBefore(LocalDateTime cutoff);
}
