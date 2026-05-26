# POJO_REGISTRY.md
# Registro de clases POJO — Codemon TCG Game Engine

> **Propósito:** define qué clases son POJO obligatorio y cuáles son Spring-managed.
> Es la referencia para cualquier desarrollador o IA que implemente un PASO.
> **Si una clase de este registro aparece con `@Component`, `@Service`, `@Autowired`
> o cualquier anotación de Spring, es un bug de implementación — reportar inmediatamente.**

---

## La regla que lo rige todo

```
Ninguna clase del core (game/engine/) usa @Autowired.
Las dependencias llegan por constructor desde GameEngine (@Service),
que es el único componente Spring que toca el core.
```

**Prueba de fuego:** si una clase necesita `@SpringBootTest` para ser testeada,
no es POJO. Toda clase POJO debe poder instanciarse en un test con `new`.

---

## Señal de alarma

Si ves alguna de estas anotaciones en una clase del core, es un bug:

```java
// ❌ NUNCA en clases del core
@Component
@Service
@Repository
@Autowired
@Inject
@Value
@PostConstruct
@PreDestroy
```

```java
// ✅ LO CORRECTO en el core — dependencias por constructor
public class DrawPhaseState implements GameState {
    private final VictoryConditionChecker victoryChecker;
    private final RandomizerPort randomizer;

    public DrawPhaseState(VictoryConditionChecker v, RandomizerPort r) {
        this.victoryChecker = v;
        this.randomizer = r;
    }
}
```

---

## 1. CAPA DE MODELO

**Paquete:** `ar.edu.utn.frc.tup.piii.game.engine.model`

Son la base de todo el sistema. Nunca pueden tener Spring.
`Marker` en particular nunca debe tener `@Transient` — si lo tiene,
los markers se pierden al deserializar snapshots de reconexión.

| Clase | Tipo | Notas críticas |
|---|---|---|
| `GameContext` | POJO | Una instancia por partida. Contiene la cola de eventos. |
| `GameBoard` | POJO | Vive dentro de `GameContext`. |
| `InPlayPokemon` | POJO | Hasta 12 instancias simultáneas por partida. |
| `PlayerBoard` | POJO | Contiene listas de `InPlayPokemon`. |
| `Marker` | POJO | **NUNCA `@Transient`.** Se inicializa con `new Marker()` en constructor de `InPlayPokemon`. |
| `AttackDefinition` | POJO | Datos parseados del ataque. Vive dentro de `InPlayPokemon`. |
| `DamageFormula` | record | Inmutable. Resultado del parsing de `damage`. |
| `DamageType` | enum | `FIXED`, `PLUS`, `TIMES`, `NONE`. |
| `WeaknessRule` | POJO | Campo de `InPlayPokemon`. Contiene tipo y multiplicador (`int`). |
| `DeckCardView` | POJO | Vista liviana para `DeckValidationService`. Sin estado de juego. |
| `GameAction` | POJO | Acción enviada por el cliente. DTO de entrada al motor. |
| `GameEvent` | POJO | Evento acumulado en la cola de `GameContext`. DTO de salida. |
| `ActionType` | enum | Todos los tipos de acción posibles en el juego. |
| `AttackRequest` | POJO | Parámetro mutable del pipeline. Incluye `bonusDamage = 0`. |
| `AttackResult` | POJO | Resultado del pipeline. Populado incrementalmente por los handlers. |

### Ejemplo correcto — AttackRequest

```java
public class AttackRequest {
    // Inmutables al crear
    private final InPlayPokemon attacker;
    private final InPlayPokemon defender;
    private final AttackDefinition attack;
    private final GameContext context;

    // Mutables — handlers los modifican durante el pipeline
    private boolean ignoreWeakness = false;
    private boolean ignoreResistance = false;
    private boolean ignoreDefenderEffects = false;
    private int bonusDamage = 0;   // para ataques PLUS y TIMES

    // Constructor puro
    public AttackRequest(InPlayPokemon attacker, InPlayPokemon defender,
                         AttackDefinition attack, GameContext context) {
        this.attacker = attacker;
        this.defender = defender;
        this.attack = attack;
        this.context = context;
    }
}
```

---

## 2. CAPA DE ESTADOS (GoF State)

**Paquete:** `ar.edu.utn.frc.tup.piii.game.engine.state`

Cada estado recibe `GameContext` por parámetro en cada método.
No almacena estado entre llamadas — todo el estado vive en `GameContext`.

| Clase | Notas |
|---|---|
| `GameState` | Interface — define `onEnter`, `handleAction`, `onExit`, `getName`. |
| `SetupState` | Mulligan, premios, coin flip. |
| `DrawPhaseState` | Robo obligatorio + verificación R-WIN-02. |
| `MainPhaseState` | Todas las acciones del turno. |
| `AttackPhaseState` | Delega al `AttackPipeline`. |
| `EndPhaseState` | Orden fijo: Envenenado → Quemado → Dormido → Paralizado → KOs. |

### Ejemplo correcto — estado con dependencias

```java
public class EndPhaseState implements GameState {
    private final StatusEffectManager statusManager;
    private final VictoryConditionChecker victoryChecker;
    private final RandomizerPort randomizer;

    // Dependencias por constructor — GameEngine las provee
    public EndPhaseState(StatusEffectManager s,
                         VictoryConditionChecker v,
                         RandomizerPort r) {
        this.statusManager = s;
        this.victoryChecker = v;
        this.randomizer = r;
    }

    @Override
    public void onEnter(GameContext ctx) { /* lógica pura */ }
}
```

---

## 3. SERVICIOS DEL CORE

**Paquete:** `ar.edu.utn.frc.tup.piii.game.engine.service`

Sin `@Service`. Instanciados por `GameEngine` y pasados por constructor
a estados y handlers.

| Clase | Dependencias por constructor | Notas |
|---|---|---|
| `DamageCalculator` | ninguna | Opera solo sobre `int` y `float`. Nunca recibe `String`. |
| `StatusEffectManager` | `RandomizerPort`, `CardHandlerRegistry` | Orden de aplicación es fijo e inmutable. |
| `VictoryConditionChecker` | ninguna | Verifica R-WIN-01..04. |
| `EnergyRequirementValidator` | ninguna | Maneja Double Colorless y Rainbow Energy. |
| `CardMapper` | ninguna | Parsea `Card` (JPA) a `InPlayPokemon` (runtime). Único punto de parseo. |
| `AttackEffectParser` | ninguna | Corre solo en importación. Nunca en runtime. |

### Regla crítica de CardMapper

```java
// CardMapper es el ÚNICO lugar donde se parsean strings del JSON
// El motor nunca parsea strings — opera siempre sobre tipos correctos

public class CardMapper {
    // ✅ CORRECTO — parsea una vez al construir InPlayPokemon
    public InPlayPokemon toInPlay(Card card) {
        return InPlayPokemon.builder()
            .maxHp(parseHp(card.getHp()))                        // "180" → 180
            .weaknesses(parseWeaknesses(card.getWeaknesses()))   // "×2" → 2
            .resistances(parseResistances(card.getResistances())) // "-20" → -20
            .attacks(parseAttacks(card.getAttacks()))             // "60+" → PLUS
            .marker(new Marker())                                 // siempre inicializado
            .build();
    }
}

// ❌ INCORRECTO — parsear en medio del combate
public class DamageCalculator {
    public int calculate(InPlayPokemon p) {
        int hp = Integer.parseInt(p.getRawHp()); // NUNCA
    }
}
```

### Regla crítica de AttackEffectParser

```java
// AttackEffectParser corre UNA SOLA VEZ: al importar cartas
// El motor NUNCA lee attack.text para decisiones de juego
// El texto es solo para display en la UI

// ✅ CORRECTO — el motor lee attack_effects (BD estructurada)
effectRepo.findByCardIdAndAttackNameAndType(cardId, attackName, BENCH_DAMAGE);

// ❌ INCORRECTO — el motor parsea texto libre en runtime
if (attack.getText().contains("Don't apply Weakness")) { ... }
```

---

## 4. PIPELINE DE ATAQUE

**Paquetes:**
- `ar.edu.utn.frc.tup.piii.game.engine.pipeline`
- `ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers`

Sin `@Component` ni `@PostConstruct`. La cadena se ensambla en el
constructor de `AttackPipeline`, que a su vez es instanciado por `GameEngine`.

| Clase | Posición en cadena | Notas |
|---|---|---|
| `AttackHandler` | — | Abstracto. Define `handle()` y `setNext()`. |
| `AttackPipeline` | — | POJO. Ensambla la cadena en constructor. Sin `@PostConstruct`. |
| `ValidateAttackHandler` | 1 | Verifica estado, turno, energía. |
| `CalculateBaseDamageHandler` | 2 | Lee `baseDamage` y `DamageType` de `AttackDefinition`. |
| `ApplyAttackerEffectsHandler` | 3 | Invoca hooks del `CardHandler` del atacante. **Antes de Weakness.** |
| `ApplyWeaknessHandler` | 4 | Aplica ×2 si corresponde y `ignoreWeakness = false`. |
| `ApplyResistanceHandler` | 5 | Aplica -20 si corresponde y `ignoreResistance = false`. |
| `ApplyDefenderEffectsHandler` | 6 | Invoca hooks del `CardHandler` del defensor. |
| `DealDamageHandler` | 7 | Aplica `baseDamage + bonusDamage` según `DamageType`. Emite `DAMAGE_DEALT`. |
| `ExecuteAttackEffectHandler` | 8 | Aplica status, daño directo y efectos del texto del ataque. |
| `BenchDamageHandler` | 9 | Lee `attack_effects` para daño en Banca sin W/R. Genérico. |
| `CardEffectsPostDamageHandler` | 10 | Invoca `onAfterDamageApplied` de handlers. |
| `CheckKnockoutHandler` | 11 | Verifica KO, toma premios, verifica victoria. |

### Ensamblado correcto de la cadena

```java
// En AttackPipeline.java — SIN @PostConstruct
public AttackPipeline(DamageCalculator calc,
                      CardHandlerRegistry registry,
                      StatusEffectManager statusMgr,
                      VictoryConditionChecker victoryChecker,
                      AttackEffectRepositoryPort effectRepo,
                      RandomizerPort randomizer) {

    var validate       = new ValidateAttackHandler();
    var calcBase       = new CalculateBaseDamageHandler();
    var attackerFx     = new ApplyAttackerEffectsHandler(registry);
    var weakness       = new ApplyWeaknessHandler(calc);
    var resistance     = new ApplyResistanceHandler(calc);
    var defenderFx     = new ApplyDefenderEffectsHandler(registry);
    var dealDamage     = new DealDamageHandler();
    var executeFx      = new ExecuteAttackEffectHandler(statusMgr, registry, randomizer);
    var benchDamage    = new BenchDamageHandler(effectRepo, calc);
    var postDamage     = new CardEffectsPostDamageHandler(registry);
    var checkKo        = new CheckKnockoutHandler(victoryChecker);

    validate.setNext(calcBase).setNext(attackerFx)
            .setNext(weakness).setNext(resistance)
            .setNext(defenderFx).setNext(dealDamage)
            .setNext(executeFx).setNext(benchDamage)
            .setNext(postDamage).setNext(checkKo);

    this.head = validate;
}
```

---

## 5. CARD HANDLERS (~38)

**Paquetes:**
- `ar.edu.utn.frc.tup.piii.game.engine.cards` — interface y base
- `ar.edu.utn.frc.tup.piii.game.engine.cards.xy1` — handlers XY1

`CardHandler` es una interface. `NoOpCardHandler` implementa todos los
métodos como no-ops. Los 38 handlers extienden `NoOpCardHandler` y
overridean solo los hooks necesarios.

### Interface canónica

```java
public interface CardHandler {
    String getCardId();

    default void onBeforeWeaknessCalculation(AttackRequest req, GameContext ctx) {}
    default void onBeforeDamageApplied(AttackRequest req, GameContext ctx) {}
    default void onAfterDamageApplied(AttackResult result, GameContext ctx) {}
    default void onBeforeApplyStatus(ApplyStatusContext ctx, GameContext game) {}
    default void onEndTurn(EndTurnContext ctx, GameContext game) {}
    default void onBeforePlayItem(PlayItemContext ctx, GameContext game) {}
    default void onBeforePlaySupporter(PlaySupporterContext ctx, GameContext game) {}
    default void onBeforeUseAbility(UseAbilityContext ctx, GameContext game) {}
    default void onBeforeAttackDeclared(AttackRequest req, GameContext ctx) {}
    default void onBeforeRetreat(RetreatContext ctx, GameContext game) {}
}
```

### Mecanismos de bloqueo por hook

| Hook | Mecanismo correcto | Por qué |
|---|---|---|
| `onBeforePlayItem` | Lanza `GameActionBlockedException` | La acción es ilegal — el Item no se descarta |
| `onBeforePlaySupporter` | Lanza `GameActionBlockedException` | La acción es ilegal |
| `onBeforeUseAbility` | Lanza `GameActionBlockedException` | La acción es ilegal |
| `onBeforeAttackDeclared` | Lanza `GameActionBlockedException` | La acción es ilegal |
| `onBeforeRetreat` | Lanza `GameActionBlockedException` | La acción es ilegal |
| `onBeforeApplyStatus` | Setea `ctx.setBlocked(true)` | Efecto secundario no aplicable — NO es acción ilegal |
| `onBeforeWeaknessCalculation` | Setea flags en `AttackRequest` | Modificación de cálculo |
| `onBeforeDamageApplied` | Modifica `currentDamage` | Reducción de daño |
| `onAfterDamageApplied` | Agrega contadores o efectos | Post-procesamiento |

### Lista completa de handlers XY1 por grupo

**Grupo A — Ignoran Debilidad/Resistencia (6)**

| Handler | Carta | ignoreW | ignoreR | ignoreDefender |
|---|---|---|---|---|
| `GreninjaMistSlashHandler` | xy1-41 | ✓ | ✓ | ✓ |
| `RhyperiorRockWreckerHandler` | xy1-62 | ✓ | ✓ | ✗ |
| `DugtriioRockTumbleHandler` | xy1-59 | ✗ | ✓ | ✗ |
| `InkayPunctureHandler` | xy1-75 | ✗ | ✓ | ✗ |
| `MalamarPunctureHandler` | xy1-77 | ✗ | ✓ | ✗ |
| `AegislashBusterSwingHandler` | xy1-85 | ✗ | ✓ | ✗ |

**Grupo B — Markers próximo turno del oponente / patrón M-02 (7)**

| Handler | Carta | Efecto del marker |
|---|---|---|
| `KakunaHardenHandler` | xy1-4 | Previene daño ≤60 durante el próximo turno del oponente |
| `QuilladinScrunchHandler` | xy1-13 | Flip cara: previene todo el daño |
| `BeedrillFlashNeedleHandler` | xy1-5 | 3 caras: previene todos los efectos |
| `BunnelbyDigHandler` | xy1-111 | Flip cara: previene todo daño y efectos |
| `DiggersByDigHandler` | xy1-112 | Ídem Bunnelby |
| `AegislashKingsShieldHandler` | xy1-86 | Previene daño + no puede usar King's Shield |
| `LunatoneMoonblastHandler` | xy1-63 | Reduce 20 el daño del atacante oponente |

**Grupo C — Markers próximo turno propio / patrón M-03 (4)**

| Handler | Carta | Efecto |
|---|---|---|
| `RhyperiorRockWreckerHandler` | xy1-62 | No puede atacar (mismo handler que Grupo A) |
| `YveltalDarknessBladeHandler` | xy1-78 | Si cruz: no puede atacar el próximo turno |
| `XerneasEXXBlastHandler` | xy1-97/146 | No puede usar X Blast el próximo turno |
| `BisharpMetalWallopHandler` | xy1-82 | +40 daño en el propio próximo turno |

**Grupo D — Bloqueos de acción por marker (6)**

| Handler | Carta | Bloquea |
|---|---|---|
| `SimisageTormentHandler` | xy1-11 | Un ataque específico del defensor |
| `KrookodileBotherHandler` | xy1-71 | Flip cara: Supporters del oponente |
| `ZoroarkCornerHandler` | xy1-73 | Retreat del defensor |
| `ScolipedePoisionRingHandler` | xy1-53 | Retreat del oponente + Veneno |
| `WigglytuffHocusPinkusHandler` | xy1-89 | Atacar del defensor |
| `MalamarMentalPanicHandler` | xy1-77 | Flip para atacar del defensor |

**Grupo E — Abilities pasivas (5)**

| Handler | Carta | Hook | Mecanismo |
|---|---|---|---|
| `SlurpuffSweetVeilHandler` | xy1-95 | `onBeforeApplyStatus` | `ctx.setBlocked(true)` → motor emite `STATUS_BLOCKED` |
| `TrevenantForestCurseHandler` | xy1-55 | `onBeforePlayItem` | `throw GameActionBlockedException` |
| `ChesnaughtSpikyShieldHandler` | xy1-14 | `onAfterDamageApplied` | Contra-daño al atacante |
| `FurfouFurCoatHandler` | xy1-114 | `onBeforeDamageApplied` | Reduce `currentDamage` en 20 |
| `ArbokGastroAcidHandler` | xy1-48 | `onBeforeUseAbility` | Bloquea ability del defensor hasta fin de turno propio |

**Grupo F — Abilities activas (requieren acción del jugador) (7)**

| Handler | Carta | Ability | Hook usado |
|---|---|---|---|
| `GreninjawaterShurikenHandler` | xy1-41 | Water Shuriken | `onBeforeUseAbility` + descarta Water Energy |
| `DelphoxMysticalFireHandler` | xy1-26 | Mystical Fire | `onBeforeUseAbility` + draw hasta 6 cartas |
| `VoltorbDestinyBurstHandler` | xy1-44 | Destiny Burst | `onAfterDamageApplied` (cuando KO propio) |
| `InkayUpsideDownEvolutionHandler` | xy1-74 | Upside-Down Evolution | `onBeforeUseAbility` (solo si Confundido) |
| `AegislashStanceChangeHandler` | xy1-85/86 | Stance Change | `onBeforeUseAbility` + swap de `InPlayPokemon` |
| `AromatisseFairyTransferHandler` | xy1-93 | Fairy Transfer | `onBeforeUseAbility` + mover Fairy Energy |
| `SwellowDriveOffHandler` | xy1-103 | Drive Off | `onBeforeUseAbility` + fuerza switch oponente |

**Grupo G — Efectos especiales únicos (6)**

| Handler | Carta | Efecto único |
|---|---|---|
| `GourgeistSpiritScreamHandler` | xy1-57 | Pone contadores hasta dejar 10 HP en ambos Activos |
| `SkarmoryEXTailspinHandler` | xy1-80/145 | +40 si el defensor ya tiene contadores de daño |
| `DodriioRageHandler` | xy1-99 | +10 de daño por cada contador propio |
| `TaurosSeethingAngerHandler` | xy1-100 | Flip de moneda por cada contador propio |
| `YveltalEVilBallHandler` | xy1-79/144 | +10 por energía adjunta a atacante y defensor |
| `EmolgaEXElectronCrushHandler` | xy1-46/143 | +30 si el oponente tiene Pokémon en Banca |

**Grupo H — bonusDamage PLUS/TIMES (3)**

Setean `req.setBonusDamage(valor)` en `onBeforeWeaknessCalculation`.

| Handler | Carta | Fórmula |
|---|---|---|
| `BeedrillFlashNeedleHandler` | xy1-5 | 40 × cantidad de caras (3 monedas) |
| `RaiichuCircleCircuitHandler` | xy1-43 | 20 × Pokémon en Banca propia |
| `WigglytuffBalloonBarrageHandler` | xy1-90 | 20 × monedas cara |

### Ejemplo correcto — handler POJO

```java
// ✅ CORRECTO — POJO puro
public class SlurpuffSweetVeilHandler extends NoOpCardHandler {

    @Override
    public String getCardId() { return "xy1-95"; }

    @Override
    public void onBeforeApplyStatus(ApplyStatusContext ctx, GameContext game) {
        game.getBoard()
            .getBoardOf(game.getCurrentPlayerId())
            .getAllPokemon()
            .stream()
            .filter(p -> p.hasAnyFairyEnergy())
            .forEach(p -> {
                if (p.getInstanceId().equals(ctx.getTarget().getInstanceId())) {
                    ctx.setBlocked(true);
                }
            });
    }
}

// ❌ INCORRECTO — con Spring
@Component   // NUNCA en un handler
public class SlurpuffSweetVeilHandler extends NoOpCardHandler {
    @Autowired  // NUNCA en el core
    private SomeService service;
}
```

---

## 6. OBJETOS DE CONTEXTO DE HOOKS

**Paquete:** `ar.edu.utn.frc.tup.piii.game.engine.cards.context`

Parámetros mutables que los hooks reciben y pueden modificar.
Sin Spring — son simples contenedores de datos del momento de ejecución.

| Clase | Campo clave | Quién lo lee |
|---|---|---|
| `ApplyStatusContext` | `blocked: boolean` | `StatusEffectManager` — si `true`, emite `STATUS_BLOCKED` |
| `EndTurnContext` | `pokemon: InPlayPokemon`, `owner: Long` | handlers en `onEndTurn` |
| `PlayItemContext` | `itemCard: Card` | `MainPhaseState` — si lanza excepción, el Item no se descarta |
| `PlaySupporterContext` | `supporterCard: Card` | `MainPhaseState` |
| `UseAbilityContext` | `abilityName: String`, `pokemon: InPlayPokemon` | handlers en `onBeforeUseAbility` |
| `RetreatContext` | `retreatingPokemon: InPlayPokemon` | `MainPhaseState` |
| `AttackEffectContext` | `attackRequest: AttackRequest` | handlers en pipeline |

---

## 7. PORTS (INTERFACES DEL CORE)

**Paquete:** `ar.edu.utn.frc.tup.piii.game.engine.port`

Las interfaces son POJO — no tienen implementación.
Las implementaciones concretas viven en los adapters y sí son Spring `@Component`.

| Interface (POJO — core) | Implementación (Spring — adapter) |
|---|---|
| `RandomizerPort` | `SecureRandomizer` (@Component) |
| `SnapshotRepositoryPort` | `JpaSnapshotRepository` (@Repository) |
| `EventPublisherPort` | `WebSocketEventPublisher` (@Component) |
| `AttackEffectRepositoryPort` | `JpaAttackEffectRepository` (@Repository) |
| `CardDataPort` | `JpaCardRepository` (@Repository) |

### Implementación para tests — DeterministicRandomizer

```java
// shared/util/DeterministicRandomizer.java — NO es @Component
// Solo para tests — resultados predeterminados y reproducibles
public class DeterministicRandomizer implements RandomizerPort {
    private final Queue<CoinResult> coinResults;

    public DeterministicRandomizer(CoinResult... results) {
        this.coinResults = new LinkedList<>(Arrays.asList(results));
    }

    @Override public void shuffle(List<?> list) { /* no barajar */ }

    @Override public CoinResult flipCoin() {
        CoinResult result = coinResults.poll();
        if (result == null) throw new IllegalStateException(
            "DeterministicRandomizer: no quedan resultados configurados");
        return result;
    }
}
```

---

## 8. EXCEPCIONES

**Paquete:** `ar.edu.utn.frc.tup.piii.shared.exception`

Se lanzan desde el core, se atrapan en el adapter (`GameController` o
`GlobalExceptionHandler`). Sin Spring — son POJOs que extienden `RuntimeException`.

| Clase | Cuándo se lanza | Quién la atrapa |
|---|---|---|
| `GameException` | Base abstracta | — |
| `NotYourTurnException` | Acción de jugador que no tiene el turno | `GameController` → WS error |
| `InvalidActionException` | Acción no permitida en el estado actual | `GameController` → WS error |
| `FirstTurnAttackException` | Ataque en el primer turno del jugador inicial | `AttackPhaseState` |
| `InsufficientEnergyException` | Energía insuficiente para el ataque | `ValidateAttackHandler` |
| `PokemonAsleepException` | Pokémon dormido intenta atacar | `ValidateAttackHandler` |
| `PokemonParalyzedException` | Pokémon paralizado intenta atacar | `ValidateAttackHandler` |
| `GameActionBlockedException` | Handler bloquea una acción (Trevenant, Arbok, markers) | `MainPhaseState` / `AttackPhaseState` |
| `IllegalGameStateException` | Estado corrupto detectado | `GameEngine` → activa snapshot-rollback |

### Flujo correcto de una excepción

```
CardHandler.onBeforePlayItem()
    ↓ lanza GameActionBlockedException("Forest's Curse: can't play Items")
MainPhaseState.handleAction()
    ↓ propaga sin atrapar
GameEngine.processAction()
    ↓ atrapa — NO drena eventos, NO guarda snapshot
GlobalExceptionHandler / GameController
    ↓ convierte a WS error event → cliente recibe el mensaje de error
```

---

## 9. RESUMEN NUMÉRICO

| Capa | Clases POJO | Clases Spring |
|---|---|---|
| Modelo | 15 | 0 |
| Estados | 6 (5 impl + 1 interface) | 0 |
| Servicios del core | 6 | 0 |
| Pipeline | 13 (11 handlers + pipeline + abstracto) | 0 |
| Card handlers XY1 | ~40 (38 + interface + NoOp) | 0 |
| Contextos de hooks | 7 | 0 |
| Ports (interfaces) | 5 | 5 (implementaciones en adapters) |
| Excepciones | 9 | 0 |
| **Total core** | **~101** | **0** |
| Adapters | 0 | ~12 |
| `GameEngine` | 0 | **1** — el único @Service del core |

---

## 10. TABLA DE REFERENCIA RÁPIDA

Para uso en code review o al revisar un PR.

```
¿Es una clase de game/engine/?
    ├── ¿Es GameEngine.java?
    │       └── SÍ puede ser @Service ✅
    └── ¿Es cualquier otra cosa?
            ├── ¿Tiene @Component / @Service / @Repository / @Autowired?
            │       └── ❌ BUG — quitar anotación Spring, usar constructor injection
            └── ¿Usa new en el constructor para sus dependencias?
                    └── ✅ CORRECTO
```

---

*Este documento es complemento de `PLAN_MOTOR_JUEGO.md`.
Ante cualquier contradicción entre ambos, `PLAN_MOTOR_JUEGO.md` tiene precedencia.*
