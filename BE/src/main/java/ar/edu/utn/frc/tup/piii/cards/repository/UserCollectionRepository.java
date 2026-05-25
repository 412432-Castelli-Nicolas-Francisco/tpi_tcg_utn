package ar.edu.utn.frc.tup.piii.cards.repository;

import ar.edu.utn.frc.tup.piii.cards.entity.UserCollection;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UserCollectionRepository extends JpaRepository<UserCollection, Long> {

    List<UserCollection> findByUserId(Long userId);
}
