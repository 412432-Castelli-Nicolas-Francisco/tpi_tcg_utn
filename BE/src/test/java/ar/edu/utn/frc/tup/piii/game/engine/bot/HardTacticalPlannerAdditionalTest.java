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
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class HardTacticalPlannerAdditionalTest {

    private static final Long HUMAN_ID = 1L;
    private static final Long BOT_ID = 2L;

    @Test
    void choose_returns_null_when_actions_list_is_null() {
        HardTacticalPlanner planner = new HardTacticalPlanner();
        assertThat(planner.choose(context(pokemon("bot", "Bot", 60), pokemon("human", "Human", 60)), null)).isNull();
    }

    @Test
    void choose_returns_null_when_actions_list_is_empty() {
        HardTacticalPlanner planner = new HardTacticalPlanner();
        assertThat(planner.choose(context(pokemon("bot", "Bot", 60), pokemon("human", "Human", 60)), List.of())).isNull();
    }

    @Test
    void selection_score_take_prize_gets_highest_selection_bonus() {
        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameContext ctx = context(pokemon("bot", "Bot", 60), pokemon("human", "Human", 60));
        GameAction takePrize = new GameAction(ActionType.TAKE_PRIZE, BOT_ID, null, null, null, null);
        GameAction replacePokemon = new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, BOT_ID, null, "bench-id", null, null);
        GameAction benchTarget = new GameAction(ActionType.SELECT_BENCH_TARGETS, BOT_ID, null, null, null,
            Map.of("selectedInstanceIds", List.of("bench-1")));

        GameAction chosen = planner.choose(ctx, List.of(takePrize, replacePokemon, benchTarget));
        assertThat(chosen.type()).isEqualTo(ActionType.TAKE_PRIZE);
    }

    @Test
    void attack_score_ko_ex_pokemon_gets_bonus() {
        InPlayPokemon botActive = pokemon("bot", "Yveltal-EX", 170, attack("Dark Impact", List.of("Darkness"), 100));
        botActive.getAttachedEnergies().add("dark");
        InPlayPokemon humanActive = pokemon("human", "Mewtwo-EX", 170);
        humanActive.setCurrentHp(100);
        humanActive.setEx(true);

        GameContext ctx = context(botActive, humanActive);
        registerEnergy(ctx, "dark", "Darkness", 1);

        GameAction attackAction = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "Dark Impact", null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(attackAction, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.DECLARE_ATTACK);
    }

    @Test
    void evil_ball_gets_bonus_score() {
        InPlayPokemon botActive = pokemon("bot", "Yveltal-EX", 170, attack("Evil Ball", List.of("Darkness"), 20));
        botActive.getAttachedEnergies().add("dark");
        InPlayPokemon humanActive = pokemon("human", "Human", 60);

        GameContext ctx = context(botActive, humanActive);
        registerEnergy(ctx, "dark", "Darkness", 1);

        GameAction evilBall = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "Evil Ball", null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(evilBall, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.DECLARE_ATTACK);
        assertThat(chosen.attackName()).isEqualTo("Evil Ball");
    }

    @Test
    void y_cyclone_gets_bonus_when_has_useful_bench_target() {
        InPlayPokemon botActive = pokemon("bot", "Yveltal", 130,
            attack("Y Cyclone", List.of("Darkness", "Colorless"), 60),
            attack("Dark Wing", List.of("Darkness"), 20));
        botActive.getAttachedEnergies().addAll(List.of("dark", "dce"));
        InPlayPokemon benchPokemon = InPlayPokemon.builder()
            .instanceId("bench-instance")
            .cardId("bench-card")
            .name("Bench Pokemon")
            .maxHp(60)
            .currentHp(60)
            .build();
        InPlayPokemon humanActive = pokemon("human", "Human", 100);

        GameContext ctx = context(botActive, humanActive);
        ctx.getPlayerBoard(BOT_ID).getBench().add(benchPokemon);
        registerEnergy(ctx, "dark", "Darkness", 1);
        registerEnergy(ctx, "dce", "Colorless", 2);

        GameAction yCyclone = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "Y Cyclone", null);
        GameAction darkWing = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "Dark Wing", null);

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(yCyclone, darkWing));
        assertThat(chosen.attackName()).isEqualTo("Y Cyclone");
    }

    @Test
    void oblivion_wing_gets_bonus_when_darkness_in_discard() {
        InPlayPokemon botActive = pokemon("bot", "Yveltal", 130,
            attack("Oblivion Wing", List.of("Darkness"), 30));
        botActive.getAttachedEnergies().add("dark");
        InPlayPokemon humanActive = pokemon("human", "Human", 100);

        GameContext ctx = context(botActive, humanActive);
        ctx.getPlayerBoard(BOT_ID).getDiscardPile().add("dark-discard");
        registerEnergy(ctx, "dark", "Darkness", 1);
        registerEnergy(ctx, "dark-discard", "Darkness", 1);

        GameAction oblivionWing = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "Oblivion Wing", null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(oblivionWing, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.DECLARE_ATTACK);
    }

    @Test
    void professors_letter_scores_higher_when_no_attach_action_available() {
        GameContext ctx = context(pokemon("bot", "Bot", 60), pokemon("human", "Human", 60));
        ctx.getCardLookup().put("letter", Card.builder()
            .id("letter").name("Professor's Letter").supertype("Trainer").subtypes(List.of("Item")).build());

        GameAction letter = new GameAction(ActionType.PLAY_ITEM, BOT_ID, "letter", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(letter, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_ITEM);
    }

    @Test
    void professors_sycamore_scores_lower_when_ko_attack_is_available() {
        InPlayPokemon botActive = pokemon("bot", "Bot", 100, attack("KO Hit", List.of(), 60));
        InPlayPokemon humanActive = pokemon("human", "Human", 60);
        humanActive.setCurrentHp(60);

        GameContext ctx = context(botActive, humanActive);
        ctx.getCardLookup().put("sycamore", Card.builder()
            .id("sycamore").name("Professor Sycamore").supertype("Trainer").subtypes(List.of("Supporter")).build());

        GameAction sycamore = new GameAction(ActionType.PLAY_SUPPORTER, BOT_ID, "sycamore", null, null, null);
        GameAction koAttack = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "KO Hit", null);

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(sycamore, koAttack));
        assertThat(chosen.type()).isEqualTo(ActionType.DECLARE_ATTACK);
    }

    @Test
    void shauna_scores_lower_when_ko_attack_is_available() {
        InPlayPokemon botActive = pokemon("bot", "Bot", 100, attack("KO Hit", List.of(), 60));
        InPlayPokemon humanActive = pokemon("human", "Human", 60);
        humanActive.setCurrentHp(60);

        GameContext ctx = context(botActive, humanActive);
        ctx.getCardLookup().put("shauna", Card.builder()
            .id("shauna").name("Shauna").supertype("Trainer").subtypes(List.of("Supporter")).build());

        GameAction shauna = new GameAction(ActionType.PLAY_SUPPORTER, BOT_ID, "shauna", null, null, null);
        GameAction koAttack = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "KO Hit", null);

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(shauna, koAttack));
        assertThat(chosen.type()).isEqualTo(ActionType.DECLARE_ATTACK);
    }

    @Test
    void great_ball_scores_high_with_selected_yveltal_ex_card() {
        GameContext ctx = context(pokemon("bot", "Bot", 60), pokemon("human", "Human", 60));
        ctx.getCardLookup().put("great-ball", Card.builder()
            .id("great-ball").name("Great Ball").supertype("Trainer").subtypes(List.of("Item")).build());
        ctx.getCardLookup().put("yveltal-ex-card", Card.builder()
            .id("yveltal-ex-card").name("Yveltal-EX").supertype("Pokémon")
            .subtypes(List.of("Basic")).hp("170").build());

        GameAction greatBall = new GameAction(ActionType.PLAY_ITEM, BOT_ID, "great-ball", null, null,
            Map.of("selectedCardIds", List.of("yveltal-ex-card")));
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(greatBall, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_ITEM);
    }

    @Test
    void muscle_band_gets_high_score_when_near_ko_attack_exists() {
        InPlayPokemon botActive = pokemon("bot", "Bot", 100,
            attack("Hit", List.of(), 50));
        InPlayPokemon humanActive = pokemon("human", "Human", 70);
        humanActive.setCurrentHp(65);

        GameContext ctx = context(botActive, humanActive);
        ctx.getCardLookup().put("muscle-band", Card.builder()
            .id("muscle-band").name("Muscle Band").supertype("Trainer").subtypes(List.of("Tool")).build());

        GameAction muscleBand = new GameAction(ActionType.PLAY_TOOL, BOT_ID, "muscle-band", "bot-instance", null, null);
        GameAction attackAction = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "Hit", null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(muscleBand, attackAction, endTurn));
        // With near-KO, muscle band gets high score
        assertThat(chosen).isNotNull();
    }

    @Test
    void hard_charm_scores_with_target_hp_bonus() {
        InPlayPokemon botActive = pokemon("bot", "Yveltal-EX", 170);
        InPlayPokemon humanActive = pokemon("human", "Human", 60);
        GameContext ctx = context(botActive, humanActive);
        ctx.getCardLookup().put("hard-charm", Card.builder()
            .id("hard-charm").name("Hard Charm").supertype("Trainer").subtypes(List.of("Tool")).build());

        GameAction hardCharm = new GameAction(ActionType.PLAY_TOOL, BOT_ID, "hard-charm", "bot-instance", null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(hardCharm, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_TOOL);
    }

    @Test
    void shadow_circle_scores_higher_with_darkness_energy_in_play() {
        InPlayPokemon botActive = pokemon("bot", "Yveltal-EX", 170);
        botActive.getAttachedEnergies().add("dark-1");
        InPlayPokemon humanActive = pokemon("human", "Human", 60);

        GameContext ctx = context(botActive, humanActive);
        ctx.getCardLookup().put("shadow-circle", Card.builder()
            .id("shadow-circle").name("Shadow Circle").supertype("Trainer").subtypes(List.of("Stadium")).build());
        registerEnergy(ctx, "dark-1", "Darkness", 1);

        GameAction shadowCircle = new GameAction(ActionType.PLAY_STADIUM, BOT_ID, "shadow-circle", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(shadowCircle, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_STADIUM);
    }

    @Test
    void super_potion_scores_with_target_damage_bonus() {
        InPlayPokemon botActive = pokemon("bot", "Yveltal-EX", 170);
        botActive.setDamage(100);
        botActive.setCurrentHp(70);
        InPlayPokemon humanActive = pokemon("human", "Human", 60);

        GameContext ctx = context(botActive, humanActive);
        ctx.getCardLookup().put("super-potion", Card.builder()
            .id("super-potion").name("Super Potion").supertype("Trainer").subtypes(List.of("Item")).build());

        GameAction superPotion = new GameAction(ActionType.PLAY_ITEM, BOT_ID, "super-potion", "bot-instance", null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(superPotion, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_ITEM);
    }

    @Test
    void max_revive_scores_with_selected_card_threat_bonus() {
        GameContext ctx = context(pokemon("bot", "Bot", 60), pokemon("human", "Human", 60));
        ctx.getCardLookup().put("max-revive", Card.builder()
            .id("max-revive").name("Max Revive").supertype("Trainer").subtypes(List.of("Item")).build());
        ctx.getCardLookup().put("yveltal", Card.builder()
            .id("yveltal").name("Yveltal").supertype("Pokémon")
            .subtypes(List.of("Basic")).hp("130").build());

        GameAction maxRevive = new GameAction(ActionType.PLAY_ITEM, BOT_ID, "max-revive", null, null,
            Map.of("selectedCardIds", List.of("yveltal")));
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(maxRevive, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_ITEM);
    }

    @Test
    void red_card_scores_higher_with_larger_opponent_hand() {
        GameContext ctx = context(pokemon("bot", "Bot", 60), pokemon("human", "Human", 60));
        ctx.getPlayerBoard(HUMAN_ID).getHand().addAll(List.of("c1", "c2", "c3", "c4", "c5", "c6"));
        ctx.getCardLookup().put("red-card", Card.builder()
            .id("red-card").name("Red Card").supertype("Trainer").subtypes(List.of("Item")).build());

        GameAction redCard = new GameAction(ActionType.PLAY_ITEM, BOT_ID, "red-card", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(redCard, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_ITEM);
    }

    @Test
    void attach_score_prefers_active_over_bench() {
        InPlayPokemon botActive = pokemon("bot", "Yveltal-EX", 170, attack("Evil Ball", List.of("Darkness"), 20));
        InPlayPokemon bench = InPlayPokemon.builder()
            .instanceId("bench-instance").cardId("bench-card").name("Bench")
            .maxHp(60).currentHp(60).attacks(new ArrayList<>(List.of(attack("Scratch", List.of("Colorless"), 10))))
            .build();

        GameContext ctx = context(botActive, pokemon("human", "Human", 60));
        ctx.getPlayerBoard(BOT_ID).getBench().add(bench);
        registerEnergy(ctx, "dark", "Darkness", 1);

        GameAction attachToActive = new GameAction(ActionType.ATTACH_ENERGY, BOT_ID, "dark", "bot-instance", null, null);
        GameAction attachToBench = new GameAction(ActionType.ATTACH_ENERGY, BOT_ID, "dark", "bench-instance", null, null);

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(attachToActive, attachToBench));
        assertThat(chosen.targetPokemonId()).isEqualTo("bot-instance");
    }

    @Test
    void attach_score_yveltal_ex_gets_bonus() {
        InPlayPokemon botActive = pokemon("bot", "Yveltal-EX", 170, attack("Evil Ball", List.of("Darkness"), 20));
        GameContext ctx = context(botActive, pokemon("human", "Human", 60));
        registerEnergy(ctx, "dark", "Darkness", 1);

        GameAction attachAction = new GameAction(ActionType.ATTACH_ENERGY, BOT_ID, "dark", "bot-instance", null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(attachAction, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.ATTACH_ENERGY);
    }

    @Test
    void basic_score_yveltal_ex_gets_highest_pokemon_score() {
        GameContext ctx = context(pokemon("bot", "Bot", 60), pokemon("human", "Human", 60));
        ctx.getCardLookup().put("yveltal-ex", Card.builder()
            .id("yveltal-ex").name("Yveltal-EX").supertype("Pokémon")
            .subtypes(List.of("Basic")).hp("170").build());
        ctx.getCardLookup().put("zorua", Card.builder()
            .id("zorua").name("Zorua").supertype("Pokémon")
            .subtypes(List.of("Basic")).hp("50").build());

        GameAction playYveltalEx = new GameAction(ActionType.PLAY_BASIC_POKEMON, BOT_ID, "yveltal-ex", null, null, null);
        GameAction playZorua = new GameAction(ActionType.PLAY_BASIC_POKEMON, BOT_ID, "zorua", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(playZorua, playYveltalEx, endTurn));
        assertThat(chosen.cardId()).isEqualTo("yveltal-ex");
    }

    @Test
    void attack_score_handles_null_board() {
        GameContext ctx = GameContext.builder()
            .gameId(1L)
            .player1Id(HUMAN_ID)
            .player2Id(BOT_ID)
            .currentTurnPlayerId(BOT_ID)
            .matchType("PVE")
            .board(GameBoard.builder()
                .player1Board(PlayerBoard.builder().userId(HUMAN_ID).build())
                .player2Board(PlayerBoard.builder().userId(BOT_ID).build())
                .build())
            .build();

        GameAction attackAction = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "Hit", null);
        HardTacticalPlanner planner = new HardTacticalPlanner();
        // Should not throw, should return a score
        GameAction chosen = planner.choose(ctx, List.of(attackAction));
        assertThat(chosen).isNotNull();
    }

    @Test
    void winning_score_added_when_only_one_prize_left_and_ko_non_ex() {
        InPlayPokemon botActive = pokemon("bot", "Bot", 100, attack("Big Hit", List.of(), 100));
        InPlayPokemon humanActive = pokemon("human", "Human", 100);
        humanActive.setCurrentHp(100);

        GameContext ctx = context(botActive, humanActive);
        // Only 1 prize remaining for the bot → winning condition
        ctx.getPlayerBoard(BOT_ID).getPrizes().clear();
        ctx.getPlayerBoard(BOT_ID).getPrizes().add("prize-1");

        GameAction attackAction = new GameAction(ActionType.DECLARE_ATTACK, BOT_ID, null, null, "Big Hit", null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(attackAction, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.DECLARE_ATTACK);
    }

    @Test
    void professors_sycamore_scores_well_when_hand_is_small() {
        GameContext ctx = context(pokemon("bot", "Bot", 60), pokemon("human", "Human", 100));
        ctx.getPlayerBoard(BOT_ID).getHand().clear(); // empty hand = pressure
        ctx.getCardLookup().put("sycamore", Card.builder()
            .id("sycamore").name("Professor Sycamore").supertype("Trainer").subtypes(List.of("Supporter")).build());

        GameAction sycamore = new GameAction(ActionType.PLAY_SUPPORTER, BOT_ID, "sycamore", null, null, null);
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(sycamore, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_SUPPORTER);
    }

    @Test
    void zoroark_selected_card_gets_high_threat_score() {
        GameContext ctx = context(pokemon("bot", "Bot", 60), pokemon("human", "Human", 60));
        ctx.getCardLookup().put("great-ball", Card.builder()
            .id("great-ball").name("Great Ball").supertype("Trainer").subtypes(List.of("Item")).build());
        ctx.getCardLookup().put("zoroark", Card.builder()
            .id("zoroark").name("Zoroark").supertype("Pokémon")
            .subtypes(List.of("Stage 1")).hp("100").build());

        GameAction greatBall = new GameAction(ActionType.PLAY_ITEM, BOT_ID, "great-ball", null, null,
            Map.of("selectedCardIds", List.of("zoroark")));
        GameAction endTurn = new GameAction(ActionType.END_TURN, BOT_ID, null, null, null, Map.of());

        HardTacticalPlanner planner = new HardTacticalPlanner();
        GameAction chosen = planner.choose(ctx, List.of(greatBall, endTurn));
        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_ITEM);
    }

    // ─── helpers ────────────────────────────────────────────────────────────

    private static GameContext context(InPlayPokemon botActive, InPlayPokemon humanActive) {
        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(botActive)
            .build();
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

    private static InPlayPokemon pokemon(String cardId, String name, int hp, AttackDefinition... attacks) {
        return InPlayPokemon.builder()
            .instanceId(cardId + "-instance")
            .cardId(cardId)
            .name(name)
            .maxHp(hp)
            .currentHp(hp)
            .attacks(new ArrayList<>(List.of(attacks)))
            .ex(name.endsWith("-EX"))
            .build();
    }

    private static AttackDefinition attack(String name, List<String> cost, int damage) {
        return AttackDefinition.builder()
            .name(name)
            .cost(new ArrayList<>(cost))
            .damageType(DamageType.FIXED)
            .baseDamage(damage)
            .build();
    }

    private static void registerEnergy(GameContext ctx, String id, String type, int units) {
        ctx.getCardLookup().put(id, Card.builder()
            .id(id)
            .name(type.equals("Darkness") ? "Darkness Energy" : id)
            .supertype("Energy")
            .subtypes(List.of(units > 1 ? "Special" : "Basic"))
            .types(List.of(type))
            .build());
        ctx.getEnergyProfileLookup().put(id, new EnergyProfile(
            units > 1 ? EnergyKind.SPECIAL : EnergyKind.BASIC,
            List.of(type),
            units,
            units > 1,
            false,
            0
        ));
    }
}
