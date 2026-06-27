package ar.edu.utn.frc.tup.piii.game.engine;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.state.PendingMulliganReveal;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class GameStateDTOTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;
    private static final Long GAME_ID = 99L;

    @Test
    void fromContext_buildsBasicDto() {
        GameContext ctx = GameContext.builder()
                .gameId(GAME_ID)
                .currentStateName("MAIN_PHASE")
                .currentTurnPlayerId(P1)
                .turnNumber(3)
                .finished(false)
                .matchType("QUEUE")
                .build();

        GameStateDTO dto = GameStateDTO.fromContext(ctx);

        assertThat(dto.getGameId()).isEqualTo(GAME_ID);
        assertThat(dto.getCurrentStateName()).isEqualTo("MAIN_PHASE");
        assertThat(dto.getCurrentTurnPlayerId()).isEqualTo(P1);
        assertThat(dto.getTurnNumber()).isEqualTo(3);
        assertThat(dto.isFinished()).isFalse();
        assertThat(dto.getMatchType()).isEqualTo("QUEUE");
    }

    @Test
    void fromContext_withNullBoard_producesNullPlayerStates() {
        GameContext ctx = GameContext.builder()
                .gameId(GAME_ID)
                .board(null)
                .build();

        GameStateDTO dto = GameStateDTO.fromContext(ctx);

        assertThat(dto.getPlayer1()).isNull();
        assertThat(dto.getPlayer2()).isNull();
    }

    @Test
    void fromContext_withBoard_buildsPlayerStates() {
        PlayerBoard board1 = PlayerBoard.builder()
                .userId(P1)
                .hand(new ArrayList<>(List.of("card-1", "card-2")))
                .deck(new ArrayList<>(List.of("card-3")))
                .prizes(new ArrayList<>(List.of("card-4", "card-5")))
                .active(pkmn("Pikachu"))
                .bench(new ArrayList<>())
                .discardPile(new ArrayList<>())
                .build();
        PlayerBoard board2 = PlayerBoard.builder()
                .userId(P2)
                .hand(new ArrayList<>(List.of("card-10")))
                .deck(new ArrayList<>(List.of("card-11", "card-12")))
                .prizes(new ArrayList<>(List.of("card-13")))
                .active(pkmn("Squirtle"))
                .bench(new ArrayList<>())
                .discardPile(new ArrayList<>())
                .build();

        GameBoard gameBoard = new GameBoard();
        gameBoard.setPlayer1Board(board1);
        gameBoard.setPlayer2Board(board2);

        GameContext ctx = GameContext.builder()
                .gameId(GAME_ID)
                .player1Id(P1)
                .player2Id(P2)
                .board(gameBoard)
                .energyProfileLookup(new HashMap<>())
                .cardLookup(new HashMap<>())
                .build();

        GameStateDTO dto = GameStateDTO.fromContext(ctx);

        assertThat(dto.getPlayer1()).isNotNull();
        assertThat(dto.getPlayer1().getUserId()).isEqualTo(P1);
        assertThat(dto.getPlayer1().getHandCount()).isEqualTo(2);
        assertThat(dto.getPlayer1().getDeckSize()).isEqualTo(1);
        assertThat(dto.getPlayer1().getPrizesCount()).isEqualTo(2);
        assertThat(dto.getPlayer2()).isNotNull();
        assertThat(dto.getPlayer2().getUserId()).isEqualTo(P2);
    }

    @Test
    void fromBoard_returnsNull_whenBoardIsNull() {
        GameStateDTO.PlayerStateDTO result = GameStateDTO.fromBoard(null, null, null, null);

        assertThat(result).isNull();
    }

    @Test
    void fromBoard_buildsEnergySummaries_whenActiveHasEnergies() {
        InPlayPokemon active = InPlayPokemon.builder()
                .instanceId("pika-iid")
                .cardId("pika-card")
                .name("Pikachu")
                .maxHp(60).currentHp(60)
                .attachedEnergies(new ArrayList<>(List.of("energy-1")))
                .build();
        PlayerBoard board = PlayerBoard.builder()
                .userId(P1)
                .hand(new ArrayList<>())
                .deck(new ArrayList<>())
                .prizes(new ArrayList<>())
                .active(active)
                .bench(new ArrayList<>())
                .discardPile(new ArrayList<>())
                .build();

        EnergyProfile profile = new EnergyProfile(
                EnergyKind.BASIC, List.of("Lightning"), 1, false, false, 0);
        Map<String, EnergyProfile> profiles = Map.of("energy-1", profile);

        Card card = new Card();
        card.setId("energy-1");
        card.setName("Lightning Energy");
        Map<String, Card> cardLookup = Map.of("energy-1", card);

        GameStateDTO.PlayerStateDTO result = GameStateDTO.fromBoard(board, profiles, cardLookup, null);

        assertThat(result).isNotNull();
        assertThat(result.getActiveEnergySummaries()).hasSize(1);
        assertThat(result.getActiveEnergySummaries().get(0).name()).isEqualTo("Lightning Energy");
        assertThat(result.getActiveEnergySummaries().get(0).kind()).isEqualTo("BASIC");
    }

    @Test
    void fromBoard_buildsBenchEnergySummaries_withMultipleUnitsAndDuplicateCards() {
        InPlayPokemon benched = InPlayPokemon.builder()
                .instanceId("yveltal-iid")
                .cardId("xy1-79")
                .name("Yveltal-EX")
                .maxHp(170).currentHp(170)
                .attachedEnergies(new ArrayList<>(List.of("dce", "dark", "dark")))
                .build();
        PlayerBoard board = PlayerBoard.builder()
                .userId(P1)
                .hand(new ArrayList<>())
                .deck(new ArrayList<>())
                .prizes(new ArrayList<>())
                .bench(new ArrayList<>(List.of(benched)))
                .discardPile(new ArrayList<>())
                .build();

        EnergyProfile doubleColorless = new EnergyProfile(
                EnergyKind.SPECIAL, List.of("Colorless"), 2, true, false, 0);
        EnergyProfile darkness = new EnergyProfile(
                EnergyKind.BASIC, List.of("Darkness"), 1, false, false, 0);
        Card dceCard = new Card();
        dceCard.setId("dce");
        dceCard.setName("Double Colorless Energy");
        Card darkCard = new Card();
        darkCard.setId("dark");
        darkCard.setName("Darkness Energy");

        GameStateDTO.PlayerStateDTO result = GameStateDTO.fromBoard(
                board,
                Map.of("dce", doubleColorless, "dark", darkness),
                Map.of("dce", dceCard, "dark", darkCard),
                null);

        assertThat(result.getBenchEnergySummaries()).containsKey("yveltal-iid");
        assertThat(result.getBenchEnergySummaries().get("yveltal-iid"))
                .extracting(AttachedEnergySummary::units)
                .containsExactly(2, 1, 1);
    }

    @Test
    void fromBoard_unknownEnergy_whenProfileNotFound() {
        InPlayPokemon active = InPlayPokemon.builder()
                .instanceId("pika-iid")
                .cardId("pika-card")
                .name("Pikachu")
                .maxHp(60).currentHp(60)
                .attachedEnergies(new ArrayList<>(List.of("unknown-energy")))
                .build();
        PlayerBoard board = PlayerBoard.builder()
                .userId(P1)
                .hand(new ArrayList<>())
                .deck(new ArrayList<>())
                .prizes(new ArrayList<>())
                .active(active)
                .bench(new ArrayList<>())
                .discardPile(new ArrayList<>())
                .build();

        GameStateDTO.PlayerStateDTO result = GameStateDTO.fromBoard(
                board, new HashMap<>(), new HashMap<>(), null);

        assertThat(result.getActiveEnergySummaries()).hasSize(1);
        assertThat(result.getActiveEnergySummaries().get(0).kind()).isEqualTo("UNKNOWN");
        assertThat(result.getActiveEnergySummaries().get(0).name()).isEqualTo("unknown-energy");
    }

    @Test
    void fromBoard_emptyEnergySummaries_whenActiveIsNull() {
        PlayerBoard board = PlayerBoard.builder()
                .userId(P1)
                .hand(new ArrayList<>())
                .deck(new ArrayList<>())
                .prizes(new ArrayList<>())
                .active(null)
                .bench(new ArrayList<>())
                .discardPile(new ArrayList<>())
                .build();

        GameStateDTO.PlayerStateDTO result = GameStateDTO.fromBoard(
                board, new HashMap<>(), new HashMap<>(), null);

        assertThat(result.getActiveEnergySummaries()).isEmpty();
    }

    @Test
    void fromBoard_emptyEnergySummaries_whenNoEnergiesAttached() {
        InPlayPokemon active = InPlayPokemon.builder()
                .instanceId("pika-iid")
                .cardId("pika-card")
                .name("Pikachu")
                .maxHp(60).currentHp(60)
                .attachedEnergies(null)
                .build();
        PlayerBoard board = PlayerBoard.builder()
                .userId(P1)
                .hand(new ArrayList<>())
                .deck(new ArrayList<>())
                .prizes(new ArrayList<>())
                .active(active)
                .bench(new ArrayList<>())
                .discardPile(new ArrayList<>())
                .build();

        GameStateDTO.PlayerStateDTO result = GameStateDTO.fromBoard(
                board, new HashMap<>(), new HashMap<>(), null);

        assertThat(result.getActiveEnergySummaries()).isEmpty();
    }

    @Test
    void fromContext_withPendingMulliganReveals() {
        PendingMulliganReveal reveal = PendingMulliganReveal.builder()
                .revealId("rev-1")
                .playerId(P1)
                .mulliganCount(1)
                .handCards(List.of("card-a", "card-b"))
                .deadlineEpochMs(System.currentTimeMillis() + 10000)
                .build();
        Map<Long, PendingMulliganReveal> reveals = new HashMap<>();
        reveals.put(P1, reveal);

        GameContext ctx = GameContext.builder()
                .gameId(GAME_ID)
                .pendingMulliganReveals(reveals)
                .build();

        GameStateDTO dto = GameStateDTO.fromContext(ctx);

        assertThat(dto.getPendingMulliganReveals()).hasSize(1);
        assertThat(dto.getPendingMulliganReveals().get(0).getRevealId()).isEqualTo("rev-1");
        assertThat(dto.getPendingMulliganReveals().get(0).getPlayerId()).isEqualTo(P1);
        assertThat(dto.getPendingMulliganReveals().get(0).getMulliganCount()).isEqualTo(1);
        assertThat(dto.getPendingMulliganReveals().get(0).getHandCards()).containsExactly("card-a", "card-b");
    }

    @Test
    void fromContext_nullPendingMulliganReveals_producesNull() {
        GameContext ctx = GameContext.builder()
                .gameId(GAME_ID)
                .pendingMulliganReveals(null)
                .build();

        GameStateDTO dto = GameStateDTO.fromContext(ctx);

        assertThat(dto.getPendingMulliganReveals()).isNull();
    }

    @Test
    void fromContext_emptyPendingMulliganReveals_producesNull() {
        GameContext ctx = GameContext.builder()
                .gameId(GAME_ID)
                .pendingMulliganReveals(new HashMap<>())
                .build();

        GameStateDTO dto = GameStateDTO.fromContext(ctx);

        assertThat(dto.getPendingMulliganReveals()).isNull();
    }

    @Test
    void fromContext_mapsStadiumFields() {
        GameBoard gameBoard = new GameBoard();
        gameBoard.setActiveStadiumCardId("stadium-1");
        gameBoard.setActiveStadiumOwnerId(P1);

        GameContext ctx = GameContext.builder()
                .gameId(GAME_ID)
                .board(gameBoard)
                .build();

        GameStateDTO dto = GameStateDTO.fromContext(ctx);

        assertThat(dto.getActiveStadiumCardId()).isEqualTo("stadium-1");
        assertThat(dto.getActiveStadiumOwnerId()).isEqualTo(P1);
    }

    @Test
    void fromBoard_withNullProfiles_usesCardIdAsName() {
        InPlayPokemon active = InPlayPokemon.builder()
                .instanceId("pika-iid")
                .cardId("pika-card")
                .name("Pikachu")
                .maxHp(60).currentHp(60)
                .attachedEnergies(new ArrayList<>(List.of("energy-1")))
                .build();
        PlayerBoard board = PlayerBoard.builder()
                .userId(P1)
                .hand(new ArrayList<>())
                .deck(new ArrayList<>())
                .prizes(new ArrayList<>())
                .active(active)
                .bench(new ArrayList<>())
                .discardPile(new ArrayList<>())
                .build();

        GameStateDTO.PlayerStateDTO result = GameStateDTO.fromBoard(board, null, null, null);

        assertThat(result.getActiveEnergySummaries()).hasSize(1);
        assertThat(result.getActiveEnergySummaries().get(0).kind()).isEqualTo("UNKNOWN");
        assertThat(result.getActiveEnergySummaries().get(0).name()).isEqualTo("energy-1");
    }

    private InPlayPokemon pkmn(String name) {
        return InPlayPokemon.builder()
                .instanceId(name + "-iid")
                .cardId(name + "-card")
                .name(name)
                .maxHp(100).currentHp(100)
                .attachedEnergies(new ArrayList<>())
                .build();
    }
}
