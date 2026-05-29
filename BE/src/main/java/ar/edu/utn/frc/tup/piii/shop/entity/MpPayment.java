package ar.edu.utn.frc.tup.piii.shop.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "mp_payments")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MpPayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "mp_preference_id")
    private String mpPreferenceId;

    @Column(name = "mp_payment_id")
    private Long mpPaymentId;

    @Column(name = "coin_package_id", nullable = false, length = 50)
    private String coinPackageId;

    /** PENDING | APPROVED | REJECTED */
    @Column(nullable = false, length = 20)
    private String status;

    @Column(name = "coins_amount", nullable = false)
    private long coinsAmount;

    @Column(name = "price_ars", nullable = false, precision = 10, scale = 2)
    private BigDecimal priceArs;

    @Column(name = "created_at", nullable = false, updatable = false, insertable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false, insertable = false)
    private LocalDateTime updatedAt;

    @PreUpdate
    void preUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
