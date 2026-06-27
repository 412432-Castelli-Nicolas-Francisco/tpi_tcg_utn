# PLAN_MOTOR_JUEGO.md
# Plan maestro de implementación — Codemon TCG Game Engine
# Versión 2 — actualizado con análisis de xy1.json

**Stack:** Spring Boot · PostgreSQL · Redis · WebSocket STOMP · JUnit 5
**Arquitectura:** Hexagonal (core puro) · GoF State · Chain of Responsibility · Observer
**Escala:** <100 partidas simultáneas · multi-instancia · Redis distribuido

---

## ÍNDICE

1. Decisiones arquitectónicas consolidadas
2. Prerequisito bloqueante: PATRON_CARD_HANDLER.md
3. Estructura de capas (hexagonal)
4. Orden de implementación con dependencias
5. Contratos base
6. Lista definitiva de handlers (~38)
7. Estrategia de testing por módulo
8. Diseño de infraestructura
9. Riesgos identificados y mitigaciones
10. Checklist de entrega por fase

---

## 1. DECISIONES ARQUITECTÓNICAS CONSOLIDADAS

### 1.1 GameContext sin @Component — core limpio

`GameContext` es un POJO puro. Spring no gestiona su ciclo de vida.

```java
public class GameContext {
    private GameState currentState;
    private GameBoard board;
    private final Long gameId;
    private final List<GameEvent> eventQueue = new ArrayList<>();

    public GameContext(Long gameId, GameBoard board) {
        this.gameId = gameId;
        this.board = board;
    }

    public void transitionTo(GameState newState) {
        if (currentState != null) currentState.onExit(this);
        this.currentState = newState;
        newState.onEnter(this);
    }

    public void enqueueEvent(GameEvent event) { eventQueue.add(event); }

    public List<GameEvent> drainEvents() {
        List<GameEvent> drained = new ArrayList<>(eventQueue);
        eventQueue.clear();
        return drained;
    }
}
```

**Regla:** ninguna clase de `game/engine/` usa `@Autowired`. Las dependencias
llegan por constructor desde `GameEngine` (@Service), que es el único componente
Spring que toca el core.

---

### 1.2 Cola de eventos por partida

El `GameContext` acumula eventos en lista interna. `GameEngine.processAction()`
vacía con `drainEvents()` al finalizar cada acción y los publica en orden.

```
ctx.enqueueEvent(DAMAGE_DEALT)
ctx.enqueueEvent(POKEMON_KO)
         ↓  al finalizar processAction()
List<GameEvent> events = ctx.drainEvents();
events.forEach(publisher::publish);   // orden garantizado
```

---

### 1.3 Lock distribuido — RedisLockRegistry

Clave: `{env}:lock:game:{gameId}` · TTL máximo: 30s

```java
@Service
public class GameEngine {
    @Autowired private LockRegistry lockRegistry;

    public GameActionResult processAction(Long gameId, Long playerId, GameAction action) {
        Lock lock = lockRegistry.obtain(env + ":lock:game:" + gameId);
        lock.lock();
        try {
            GameContext ctx = loadContext(gameId);
            validateTurn(ctx, playerId);
            ctx.handleAction(action);
            checkVictoryConditions(ctx);
            saveSnapshot(ctx);
            ctx.drainEvents().forEach(publisher::publish);
            return buildResult(ctx);
        } finally {
            lock.unlock();
        }
    }
}
```

---

### 1.4 Snapshot JSONB — después de cada acción

El `GameContext` completo se serializa a JSONB en `game_state_snapshots`.
`InPlayPokemon.marker` y `PlayerBoard.marker` NUNCA llevan `@Transient`.
Se inicializan con `new Marker()` en el constructor para evitar NPE al
deserializar snapshots sin markers.

---

### 1.5 Polling de timeouts — cada 5 segundos

```java
@Scheduled(fixedDelay = 5000)
public void processTurnTimeouts() {
    Lock lock = lockRegistry.obtain(env + ":lock:timeout:tick");
    if (!lock.tryLock()) return;
    try {
        gameRepository.findGamesWithExpiredTurns().forEach(this::handleTimeout);
    } finally {
        lock.unlock();
    }
}
```

---

### 1.6 Manejo de errores tipado

```
GameException (base, unchecked)
├── NotYourTurnException
├── InvalidActionException
│   ├── FirstTurnAttackException
│   ├── InsufficientEnergyException
│   ├── PokemonAsleepException
│   └── PokemonParalyzedException
├── GameActionBlockedException     — Trevenant, Arbok, markers de bloqueo
└── IllegalGameStateException      — activa snapshot-rollback
```

---

### 1.7 Confusión: KO inmediato

Auto-daño por Confusión (3 contadores directos, sin W/R) verifica KO dentro
del mismo turno en `CheckKnockoutHandler`. El jugador pierde si no tiene Banca.

---

### 1.8 Timeout de reemplazo post-KO

Mismo tiempo del tipo de partida (PVE=120s, ROOM=90s, QUEUE=60s).
Registrado en `games.replacement_deadline_at` al emitir `POKEMON_KO` con
`awaitingReplacement = true`.

---

### 1.9 Muerte Súbita — mismos mazos

Reshuffle completo de los mazos originales de 60 cartas con `SecureRandom`.
Setup nuevo con 1 Premio por jugador.

---

### 1.10 Bot — stub

```java
public class BotEasyStrategy implements BotStrategy {
    @Override
    public GameAction chooseAction(GameContext ctx) {
        throw new UnsupportedOperationException("Bot EASY pendiente — PASO_S05_02");
    }
}
```

---

### 1.11 CardMapper — parsing en la capa de mapeo ★ NUEVO

La entidad `Card` (JPA) es un espejo exacto del JSON — todos los campos que
vienen como String se guardan como String. El parsing ocurre **una sola vez**
en `CardMapper` al construir `InPlayPokemon`. El motor nunca parsea strings.

```java
// game/engine/model/CardMapper.java
public class CardMapper {

    public InPlayPokemon toInPlay(Card card) {
        validateIsPokemon(card);
        return InPlayPokemon.builder()
            .cardId(card.getId())
            .name(card.getName())
            .maxHp(parseHp(card.getHp()))
            .currentHp(parseHp(card.getHp()))
            .types(orEmpty(card.getTypes()))
            .weaknesses(parseWeaknesses(card.getWeaknesses()))   // "×2" → 2
            .resistances(parseResistances(card.getResistances())) // "-20" → -20
            .retreatCost(orZero(card.getConvertedRetreatCost()))
            .attacks(parseAttacks(card.getAttacks()))
            .evolvesFrom(card.getEvolvesFrom())
            .isEx(card.getSubtypes().contains("EX"))
            .isMega(card.getSubtypes().contains("MEGA"))
            .marker(new Marker())
            .build();
    }

    // Para DeckValidationService — sin modelo de juego completo
    public DeckCardView toDeckView(Card card) {
        return new DeckCardView(
            card.getId(),
            card.getName(),
            card.getSupertype(),
            card.getSubtypes(),
            isBasicPokemon(card)
        );
    }

    private int parseHp(String hp) {
        if (hp == null || hp.isBlank()) return 0;
        return Integer.parseInt(hp.trim());
    }

    private List<WeaknessRule> parseWeaknesses(List<CardWeakness> raw) {
        if (raw == null) return List.of();
        return raw.stream()
            .map(w -> new WeaknessRule(w.getType(), parseMultiplier(w.getValue())))
            .toList();
    }

    private int parseMultiplier(String value) {
        // Robusto: "×2", "x2", "* 2" → 2
        return Integer.parseInt(value.replaceAll("[^0-9]", "").trim());
    }

    private int parseResistanceValue(String value) {
        // "-20" → -20
        return Integer.parseInt(value.replaceAll("[^\\-0-9]", "").trim());
    }

    private AttackDefinition parseAttack(CardAttack raw) {
        DamageFormula formula = parseDamageFormula(raw.getDamage());
        return AttackDefinition.builder()
            .name(raw.getName())
            .cost(raw.getCost())
            .convertedEnergyCost(raw.getConvertedEnergyCost())
            .baseDamage(formula.base())
            .damageType(formula.type())   // FIXED | PLUS | TIMES | NONE
            .text(raw.getText())          // SOLO para display — NUNCA para lógica
            .build();
    }

    private DamageFormula parseDamageFormula(String raw) {
        if (raw == null || raw.isBlank())
            return new DamageFormula(0, DamageType.NONE);
        if (raw.endsWith("+"))
            return new DamageFormula(extractInt(raw), DamageType.PLUS);
        if (raw.endsWith("×") || raw.endsWith("x"))
            return new DamageFormula(extractInt(raw), DamageType.TIMES);
        return new DamageFormula(Integer.parseInt(raw.trim()), DamageType.FIXED);
    }

    private int extractInt(String s) {
        String digits = s.replaceAll("[^0-9]", "");
        return digits.isEmpty() ? 0 : Integer.parseInt(digits);
    }
}
```

**DamageType enum:**
```java
public enum DamageType {
    FIXED,   // "60"  — daño fijo, el handler no modifica la base
    PLUS,    // "60+" — base + bonusDamage que el handler setea en AttackRequest
    TIMES,   // "40×" — base × bonusDamage que el handler setea en AttackRequest
    NONE     // ""    — sin daño base (efecto puro)
}
```

---

### 1.12 AttackEffectParser — parse una vez en importación ★ NUEVO

**Regla inviolable:** el motor NUNCA lee `attack.text` para decisiones de juego.
El texto es solo para display en la UI. Toda lógica viene de `attack_effects`
(tabla BD) o de `CardHandler` específico.

`AttackEffectParser` corre una sola vez al importar un set de cartas. Analiza
el texto de cada ataque y genera registros estructurados en `attack_effects`.

```java
// game/engine/cards/importer/AttackEffectParser.java
public class AttackEffectParser {

    // Patrones de daño en Banca sin W/R — extensibles sin tocar el motor
    private static final List<String> BENCH_NO_WR_PATTERNS = List.of(
        "don't apply weakness and resistance for benched",
        "don't apply weakness or resistance for benched",
        "this damage isn't affected by weakness or resistance.*bench",
        "ignore weakness and resistance.*bench"
    );

    public List<AttackEffect> parse(String cardId, CardAttack attack) {
        List<AttackEffect> effects = new ArrayList<>();
        String normalized = normalize(attack.getText());

        detectBenchDamage(normalized, cardId, attack.getName(), effects);
        detectStatusEffects(normalized, cardId, attack.getName(), effects);
        detectPreventionEffects(normalized, cardId, attack.getName(), effects);
        detectCantRetreat(normalized, cardId, attack.getName(), effects);
        detectCantPlaySupporter(normalized, cardId, attack.getName(), effects);

        return effects;
    }

    private void detectBenchDamage(String text, String cardId,
                                   String attackName, List<AttackEffect> out) {
        boolean matchesBenchNoWR = BENCH_NO_WR_PATTERNS.stream()
            .anyMatch(p -> text.matches(".*" + p + ".*"));

        if (matchesBenchNoWR) {
            int amount = extractBenchDamageAmount(text);
            out.add(new AttackEffect(cardId, attackName, EffectType.BENCH_DAMAGE,
                Map.of("amount", amount, "applyWR", false)));
        }
    }

    private String normalize(String text) {
        if (text == null) return "";
        return text.toLowerCase()
                   .replace("\u2019", "'").replace("\u2018", "'")  // comillas tipográficas
                   .replace("\u00d7", "x")                          // × → x
                   .replaceAll("\\s+", " ")
                   .trim();
    }

    private int extractBenchDamageAmount(String text) {
        Matcher m = Pattern.compile("does (\\d+) damage to").matcher(text);
        if (m.find()) return Integer.parseInt(m.group(1));
        m = Pattern.compile("put (\\d+) damage counter").matcher(text);
        if (m.find()) return Integer.parseInt(m.group(1));
        return 0;
    }
}
```

**Si en un set futuro cambia la frase:** se agrega una línea a
`BENCH_NO_WR_PATTERNS` y se re-importa ese set. El motor no cambia.

---

### 1.13 bonusDamage en AttackRequest ★ NUEVO

```java
public class AttackRequest {
    private InPlayPokemon attacker;
    private InPlayPokemon defender;
    private AttackDefinition attack;
    private GameContext context;

    // flags W/R
    private boolean ignoreWeakness = false;
    private boolean ignoreResistance = false;
    private boolean ignoreDefenderEffects = false;

    // handlers lo populan para ataques PLUS y TIMES
    private int bonusDamage = 0;
}
```

`DealDamageHandler` lo consume:

```java
int finalDamage = switch (req.getAttack().getDamageType()) {
    case FIXED -> req.getAttack().getBaseDamage();
    case PLUS  -> req.getAttack().getBaseDamage() + req.getBonusDamage();
    case TIMES -> req.getAttack().getBaseDamage() * req.getBonusDamage();
    case NONE  -> 0;
};
```

El evento `DAMAGE_DEALT` reporta `baseDamage`, `bonusDamage` y `finalDamage`
por separado para trazabilidad y tests de regresión.

---

### 1.14 Daño en Banca — handler genérico ★ NUEVO

Un solo `BenchDamageHandler` reemplaza 7 handlers individuales idénticos.
Lee de `attack_effects` (poblada en importación), no del texto de la carta.

```java
// game/engine/pipeline/handlers/BenchDamageHandler.java
public class BenchDamageHandler extends AttackHandler {

    private final AttackEffectRepository effectRepo;

    @Override
    public AttackResult handle(AttackRequest req) {
        effectRepo.findByCardIdAndAttackNameAndType(
            req.getAttackerCardId(),
            req.getAttack().getName(),
            EffectType.BENCH_DAMAGE
        ).ifPresent(effect -> {
            int amount = (int) effect.getParams().get("amount");
            boolean applyWR = (boolean) effect.getParams().get("applyWR");

            req.getContext().getOpponentBoard().getBench().forEach(benched -> {
                int damage = applyWR
                    ? damageCalc.withModifiers(amount, req.getAttacker(), benched)
                    : amount;  // directo, sin W/R
                benched.applyDamageCounters(damage / 10);
                req.getContext().enqueueEvent(GameEvent.benchDamage(benched, damage));
            });
        });

        return proceed(req);
    }
}
```

**Agregar al pipeline** entre `ExecuteAttackEffectHandler` y
`CardEffectsPostDamageHandler`.

---

### 1.15 EnergyRequirementValidator ★ NUEVO

Double Colorless Energy (2 Colorless) y Rainbow Energy (1 de cualquier tipo)
requieren un validador de costo que el plan original no tenía.

```java
// game/engine/service/EnergyRequirementValidator.java
public class EnergyRequirementValidator {

    public boolean canAfford(List<String> attackCost, List<InPlayEnergy> attached) {
        // 1. Contar energías disponibles expandidas
        EnergyPool pool = expandEnergies(attached);

        // 2. Satisfacer costos específicos primero (Grass, Fire, Water, etc.)
        List<String> remaining = new ArrayList<>(attackCost);
        for (String type : remaining) {
            if (type.equals("Colorless")) continue;
            if (!pool.consume(type)) return false;
        }

        // 3. Satisfacer Colorless con cualquier tipo restante
        long colorlessCost = remaining.stream()
            .filter("Colorless"::equals).count();
        return pool.totalRemaining() >= colorlessCost;
    }

    private EnergyPool expandEnergies(List<InPlayEnergy> attached) {
        EnergyPool pool = new EnergyPool();
        for (InPlayEnergy e : attached) {
            switch (e.getCardId()) {
                case "xy1-130" ->           // Double Colorless Energy
                    pool.add("Colorless", 2);
                case "xy1-131" ->           // Rainbow Energy
                    pool.addRainbow(1);     // satisface cualquier tipo x1
                default ->
                    pool.add(e.getEnergyType(), 1);
            }
        }
        return pool;
    }
}
```

---

### 1.16 Nombres duplicados en DeckValidation

11 cartas tienen nombre duplicado en XY1. La regla R-DECK-03 agrupa por nombre.
Inkay xy1-74 y xy1-75 comparten nombre "Inkay" — cuentan juntas hacia el límite.

`DeckValidationService` agrupa por `card.getName()` exacto (ya definido en el
plan original). No cambia la implementación — solo hay que asegurar que el test
cubra este caso con las Inkay reales del JSON.

---

### 1.17 Aegislash Stance Change — swap de InPlayPokemon

Stance Change intercambia la carta base del slot activo entre xy1-85 y xy1-86
**preservando** HP actual, energías, markers y condiciones especiales.

```java
// En AegislashStanceChangeHandler.onBeforeUseAbility():
public void onBeforeUseAbility(UseAbilityContext ctx, GameContext game) {
    if (!ctx.getAbilityName().equals("Stance Change")) return;

    InPlayPokemon current = game.getBoard().getActiveOf(ctx.getOwner());
    String targetCardId = current.getCardId().equals("xy1-85") ? "xy1-86" : "xy1-85";
    Card targetCard = cardRepository.findById(targetCardId).orElseThrow();
    InPlayPokemon newForm = cardMapper.toInPlay(targetCard);

    // Transferir estado — hp, energías, markers, condiciones
    newForm.setCurrentHp(current.getCurrentHp());          // HP actual, no máximo
    newForm.setAttachedEnergies(current.getAttachedEnergies());
    newForm.setAttachedTool(current.getAttachedTool());
    newForm.setMarker(current.getMarker());
    newForm.setStatusCondition(current.getStatusCondition());

    game.getBoard().replaceActive(ctx.getOwner(), newForm);
    game.enqueueEvent(GameEvent.pokemonEvolved(current, newForm)); // reutiliza el evento
}
```

---

## 2. PREREQUISITO BLOQUEANTE: PATRON_CARD_HANDLER.md

No existe — debe crearse antes de implementar el motor.

### Interfaz canónica

```java
// game/engine/cards/CardHandler.java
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

`NoOpCardHandler` implementa todos los métodos como no-ops.
Los ~38 handlers extienden `NoOpCardHandler` y overridean solo lo necesario.

### Mecanismos de bloqueo (tabla canónica)

| Hook | Mecanismo | Por qué |
|---|---|---|
| `onBeforePlayItem` | Lanza `GameActionBlockedException` | Acción ilegal — el Item no se descarta |
| `onBeforePlaySupporter` | Lanza `GameActionBlockedException` | Acción ilegal |
| `onBeforeUseAbility` | Lanza `GameActionBlockedException` | Acción ilegal |
| `onBeforeAttackDeclared` | Lanza `GameActionBlockedException` | Acción ilegal |
| `onBeforeRetreat` | Lanza `GameActionBlockedException` | Acción ilegal |
| `onBeforeApplyStatus` | Setea `ctx.blocked = true` | Efecto secundario que no aplica — NO es ilegal |
| `onBeforeWeaknessCalculation` | Setea flags en `AttackRequest` | Modificación de cálculo |
| `onBeforeDamageApplied` | Modifica `currentDamage` | Modificación de cálculo |
| `onAfterDamageApplied` | Agrega contadores, efectos | Post-procesamiento |

---

## 3. ESTRUCTURA DE CAPAS (HEXAGONAL)

```
┌──────────────────────────────────────────────────────────┐
│  CORE — sin Spring, sin BD, sin Redis                    │
│                                                          │
│  game/engine/                                            │
│  ├── GameContext.java           POJO                     │
│  ├── GameBoard.java             POJO                     │
│  ├── model/                                              │
│  │   ├── InPlayPokemon.java                              │
│  │   ├── PlayerBoard.java                                │
│  │   ├── Marker.java                                     │
│  │   ├── CardMapper.java        ★ NUEVO                  │
│  │   ├── AttackDefinition.java  ★ NUEVO                  │
│  │   ├── DamageFormula.java     ★ NUEVO                  │
│  │   ├── DamageType.java        ★ NUEVO (enum)           │
│  │   ├── WeaknessRule.java      ★ NUEVO                  │
│  │   └── DeckCardView.java      ★ NUEVO                  │
│  ├── state/                     GoF State                │
│  ├── pipeline/                  Chain of Responsibility  │
│  │   ├── AttackRequest.java     (con bonusDamage) ★      │
│  │   └── handlers/                                       │
│  │       └── BenchDamageHandler.java  ★ NUEVO            │
│  ├── cards/                                              │
│  │   ├── CardHandler.java       (con onBeforeRetreat) ★  │
│  │   ├── NoOpCardHandler.java                            │
│  │   ├── CardHandlerRegistry.java                        │
│  │   ├── context/               (todos los *Context)     │
│  │   ├── importer/                                       │
│  │   │   └── AttackEffectParser.java  ★ NUEVO            │
│  │   └── xy1/                   (~38 handlers)           │
│  └── service/                                            │
│      ├── DamageCalculator.java                           │
│      ├── StatusEffectManager.java                        │
│      ├── VictoryConditionChecker.java                    │
│      └── EnergyRequirementValidator.java  ★ NUEVO        │
│                                                          │
│  Ports:                                                  │
│  ├── EventPublisherPort                                  │
│  ├── SnapshotRepositoryPort                              │
│  ├── CardDataPort                                        │
│  ├── AttackEffectRepositoryPort  ★ NUEVO                 │
│  └── RandomizerPort                                      │
└───────────────────┬──────────────────────────────────────┘
                    │
┌───────────────────▼──────────────────────────────────────┐
│  ADAPTERS — Spring, JPA, Redis, WebSocket                │
│  game/engine/observer/    GameEventPublisher             │
│  game/persistence/        Repositorios JPA               │
│  game/controller/         GameController                 │
│  shared/config/           WebSocketConfig, RedisConfig   │
│  game/engine/             GameEngine (@Service)          │
└──────────────────────────────────────────────────────────┘
```

---

## 4. ORDEN DE IMPLEMENTACIÓN CON DEPENDENCIAS

```
FASE 0 — PREREQUISITOS (nada arranca sin esto)
├── [P-01] Crear PATRON_CARD_HANDLER.md  ← BLOQUEANTE
├── [P-02] Jerarquía de excepciones (shared/exception/)
├── [P-03] RandomizerPort + SecureRandomizer + DeterministicRandomizer
├── [P-04] Verificar Card entity — campos: id, name, supertype, subtypes (TEXT[]),
│          hp (VARCHAR), types (TEXT[]), attacks (JSONB), weaknesses (JSONB),
│          resistances (JSONB), evolvesFrom (VARCHAR), evolvesTo (TEXT[]),
│          rules (TEXT[]), retreatCost (TEXT[]), convertedRetreatCost (INT)
├── [P-05] Crear tabla attack_effects en PostgreSQL (ver sección 8)
├── [P-06] Implementar AttackEffectParser + importación de xy1.json
│          → poblar attack_effects antes de arrancar el motor
├── [P-07] RedisConfig con RedisLockRegistry
└── [P-08] WebSocketConfig con canales STOMP

FASE 1 — DOMINIO BASE
├── [F1-01] DamageType enum, DamageFormula record
├── [F1-02] AttackDefinition, WeaknessRule, DeckCardView
├── [F1-03] Marker — addMarker/hasMarker/removeMarker
├── [F1-04] InPlayPokemon, PlayerBoard, GameBoard
├── [F1-05] CardMapper con todos sus parsers
│           Tests: 4 formatos de damage, hp null, weaknesses null,
│                  parseMultiplier robusto ("×2","x2"), isEx, isMega
├── [F1-06] GameContext POJO con enqueueEvent/drainEvents/transitionTo
└── [F1-07] GameAction, GameEvent, ActionType enum

FASE 2 — VALIDACIÓN DE MAZO
└── [F2-01] DeckValidationService
            Dependencias: CardMapper.toDeckView()
            Tests: R-DECK-01..07 + Inkay duplicado por nombre,
                   devuelve TODOS los errores juntos

FASE 3 — SETUP
└── [F3-01] SetupState completo
            Dependencias: F1, F2, RandomizerPort
            Tests: mulligan Caso A y B, cartas extra = mulliganCount - 1

FASE 4 — SERVICIOS DE COMBATE
├── [F4-01] EnergyRequirementValidator ★
│           Tests: básicas, Colorless, Double Colorless, Rainbow
├── [F4-02] DamageCalculator
│           Tests: ×2 debilidad, -20 resistencia, daño directo sin mod,
│                  ignoreWeakness, ignoreResistance, daño nunca negativo
├── [F4-03] StatusEffectManager
│           Tests: acumulación, orden entre turnos, Slurpuff bloqueo
└── [F4-04] VictoryConditionChecker
            Tests: R-WIN-01..04, simultáneo → Muerte Súbita

FASE 5 — PIPELINE DE ATAQUE
├── [F5-01] CardHandler interface + NoOpCardHandler + CardHandlerRegistry
├── [F5-02] AttackRequest (con bonusDamage) + AttackResult
├── [F5-03] AttackHandler abstracto
└── [F5-04] Los 11 handlers de la cadena en orden:
            ValidateAttack → CalculateBaseDamage → ApplyAttackerEffects
            → ApplyWeakness → ApplyResistance → ApplyDefenderEffects
            → DealDamage → ExecuteAttackEffect → BenchDamage ★
            → CardEffectsPostDamage → CheckKnockout
            + AttackPipeline (arma la cadena)

FASE 6 — FASES DE TURNO
├── [F6-01] DrawPhaseState
├── [F6-02] MainPhaseState
├── [F6-03] AttackPhaseState
└── [F6-04] EndPhaseState (orden fijo: Envenenado→Quemado→Dormido→Paralizado→KOs)

FASE 7 — OBSERVER Y PERSISTENCIA
├── [F7-01] GameEventPublisher + 3 listeners
├── [F7-02] GameSnapshotService — serializa GameContext a JSONB
│           Tests: marker sobrevive ciclo serialización/deserialización
└── [F7-03] Repositorios JPA (GameSnapshot, GameEventLog, AttackEffect)

FASE 8 — GAMEENGINE FACADE + WEBSOCKET
├── [F8-01] GameEngine (@Service — Facade con lock Redis)
├── [F8-02] WebSocketConfig
└── [F8-03] GameController

FASE 9 — CASOS BORDE
├── [F9-01] TurnTimeoutJob (@Scheduled, polling 5s)
├── [F9-02] ReconnectionService (ventana 90s)
├── [F9-03] ConcessionService
└── [F9-04] BotEasyStrategy stub

FASE 10 — HANDLERS XY1 (~38 handlers)
└── Ver sección 6 — lista completa y prioridad
```

---

## 5. CONTRATOS BASE

### RandomizerPort

```java
public interface RandomizerPort {
    void shuffle(List<?> list);
    CoinResult flipCoin();
}

// Para tests deterministas
public class DeterministicRandomizer implements RandomizerPort {
    private final Queue<CoinResult> results;
    public DeterministicRandomizer(CoinResult... r) {
        this.results = new LinkedList<>(Arrays.asList(r));
    }
    @Override public void shuffle(List<?> list) { /* no barajar */ }
    @Override public CoinResult flipCoin() { return results.poll(); }
}
```

### GameState

```java
public interface GameState {
    void onEnter(GameContext context);
    void handleAction(GameContext context, GameAction action);
    void onExit(GameContext context);
    String getName();
}
```

### SnapshotRepositoryPort

```java
public interface SnapshotRepositoryPort {
    void save(Long gameId, GameContext ctx);
    Optional<GameContext> loadLatest(Long gameId);
}
```

### AttackEffectRepositoryPort ★ NUEVO

```java
public interface AttackEffectRepositoryPort {
    Optional<AttackEffect> findByCardIdAndAttackNameAndType(
        String cardId, String attackName, EffectType type);
    List<AttackEffect> findByCardId(String cardId);
}
```

---

## 6. LISTA DEFINITIVA DE HANDLERS (~38)

Clasificados por patrón de implementación.

### Grupo A — Ignoran Debilidad/Resistencia (6)

| Handler | Carta | ignoreW | ignoreR | ignoreDefender |
|---|---|---|---|---|
| `GreninjaMistSlashHandler` | xy1-41 | ✓ | ✓ | ✓ |
| `RhyperiorRockWreckerHandler` | xy1-62 | ✓ | ✓ | ✗ |
| `DugtriioRockTumbleHandler` | xy1-59 | ✗ | ✓ | ✗ |
| `InkayPunctureHandler` | xy1-75 | ✗ | ✓ | ✗ |
| `MalamarPunctureHandler` | xy1-77 | ✗ | ✓ | ✗ |
| `AegislashBusterSwingHandler` | xy1-85 | ✗ | ✓ | ✗ |

### Grupo B — Markers de "próximo turno oponente" (patrón M-02) (7)

| Handler | Carta | Efecto del marker |
|---|---|---|
| `KakunaHardenHandler` | xy1-4 | Previene daño ≤60 |
| `QuilladinScrunchHandler` | xy1-13 | Flip cara: previene todo el daño |
| `BeedrillFlashNeedleHandler` | xy1-5 | 3 caras: previene todos los efectos |
| `BunnelbyDigHandler` | xy1-111 | Flip cara: previene todo daño y efectos |
| `DiggersByDigHandler` | xy1-112 | Ídem Bunnelby |
| `AegislashKingsShieldHandler` | xy1-86 | Previene todo daño + no puede usar King's Shield |
| `LunatoneMoonblastHandler` | xy1-63 | Reduce 20 el daño del defensor |

### Grupo C — Markers de "próximo turno propio" (patrón M-03) (4)

| Handler | Carta | Efecto |
|---|---|---|
| `RhyperiorRockWreckerHandler` | xy1-62 | No puede atacar (ya en Grupo A — handler único) |
| `YveltalDarknessBladeHandler` | xy1-78 | Si cruz: no puede atacar |
| `XerneasEXXBlastHandler` | xy1-97 | No puede usar X Blast |
| `BisharpMetalWallopHandler` | xy1-82 | +40 daño el propio próximo turno |

### Grupo D — Bloqueos de acción por marker (6)

| Handler | Carta | Bloquea |
|---|---|---|
| `SimisageTormentHandler` | xy1-11 | Un ataque específico del defensor |
| `KrookodileBotherHandler` | xy1-71 | Flip cara: Supporters del oponente |
| `ZoroarkCornerHandler` | xy1-73 | Retreat del defensor |
| `ScolipedePoisionRingHandler` | xy1-53 | Retreat del oponente |
| `WigglytuffHocusPinkusHandler` | xy1-89 | Atacar del defensor |
| `MalamarMentalPanicHandler` | xy1-77 | Flip para atacar del defensor |

### Grupo E — Abilities pasivas (5)

| Handler | Carta | Hook | Mecanismo |
|---|---|---|---|
| `SlurpuffSweetVeilHandler` | xy1-95 | `onBeforeApplyStatus` | `ctx.blocked = true` → STATUS_BLOCKED |
| `TrevenantForestCurseHandler` | xy1-55 | `onBeforePlayItem` | `GameActionBlockedException` |
| `ChesnaughtSpikyShieldHandler` | xy1-14 | `onAfterDamageApplied` | Contra-daño al atacante |
| `FurfouFurCoatHandler` | xy1-114 | `onBeforeDamageApplied` | -20 a currentDamage |
| `ArbokGastroAcidHandler` | xy1-48 | `onBeforeUseAbility` | Bloquea ability del defensor |

### Grupo F — Abilities activas (requieren acción del jugador) (7)

| Handler | Carta | Ability | Hook |
|---|---|---|---|
| `GreninjawaterShurikenHandler` | xy1-41 | Water Shuriken | `onBeforeUseAbility` + descarta Water |
| `DelphoxMysticalFireHandler` | xy1-26 | Mystical Fire | `onBeforeUseAbility` + draw hasta 6 |
| `VoltorbDestinyBurstHandler` | xy1-44 | Destiny Burst | `onAfterDamageApplied` (KO propio) |
| `InkayUpsideDownEvolutionHandler` | xy1-74 | Upside-Down Evolution | `onBeforeUseAbility` (confundido) |
| `AegislashStanceChangeHandler` | xy1-85/86 | Stance Change | `onBeforeUseAbility` + swap slot |
| `AromatisseFairyTransferHandler` | xy1-93 | Fairy Transfer | `onBeforeUseAbility` + mover Fairy |
| `SwellowDriveOffHandler` | xy1-103 | Drive Off | `onBeforeUseAbility` + switch oponente |

### Grupo G — Efectos especiales únicos (6)

| Handler | Carta | Ataque | Efecto |
|---|---|---|---|
| `GourgeistSpiritScreamHandler` | xy1-57 | Spirit Scream | Contadores hasta 10 HP en ambos Activos |
| `SkarmoryEXTailspinHandler` | xy1-80/145 | Tailspin Piledriver | +40 si el defensor ya tiene contadores |
| `DodriioRageHandler` | xy1-99 | Rage | +10 por contador propio |
| `TaurosSeethingAngerHandler` | xy1-100 | Seething Anger | Flip por contador propio |
| `YveltalEvilBallHandler` | xy1-79/144 | Evil Ball | +20 por unidad de energía del atacante+defensor |
| `EmolgaEXElectronCrushHandler` | xy1-46/143 | Electron Crush | +30 si oponente tiene Bench |

### Grupo H — Handlers con bonusDamage PLUS/TIMES (3)

Cartas que calculan el bonus en `onBeforeWeaknessCalculation` y setean
`req.setBonusDamage(valor)` para que `DealDamageHandler` lo use.

| Handler | Carta | Fórmula |
|---|---|---|
| `BeedrillFlashNeedleHandler` | xy1-5 | 40 × cantidad de caras (3 monedas) |
| `RaiichuCircleCircuitHandler` | xy1-43 | 20 × Pokémon en Banca propia |
| `WigglytuffBalloonBarrageHandler` | xy1-90 | 20 × monedas cara |

**Total: 44 handlers** (algunos en varios grupos por tener múltiples efectos).
Después de deduplicar handlers únicos por carta: **~38 clases**.

---

## 7. ESTRATEGIA DE TESTING POR MÓDULO

### Cobertura mínima
- Lógica crítica (combat, victory, status, mapper): **100%**
- Resto: **80%** de líneas

### Tests obligatorios nuevos (adiciones al plan v1)

**CardMapper [F1-05]**
```
- hp_null_en_trainer_retorna_0
- damage_fixed_parsea_correctamente        ("60" → base=60, type=FIXED)
- damage_plus_parsea_correctamente         ("60+" → base=60, type=PLUS)
- damage_times_parsea_correctamente        ("40×" → base=40, type=TIMES)
- damage_empty_retorna_none               ("" → base=0, type=NONE)
- weakness_multiplier_parsea_x2           ("×2" → 2)
- resistance_parsea_menos_20              ("-20" → -20)
- weaknesses_null_retorna_lista_vacia
- subtypes_ex_setea_isEx_true
- subtypes_mega_setea_isMega_true
```

**AttackEffectParser [P-06]**
```
- bench_damage_detecta_frase_estandar
- bench_damage_detecta_variacion_minusculas
- bench_damage_extrae_cantidad_correcta
- bench_damage_no_detecta_ataques_normales
- normalize_maneja_comillas_tipograficas
- normalize_maneja_simbolo_unicode_multiplicacion
```

**EnergyRequirementValidator [F4-01]**
```
- costo_grass_satisfecho_con_grass
- costo_grass_no_satisfecho_con_fire
- colorless_satisfecho_con_cualquier_energia
- double_colorless_energy_cuenta_como_2_colorless
- rainbow_energy_satisface_cualquier_tipo_especifico
- rainbow_energy_satisface_colorless
- costo_mixto_grass_colorless_satisfecho_correctamente
- energias_insuficientes_retorna_false
```

**BenchDamageHandler [F5-04]**
```
- bench_damage_aplica_a_todos_los_benched
- bench_damage_no_aplica_wr_cuando_applyWR_es_false
- bench_damage_aplica_wr_cuando_applyWR_es_true
- bench_damage_no_causa_ko_en_pipeline (KO se verifica en CheckKnockout)
- bench_damage_sin_benched_no_hace_nada
```

**AegislashStanceChangeHandler [F10]**
```
- stance_change_de_85_a_86_preserva_hp_actual
- stance_change_de_86_a_85_preserva_energias
- stance_change_preserva_markers
- stance_change_preserva_condicion_especial
- stance_change_no_restaura_hp_al_maximo
```

---

## 8. DISEÑO DE INFRAESTRUCTURA

### WebSocket STOMP — canales canónicos

```
Suscripción pública   → /topic/game/{gameId}
Suscripción privada   → /user/queue/game
Acciones del cliente  → /app/game/{gameId}/action

Estructura de todos los eventos:
{
  "eventType": "DAMAGE_DEALT",
  "gameId": 42,
  "timestamp": "2026-05-06T15:00:00Z",
  "payload": {
    "attackerId": "...",
    "defenderId": "...",
    "baseDamage": 60,
    "bonusDamage": 20,
    "finalDamage": 80,
    "weaknessApplied": true,
    "resistanceApplied": false
  },
  "private": false,
  "privateTargetUserId": null
}
```

### Redis — claves del motor

| Clave | TTL | Propósito |
|---|---|---|
| `{env}:lock:game:{gameId}` | 30s | Lock por partida |
| `{env}:lock:timeout:tick` | 10s | Lock del job de timeouts |
| `{env}:presence:{userId}` | 90s | Presencia online |

### PostgreSQL — tablas críticas del motor

```sql
-- attack_effects: poblada en importación, nunca modificada por el motor
CREATE TABLE attack_effects (
    id          BIGSERIAL PRIMARY KEY,
    card_id     VARCHAR(20) NOT NULL,
    attack_name VARCHAR(100) NOT NULL,
    effect_type VARCHAR(50) NOT NULL,  -- BENCH_DAMAGE, CANT_RETREAT, etc.
    params      JSONB NOT NULL DEFAULT '{}'
);
CREATE INDEX idx_attack_effects_lookup
    ON attack_effects (card_id, attack_name, effect_type);

-- game_state_snapshots
CREATE TABLE game_state_snapshots (
    id            BIGSERIAL PRIMARY KEY,
    game_id       BIGINT NOT NULL REFERENCES games(id),
    action_number INT NOT NULL,
    state_json    JSONB NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_snapshots_game_latest
    ON game_state_snapshots (game_id, action_number DESC);

-- Columnas adicionales en games
ALTER TABLE games
    ADD COLUMN turn_deadline_at       TIMESTAMPTZ,
    ADD COLUMN awaiting_replacement   BOOLEAN DEFAULT FALSE,
    ADD COLUMN replacement_deadline_at TIMESTAMPTZ,
    ADD COLUMN current_player_id      BIGINT;
```

---

## 9. RIESGOS IDENTIFICADOS Y MITIGACIONES

| # | Riesgo | Impacto | Mitigación |
|---|---|---|---|
| R-01 | PATRON_CARD_HANDLER.md no existe | BLOQUEANTE | Crear antes de cualquier handler |
| R-02 | Motor lee attack.text en runtime | Parser frágil en sets futuros | Regla inviolable: solo attack_effects y handlers para lógica |
| R-03 | attack_effects no poblado al arrancar | Motor sin datos de efectos | P-06 es prerequisito — validar en startup con `@PostConstruct` |
| R-04 | CardMapper parsea "" de hp en Trainers | NPE o NumberFormatException | parseHp retorna 0 para null/blank — test obligatorio |
| R-05 | Marker @Transient en InPlayPokemon | Markers perdidos en reconexión | Nunca @Transient en Marker — test marker_survives_snapshot |
| R-06 | Lock JVM sin Redis en multi-instancia | Race conditions | RedisLockRegistry — implementar en Fase 0 |
| R-07 | Cola de eventos no drenada | Eventos de turno anterior filtran | drainEvents() es la última op de processAction() |
| R-08 | Mulligan cuenta desde 1 en vez de 0 | Oponente roba 1 carta de más | Test explícito: primer mulligan = 0 cartas extra |
| R-09 | DeckValidationService para en el 1er error | Usuario no ve todos los problemas | List<ValidationError> — ejecutar todas las validaciones siempre |
| R-10 | ApplyWeakness corre antes del handler de Greninja | Mist Slash aplica debilidad | Orden fijo del pipeline: ApplyAttackerEffects ANTES de ApplyWeakness |
| R-11 | Stance Change restaura HP al máximo | Bug de reglas | Test: currentHp después de Stance Change = currentHp antes |
| R-12 | Double Colorless Energy validada como 1 energía | Costo de ataque incorrecto | EnergyRequirementValidator con test específico para xy1-130 |
| R-13 | bonusDamage no reseteado entre ataques | Daño acumulado entre turnos | AttackRequest se crea nueva por ataque — bonusDamage = 0 por defecto |

---

## 10. CHECKLIST DE ENTREGA POR FASE

### Fase 0 — Prerequisitos
- [ ] P-01 PATRON_CARD_HANDLER.md — hooks, firmas, contextos, mecanismos
- [ ] P-02 Jerarquía de excepciones en shared/exception/
- [ ] P-03 RandomizerPort + SecureRandomizer + DeterministicRandomizer
- [ ] P-04 Card entity verificada con todos los campos (hp VARCHAR, subtypes TEXT[])
- [ ] P-05 Tabla attack_effects creada en PostgreSQL
- [ ] P-06 AttackEffectParser implementado + xy1.json importado → attack_effects poblado
- [ ] P-07 RedisConfig con RedisLockRegistry
- [ ] P-08 WebSocketConfig con canales STOMP

### Fase 1 — Dominio base
- [ ] F1-01 DamageType enum, DamageFormula record
- [ ] F1-02 AttackDefinition, WeaknessRule, DeckCardView
- [ ] F1-03 Marker
- [ ] F1-04 InPlayPokemon, PlayerBoard, GameBoard
- [ ] F1-05 CardMapper + tests de los 4 formatos de damage
- [ ] F1-06 GameContext POJO
- [ ] F1-07 GameAction, GameEvent, ActionType

### Fase 2 — Deck validation
- [ ] F2-01 DeckValidationService — devuelve todos los errores juntos

### Fase 3 — Setup
- [ ] F3-01 SetupState completo con mulligan Caso A y B

### Fase 4 — Servicios de combate
- [ ] F4-01 EnergyRequirementValidator (Double Colorless + Rainbow)
- [ ] F4-02 DamageCalculator
- [ ] F4-03 StatusEffectManager
- [ ] F4-04 VictoryConditionChecker + Muerte Súbita

### Fase 5 — Pipeline
- [ ] F5-01 CardHandler + NoOpCardHandler + CardHandlerRegistry
- [ ] F5-02 AttackRequest (bonusDamage) + AttackResult
- [ ] F5-03 AttackHandler abstracto
- [ ] F5-04 11 handlers de la cadena + BenchDamageHandler + AttackPipeline

### Fase 6 — Fases de turno
- [ ] F6-01 DrawPhaseState
- [ ] F6-02 MainPhaseState
- [ ] F6-03 AttackPhaseState
- [x] F6-04 EndPhaseState (orden fijo)

### Fase 7 — Observer y persistencia
- [ ] F7-01 GameEventPublisher + 3 listeners
- [ ] F7-02 GameSnapshotService
- [ ] F7-03 Repositorios JPA

### Fase 8 — Facade y WebSocket
- [ ] F8-01 GameEngine (@Service)
- [ ] F8-02 WebSocketConfig
- [ ] F8-03 GameController

### Fase 9 — Casos borde
- [ ] F9-01 TurnTimeoutJob
- [ ] F9-02 ReconnectionService
- [ ] F9-03 ConcessionService
- [ ] F9-04 BotEasyStrategy stub

### Fase 10 — Handlers XY1
- [ ] Grupo A: 6 handlers ignoreW/R
- [ ] Grupo B: 7 handlers marker M-02
- [ ] Grupo C: 4 handlers marker M-03
- [ ] Grupo D: 6 handlers bloqueo de acción
- [ ] Grupo E: 5 handlers abilities pasivas
- [ ] Grupo F: 7 handlers abilities activas
- [ ] Grupo G: 6 handlers efectos especiales únicos
- [ ] Grupo H: 3 handlers bonusDamage PLUS/TIMES

---

## TABLA DE PAQUETES CANÓNICOS

Raíz: `ar.edu.utn.frc.tup.piii`

| Clase | Paquete |
|---|---|
| `GameContext`, `GameEngine` | `game.engine` |
| `InPlayPokemon`, `PlayerBoard`, `GameBoard` | `game.engine.model` |
| `Marker`, `CardMapper`, `AttackDefinition` | `game.engine.model` |
| `DamageType`, `DamageFormula`, `WeaknessRule` | `game.engine.model` |
| `GameState` interface | `game.engine.state` |
| `SetupState` … `EndPhaseState` | `game.engine.state` |
| `AttackHandler`, `AttackPipeline` | `game.engine.pipeline` |
| `AttackRequest`, `AttackResult` | `game.engine.pipeline` |
| Los 11 handlers del pipeline | `game.engine.pipeline.handlers` |
| `BenchDamageHandler` | `game.engine.pipeline.handlers` |
| `CardHandler`, `NoOpCardHandler`, `CardHandlerRegistry` | `game.engine.cards` |
| `AttackEffectParser` | `game.engine.cards.importer` |
| Todos los *Context | `game.engine.cards.context` |
| Los ~38 handlers XY1 | `game.engine.cards.xy1` |
| `DamageCalculator`, `StatusEffectManager` | `game.engine.service` |
| `VictoryConditionChecker`, `EnergyRequirementValidator` | `game.engine.service` |
| `GameEventPublisher`, `GameEventListener` | `game.engine.observer` |
| `RandomizerPort`, `SnapshotRepositoryPort` | `game.engine.port` |
| `EventPublisherPort`, `AttackEffectRepositoryPort` | `game.engine.port` |
| `GameController` | `game.controller` |
| `Game`, `GameSnapshot`, `GameEventLog` | `game.persistence.entity` |
| `AttackEffect` | `game.persistence.entity` |
| `GameSnapshotRepository`, `AttackEffectRepository` | `game.persistence` |
| `NotYourTurnException`, `InvalidActionException` | `shared.exception` |
| `GameActionBlockedException`, `IllegalGameStateException` | `shared.exception` |
| `SecureRandomizer`, `DeterministicRandomizer` | `shared.util` |
| `WebSocketConfig`, `RedisConfig` | `shared.config` |
| `BotEasyStrategy` | `game.engine.bot` |

---

*Versión 2 — fuente de verdad para el motor. Cualquier decisión que contradiga
este documento debe discutirse antes de implementar.*
