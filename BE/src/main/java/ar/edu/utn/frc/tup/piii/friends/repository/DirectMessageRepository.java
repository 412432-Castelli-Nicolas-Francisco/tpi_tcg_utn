package ar.edu.utn.frc.tup.piii.friends.repository;

import ar.edu.utn.frc.tup.piii.friends.entity.DirectMessage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;

public interface DirectMessageRepository extends JpaRepository<DirectMessage, Long> {

    Page<DirectMessage> findByFriendshipId(Long friendshipId, Pageable pageable);

    void deleteByCreatedAtBefore(LocalDateTime cutoff);

    long countByFriendshipIdAndSenderIdNotAndReadAtIsNull(Long friendshipId, Long senderId);

    @Modifying
    @Query("UPDATE DirectMessage m SET m.readAt = :now " +
           "WHERE m.friendshipId = :friendshipId AND m.senderId <> :userId AND m.readAt IS NULL")
    int markAsRead(@Param("friendshipId") Long friendshipId, @Param("userId") Long userId, @Param("now") LocalDateTime now);
}
