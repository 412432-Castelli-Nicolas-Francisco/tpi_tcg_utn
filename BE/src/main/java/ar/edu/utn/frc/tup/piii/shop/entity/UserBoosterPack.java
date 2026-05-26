package ar.edu.utn.frc.tup.piii.shop.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "user_booster_packs")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserBoosterPack {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "booster_pack_id", nullable = false)
    private Long boosterPackId;

    @Column(name = "obtained_at", nullable = false)
    private LocalDateTime obtainedAt;

    @Column(name = "opened_at")
    private LocalDateTime openedAt;

    @Column(name = "obtained_from")
    private String obtainedFrom;
}
