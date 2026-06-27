package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.configs.GameEngineConfig;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.NoOpCardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.EndTurnContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.KnockOutContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlayItemContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlaySupporterContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.UseAbilityContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.state.EndPhaseState;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CardHandlersXY1Test {

    private static final Long PLAYER_1 = 1L;
    private static final Long PLAYER_2 = 2L;

    @Test
    void ignore_flag_handlers_set_expected_flags_only_for_matching_attack() {
        List<IgnoreCase> cases = List.of(
            new IgnoreCase(new GreninjaMistSlashHandler(), "xy1-41", "Mist Slash", true, true, true),
            new IgnoreCase(new RhyperiorRockWreckerHandler(), "xy1-62", "Rock Wrecker", true, true, false),
            new IgnoreCase(new DugtrioRockTumbleHandler(), "xy1-59", "Rock Tumble", false, true, false),
            new IgnoreCase(new InkayPunctureHandler(), "xy1-75", "Puncture", false, true, false),
            new IgnoreCase(new MalamarPunctureHandler(), "xy1-77", "Puncture", false, true, false),
            new IgnoreCase(new AegislashBusterSwingHandler(), "xy1-85", "Buster Swing", false, true, false)
        );

        for (IgnoreCase testCase : cases) {
            AttackRequest request = request(
                context(pokemon(testCase.cardId()), pokemon("target")),
                pokemon(testCase.cardId()),
                pokemon("target"),
                attack(testCase.attackName(), 50, DamageType.FIXED)
            );

            testCase.handler().onBeforeWeaknessCalculation(request, request.getContext());

            assertThat(request.isIgnoreWeakness()).isEqualTo(testCase.ignoreWeakness());
            assertThat(request.isIgnoreResistance()).isEqualTo(testCase.ignoreResistance());
            assertThat(request.isIgnoreDefenderEffects()).isEqualTo(testCase.ignoreDefenderEffects());

            AttackRequest otherAttack = request(
                request.getContext(),
                pokemon(testCase.cardId()),
                pokemon("target"),
                attack("Other Attack", 50, DamageType.FIXED)
            );
            testCase.handler().onBeforeWeaknessCalculation(otherAttack, otherAttack.getContext());

            assertThat(otherAttack.isIgnoreWeakness()).isFalse();
            assertThat(otherAttack.isIgnoreResistance()).isFalse();
            assertThat(otherAttack.isIgnoreDefenderEffects()).isFalse();
        }
    }

    @Test
    void kakuna_harden_marker_protects_until_opponent_end_phase() {
        KakunaHardenHandler handler = new KakunaHardenHandler();
        InPlayPokemon kakuna = pokemon("xy1-4");
        InPlayPokemon opponent = pokemon("opponent");
        GameContext ctx = context(kakuna, opponent);
        AttackRequest harden = request(ctx, kakuna, opponent, attack("Harden", 0, DamageType.NONE));

        handler.onAfterDamageApplied(harden, ctx);

        assertThat(kakuna.getMarker().hasMarker("KAKUNA_HARDEN", "xy1-4")).isTrue();
        assertThat(ctx.getPlayerBoard(PLAYER_2).getMarker().hasMarker("CLEAR_KAKUNA_HARDEN", "xy1-4")).isTrue();

        AttackRequest incoming = request(ctx, opponent, kakuna, attack("Strike", 40, DamageType.FIXED));
        incoming.setCurrentDamage(40);
        handler.onBeforeDamageApplied(incoming, ctx);
        assertThat(incoming.getCurrentDamage()).isZero();

        handler.onEndTurn(new EndTurnContext(opponent, PLAYER_2), ctx);
        assertThat(kakuna.getMarker().hasMarker("KAKUNA_HARDEN", "xy1-4")).isFalse();
    }

    @Test
    void quilladin_scrunch_sets_marker_only_on_heads() {
        QuilladinScrunchHandler handler = new QuilladinScrunchHandler();
        InPlayPokemon quilladin = pokemon("xy1-13");
        GameContext tailsCtx = context(quilladin, pokemon("opponent"), CoinResult.TAILS);

        handler.onAfterDamageApplied(
            request(tailsCtx, quilladin, tailsCtx.getPlayerBoard(PLAYER_2).getActive(), attack("Scrunch", 0, DamageType.NONE)),
            tailsCtx
        );

        assertThat(quilladin.getMarker().hasMarker("QUILLADIN_SCRUNCH", "xy1-13")).isFalse();

        GameContext headsCtx = context(quilladin, pokemon("opponent"), CoinResult.HEADS);
        handler.onAfterDamageApplied(
            request(headsCtx, quilladin, headsCtx.getPlayerBoard(PLAYER_2).getActive(), attack("Scrunch", 0, DamageType.NONE)),
            headsCtx
        );

        assertThat(quilladin.getMarker().hasMarker("QUILLADIN_SCRUNCH", "xy1-13")).isTrue();
    }

    @Test
    void next_own_turn_marker_blocks_until_owner_end_phase() {
        RhyperiorRockWreckerHandler handler = new RhyperiorRockWreckerHandler();
        InPlayPokemon rhyperior = pokemon("xy1-62");
        GameContext ctx = context(rhyperior, pokemon("opponent"));

        handler.onAfterDamageApplied(request(ctx, rhyperior, ctx.getPlayerBoard(PLAYER_2).getActive(),
            attack("Rock Wrecker", 130, DamageType.FIXED)), ctx);

        assertThatThrownBy(() -> handler.onBeforeAttackDeclared(
            new AttackValidationContext(ctx.getPlayerBoard(PLAYER_1), "Rock Black"), ctx))
            .isInstanceOf(GameActionBlockedException.class);

        handler.onEndTurn(new EndTurnContext(rhyperior, PLAYER_1), ctx);
        handler.onEndTurn(new EndTurnContext(ctx.getPlayerBoard(PLAYER_2).getActive(), PLAYER_2), ctx);
        assertThatThrownBy(() -> handler.onBeforeAttackDeclared(
            new AttackValidationContext(ctx.getPlayerBoard(PLAYER_1), "Rock Black"), ctx))
            .isInstanceOf(GameActionBlockedException.class);

        handler.onEndTurn(new EndTurnContext(rhyperior, PLAYER_1), ctx);
        assertThatCode(() -> handler.onBeforeAttackDeclared(
            new AttackValidationContext(ctx.getPlayerBoard(PLAYER_1), "Rock Black"), ctx))
            .doesNotThrowAnyException();
    }

    @Test
    void action_block_handlers_reject_only_affected_opponent_actions() {
        TrevenantForestsCurseHandler trevenant = new TrevenantForestsCurseHandler();
        InPlayPokemon trevenantActive = pokemon("xy1-55");
        GameContext ctx = context(trevenantActive, pokemon("opponent"));
        Card item = Card.builder().id("item").name("Potion").supertype("Trainer").subtypes(List.of("Item")).build();

        assertThatThrownBy(() -> trevenant.onBeforePlayItem(
            new PlayItemContext(ctx.getPlayerBoard(PLAYER_2), item), ctx))
            .isInstanceOf(GameActionBlockedException.class);
        assertThatCode(() -> trevenant.onBeforePlayItem(
            new PlayItemContext(ctx.getPlayerBoard(PLAYER_1), item), ctx))
            .doesNotThrowAnyException();

        KrookodileBotherHandler krookodile = new KrookodileBotherHandler();
        InPlayPokemon krookodileActive = pokemon("xy1-71");
        GameContext botherCtx = context(krookodileActive, pokemon("opponent"), CoinResult.HEADS);
        krookodile.onAfterDamageApplied(request(botherCtx, krookodileActive,
            botherCtx.getPlayerBoard(PLAYER_2).getActive(), attack("Bother", 50, DamageType.FIXED)), botherCtx);

        assertThatThrownBy(() -> krookodile.onBeforePlaySupporter(
            new PlaySupporterContext(botherCtx.getPlayerBoard(PLAYER_2), item), botherCtx))
            .isInstanceOf(GameActionBlockedException.class);

        krookodile.onEndTurn(new EndTurnContext(botherCtx.getPlayerBoard(PLAYER_2).getActive(), PLAYER_2), botherCtx);
        assertThatCode(() -> krookodile.onBeforePlaySupporter(
            new PlaySupporterContext(botherCtx.getPlayerBoard(PLAYER_2), item), botherCtx))
            .doesNotThrowAnyException();
    }

    @Test
    void arbok_gastro_acid_blocks_target_ability_until_marker_expires() {
        ArbokGastroAcidHandler handler = new ArbokGastroAcidHandler();
        InPlayPokemon arbok = pokemon("xy1-48");
        InPlayPokemon target = pokemon("target");
        GameContext ctx = context(arbok, target);

        handler.onAfterDamageApplied(request(ctx, arbok, target, attack("Gastro Acid", 20, DamageType.FIXED)), ctx);

        assertThatThrownBy(() -> handler.onBeforeUseAbility(new UseAbilityContext("Any Ability", target), ctx))
            .isInstanceOf(GameActionBlockedException.class);

        handler.onEndTurn(new EndTurnContext(arbok, PLAYER_1), ctx);
        handler.onEndTurn(new EndTurnContext(arbok, PLAYER_1), ctx);

        assertThatCode(() -> handler.onBeforeUseAbility(new UseAbilityContext("Any Ability", target), ctx))
            .doesNotThrowAnyException();
    }

    @Test
    void sweet_veil_blocks_status_and_emits_status_blocked_event() {
        SlurpuffSweetVeilHandler handler = new SlurpuffSweetVeilHandler();
        InPlayPokemon active = pokemon("protected");
        active.getAttachedEnergies().add("fairy-energy");
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .active(active)
            .bench(new ArrayList<>(List.of(pokemon("xy1-95"))))
            .build();
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .active(pokemon("opponent"))
            .build();
        GameContext ctx = GameContext.builder()
            .gameId(99L)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .board(GameBoard.builder().player1Board(player1).player2Board(player2).build())
            .build();
        ctx.getCardLookup().put("fairy-energy",
            Card.builder().id("fairy-energy").name("Fairy Energy").types(List.of("Fairy")).build());

        StatusEffectManager manager = new StatusEffectManager(
            new DeterministicRandomizer(),
            new CardHandlerRegistry(List.of(handler))
        );

        manager.applyStatus(active, StatusCondition.POISONED, ctx);

        assertThat(active.getStatusConditions()).doesNotContain(StatusCondition.POISONED);
        assertThat(ctx.getPendingEvents()).anySatisfy(event -> {
            assertThat(event.getEventType()).isEqualTo("STATUS_BLOCKED");
            assertThat(event.getPayload()).containsEntry("blockingAbilityName", "Sweet Veil");
            assertThat(event.getPayload()).containsEntry("blockingCardId", "xy1-95");
        });
        assertThat(ctx.getPendingEvents()).noneMatch(event -> "STATUS_APPLIED".equals(event.getEventType()));
    }

    @Test
    void defender_reaction_handlers_adjust_damage_and_counters() {
        FurfrouFurCoatHandler furfrou = new FurfrouFurCoatHandler();
        InPlayPokemon attacker = pokemon("attacker");
        InPlayPokemon defender = pokemon("xy1-114");
        AttackRequest damageRequest = request(context(attacker, defender), attacker, defender,
            attack("Strike", 40, DamageType.FIXED));
        damageRequest.setCurrentDamage(80);

        furfrou.onBeforeDamageApplied(damageRequest, damageRequest.getContext());
        assertThat(damageRequest.getCurrentDamage()).isEqualTo(60);

        ChesnaughtSpikyShieldHandler chesnaught = new ChesnaughtSpikyShieldHandler();
        InPlayPokemon chesnaughtDefender = pokemon("xy1-14");
        AttackRequest shieldRequest = request(context(attacker, chesnaughtDefender), attacker, chesnaughtDefender,
            attack("Strike", 40, DamageType.FIXED));
        shieldRequest.getResult().setFinalDamage(40);

        chesnaught.onAfterDamageApplied(shieldRequest, shieldRequest.getContext());

        assertThat(attacker.getDamage()).isEqualTo(30);
        assertThat(shieldRequest.getDamagedTargets()).contains(attacker);
    }

    @Test
    void voltorb_destiny_burst_places_five_counters_on_heads() {
        VoltorbDestinyBurstHandler handler = new VoltorbDestinyBurstHandler();
        InPlayPokemon voltorb = pokemon("xy1-44");
        InPlayPokemon attacker = pokemon("attacker");
        GameContext ctx = context(voltorb, attacker, CoinResult.HEADS);

        handler.onKnockedOut(new KnockOutContext(voltorb, attacker, ctx), ctx);

        assertThat(attacker.getDamage()).isEqualTo(50);
        assertThat(ctx.getPendingEvents()).anyMatch(event -> "DAMAGE_DEALT".equals(event.getEventType()));
    }

    @Test
    void voltorb_destiny_burst_does_not_trigger_from_bench() {
        VoltorbDestinyBurstHandler handler = new VoltorbDestinyBurstHandler();
        InPlayPokemon active = pokemon("active");
        InPlayPokemon benchedVoltorb = pokemon("xy1-44");
        InPlayPokemon attacker = pokemon("attacker");
        GameContext ctx = context(active, attacker, CoinResult.HEADS);
        ctx.getPlayerBoard(PLAYER_1).getBench().add(benchedVoltorb);

        handler.onKnockedOut(new KnockOutContext(benchedVoltorb, attacker, ctx), ctx);

        assertThat(attacker.getDamage()).isZero();
        assertThat(ctx.getPendingEvents()).noneMatch(event -> "DAMAGE_DEALT".equals(event.getEventType()));
    }

    @Test
    void beedrill_flash_needle_sets_times_damage_and_protection_on_three_heads() {
        BeedrillFlashNeedleHandler handler = new BeedrillFlashNeedleHandler();
        InPlayPokemon beedrill = pokemon("xy1-5");
        InPlayPokemon opponent = pokemon("opponent");
        GameContext ctx = context(beedrill, opponent, CoinResult.HEADS, CoinResult.HEADS, CoinResult.HEADS);
        AttackRequest request = request(ctx, beedrill, opponent, attack("Flash Needle", 40, DamageType.TIMES));

        handler.onBeforeWeaknessCalculation(request, ctx);
        request.setCurrentDamage(request.damageBeforeWeaknessAndResistance());

        assertThat(request.getCurrentDamage()).isEqualTo(120);
        assertThat(beedrill.getMarker().hasMarker("BEEDRILL_FLASH_NEEDLE", "xy1-5")).isTrue();
    }

    @Test
    void end_phase_cleans_next_opponent_marker_only_on_marked_player_turn() {
        KakunaHardenHandler handler = new KakunaHardenHandler();
        InPlayPokemon kakuna = pokemon("xy1-4");
        GameContext ctx = context(kakuna, pokemon("opponent"));
        handler.onAfterDamageApplied(request(ctx, kakuna, ctx.getPlayerBoard(PLAYER_2).getActive(),
            attack("Harden", 0, DamageType.NONE)), ctx);

        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(handler));
        new EndPhaseState(new StatusEffectManager(new DeterministicRandomizer(), registry), registry).onEnter(ctx);

        assertThat(kakuna.getMarker().hasMarker("KAKUNA_HARDEN", "xy1-4")).isTrue();

        new EndPhaseState(new StatusEffectManager(new DeterministicRandomizer(), registry), registry).onEnter(ctx);

        assertThat(kakuna.getMarker().hasMarker("KAKUNA_HARDEN", "xy1-4")).isFalse();
    }

    @Test
    void end_phase_cleans_defender_next_opponent_markers_on_defender_turn() {
        InPlayPokemon attacker = pokemon("xy1-73");
        InPlayPokemon defender = pokemon("defender");
        GameContext ctx = context(attacker, defender);
        ZoroarkCornerHandler handler = new ZoroarkCornerHandler();
        handler.onAfterDamageApplied(request(ctx, attacker, defender, attack("Corner", 30, DamageType.FIXED)), ctx);

        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(handler));
        new EndPhaseState(new StatusEffectManager(new DeterministicRandomizer(), registry), registry).onEnter(ctx);

        assertThat(defender.getMarker().hasMarker("ZOROARK_CORNER", "xy1-73")).isTrue();

        new EndPhaseState(new StatusEffectManager(new DeterministicRandomizer(), registry), registry).onEnter(ctx);

        assertThat(defender.getMarker().hasMarker("ZOROARK_CORNER", "xy1-73")).isFalse();
    }

    @Test
    void end_phase_cleans_all_defender_targeted_next_opponent_markers() {
        InPlayPokemon attacker = pokemon("attacker");
        InPlayPokemon defender = pokemon("defender");
        defender.setAttacks(new ArrayList<>(List.of(attack("Blocked Strike", 20, DamageType.FIXED))));
        GameContext ctx = context(attacker, defender);
        ScolipedePoisonRingHandler scolipede = new ScolipedePoisonRingHandler();
        WigglytuffHocusPinkusHandler wigglytuff = new WigglytuffHocusPinkusHandler();
        LunatoneMoonblastHandler lunatone = new LunatoneMoonblastHandler();
        SimisageTormentHandler simisage = new SimisageTormentHandler();

        scolipede.onAfterDamageApplied(
            request(ctx, withCard(attacker, "xy1-53"), defender, attack("Poison Ring", 70, DamageType.FIXED)), ctx);
        wigglytuff.onAfterDamageApplied(
            request(ctx, withCard(attacker, "xy1-89"), defender, attack("Hocus Pinkus", 60, DamageType.FIXED)), ctx);
        lunatone.onAfterDamageApplied(
            request(ctx, withCard(attacker, "xy1-63"), defender, attack("Moonblast", 20, DamageType.FIXED)), ctx);
        simisage.onAfterDamageApplied(
            request(ctx, withCard(attacker, "xy1-11"), defender, attack("Torment", 20, DamageType.FIXED)), ctx);

        scolipede.onEndTurn(new EndTurnContext(attacker, PLAYER_1), ctx);
        wigglytuff.onEndTurn(new EndTurnContext(attacker, PLAYER_1), ctx);
        lunatone.onEndTurn(new EndTurnContext(attacker, PLAYER_1), ctx);
        simisage.onEndTurn(new EndTurnContext(attacker, PLAYER_1), ctx);

        assertThat(defender.getMarker().hasMarker("SCOLIPEDE_POISON_RING", "xy1-53")).isTrue();
        assertThat(defender.getMarker().hasMarker("WIGGLYTUFF_HOCUS_PINKUS", "xy1-89")).isTrue();
        assertThat(defender.getMarker().hasMarker("LUNATONE_MOONBLAST", "xy1-63")).isTrue();
        assertThat(defender.getMarker().hasMarker("SIMISAGE_TORMENT:Blocked Strike", "xy1-11")).isTrue();

        scolipede.onEndTurn(new EndTurnContext(defender, PLAYER_2), ctx);
        wigglytuff.onEndTurn(new EndTurnContext(defender, PLAYER_2), ctx);
        lunatone.onEndTurn(new EndTurnContext(defender, PLAYER_2), ctx);
        simisage.onEndTurn(new EndTurnContext(defender, PLAYER_2), ctx);

        assertThat(defender.getMarker().hasMarker("SCOLIPEDE_POISON_RING", "xy1-53")).isFalse();
        assertThat(defender.getMarker().hasMarker("WIGGLYTUFF_HOCUS_PINKUS", "xy1-89")).isFalse();
        assertThat(defender.getMarker().hasMarker("LUNATONE_MOONBLAST", "xy1-63")).isFalse();
        assertThat(defender.getMarker().hasMarker("SIMISAGE_TORMENT:Blocked Strike", "xy1-11")).isFalse();
    }

    @Test
    void malamar_mental_panic_flips_when_defender_attacks_next_turn() {
        MalamarMentalPanicHandler handler = new MalamarMentalPanicHandler();
        InPlayPokemon malamar = pokemon("xy1-77");
        InPlayPokemon defender = pokemon("defender");
        GameContext tailsCtx = context(malamar, defender, CoinResult.TAILS);
        handler.onAfterDamageApplied(
            request(tailsCtx, malamar, defender, attack("Mental Panic", 30, DamageType.FIXED)), tailsCtx);

        assertThatThrownBy(() -> handler.onBeforeAttackDeclared(
            new AttackValidationContext(tailsCtx.getPlayerBoard(PLAYER_2), "Strike"), tailsCtx))
            .isInstanceOf(GameActionBlockedException.class);

        InPlayPokemon headsMalamar = pokemon("xy1-77");
        GameContext headsCtx = context(headsMalamar, pokemon("defender"), CoinResult.HEADS);
        handler.onAfterDamageApplied(
            request(headsCtx, headsMalamar, headsCtx.getPlayerBoard(PLAYER_2).getActive(),
                attack("Mental Panic", 30, DamageType.FIXED)), headsCtx);

        assertThatCode(() -> handler.onBeforeAttackDeclared(
            new AttackValidationContext(headsCtx.getPlayerBoard(PLAYER_2), "Strike"), headsCtx))
            .doesNotThrowAnyException();
    }

    @Test
    void registry_returns_all_handlers_for_same_card_in_active_handlers() {
        CardHandlerRegistry registry = new CardHandlerRegistry(List.of(
            new MalamarPunctureHandler(),
            new MalamarMentalPanicHandler()
        ));
        InPlayPokemon malamar = pokemon("xy1-77");
        GameContext ctx = context(malamar, pokemon("defender"));

        assertThat(registry.getActiveHandlers(ctx.getBoard()))
            .anySatisfy(h -> assertThat(h).isInstanceOf(MalamarPunctureHandler.class))
            .anySatisfy(h -> assertThat(h).isInstanceOf(MalamarMentalPanicHandler.class));
    }

    @Test
    void greninja_water_shuriken_moves_30_damage_from_source_to_destination() {
        GreninjaWaterShurikenHandler handler = new GreninjaWaterShurikenHandler();
        InPlayPokemon greninja = pokemon("xy1-41");
        greninja.applyDamage(60);
        InPlayPokemon destination = pokemon("opponent");
        GameContext ctx = context(greninja, destination);

        handler.onBeforeUseAbility(new UseAbilityContext("Water Shuriken", greninja, java.util.Map.of(
            "sourceInstanceId", greninja.getInstanceId(),
            "destinationInstanceId", destination.getInstanceId()
        )), ctx);

        assertThat(greninja.getDamage()).isEqualTo(30);
        assertThat(greninja.getCurrentHp()).isEqualTo(130);
        assertThat(destination.getDamage()).isEqualTo(30);
        assertThat(destination.getCurrentHp()).isEqualTo(130);
        assertThat(ctx.getPendingEvents()).anyMatch(e -> "DAMAGE_COUNTERS_MOVED".equals(e.getEventType()));
    }

    @Test
    void greninja_water_shuriken_rejects_if_source_has_less_than_30_damage() {
        GreninjaWaterShurikenHandler handler = new GreninjaWaterShurikenHandler();
        InPlayPokemon greninja = pokemon("xy1-41");
        greninja.applyDamage(20);
        InPlayPokemon destination = pokemon("opponent");
        GameContext ctx = context(greninja, destination);

        assertThatThrownBy(() -> handler.onBeforeUseAbility(new UseAbilityContext("Water Shuriken", greninja,
            java.util.Map.of("sourceInstanceId", greninja.getInstanceId(),
                "destinationInstanceId", destination.getInstanceId())), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void greninja_water_shuriken_rejects_if_instance_ids_missing() {
        GreninjaWaterShurikenHandler handler = new GreninjaWaterShurikenHandler();
        InPlayPokemon greninja = pokemon("xy1-41");
        greninja.applyDamage(60);
        GameContext ctx = context(greninja, pokemon("opponent"));

        assertThatThrownBy(() -> handler.onBeforeUseAbility(
            new UseAbilityContext("Water Shuriken", greninja, java.util.Map.of()), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void aegislash_stance_change_swaps_sword_to_shield_preserving_state() {
        AegislashStanceChangeHandler handler = new AegislashStanceChangeHandler("xy1-85");
        InPlayPokemon sword = pokemon("xy1-85");
        sword.applyDamage(40);
        sword.getAttachedEnergies().add("metal-energy");
        sword.setAttachedTool("xy1-tool");
        sword.getStatusConditions().add(StatusCondition.POISONED);
        sword.getMarker().addMarker("SOME_MARKER", "xy1-85");

        GameContext ctx = context(sword, pokemon("opponent"));
        ctx.getPlayerBoard(PLAYER_1).getHand().add("xy1-86");

        ar.edu.utn.frc.tup.piii.cards.entity.Card shieldCard =
            ar.edu.utn.frc.tup.piii.cards.entity.Card.builder()
                .id("xy1-86").name("Aegislash").supertype("Pokémon").hp("150").build();
        ctx.getCardLookup().put("xy1-86", shieldCard);

        handler.onBeforeUseAbility(new UseAbilityContext("Stance Change", sword), ctx);

        InPlayPokemon newActive = ctx.getPlayerBoard(PLAYER_1).getActive();
        assertThat(newActive.getCardId()).isEqualTo("xy1-86");
        assertThat(newActive.getInstanceId()).isEqualTo(sword.getInstanceId());
        assertThat(newActive.getDamage()).isEqualTo(40);
        assertThat(newActive.getCurrentHp()).isEqualTo(110); // 150 maxHp - 40 damage
        assertThat(newActive.getAttachedEnergies()).containsExactly("metal-energy");
        assertThat(newActive.getAttachedTool()).isEqualTo("xy1-tool");
        assertThat(newActive.getStatusConditions()).contains(StatusCondition.POISONED);
        assertThat(newActive.getMarker().hasMarker("SOME_MARKER", "xy1-85")).isTrue();
        assertThat(newActive.getAbilitiesUsedThisTurn()).contains("Stance Change");
        assertThat(ctx.getPlayerBoard(PLAYER_1).getHand()).contains("xy1-85");
        assertThat(ctx.getPlayerBoard(PLAYER_1).getHand()).doesNotContain("xy1-86");
        assertThat(ctx.getPendingEvents()).anyMatch(e -> "POKEMON_EVOLVED".equals(e.getEventType()));
    }

    @Test
    void aegislash_stance_change_rejects_if_not_active() {
        AegislashStanceChangeHandler handler = new AegislashStanceChangeHandler("xy1-85");
        InPlayPokemon sword = pokemon("xy1-85");
        InPlayPokemon active = pokemon("other-active");
        GameContext ctx = context(active, pokemon("opponent"));
        ctx.getPlayerBoard(PLAYER_1).getBench().add(sword);
        ctx.getPlayerBoard(PLAYER_1).getHand().add("xy1-86");

        assertThatThrownBy(() -> handler.onBeforeUseAbility(
            new UseAbilityContext("Stance Change", sword), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void aegislash_stance_change_rejects_if_other_form_not_in_hand() {
        AegislashStanceChangeHandler handler = new AegislashStanceChangeHandler("xy1-85");
        InPlayPokemon sword = pokemon("xy1-85");
        GameContext ctx = context(sword, pokemon("opponent"));

        assertThatThrownBy(() -> handler.onBeforeUseAbility(
            new UseAbilityContext("Stance Change", sword), ctx))
            .isInstanceOf(GameActionBlockedException.class);
    }

    @Test
    void game_engine_config_registers_xy1_pojo_handlers() {
        CardHandlerRegistry registry = new GameEngineConfig().cardHandlerRegistry();

        assertThat(registry.getHandler("xy1-41")).isInstanceOf(GreninjaMistSlashHandler.class);
        assertThat(registry.getHandler("xy1-95")).isInstanceOf(SlurpuffSweetVeilHandler.class);
        assertThat(registry.getHandler("xy1-146")).isInstanceOf(XerneasPromoXBlastHandler.class);
        assertThat(registry.getActiveHandlers(context(pokemon("xy1-79"), pokemon("defender")).getBoard()))
            .anySatisfy(h -> assertThat(h).isInstanceOf(YveltalEvilBallHandler.class))
            .anySatisfy(h -> assertThat(h).isInstanceOf(YveltalYCycloneHandler.class));
        assertThat(registry.getActiveHandlers(context(pokemon("xy1-77"), pokemon("defender")).getBoard()))
            .anySatisfy(h -> assertThat(h).isInstanceOf(MalamarPunctureHandler.class))
            .anySatisfy(h -> assertThat(h).isInstanceOf(MalamarMentalPanicHandler.class));
        assertThat(registry.getHandler("missing")).isInstanceOf(NoOpCardHandler.class);
    }

    @Test
    void evil_ball_counts_energy_units_on_both_active_pokemon_and_is_idempotent() {
        YveltalEvilBallHandler handler = new YveltalEvilBallHandler("xy1-79");
        InPlayPokemon attacker = pokemon("xy1-79");
        InPlayPokemon defender = pokemon("defender");
        attacker.getAttachedEnergies().addAll(List.of("dce", "rainbow"));
        defender.getAttachedEnergies().add("basic");
        GameContext ctx = context(attacker, defender);
        ctx.getEnergyProfileLookup().put("dce",
            new EnergyProfile(EnergyKind.SPECIAL, List.of("Colorless"), 2, true, false, 0));
        ctx.getEnergyProfileLookup().put("rainbow",
            new EnergyProfile(EnergyKind.SPECIAL, List.of(), 1, true, true, 0));
        ctx.getEnergyProfileLookup().put("basic",
            new EnergyProfile(EnergyKind.BASIC, List.of("Darkness"), 1, false, false, 0));
        AttackRequest request = request(ctx, attacker, defender, attack("Evil Ball", 20, DamageType.PLUS));

        handler.onBeforeWeaknessCalculation(request, ctx);
        handler.onBeforeWeaknessCalculation(request, ctx);

        assertThat(request.getBonusDamage()).isEqualTo(80);
        assertThat(request.damageBeforeWeaknessAndResistance()).isEqualTo(100);
    }

    @Test
    void evil_ball_handler_supports_secret_rare_printing() {
        YveltalEvilBallHandler handler = new YveltalEvilBallHandler("xy1-144");
        InPlayPokemon attacker = pokemon("xy1-144");
        InPlayPokemon defender = pokemon("defender");
        attacker.getAttachedEnergies().add("basic");
        GameContext ctx = context(attacker, defender);
        AttackRequest request = request(ctx, attacker, defender, attack("Evil Ball", 20, DamageType.PLUS));

        handler.onBeforeWeaknessCalculation(request, ctx);

        assertThat(request.damageBeforeWeaknessAndResistance()).isEqualTo(40);
    }

    @Test
    void y_cyclone_auto_moves_only_energy_when_only_one_target_exists() {
        YveltalYCycloneHandler handler = new YveltalYCycloneHandler("xy1-79");
        InPlayPokemon attacker = pokemon("xy1-79");
        InPlayPokemon defender = pokemon("defender");
        InPlayPokemon bench = pokemon("bench");
        attacker.getAttachedEnergies().add("dce");
        GameContext ctx = context(attacker, defender);
        ctx.getPlayerBoard(PLAYER_1).getBench().add(bench);
        AttackRequest request = request(ctx, attacker, defender, attack("Y Cyclone", 90, DamageType.FIXED));

        handler.onAfterDamageApplied(request, ctx);

        assertThat(attacker.getAttachedEnergies()).isEmpty();
        assertThat(bench.getAttachedEnergies()).containsExactly("dce");
        assertThat(ctx.isAwaitingEnergyMoveSelection()).isFalse();
        assertThat(ctx.getPendingEvents()).anyMatch(event -> "ENERGY_MOVED".equals(event.getEventType()));
    }

    @Test
    void y_cyclone_pauses_when_player_has_multiple_energy_move_choices() {
        YveltalYCycloneHandler handler = new YveltalYCycloneHandler("xy1-144");
        InPlayPokemon attacker = pokemon("xy1-144");
        InPlayPokemon defender = pokemon("defender");
        attacker.getAttachedEnergies().addAll(List.of("dark", "dce"));
        GameContext ctx = context(attacker, defender);
        ctx.getPlayerBoard(PLAYER_1).getBench().add(pokemon("bench-1"));
        ctx.getPlayerBoard(PLAYER_1).getBench().add(pokemon("bench-2"));
        AttackRequest request = request(ctx, attacker, defender, attack("Y Cyclone", 90, DamageType.FIXED));

        handler.onAfterDamageApplied(request, ctx);

        assertThat(ctx.isAwaitingEnergyMoveSelection()).isTrue();
        assertThat(ctx.getPendingEnergyMove().getAvailableEnergyIndices()).containsExactly(0, 1);
        assertThat(ctx.getPendingEnergyMove().getAvailableTargetInstanceIds()).hasSize(2);
        assertThat(ctx.getPendingEvents())
            .anyMatch(event -> "ENERGY_MOVE_REQUESTED".equals(event.getEventType()));
    }

    private GameContext context(InPlayPokemon player1Active, InPlayPokemon player2Active, CoinResult... flips) {
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .active(player1Active)
            .deck(new ArrayList<>(List.of("p1-draw", "p1-draw-2")))
            .prizesCount(1)
            .build();
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .active(player2Active)
            .deck(new ArrayList<>(List.of("p2-draw", "p2-draw-2")))
            .prizesCount(1)
            .build();
        return GameContext.builder()
            .gameId(7L)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .turnNumber(1)
            .randomizer(new DeterministicRandomizer(flips))
            .board(GameBoard.builder().player1Board(player1).player2Board(player2).build())
            .build();
    }

    private AttackRequest request(
        GameContext ctx,
        InPlayPokemon attacker,
        InPlayPokemon defender,
        AttackDefinition attack
    ) {
        return AttackRequest.builder()
            .context(ctx)
            .attackerPlayerId(findOwnerId(ctx, attacker))
            .attacker(attacker)
            .defender(defender)
            .attackerCardId(attacker.getCardId())
            .attack(attack)
            .baseDamage(attack.getBaseDamage())
            .currentDamage(attack.getBaseDamage())
            .build();
    }

    private Long findOwnerId(GameContext ctx, InPlayPokemon pokemon) {
        if (ctx.getPlayerBoard(PLAYER_1).getAllPokemonInPlay().contains(pokemon)) {
            return PLAYER_1;
        }
        return PLAYER_2;
    }

    private AttackDefinition attack(String name, int baseDamage, DamageType type) {
        return AttackDefinition.builder()
            .name(name)
            .baseDamage(baseDamage)
            .damageType(type)
            .build();
    }

    private InPlayPokemon pokemon(String cardId) {
        return InPlayPokemon.builder()
            .instanceId(cardId + "-instance")
            .cardId(cardId)
            .name(cardId)
            .maxHp(160)
            .currentHp(160)
            .build();
    }

    private InPlayPokemon withCard(InPlayPokemon pokemon, String cardId) {
        pokemon.setCardId(cardId);
        return pokemon;
    }

    private record IgnoreCase(
        CardHandler handler,
        String cardId,
        String attackName,
        boolean ignoreWeakness,
        boolean ignoreResistance,
        boolean ignoreDefenderEffects
    ) {
    }
}
