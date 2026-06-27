package ar.edu.utn.frc.tup.piii.configs;

import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.service.GameSnapshotService;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.AegislashBusterSwingHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.AegislashKingsShieldHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.AegislashStanceChangeHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.ArbokGastroAcidHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.BeedrillFlashNeedleHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.BisharpMetalWallopHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.BunnelbyDigHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.ChesnaughtSpikyShieldHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.DiggersbyDigHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.DugtrioRockTumbleHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.FairyGardenHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.HardCharmHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.ShadowCircleHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.FurfrouFurCoatHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.GreninjaMistSlashHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.GreninjaWaterShurikenHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.InkayPunctureHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.KakunaHardenHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.KrookodileBotherHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.LunatoneMoonblastHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.MalamarMentalPanicHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.MalamarPunctureHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.MuscleBandHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.QuilladinScrunchHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.RaichuCircleCircuitHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.RhyperiorRockWreckerHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.ScolipedePoisonRingHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.SimisageTormentHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.SlurpuffSweetVeilHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.TrevenantForestsCurseHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.VoltorbDestinyBurstHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.WigglytuffHocusPinkusHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.XerneasPromoXBlastHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.XerneasXBlastHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.XerneasGeomancyHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.YveltalDarknessBladeHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.YveltalEvilBallHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.YveltalYCycloneHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.ZoroarkCornerHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class GameEngineConfig {

    @Bean
    public CardHandlerRegistry cardHandlerRegistry() {
        return new CardHandlerRegistry(xy1Handlers());
    }

    @Bean
    public GameSnapshotService gameSnapshotService() {
        return new GameSnapshotService();
    }

    private List<CardHandler> xy1Handlers() {
        return List.of(
            new GreninjaMistSlashHandler(),
            new GreninjaWaterShurikenHandler(),
            new RhyperiorRockWreckerHandler(),
            new DugtrioRockTumbleHandler(),
            new InkayPunctureHandler(),
            new MalamarPunctureHandler(),
            new MalamarMentalPanicHandler(),
            new AegislashBusterSwingHandler(),
            new AegislashStanceChangeHandler("xy1-85"),
            new KakunaHardenHandler(),
            new QuilladinScrunchHandler(),
            new AegislashKingsShieldHandler(),
            new AegislashStanceChangeHandler("xy1-86"),
            new BunnelbyDigHandler(),
            new DiggersbyDigHandler(),
            new LunatoneMoonblastHandler(),
            new WigglytuffHocusPinkusHandler(),
            new ZoroarkCornerHandler(),
            new ScolipedePoisonRingHandler(),
            new YveltalDarknessBladeHandler(),
            new YveltalEvilBallHandler("xy1-79"),
            new YveltalYCycloneHandler("xy1-79"),
            new YveltalEvilBallHandler("xy1-144"),
            new YveltalYCycloneHandler("xy1-144"),
            new XerneasXBlastHandler(),
            new XerneasGeomancyHandler(),
            new XerneasPromoXBlastHandler(),
            new BisharpMetalWallopHandler(),
            new TrevenantForestsCurseHandler(),
            new KrookodileBotherHandler(),
            new ArbokGastroAcidHandler(),
            new SimisageTormentHandler(),
            new SlurpuffSweetVeilHandler(),
            new FurfrouFurCoatHandler(),
            new FairyGardenHandler(),
            new ShadowCircleHandler(),
            new HardCharmHandler(),
            new MuscleBandHandler(),
            new ChesnaughtSpikyShieldHandler(),
            new VoltorbDestinyBurstHandler(),
            new BeedrillFlashNeedleHandler(),
            new RaichuCircleCircuitHandler()
        );
    }
}
