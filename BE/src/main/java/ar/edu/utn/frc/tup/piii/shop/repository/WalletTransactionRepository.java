package ar.edu.utn.frc.tup.piii.shop.repository;

import ar.edu.utn.frc.tup.piii.shop.entity.WalletTransaction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WalletTransactionRepository extends JpaRepository<WalletTransaction, Long> {

    Page<WalletTransaction> findByUserIdAndReasonIn(Long userId, List<String> reasons, Pageable pageable);
}
