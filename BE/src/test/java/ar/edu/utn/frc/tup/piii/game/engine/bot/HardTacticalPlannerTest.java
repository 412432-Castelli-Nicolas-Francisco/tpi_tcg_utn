package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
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

class HardTacticalPlannerTest {

    private static final Long HUMAN_ID = 1L;
    private static final Long BOT_ID = 2L;

    @Test
    void hard_prioritizes_knockout_attack_over_setup_trainer() {
        GameContext ctx = context(
            pokemon("xy1-79", "Yveltal-EX", 170,
                attack("Evil Ball", List.of("Darkness", "Colorless"), 20)),
            pokemon("human-active", "Human Active", 60)
        );
        PlayerBoard bot = ctx.getPlayerBoard(BOT_ID);
        bot.getActive().getAttachedEnergies().addAll(List.of("dark", "dce"));
        bot.getHand().add("sycamore");
        registerEnergy(ctx, "dark", "Darkness", 1);
        registerEnergy(ctx, "dce", "Colorless", 2);
        registerTrainer(ctx, "sycamore", "Professor Sycamore", "Supporter");

        GameAction chosen = new BotHardStrategy().chooseAction(ctx);

        assertThat(chosen.type()).isEqualTo(ActionType.DECLARE_ATTACK);
        assertThat(chosen.attackName()).isEqualTo("Evil Ball");
    }

    @Test
    void hard_uses_search_trainer_before_energy_when_trainer_finds_needed_energy() {
        GameContext ctx = context(
            pokemon("xy1-79", "Yveltal-EX", 170,
                attack("Evil Ball", List.of("Darkness", "Colorless"), 20)),
            pokemon("human-active", "Human Active", 120)
        );
        PlayerBoard bot = ctx.getPlayerBoard(BOT_ID);
        bot.getHand().add("letter");
        bot.getDeck().addAll(List.of("dark-1", "dark-2"));
        registerTrainer(ctx, "letter", "Professor's Letter", "Item");
        registerEnergy(ctx, "dark-1", "Darkness", 1);
        registerEnergy(ctx, "dark-2", "Darkness", 1);

        GameAction chosen = new BotHardStrategy().chooseAction(ctx);

        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_ITEM);
        assertThat(chosen.cardId()).isEqualTo("letter");
    }

    @Test
    void hard_uses_disruption_when_visible_opponent_energy_is_a_threat() {
        GameContext ctx = context(
            pokemon("xy1-68", "Sableye", 80,
                attack("Filch", List.of("Colorless"), 0)),
            pokemon("human-active", "Human Active", 150)
        );
        PlayerBoard bot = ctx.getPlayerBoard(BOT_ID);
        PlayerBoard opponent = ctx.getOpponentBoard(BOT_ID);
        bot.getHand().addAll(List.of("team-flare", "dark"));
        opponent.getActive().getAttachedEnergies().addAll(List.of("opp-energy-1", "opp-energy-2"));
        registerTrainer(ctx, "team-flare", "Team Flare Grunt", "Supporter");
        registerEnergy(ctx, "dark", "Darkness", 1);
        registerEnergy(ctx, "opp-energy-1", "Fire", 1);
        registerEnergy(ctx, "opp-energy-2", "Fire", 1);

        GameAction chosen = new BotHardStrategy().chooseAction(ctx);

        assertThat(chosen.type()).isEqualTo(ActionType.PLAY_SUPPORTER);
        assertThat(chosen.cardId()).isEqualTo("team-flare");
    }

    @Test
    void hard_red_card_scoring_uses_visible_hand_count_not_hidden_card_identities() {
        GameContext left = redCardContext(List.of("secret-a", "secret-b", "secret-c", "secret-d", "secret-e"));
        GameContext right = redCardContext(List.of("other-1", "other-2", "other-3", "other-4", "other-5"));

        GameAction leftChoice = new BotHardStrategy().chooseAction(left);
        GameAction rightChoice = new BotHardStrategy().chooseAction(right);

        assertThat(leftChoice.type()).isEqualTo(ActionType.PLAY_ITEM);
        assertThat(rightChoice.type()).isEqualTo(ActionType.PLAY_ITEM);
        assertThat(leftChoice.cardId()).isEqualTo("red-card");
        assertThat(rightChoice.cardId()).isEqualTo("red-card");
    }

    @Test
    void bot_turn_service_uses_hard_tactical_choice_instead_of_legacy_fixed_order() {
        GameContext ctx = context(
            pokemon("xy1-79", "Yveltal-EX", 170,
                attack("Evil Ball", List.of("Darkness", "Colorless"), 20)),
            pokemon("human-active", "Human Active", 60)
        );
        PlayerBoard bot = ctx.getPlayerBoard(BOT_ID);
        bot.getActive().getAttachedEnergies().addAll(List.of("dark", "dce"));
        bot.getHand().add("zorua");
        registerEnergy(ctx, "dark", "Darkness", 1);
        registerEnergy(ctx, "dce", "Colorless", 2);
        registerPokemon(ctx, "zorua", "Zorua", "Basic", 50);

        List<GameAction> executed = new ArrayList<>();
        BotTurnService service = new BotTurnService(
            new BotHardStrategy(),
            (context, action) -> {
                executed.add(action);
                context.setFinished(true);
                return GameActionResult.success(List.of());
            },
            millis -> { },
            new java.util.Random(1)
        );

        GameActionResult result = service.executeBotTurn(ctx);

        assertThat(result.success()).isTrue();
        assertThat(executed).extracting(GameAction::type)
            .containsExactly(ActionType.DECLARE_ATTACK);
    }

    private static GameContext redCardContext(List<String> hiddenOpponentHand) {
        GameContext ctx = context(
            pokemon("xy1-68", "Sableye", 80,
                attack("Filch", List.of("Colorless"), 0)),
            pokemon("human-active", "Human Active", 150)
        );
        PlayerBoard bot = ctx.getPlayerBoard(BOT_ID);
        PlayerBoard opponent = ctx.getOpponentBoard(BOT_ID);
        bot.getHand().add("red-card");
        opponent.getHand().addAll(hiddenOpponentHand);
        registerTrainer(ctx, "red-card", "Red Card", "Item");
        return ctx;
    }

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

    private static void registerTrainer(GameContext ctx, String id, String name, String subtype) {
        ctx.getCardLookup().put(id, Card.builder()
            .id(id)
            .name(name)
            .supertype("Trainer")
            .subtypes(List.of(subtype))
            .build());
    }

    private static void registerPokemon(GameContext ctx, String id, String name, String subtype, int hp) {
        ctx.getCardLookup().put(id, Card.builder()
            .id(id)
            .name(name)
            .supertype("Pokémon")
            .subtypes(List.of(subtype))
            .hp(Integer.toString(hp))
            .build());
    }

    private static void registerEnergy(GameContext ctx, String id, String type, int units) {
        ctx.getCardLookup().put(id, Card.builder()
            .id(id)
            .name("Darkness".equals(type) ? "Darkness Energy" : id)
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
