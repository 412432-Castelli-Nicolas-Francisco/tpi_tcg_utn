package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Tests covering HARD's trainer-playing heuristic. EASY/MEDIUM are also exercised
 * (as a regression) to verify they never produce trainer actions.
 */
class BotHardStrategyTrainerTest {

    private static final Long BOT_ID = 2L;
    private static final Long HUMAN_ID = 1L;

    // ── Regression: EASY/MEDIUM never play trainers ─────────────────────────

    @Test
    void easy_does_not_emit_trainer_actions_even_with_full_trainer_hand() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "potion", "Potion", "Item");
        addTrainerToHand(ctx, pb, "sycamore", "Professor Sycamore", "Supporter");
        addTrainerToHand(ctx, pb, "muscle", "Muscle Band", "Pokémon Tool");
        // Make Potion useful (damage exists)
        pb.getActive().setDamage(30);

        List<GameAction> actions = new BotEasyStrategy().getAvailableActions(ctx);
        assertThat(trainerActions(actions)).isEmpty();
    }

    @Test
    void medium_does_not_emit_trainer_actions_even_with_full_trainer_hand() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "potion", "Potion", "Item");
        addTrainerToHand(ctx, pb, "sycamore", "Professor Sycamore", "Supporter");
        pb.getActive().setDamage(30);

        List<GameAction> actions = new BotMediumStrategy().getAvailableActions(ctx);
        assertThat(trainerActions(actions)).isEmpty();
    }

    // ── HARD: Great Ball ────────────────────────────────────────────────────

    @Test
    void hard_plays_great_ball_when_pokemon_in_top7() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "gb", "Great Ball", "Item");
        registerCard(ctx, "yveltal", "Yveltal", "Pokémon", List.of("Basic"));
        pb.getDeck().add("yveltal");

        GameAction gbAction = firstTrainerFor(new BotHardStrategy(), ctx, "gb");

        assertThat(gbAction).isNotNull();
        assertThat(gbAction.type()).isEqualTo(ActionType.PLAY_ITEM);
        assertThat(gbAction.extra()).containsKey("selectedCardIds");
        @SuppressWarnings("unchecked")
        List<String> ids = (List<String>) gbAction.extra().get("selectedCardIds");
        assertThat(ids).containsExactly("yveltal");
    }

    @Test
    void hard_skips_great_ball_when_no_pokemon_in_top7() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "gb", "Great Ball", "Item");
        registerCard(ctx, "dark-energy", "Darkness Energy", "Energy", List.of("Basic"));
        pb.getDeck().add("dark-energy");

        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "gb")).isNull();
    }

    // ── HARD: Professor's Letter ────────────────────────────────────────────

    @Test
    void hard_plays_letter_when_basic_energy_in_deck() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "pl", "Professor's Letter", "Item");
        registerCard(ctx, "de1", "Darkness Energy", "Energy", List.of("Basic"));
        registerCard(ctx, "de2", "Darkness Energy", "Energy", List.of("Basic"));
        pb.getDeck().add("de1");
        pb.getDeck().add("de2");

        GameAction a = firstTrainerFor(new BotHardStrategy(), ctx, "pl");
        assertThat(a).isNotNull();
        @SuppressWarnings("unchecked")
        List<String> picks = (List<String>) a.extra().get("selectedCardIds");
        assertThat(picks).containsExactlyInAnyOrder("de1", "de2");
    }

    @Test
    void hard_skips_letter_when_only_special_energy_in_deck() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "pl", "Professor's Letter", "Item");
        registerCard(ctx, "dce", "Double Colorless Energy", "Energy", List.of("Special"));
        pb.getDeck().add("dce");

        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "pl")).isNull();
    }

    // ── HARD: Evosoda ───────────────────────────────────────────────────────

    @Test
    void hard_plays_evosoda_when_evolution_in_deck_matches_in_play() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "evo", "Evosoda", "Item");
        // Active is Zorua → Zoroark in deck evolves from Zorua
        pb.getActive().setName("Zorua");
        registerCardWithEvo(ctx, "zoroark", "Zoroark", "Pokémon", List.of("Stage 1"), "Zorua");
        pb.getDeck().add("zoroark");

        GameAction a = firstTrainerFor(new BotHardStrategy(), ctx, "evo");
        assertThat(a).isNotNull();
        @SuppressWarnings("unchecked")
        List<String> picks = (List<String>) a.extra().get("selectedCardIds");
        assertThat(picks).containsExactly("zoroark");
    }

    @Test
    void hard_skips_evosoda_when_evolution_does_not_match_anything_in_play() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "evo", "Evosoda", "Item");
        pb.getActive().setName("Sableye"); // Zoroark doesn't evolve from Sableye
        registerCardWithEvo(ctx, "zoroark", "Zoroark", "Pokémon", List.of("Stage 1"), "Zorua");
        pb.getDeck().add("zoroark");

        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "evo")).isNull();
    }

    // ── HARD: Super Potion ──────────────────────────────────────────────────

    @Test
    void hard_plays_super_potion_on_most_damaged_with_energy() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "sp", "Super Potion", "Item");
        pb.getActive().setDamage(80);
        pb.getActive().getAttachedEnergies().add("dark-attached");

        GameAction a = firstTrainerFor(new BotHardStrategy(), ctx, "sp");
        assertThat(a).isNotNull();
        assertThat(a.targetPokemonId()).isEqualTo(pb.getActive().getInstanceId());
    }

    @Test
    void hard_skips_super_potion_when_no_energy_attached() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "sp", "Super Potion", "Item");
        pb.getActive().setDamage(80);
        // No energies attached
        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "sp")).isNull();
    }

    @Test
    void hard_skips_super_potion_when_damage_below_threshold() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "sp", "Super Potion", "Item");
        pb.getActive().setDamage(30); // below 60 threshold
        pb.getActive().getAttachedEnergies().add("dark-attached");
        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "sp")).isNull();
    }

    // ── HARD: Max Revive ────────────────────────────────────────────────────

    @Test
    void hard_plays_max_revive_when_pokemon_in_discard_and_bench_has_room() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "mr", "Max Revive", "Item");
        registerCardWithHp(ctx, "yveltal-ex", "Yveltal-EX", "Pokémon", List.of("Basic"), "180");
        pb.getDiscardPile().add("yveltal-ex");

        GameAction a = firstTrainerFor(new BotHardStrategy(), ctx, "mr");
        assertThat(a).isNotNull();
        @SuppressWarnings("unchecked")
        List<String> picks = (List<String>) a.extra().get("selectedCardIds");
        assertThat(picks).containsExactly("yveltal-ex");
    }

    @Test
    void hard_skips_max_revive_when_bench_is_full() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "mr", "Max Revive", "Item");
        registerCardWithHp(ctx, "yveltal", "Yveltal", "Pokémon", List.of("Basic"), "130");
        pb.getDiscardPile().add("yveltal");
        for (int i = 0; i < 5; i++) {
            pb.getBench().add(plainPokemon("filler-" + i, 50));
        }
        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "mr")).isNull();
    }

    // ── HARD: Muscle Band ───────────────────────────────────────────────────

    @Test
    void hard_attaches_muscle_band_to_active_without_tool() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "mb", "Muscle Band", "Pokémon Tool");

        GameAction a = firstTrainerFor(new BotHardStrategy(), ctx, "mb");
        assertThat(a).isNotNull();
        assertThat(a.type()).isEqualTo(ActionType.PLAY_TOOL);
        assertThat(a.targetPokemonId()).isEqualTo(pb.getActive().getInstanceId());
    }

    @Test
    void hard_skips_muscle_band_when_active_already_has_tool() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "mb", "Muscle Band", "Pokémon Tool");
        pb.getActive().setAttachedTool("existing-tool");

        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "mb")).isNull();
    }

    // ── HARD: Hard Charm ────────────────────────────────────────────────────

    @Test
    void hard_attaches_hard_charm_to_highest_hp_without_tool() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "hc", "Hard Charm", "Pokémon Tool");
        // Active is 100 HP. Bench has 130 HP (higher).
        pb.getBench().add(plainPokemon("yveltal-bench", 130));

        GameAction a = firstTrainerFor(new BotHardStrategy(), ctx, "hc");
        assertThat(a).isNotNull();
        assertThat(a.targetPokemonId()).isEqualTo(pb.getBench().get(0).getInstanceId());
    }

    // ── HARD: Shadow Circle ─────────────────────────────────────────────────

    @Test
    void hard_plays_shadow_circle_when_darkness_pokemon_in_play_and_no_shadow_active() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "sc", "Shadow Circle", "Stadium");
        pb.getActive().setTypes(List.of("Darkness"));

        GameAction a = firstTrainerFor(new BotHardStrategy(), ctx, "sc");
        assertThat(a).isNotNull();
        assertThat(a.type()).isEqualTo(ActionType.PLAY_STADIUM);
    }

    @Test
    void hard_skips_shadow_circle_when_already_in_play() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "sc", "Shadow Circle", "Stadium");
        pb.getActive().setTypes(List.of("Darkness"));
        ctx.getBoard().setActiveStadiumCardId("sc"); // same cardId already active

        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "sc")).isNull();
    }

    @Test
    void hard_skips_shadow_circle_when_no_darkness_pokemon() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "sc", "Shadow Circle", "Stadium");
        pb.getActive().setTypes(List.of("Fighting"));
        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "sc")).isNull();
    }

    // ── HARD: Team Flare Grunt ──────────────────────────────────────────────

    @Test
    void hard_plays_team_flare_grunt_when_opponent_active_has_energy() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "tfg", "Team Flare Grunt", "Supporter");
        ctx.getOpponentBoard(BOT_ID).getActive().getAttachedEnergies().add("fire-1");

        GameAction a = firstTrainerFor(new BotHardStrategy(), ctx, "tfg");
        assertThat(a).isNotNull();
        assertThat(a.type()).isEqualTo(ActionType.PLAY_SUPPORTER);
    }

    @Test
    void hard_skips_team_flare_grunt_when_opponent_active_has_no_energy() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "tfg", "Team Flare Grunt", "Supporter");
        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "tfg")).isNull();
    }

    // ── HARD: Red Card ──────────────────────────────────────────────────────

    @Test
    void hard_plays_red_card_when_opponent_hand_is_large() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "rc", "Red Card", "Item");
        PlayerBoard opp = ctx.getOpponentBoard(BOT_ID);
        for (int i = 0; i < 5; i++) opp.getHand().add("opp-" + i);

        GameAction a = firstTrainerFor(new BotHardStrategy(), ctx, "rc");
        assertThat(a).isNotNull();
        assertThat(a.type()).isEqualTo(ActionType.PLAY_ITEM);
    }

    @Test
    void hard_skips_red_card_when_opponent_hand_is_small() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "rc", "Red Card", "Item");
        PlayerBoard opp = ctx.getOpponentBoard(BOT_ID);
        for (int i = 0; i < 3; i++) opp.getHand().add("opp-" + i); // below threshold

        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "rc")).isNull();
    }

    // ── HARD: Professor Sycamore ────────────────────────────────────────────

    @Test
    void hard_plays_sycamore_when_hand_is_small() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "syc", "Professor Sycamore", "Supporter");
        // Hand has 1 other card → small (<=2)
        addTrainerToHand(ctx, pb, "filler-1", "Darkness Energy", null);

        GameAction a = firstTrainerFor(new BotHardStrategy(), ctx, "syc");
        assertThat(a).isNotNull();
        assertThat(a.type()).isEqualTo(ActionType.PLAY_SUPPORTER);
    }

    @Test
    void hard_skips_sycamore_when_hand_is_large() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "syc", "Professor Sycamore", "Supporter");
        for (int i = 0; i < 4; i++) addTrainerToHand(ctx, pb, "f" + i, "filler", null);

        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "syc")).isNull();
    }

    @Test
    void hard_skips_supporters_when_supporter_already_played() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "syc", "Professor Sycamore", "Supporter");
        addTrainerToHand(ctx, pb, "filler-1", "filler", null);
        ctx.setSupporterPlayedThisTurn(true);

        assertThat(firstTrainerFor(new BotHardStrategy(), ctx, "syc")).isNull();
    }

    // ── Priority: Search runs before Supporter ──────────────────────────────

    @Test
    void hard_prioritizes_great_ball_over_sycamore_in_same_turn() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "gb", "Great Ball", "Item");
        addTrainerToHand(ctx, pb, "syc", "Professor Sycamore", "Supporter");
        registerCard(ctx, "yveltal", "Yveltal", "Pokémon", List.of("Basic"));
        pb.getDeck().add("yveltal");

        // chooseAction should pick the trainer; Great Ball comes before Sycamore in priority order.
        GameAction chosen = new BotHardStrategy().chooseAction(ctx);
        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_ITEM);
        assertThat(chosen.cardId()).isEqualTo("gb");
    }

    // ── Shauna ───────────────────────────────────────────────────────────────

    @Test
    void hard_plays_shauna_when_hand_is_small() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "shauna", "Shauna", "Supporter");
        // Only Shauna in hand (0 other cards) — below threshold of 3

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);
        assertThat(trainerActions(actions)).anyMatch(a -> "shauna".equals(a.cardId()));
    }

    @Test
    void hard_skips_shauna_when_hand_is_large() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "shauna", "Shauna", "Supporter");
        for (int i = 0; i < 4; i++) addTrainerToHand(ctx, pb, "fill" + i, "filler", null);

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);
        assertThat(trainerActions(actions)).noneMatch(a -> "shauna".equals(a.cardId()));
    }

    // ── trainerActions null-guard ─────────────────────────────────────────────

    @Test
    void trainerActions_null_ctx_returns_empty() {
        List<GameAction> result = new BotHardStrategy().trainerActions(null, PlayerBoard.builder().userId(1L).build(), 1L);
        assertThat(result).isEmpty();
    }

    @Test
    void trainerActions_null_playerId_returns_empty() {
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        List<GameAction> result = new BotHardStrategy().trainerActions(ctx, pb, null);
        assertThat(result).isEmpty();
    }

    // ── greatBall fallback paths ──────────────────────────────────────────────

    @Test
    void hard_great_ball_falls_back_to_any_evolution_when_none_match_in_play() {
        // Deck has an evolution card but it doesn't evolve from anything in play
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "gb", "Great Ball", "Item");
        // Add an evolution card in top 7 of deck (not matching anything in play)
        registerCardWithEvo(ctx, "charmeleon", "Charmeleon", "Pokémon",
            List.of("Stage 1"), "Charmander");
        for (int i = 0; i < 6; i++) pb.getDeck().add(0, "charmeleon");
        pb.getDeck().add(0, "charmeleon");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);
        assertThat(trainerActions(actions)).anyMatch(a -> "gb".equals(a.cardId()));
    }

    @Test
    void hard_great_ball_falls_back_to_any_basic_pokemon_when_no_evolution_in_top7() {
        // Deck top-7 has a basic Pokémon but no evolution cards
        GameContext ctx = baseContext();
        PlayerBoard pb = ctx.getPlayerBoard(BOT_ID);
        addTrainerToHand(ctx, pb, "gb", "Great Ball", "Item");
        registerCard(ctx, "pika", "Pikachu", "Pokémon", List.of("Basic"));
        for (int i = 0; i < 7; i++) pb.getDeck().add(0, "pika");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);
        assertThat(trainerActions(actions)).anyMatch(a -> "gb".equals(a.cardId()));
    }

    // ── Helpers ─────────────────────────────────────────────────────────────

    private static List<GameAction> trainerActions(List<GameAction> actions) {
        return actions.stream().filter(a ->
            a.type() == ActionType.PLAY_ITEM
                || a.type() == ActionType.PLAY_SUPPORTER
                || a.type() == ActionType.PLAY_STADIUM
                || a.type() == ActionType.PLAY_TOOL
        ).toList();
    }

    private static GameAction firstTrainerFor(BotStrategy strat, GameContext ctx, String cardId) {
        return strat.getAvailableActions(ctx).stream()
            .filter(a -> a.cardId() != null && a.cardId().equals(cardId))
            .findFirst()
            .orElse(null);
    }

    private static GameContext baseContext() {
        InPlayPokemon botActive = plainPokemon("bot-active", 100);
        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(botActive)
            .build();
        InPlayPokemon humanActive = plainPokemon("human-active", 100);
        PlayerBoard humanBoard = PlayerBoard.builder()
            .userId(HUMAN_ID)
            .active(humanActive)
            .build();
        return GameContext.builder()
            .gameId(1L)
            .player1Id(HUMAN_ID)
            .player2Id(BOT_ID)
            .currentTurnPlayerId(BOT_ID)
            .matchType("PVE")
            .botDifficulty("HARD")
            .board(GameBoard.builder()
                .player1Board(humanBoard)
                .player2Board(botBoard)
                .build())
            .build();
    }

    private static InPlayPokemon plainPokemon(String id, int hp) {
        return InPlayPokemon.builder()
            .instanceId(id + "-inst")
            .cardId(id)
            .name(id)
            .maxHp(hp)
            .currentHp(hp)
            .attacks(new ArrayList<>(List.of(
                AttackDefinition.builder()
                    .name("Hit")
                    .cost(new ArrayList<>(List.of("Colorless")))
                    .damageType(DamageType.FIXED)
                    .baseDamage(20)
                    .build()
            )))
            .build();
    }

    private static void addTrainerToHand(GameContext ctx, PlayerBoard pb, String id, String name, String subtype) {
        pb.getHand().add(id);
        Card.CardBuilder b = Card.builder()
            .id(id).name(name)
            .supertype(subtype == null ? "Energy" : "Trainer");
        if (subtype != null) b.subtypes(List.of(subtype));
        ctx.getCardLookup().put(id, b.build());
    }

    private static void registerCard(GameContext ctx, String id, String name, String supertype, List<String> subtypes) {
        ctx.getCardLookup().put(id, Card.builder()
            .id(id).name(name).supertype(supertype).subtypes(subtypes).build());
    }

    private static void registerCardWithEvo(GameContext ctx, String id, String name, String supertype,
                                            List<String> subtypes, String evolvesFrom) {
        ctx.getCardLookup().put(id, Card.builder()
            .id(id).name(name).supertype(supertype).subtypes(subtypes).evolvesFrom(evolvesFrom).build());
    }

    private static void registerCardWithHp(GameContext ctx, String id, String name, String supertype,
                                           List<String> subtypes, String hp) {
        ctx.getCardLookup().put(id, Card.builder()
            .id(id).name(name).supertype(supertype).subtypes(subtypes).hp(hp).build());
    }
}
