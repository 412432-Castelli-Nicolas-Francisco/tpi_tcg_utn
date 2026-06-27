package ar.edu.utn.frc.tup.piii.cards.entity;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.List;

/**
 * JPA entity mapping the cards_catalog table.
 * Unique canonical Card class — see GLOSARIO.md section 2.
 */
@Entity
@Table(name = "cards_catalog")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Card {

    /** Primary key — e.g. "xy1-1". */
    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String number;

    /** Pokemon, Trainer, or Energy. */
    @Column(nullable = false)
    private String supertype;

    @Column(columnDefinition = "text[]")
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> subtypes;

    private String rarity;

    /** Raw JSON value. Null for Trainer and Energy cards. */
    private String hp;

    @Column(columnDefinition = "text[]")
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> types;

    private String evolvesFrom;

    @Column(columnDefinition = "text[]")
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> evolvesTo;

    private Integer convertedRetreatCost;

    @Column(columnDefinition = "text[]")
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> retreatCost;

    @Column(columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private JsonNode attacks;

    @Column(columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private JsonNode weaknesses;

    @Column(columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private JsonNode resistances;

    @Column(columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private JsonNode abilities;

    @Column(columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private JsonNode rules;

    @Column(columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private JsonNode legalities;

    @Column(columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private JsonNode energyProfile;

    private String imageSmallUrl;
    private String imageLargeUrl;

    private String artist;
    private String flavorText;

    @Column(columnDefinition = "integer[]")
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<Integer> nationalPokedexNumbers;

    @Column(nullable = false, updatable = false, insertable = false)
    private LocalDateTime createdAt;
}
