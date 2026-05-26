package ar.edu.utn.frc.tup.piii.game.engine.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PlayerBoard {

    private Long userId;

    @Builder.Default
    private List<String> hand = new ArrayList<>();

    @Builder.Default
    private List<String> deck = new ArrayList<>();

    @Builder.Default
    private List<String> discardPile = new ArrayList<>();

    @Builder.Default
    private List<String> prizes = new ArrayList<>();

    private int prizesCount;
    private InPlayPokemon active;

    @Builder.Default
    private List<InPlayPokemon> bench = new ArrayList<>();

    @Builder.Default
    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    private Marker marker = new Marker();

    public List<InPlayPokemon> getAllPokemonInPlay() {
        List<InPlayPokemon> inPlay = new ArrayList<>();
        if (active != null) {
            inPlay.add(active);
        }
        inPlay.addAll(bench);
        return inPlay;
    }
}
