package ar.edu.utn.frc.tup.piii.auth.repository;

import ar.edu.utn.frc.tup.piii.auth.entity.TrustedIp;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface TrustedIpRepository extends JpaRepository<TrustedIp, Long> {

    Optional<TrustedIp> findByUserIdAndIpAddress(Long userId, String ipAddress);

    @Query("SELECT t FROM TrustedIp t WHERE t.user.id = :userId AND t.ipAddress = :ip AND t.expiresAt > :now")
    Optional<TrustedIp> findActiveByUserIdAndIpAddress(
            @Param("userId") Long userId,
            @Param("ip") String ip,
            @Param("now") LocalDateTime now);

    @Query("SELECT t FROM TrustedIp t WHERE t.user.id = :userId AND t.ipAddress = :ip")
    Optional<TrustedIp> findByUserIdAndIpAddress(
            @Param("userId") Long userId,
            @Param("ip") String ip);

    @Modifying
    @Query("DELETE FROM TrustedIp t WHERE t.expiresAt < :now")
    void deleteAllExpired(@Param("now") LocalDateTime now);
}
