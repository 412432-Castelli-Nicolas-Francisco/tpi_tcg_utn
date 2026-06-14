package ar.edu.utn.frc.tup.piii.cards.entity;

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

import java.time.OffsetDateTime;

@Entity
@Table(name = "collectible_cards")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CollectibleCard {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(name = "image_url")
    private String imageUrl;

    /** Null = active. Non-null = soft-deleted. */
    @Column(name = "deleted_at")
    private OffsetDateTime deletedAt;
}
