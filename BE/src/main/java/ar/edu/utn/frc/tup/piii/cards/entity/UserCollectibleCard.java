package ar.edu.utn.frc.tup.piii.cards.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;

@Entity
@Table(name = "user_collectible_cards")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserCollectibleCard {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "collectible_card_id", nullable = false)
    private CollectibleCard collectibleCard;

    @Column(name = "obtained_at", nullable = false, updatable = false, insertable = false)
    private OffsetDateTime obtainedAt;
}
