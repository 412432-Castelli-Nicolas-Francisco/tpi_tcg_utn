package ar.edu.utn.frc.tup.piii.auth.repository;

import ar.edu.utn.frc.tup.piii.auth.entity.LoginEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LoginEventRepository extends JpaRepository<LoginEvent, Long> {

    List<LoginEvent> findTop10ByUserIdOrderByLoggedInAtDesc(Long userId);
}
