package ar.edu.utn.frc.tup.piii.cards.repository;

import ar.edu.utn.frc.tup.piii.cards.entity.UserCollection;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UserCollectionRepository extends JpaRepository<UserCollection, Long> {

    List<UserCollection> findByUserId(Long userId);

    Page<UserCollection> findByUserId(Long userId, Pageable pageable);
}
