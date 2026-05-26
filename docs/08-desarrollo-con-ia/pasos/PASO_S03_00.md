---
id: PASO_S03_00
equipo: A
bloque: 3
dep: [PASO_S00_05, PASO_S02_01]
siguiente: PASO_S03_01
context_files:
  - GLOSARIO.md
  - CONVENCIONES.md
  - PLAN_MOTOR_JUEGO_3.md
  - REGLAS_INDEX.md
  - 01-setup.md
  - 02-turn-flow.md
  - 03-combat.md
  - 04-win-conditions.md
  - 05-deck-validation.md
  - 06-system-logic.md
  - 07-edge-cases.md
  - PATRONES_DISENO.md
  - PATRON_CARD_HANDLER.md
  - GAME_ENGINE_DETALLES_PARTE2.md
  - SCHEMA_BD.sql
outputs:
  - BE/src/main/resources/db/migration/V17__card_hp_text_for_engine.sql
  - BE/src/main/resources/db/migration/V18__attack_effects.sql
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/persistence/entity/AttackEffect.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/persistence/AttackEffectRepository.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/port/AttackEffectRepositoryPort.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/importer/AttackEffectParser.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/importer/AttackEffectSeedRunner.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/model/CardMapper.java
---

# PASO S03.00 — Data readiness y contratos base del motor
**Grupo legacy:** 2 — Motor de Juego | **Equipo:** A | **Dificultad:** 🟡 | **Tiempo:** 3–5 h
**Estado actual:** Done!

## Qué construye este paso

Prepara el proyecto para que el motor use datos reales de la aplicación y no mocks. Este paso alinea la persistencia de cartas, efectos derivados de ataques y contratos base con `PLAN_MOTOR_JUEGO_3.md` antes de ejecutar `PASO_S03_01`.

## Reglas de precedencia

1. `PLAN_MOTOR_JUEGO_3.md` desempata arquitectura, orden, contratos y datos requeridos.
2. `docs/06-reglas-juego/*` define el comportamiento de gameplay.
3. `GLOSARIO.md` y `CONVENCIONES.md` aplican salvo contradicción explícita con el plan motor.
4. Los pasos legacy S03-S05 no se editan para corregir contradicciones; se agregan subpasos como este.

## Instrucciones para el agente

1. Convertir `cards_catalog.hp` a texto para que `Card` sea espejo del JSON y el parsing quede fuera de la entidad.
2. Mantener `CardResponse.hp` como número para no romper FE ni contratos públicos existentes.
3. Crear `attack_effects` y poblarla desde cartas reales en BD (`cards_catalog.attacks`), no desde mocks.
4. Crear `AttackEffectParser` con detección mínima de efectos requeridos por el plan motor: daño a banca, contadores directos, condiciones especiales e ignores de Weakness/Resistance.
5. Permitir `GET /api/decks/starters` sin autenticación para verificar starter decks reales.
6. Crear `CardMapper` y tipos de dominio base que el motor usará en `PASO_S03_01` y pasos posteriores.

## Tests obligatorios

- `AttackEffectParserTest.detects_bench_damage`
- `AttackEffectParserTest.detects_status_effects`
- `AttackEffectParserTest.detects_ignore_weakness_resistance`
- `CardMapperTest.maps_pokemon_card_to_in_play_model`
- `CardServiceTest.findById_pokemonCard_returnsNumericHpInResponse`

## Verificación automatizada

```bash
cd BE && ./mvnw test -Dtest=AttackEffectParserTest,CardMapperTest,CardServiceTest
cd BE && ./mvnw test -Dtest=DeckServiceTest,DeckValidationServiceTest
```

## Definition of Done

- [x] `cards_catalog` sigue exponiendo 146 cartas reales por API.
- [x] Pokémon, Trainer y Energy están disponibles desde API real.
- [x] Los starter decks existen y tienen cartas reales.
- [x] `attack_effects` existe y se puebla desde datos reales.
- [x] Catálogo y deck builder conservan el contrato público previo.
- [x] No se introducen dependencias a `MOCK_CARDS` en runtime del motor.

## Evidencia de cierre

- `JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test` -> PASS, 54 tests.
- `JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./scripts/verify_paso.sh PASO_S03_00` -> PASS.
- API real reconstruida con `docker compose up -d --build api`; contenedor `codemon_api` healthy.
- BD real validada: `cards_catalog=146`, `attack_effects=52`, `pokemon=120`, `trainers=15`, `energies=11`.
- `GET /api/decks/starters` responde 200; los 3 starter decks tienen `cardCount=60` e `isValid=true`.
- Búsqueda `TODO|FIXME|MOCK_CARDS` sin hallazgos nuevos en runtime del motor.

## Entrega al siguiente paso

- `PASO_S03_01` puede usar `CardMapper`, modelos base del motor y `AttackEffectRepositoryPort`.
- El runtime del motor queda bloqueado a datos reales desde repositorios/BD; no se agregaron mocks.
- `CardResponse.hp` conserva contrato público numérico aunque `cards_catalog.hp` y `Card.hp` queden alineados al JSON como texto.
- `GET /api/decks/starters` queda público solo para lectura de starter decks; los demás endpoints de `/api/decks/**` siguen autenticados.
