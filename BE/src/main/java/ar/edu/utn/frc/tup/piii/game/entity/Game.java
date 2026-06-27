package ar.edu.utn.frc.tup.piii.game.entity;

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

/**
 * JPA entity for the `games` table (see V9__games.sql).
 * Persists high-level metadata about a match. The detailed in-memory state
 * lives in `GameContext` and is snapshotted JSONB-style in `game_state_snapshots`.
 */
@Entity
@Table(name = "games")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Game {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_type", nullable = false, length = 10)
    private String matchType;

    @Column(name = "room_code", length = 6)
    private String roomCode;

    @Column(name = "player1_id", nullable = false)
    private Long player1Id;

    @Column(name = "player1_deck_id", nullable = false)
    private Long player1DeckId;

    @Column(name = "player2_id")
    private Long player2Id;

    @Column(name = "player2_deck_id")
    private Long player2DeckId;

    @Column(name = "bot_difficulty", length = 10)
    private String botDifficulty;

    @Column(name = "bot_personality", length = 10)
    private String botPersonality;

    @Column(name = "bot_language", length = 2)
    @Builder.Default
    private String botLanguage = "es";

    @Column(nullable = false, length = 15)
    @Builder.Default
    private String status = "WAITING";

    @Column(name = "current_turn_player_id")
    private Long currentTurnPlayerId;

    @Column(name = "turn_number", nullable = false)
    @Builder.Default
    private Integer turnNumber = 0;

    @Column(name = "winner_id")
    private Long winnerId;

    @Column(name = "end_reason", length = 20)
    private String endReason;

    @Column(name = "consecutive_timeouts_p1", nullable = false)
    @Builder.Default
    private Integer consecutiveTimeoutsP1 = 0;

    @Column(name = "consecutive_timeouts_p2", nullable = false)
    @Builder.Default
    private Integer consecutiveTimeoutsP2 = 0;

    @Column(name = "next_timeout_at")
    private LocalDateTime nextTimeoutAt;

    @Column(name = "turn_deadline_at")
    private LocalDateTime turnDeadlineAt;

    @Column(name = "disconnected_player_id")
    private Long disconnectedPlayerId;

    @Column(name = "disconnect_started_at")
    private LocalDateTime disconnectStartedAt;

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    @Column(name = "created_at", nullable = false, updatable = false, insertable = false)
    private LocalDateTime createdAt;
}
