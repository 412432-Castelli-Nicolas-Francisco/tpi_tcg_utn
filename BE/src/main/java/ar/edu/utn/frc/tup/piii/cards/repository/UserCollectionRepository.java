package ar.edu.utn.frc.tup.piii.cards.repository;

import ar.edu.utn.frc.tup.piii.cards.entity.UserCollection;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface UserCollectionRepository extends JpaRepository<UserCollection, Long> {

    List<UserCollection> findByUserId(Long userId);

    Page<UserCollection> findByUserId(Long userId, Pageable pageable);

    @Query("SELECT COUNT(uc) FROM UserCollection uc WHERE uc.userId = :userId")
    int countByUserId(@Param("userId") Long userId);

    @Query("SELECT SUM(uc.quantity) FROM UserCollection uc WHERE uc.userId = :userId")
    Integer sumQuantityByUserId(@Param("userId") Long userId);
}
