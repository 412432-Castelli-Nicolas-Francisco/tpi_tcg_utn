package ar.edu.utn.frc.tup.piii.shop.repository;

import ar.edu.utn.frc.tup.piii.shop.entity.MpPayment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MpPaymentRepository extends JpaRepository<MpPayment, Long> {

    Optional<MpPayment> findByMpPreferenceId(String mpPreferenceId);

    Optional<MpPayment> findByMpPaymentId(Long mpPaymentId);

    List<MpPayment> findByUserIdAndStatusOrderByCreatedAtDesc(Long userId, String status);

    Page<MpPayment> findByUserIdAndStatusOrderByCreatedAtDesc(Long userId, String status, Pageable pageable);
}
