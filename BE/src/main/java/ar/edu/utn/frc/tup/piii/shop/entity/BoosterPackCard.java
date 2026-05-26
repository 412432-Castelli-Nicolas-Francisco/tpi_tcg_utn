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

@Entity
@Table(name = "booster_pack_cards")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BoosterPackCard {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "booster_pack_id", nullable = false)
    private Long boosterPackId;

    @Column(name = "card_id", nullable = false)
    private String cardId;

    @Column(nullable = false)
    private String rarity;
}
