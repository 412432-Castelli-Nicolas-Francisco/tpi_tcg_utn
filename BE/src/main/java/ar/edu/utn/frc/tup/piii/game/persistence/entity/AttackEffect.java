package ar.edu.utn.frc.tup.piii.game.persistence.entity;

import com.fasterxml.jackson.databind.JsonNode;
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
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Table(name = "attack_effects")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AttackEffect {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 20)
    private String cardId;

    @Column(nullable = false, length = 100)
    private String attackName;

    @Column(nullable = false, length = 50)
    private String effectType;

    @Column(columnDefinition = "jsonb", nullable = false)
    @JdbcTypeCode(SqlTypes.JSON)
    private JsonNode params;

    @Column(nullable = false, updatable = false, insertable = false)
    private LocalDateTime createdAt;
}
