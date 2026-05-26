package ar.edu.utn.frc.tup.piii.game.engine.model;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class GameModelCoverageTest {

    @Test
    void game_board_resolves_players_opponents_and_cards_in_play() {
        // Given
        InPlayPokemon active = pokemon("xy1-1");
        InPlayPokemon bench = pokemon("xy1-2");
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(1L)
            .active(active)
            .bench(List.of(bench))
            .build();
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(2L)
            .active(pokemon("xy1-3"))
            .build();
        GameBoard board = GameBoard.builder()
            .player1Board(player1)
            .player2Board(player2)
            .build();

        // When / Then
        assertThat(board.getBoard(1L)).isSameAs(player1);
        assertThat(board.getBoard(2L)).isSameAs(player2);
        assertThat(board.getOpponentBoard(1L)).isSameAs(player2);
        assertThat(board.getOpponentBoard(2L)).isSameAs(player1);
        assertThat(board.getAllCardsInPlay()).containsExactly("xy1-1", "xy1-2", "xy1-3");
        assertThatThrownBy(() -> board.getBoard(3L))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Player is not part of this game");
        assertThatThrownBy(() -> board.getOpponentBoard(3L))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Player is not part of this game");
    }

    @Test
    void player_board_returns_active_and_bench_pokemon() {
        // Given
        InPlayPokemon active = pokemon("xy1-1");
        InPlayPokemon bench = pokemon("xy1-2");
        PlayerBoard board = PlayerBoard.builder()
            .active(active)
            .bench(List.of(bench))
            .build();

        // When / Then
        assertThat(board.getAllPokemonInPlay()).containsExactly(active, bench);
    }

    @Test
    void in_play_pokemon_applies_damage_without_negative_hp() {
        // Given
        InPlayPokemon pokemon = InPlayPokemon.builder()
            .cardId("xy1-1")
            .maxHp(60)
            .currentHp(60)
            .build();

        // When
        pokemon.applyDamage(70);

        // Then
        assertThat(pokemon.getDamage()).isEqualTo(70);
        assertThat(pokemon.getCurrentHp()).isZero();
    }

    @Test
    void marker_checks_by_name_and_clears_matching_markers() {
        // Given
        Marker marker = new Marker();
        marker.addMarker("BLOCK_ITEMS", "xy1-55");
        marker.addMarker("BLOCK_ITEMS", "xy1-71");
        marker.addMarker("HARDEN", "xy1-4");

        // When
        marker.clearMarkersWithName("BLOCK_ITEMS");

        // Then
        assertThat(marker.hasMarker("BLOCK_ITEMS")).isFalse();
        assertThat(marker.hasMarker("HARDEN")).isTrue();
        assertThat(marker.getMarkers()).containsExactly(new Marker.MarkerEntry("HARDEN", "xy1-4"));
    }

    @Test
    void status_condition_values_are_available_for_state_serialization() {
        // When / Then
        assertThat(StatusCondition.values()).containsExactly(
            StatusCondition.POISONED,
            StatusCondition.BURNED,
            StatusCondition.ASLEEP,
            StatusCondition.PARALYZED,
            StatusCondition.CONFUSED
        );
    }

    private InPlayPokemon pokemon(String cardId) {
        return InPlayPokemon.builder()
            .cardId(cardId)
            .maxHp(60)
            .currentHp(60)
            .build();
    }
}
