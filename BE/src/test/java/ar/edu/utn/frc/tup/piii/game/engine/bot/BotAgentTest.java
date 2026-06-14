package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingEnergyMove;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;

import static org.assertj.core.api.Assertions.assertThat;

class BotAgentTest {

    private static final Long BOT_ID = 2L;
    private static final Long HUMAN_ID = 1L;

    @Test
    void get_available_actions_never_returns_empty_on_main_turn_and_includes_end_turn() {
        // Given
        GameContext context = contextWithBotBoard(botBoardWithActive());
        BotAgent agent = new BotAgent(new BotEasyStrategy(new Random(1)));

        // When
        List<GameAction> actions = agent.getAvailableActions(context);

        // Then
        assertThat(actions).isNotEmpty();
        assertThat(actions).anyMatch(action -> action.type() == ActionType.END_TURN);
    }

    @Test
    void get_available_actions_only_includes_basic_non_restored_pokemon_for_bench() {
        // Given
        PlayerBoard botBoard = botBoardWithActive();
        botBoard.getHand().addAll(List.of("basic", "stage1", "restored", "energy"));
        GameContext context = contextWithBotBoard(botBoard);
        register(context, basicPokemon("basic"));
        register(context, stageOnePokemon("stage1"));
        register(context, restoredPokemon("restored"));
        register(context, energy("energy", "Fire"));

        // When
        List<GameAction> actions = new BotAgent().getAvailableActions(context);

        // Then
        assertThat(actions)
            .filteredOn(action -> action.type() == ActionType.PLAY_BASIC_POKEMON)
            .extracting(GameAction::cardId)
            .containsExactly("basic");
    }

    @Test
    void get_available_actions_does_not_attach_energy_twice() {
        // Given
        PlayerBoard botBoard = botBoardWithActive();
        botBoard.getHand().add("fire-energy");
        GameContext context = contextWithBotBoard(botBoard);
        context.setEnergyAttachedThisTurn(true);
        register(context, energy("fire-energy", "Fire"));

        // When
        List<GameAction> actions = new BotAgent().getAvailableActions(context);

        // Then
        assertThat(actions).noneMatch(action -> action.type() == ActionType.ATTACH_ENERGY);
    }

    @Test
    void get_available_actions_includes_only_attacks_with_affordable_energy() {
        // Given
        InPlayPokemon active = activePokemon();
        active.setAttacks(List.of(
            attack("Flame Hit", List.of("Fire")),
            attack("Heavy Hit", List.of("Colorless", "Colorless")),
            attack("Water Hit", List.of("Water"))
        ));
        active.getAttachedEnergies().add("fire-energy");
        active.getAttachedEnergies().add(EnergyRequirementValidator.DOUBLE_COLORLESS_ENERGY_ID);
        GameContext context = contextWithBotBoard(botBoard(active));
        register(context, energy("fire-energy", "Fire"));
        register(context, energy(EnergyRequirementValidator.DOUBLE_COLORLESS_ENERGY_ID, "Colorless"));

        // When
        List<GameAction> actions = new BotAgent().getAvailableActions(context);

        // Then
        assertThat(actions)
            .filteredOn(action -> action.type() == ActionType.DECLARE_ATTACK)
            .extracting(GameAction::attackName)
            .containsExactlyInAnyOrder("Flame Hit", "Heavy Hit");
    }

    @Test
    void get_available_actions_excludes_attacks_when_status_or_first_turn_blocks_attack() {
        // Given
        InPlayPokemon active = activePokemon();
        active.setAttacks(List.of(attack("Hit", List.of())));
        active.getStatusConditions().add(StatusCondition.PARALYZED);
        GameContext context = contextWithBotBoard(botBoard(active));

        // When
        List<GameAction> actions = new BotAgent().getAvailableActions(context);

        // Then
        assertThat(actions).noneMatch(action -> action.type() == ActionType.DECLARE_ATTACK);

        // When
        active.getStatusConditions().clear();
        context.setFirstTurnAttackBlocked(true);
        actions = new BotAgent().getAvailableActions(context);

        // Then
        assertThat(actions).noneMatch(action -> action.type() == ActionType.DECLARE_ATTACK);
    }

    @Test
    void get_available_actions_respects_card_handler_attack_blocks() {
        // Given
        InPlayPokemon active = activePokemon();
        active.setAttacks(List.of(attack("Blocked Hit", List.of())));
        CardHandler blocker = new CardHandler() {
            @Override
            public String getCardId() {
                return active.getCardId();
            }

            @Override
            public void onBeforeAttackDeclared(AttackValidationContext attackContext, GameContext context) {
                throw new GameActionBlockedException("Attack blocked");
            }
        };
        BotEasyStrategy strategy = new BotEasyStrategy(
            new Random(1),
            new EnergyRequirementValidator(),
            new CardHandlerRegistry(List.of(blocker))
        );

        // When
        List<GameAction> actions = new BotAgent(strategy).getAvailableActions(contextWithBotBoard(botBoard(active)));

        // Then
        assertThat(actions).noneMatch(action -> action.type() == ActionType.DECLARE_ATTACK);
    }

    @Test
    void awaiting_replacement_returns_only_replacement_actions() {
        // Given
        PlayerBoard botBoard = botBoardWithActive();
        InPlayPokemon bench = benchPokemon("bench-card");
        botBoard.getBench().add(bench);
        GameContext context = contextWithBotBoard(botBoard);
        context.setAwaitingReplacement(true);
        context.setAwaitingReplacementPlayerId(BOT_ID);

        // When
        List<GameAction> actions = new BotAgent().getAvailableActions(context);

        // Then
        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).type()).isEqualTo(ActionType.REPLACE_ACTIVE_AFTER_KO);
        assertThat(actions.get(0).targetPokemonId()).isEqualTo(bench.getInstanceId());
    }

    @Test
    void every_bot_difficulty_resolves_pending_y_cyclone_energy_move() {
        for (BotStrategy strategy : List.of(
            new BotEasyStrategy(new Random(1)),
            new BotMediumStrategy(new Random(1)),
            new BotHardStrategy(new Random(1))
        )) {
            InPlayPokemon active = activePokemon("xy1-79");
            active.getAttachedEnergies().addAll(List.of("dark", "dce"));
            PlayerBoard botBoard = botBoard(active);
            InPlayPokemon bench = benchPokemon("bench");
            botBoard.getBench().add(bench);
            GameContext context = contextWithBotBoard(botBoard);
            context.setAwaitingEnergyMoveSelection(true);
            context.setAwaitingEnergyMovePlayerId(BOT_ID);
            context.setPendingEnergyMove(PendingEnergyMove.builder()
                .attackerInstanceId(active.getInstanceId())
                .attackerCardId(active.getCardId())
                .defenderInstanceId(context.getOpponentBoard(BOT_ID).getActive().getInstanceId())
                .attackName("Y Cyclone")
                .availableEnergyIndices(List.of(0, 1))
                .availableTargetInstanceIds(List.of(bench.getInstanceId()))
                .build());

            List<GameAction> actions = strategy.getAvailableActions(context);

            assertThat(actions).singleElement().satisfies(action -> {
                assertThat(action.type()).isEqualTo(ActionType.SELECT_ENERGY_MOVE);
                assertThat(action.targetPokemonId()).isEqualTo(bench.getInstanceId());
                assertThat(action.extra()).containsKeys("energyIndex", "energyCardId", "targetPokemonId");
            });
        }
    }

    @Test
    void bot_turn_service_executes_basic_energy_and_attack_with_delay_between_actions() {
        // Given
        InPlayPokemon active = activePokemon();
        active.setAttacks(List.of(attack("Flame Hit", List.of("Fire"))));
        PlayerBoard botBoard = botBoard(active);
        botBoard.getHand().addAll(List.of("basic", "fire-energy"));
        GameContext context = contextWithBotBoard(botBoard);
        register(context, basicPokemon("basic"));
        register(context, energy("fire-energy", "Fire"));
        RecordingDelay delay = new RecordingDelay();
        List<GameAction> executed = new ArrayList<>();
        BotTurnService service = new BotTurnService(
            new BotEasyStrategy(new Random(1)),
            (ctx, action) -> executeAndMutate(ctx, action, executed),
            delay,
            new Random(1)
        );

        // When
        GameActionResult result = service.executeBotTurn(context);

        // Then
        assertThat(result.success()).isTrue();
        assertThat(executed).extracting(GameAction::type).containsExactly(
            ActionType.PLAY_BASIC_POKEMON,
            ActionType.ATTACH_ENERGY,
            ActionType.DECLARE_ATTACK
        );
        assertThat(delay.millis).hasSize(3);
        assertThat(delay.millis.get(0)).isBetween(1000L, 1700L);
        assertThat(delay.millis.get(1)).isBetween(900L, 1600L);
        assertThat(delay.millis.get(2)).isBetween(900L, 1600L);
    }

    @Test
    void bot_turn_service_uses_end_turn_fallback_when_no_attack_is_available() {
        // Given
        GameContext context = contextWithBotBoard(botBoardWithActive());
        List<GameAction> executed = new ArrayList<>();
        BotTurnService service = new BotTurnService(
            new BotEasyStrategy(new Random(1)),
            (ctx, action) -> executeAndMutate(ctx, action, executed),
            millis -> {
            },
            new Random(1)
        );

        // When
        GameActionResult result = service.executeBotTurn(context);

        // Then
        assertThat(result.success()).isTrue();
        assertThat(executed).extracting(GameAction::type).containsExactly(ActionType.END_TURN);
    }

    @Test
    void bot_turn_service_prioritizes_replacement_when_human_prize_is_also_pending() {
        // Given
        PlayerBoard botBoard = botBoard(null);
        InPlayPokemon replacement = benchPokemon("bot-replacement");
        botBoard.getBench().add(replacement);
        GameContext context = contextWithBotBoard(botBoard);
        context.setAwaitingPrize(true);
        context.setAwaitingPrizePlayerId(HUMAN_ID);
        context.setPendingPrizesCount(1);
        context.setAwaitingReplacement(true);
        context.setAwaitingReplacementPlayerId(BOT_ID);

        List<GameAction> executed = new ArrayList<>();
        BotTurnService service = new BotTurnService(
            new BotEasyStrategy(new Random(1)),
            (ctx, action) -> executeAndMutate(ctx, action, executed),
            millis -> {
            },
            new Random(1)
        );

        // When
        GameActionResult result = service.executeBotTurn(context);

        // Then
        assertThat(result.success()).isTrue();
        assertThat(executed).extracting(GameAction::type)
            .containsExactly(ActionType.REPLACE_ACTIVE_AFTER_KO);
        assertThat(context.isAwaitingReplacement()).isFalse();
        assertThat(context.isAwaitingPrize()).isTrue();
        assertThat(context.getPlayerBoard(BOT_ID).getActive()).isEqualTo(replacement);
    }

    private static GameActionResult executeAndMutate(
        GameContext context,
        GameAction action,
        List<GameAction> executed
    ) {
        executed.add(action);
        PlayerBoard board = context.getPlayerBoard(action.playerId());
        if (action.type() == ActionType.PLAY_BASIC_POKEMON) {
            board.getHand().remove(action.cardId());
            board.getBench().add(benchPokemon(action.cardId()));
        } else if (action.type() == ActionType.ATTACH_ENERGY) {
            board.getHand().remove(action.cardId());
            board.getActive().getAttachedEnergies().add(action.cardId());
            context.setEnergyAttachedThisTurn(true);
        } else if (action.type() == ActionType.REPLACE_ACTIVE_AFTER_KO) {
            InPlayPokemon replacement = board.getBench().stream()
                .filter(pokemon -> pokemon.getInstanceId().equals(action.targetPokemonId()))
                .findFirst()
                .orElseThrow();
            board.getBench().remove(replacement);
            board.setActive(replacement);
            context.setAwaitingReplacement(false);
            context.setAwaitingReplacementPlayerId(null);
        } else if (action.type() == ActionType.END_TURN || action.type() == ActionType.DECLARE_ATTACK) {
            context.setFinished(true);
        }
        return GameActionResult.success(List.of());
    }

    private static GameContext contextWithBotBoard(PlayerBoard botBoard) {
        PlayerBoard humanBoard = PlayerBoard.builder()
            .userId(HUMAN_ID)
            .active(activePokemon("human-active"))
            .build();
        return GameContext.builder()
            .gameId(10L)
            .player1Id(HUMAN_ID)
            .player2Id(BOT_ID)
            .currentTurnPlayerId(BOT_ID)
            .matchType("PVE")
            .board(GameBoard.builder()
                .player1Board(humanBoard)
                .player2Board(botBoard)
                .build())
            .build();
    }

    private static PlayerBoard botBoardWithActive() {
        return botBoard(activePokemon());
    }

    private static PlayerBoard botBoard(InPlayPokemon active) {
        return PlayerBoard.builder()
            .userId(BOT_ID)
            .active(active)
            .build();
    }

    private static InPlayPokemon activePokemon() {
        return activePokemon("bot-active");
    }

    private static InPlayPokemon activePokemon(String cardId) {
        return InPlayPokemon.builder()
            .instanceId(cardId + "-instance")
            .cardId(cardId)
            .name(cardId)
            .maxHp(70)
            .currentHp(70)
            .build();
    }

    private static InPlayPokemon benchPokemon(String cardId) {
        return InPlayPokemon.builder()
            .instanceId(cardId + "-bench")
            .cardId(cardId)
            .name(cardId)
            .maxHp(60)
            .currentHp(60)
            .build();
    }

    private static AttackDefinition attack(String name, List<String> cost) {
        return AttackDefinition.builder()
            .name(name)
            .cost(cost)
            .damageType(DamageType.FIXED)
            .baseDamage(10)
            .build();
    }

    private static Card basicPokemon(String id) {
        return Card.builder()
            .id(id)
            .name(id)
            .supertype("Pokémon")
            .subtypes(List.of("Basic"))
            .hp("60")
            .build();
    }

    private static Card stageOnePokemon(String id) {
        return Card.builder()
            .id(id)
            .name(id)
            .supertype("Pokémon")
            .subtypes(List.of("Stage 1"))
            .hp("90")
            .build();
    }

    private static Card restoredPokemon(String id) {
        return Card.builder()
            .id(id)
            .name(id)
            .supertype("Pokémon")
            .subtypes(List.of("Basic", "Restored"))
            .hp("90")
            .build();
    }

    private static Card energy(String id, String type) {
        return Card.builder()
            .id(id)
            .name(id)
            .supertype("Energy")
            .types(List.of(type))
            .build();
    }

    private static void register(GameContext context, Card card) {
        context.getCardLookup().put(card.getId(), card);
        if ("Energy".equalsIgnoreCase(card.getSupertype()) && card.getTypes() != null && !card.getTypes().isEmpty()) {
            String type = card.getTypes().get(0);
            boolean isColorless = "Colorless".equalsIgnoreCase(type);
            // DCE: "Colorless" type registered means 2 units; regular energy = 1 unit
            boolean isDce = EnergyRequirementValidator.DOUBLE_COLORLESS_ENERGY_ID.equals(card.getId());
            boolean isRainbow = EnergyRequirementValidator.RAINBOW_ENERGY_ID.equals(card.getId());
            EnergyProfile profile;
            if (isRainbow) {
                profile = new EnergyProfile(EnergyKind.SPECIAL, List.of(), 1, true, true, 10);
            } else if (isDce) {
                profile = new EnergyProfile(EnergyKind.SPECIAL, List.of("Colorless"), 2, true, false, 0);
            } else {
                profile = new EnergyProfile(EnergyKind.BASIC, card.getTypes(), 1, false, false, 0);
            }
            context.getEnergyProfileLookup().put(card.getId(), profile);
        }
    }

    private static final class RecordingDelay implements BotDelay {
        private final List<Long> millis = new ArrayList<>();

        @Override
        public void delay(long millis) {
            this.millis.add(millis);
        }
    }
}
