package ar.edu.utn.frc.tup.piii.friends.repository;

import ar.edu.utn.frc.tup.piii.friends.entity.Friendship;
import ar.edu.utn.frc.tup.piii.friends.entity.FriendshipStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FriendshipRepository extends JpaRepository<Friendship, Long> {

    List<Friendship> findByRequesterIdAndStatus(Long requesterId, FriendshipStatus status);

    List<Friendship> findByReceiverIdAndStatus(Long receiverId, FriendshipStatus status);

    @Query("SELECT f FROM Friendship f WHERE " +
           "(f.requesterId = :a AND f.receiverId = :b) OR " +
           "(f.requesterId = :b AND f.receiverId = :a)")
    Optional<Friendship> findBetweenUsers(@Param("a") Long a, @Param("b") Long b);
}
