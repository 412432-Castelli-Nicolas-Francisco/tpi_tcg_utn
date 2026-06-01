# Plan: Fix — Pokémon de evolución se puede colocar sin respetar el orden de cadena evolutiva

## Estado: PENDIENTE DE APLICAR

---

## 1. Descripción del bug

El juego **acepta completamente** (sin error) colocar un Pokémon de evolución sin tener su pre-evolución en juego:

- Stage 1 se puede colocar sin Basic en el tablero
- Stage 2 se puede colocar sin Stage 1 en el tablero
- Mega EX se puede colocar sin Basic EX en el tablero

Ocurre en **ambas fases** (Setup y Main Phase) y con **ambos métodos** (click y drag & drop). La acción llega al backend y este la **acepta**. No hay error 400.

---

## 2. Causa raíz

### Por qué el backend acepta cartas de evolución como básicas

El método `isBasicPokemon(Card card)` existe en **4 clases del backend** y en **2 lugares del frontend**. En todos ellos, la condición es:

```
isPokemon(card) && tiene subtype "Basic" && NO tiene subtype "Restored"
```

Esta condición es **insuficiente**. Un Pokémon verdaderamente básico tiene DOS características:
1. Subtype `"Basic"` en sus datos
2. **No tiene `evolvesFrom`** — no proviene de ningún pre-evolución

El problema: la API de Pokémon TCG que pobló la base de datos incluye ciertos Pokémon de evolución (Stage 1 EX, Mega EX) cuyos datos tienen `"Basic"` listado en sus subtypes **además** de su tipo de stage correcto. Esto hace que el check `hasSubtype("Basic")` devuelva `true` para estos Pokémon, y sean aceptados como básicos en toda la cadena de validación.

**La solución correcta:** agregar `evolvesFrom == null` a la definición de Basic Pokémon. Un Pokémon que tiene un `evolvesFrom` definido **no puede ser básico**, independientemente de sus subtypes.

---

## 3. Archivos a modificar

### 3A. Backend — 4 métodos `isBasicPokemon`

#### Archivo 1: `SetupState.java`
**Ruta:** `BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/state/SetupState.java`
**Líneas:** 285–289

```java
// ANTES:
private boolean isBasicPokemon(Card card) {
    return isPokemon(card)
        && hasSubtype(card, "Basic")
        && !hasSubtype(card, "Restored");
}

// DESPUÉS:
private boolean isBasicPokemon(Card card) {
    return isPokemon(card)
        && hasSubtype(card, "Basic")
        && !hasSubtype(card, "Restored")
        && (card.getEvolvesFrom() == null || card.getEvolvesFrom().isBlank());
}
```

---

#### Archivo 2: `MainPhaseState.java`
**Ruta:** `BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/state/MainPhaseState.java`
**Líneas:** 721–722

```java
// ANTES:
private boolean isBasicPokemon(Card card) {
    return isPokemon(card) && hasSubtype(card, "Basic") && !hasSubtype(card, "Restored");
}

// DESPUÉS:
private boolean isBasicPokemon(Card card) {
    return isPokemon(card)
        && hasSubtype(card, "Basic")
        && !hasSubtype(card, "Restored")
        && (card.getEvolvesFrom() == null || card.getEvolvesFrom().isBlank());
}
```

---

#### Archivo 3: `GameEngine.java`
**Ruta:** `BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/GameEngine.java`
**Líneas:** 411–421

Este método usa el tipo completo `ar.edu.utn.frc.tup.piii.cards.entity.Card` porque es una clase privada en `GameEngine`. La lógica inline (no usa `hasSubtype`):

```java
// ANTES:
private boolean isBasicPokemon(ar.edu.utn.frc.tup.piii.cards.entity.Card card) {
    if (card == null) {
        return false;
    }
    boolean pokemon = "Pokemon".equalsIgnoreCase(card.getSupertype())
        || "Pokémon".equalsIgnoreCase(card.getSupertype());
    boolean basic = card.getSubtypes() != null
        && card.getSubtypes().stream().anyMatch("Basic"::equalsIgnoreCase);
    boolean restored = card.getSubtypes() != null
        && card.getSubtypes().stream().anyMatch("Restored"::equalsIgnoreCase);
    return pokemon && basic && !restored;
}

// DESPUÉS:
private boolean isBasicPokemon(ar.edu.utn.frc.tup.piii.cards.entity.Card card) {
    if (card == null) {
        return false;
    }
    boolean pokemon = "Pokemon".equalsIgnoreCase(card.getSupertype())
        || "Pokémon".equalsIgnoreCase(card.getSupertype());
    boolean basic = card.getSubtypes() != null
        && card.getSubtypes().stream().anyMatch("Basic"::equalsIgnoreCase);
    boolean restored = card.getSubtypes() != null
        && card.getSubtypes().stream().anyMatch("Restored"::equalsIgnoreCase);
    boolean noPreEvolution = card.getEvolvesFrom() == null
        || card.getEvolvesFrom().isBlank();
    return pokemon && basic && !restored && noPreEvolution;
}
```

---

#### Archivo 4: `BotEasyStrategy.java`
**Ruta:** `BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/bot/BotEasyStrategy.java`
**Líneas:** 192–197

```java
// ANTES:
private boolean isBasicPokemon(Card card) {
    return card != null
        && isPokemon(card)
        && hasSubtype(card, "Basic")
        && !hasSubtype(card, "Restored");
}

// DESPUÉS:
private boolean isBasicPokemon(Card card) {
    return card != null
        && isPokemon(card)
        && hasSubtype(card, "Basic")
        && !hasSubtype(card, "Restored")
        && (card.getEvolvesFrom() == null || card.getEvolvesFrom().isBlank());
}
```

---

### 3B. Frontend — 3 lugares con `isBasicPokemon`

#### Archivo 5: `game-board.component.ts`
**Ruta:** `FE/src/app/features/game/pages/game-board/game-board.component.ts`

Hay DOS inline checks de `isBasicPokemon`. Ambos están como bloque de 3 líneas:

```typescript
// PATRÓN ACTUAL (aparece en líneas ~802-804 y ~861-863):
const isBasicPokemon = card.supertype === 'Pokémon'
  && subs.includes('Basic')
  && !subs.includes('Restored');

// REEMPLAZAR AMBAS OCURRENCIAS POR:
const isBasicPokemon = card.supertype === 'Pokémon'
  && subs.includes('Basic')
  && !subs.includes('Restored')
  && !card.evolvesFrom;
```

Usar `replace_all: true` en el Edit tool, ya que el patrón es idéntico en ambas apariciones.

---

#### Archivo 6: `hand-zone.component.ts`
**Ruta:** `FE/src/app/features/game/components/hand-zone/hand-zone.component.ts`

El check en `isCardHighlighted` (líneas ~361-362):

```typescript
// ANTES (dentro de isCardHighlighted):
return card.supertype === 'Pokémon'
  && subs.includes('Basic')
  && !subs.includes('Restored');

// DESPUÉS:
return card.supertype === 'Pokémon'
  && subs.includes('Basic')
  && !subs.includes('Restored')
  && !card.evolvesFrom;
```

---

## 4. Tests a agregar

### Backend: `SetupStateTest.java`
**Ruta:** `BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/state/SetupStateTest.java`

El test helper `cardFor()` en línea ~409 ya crea cards Stage 1/Stage 2/Mega con subtypes correctos pero **sin `evolvesFrom`**. Agregar un test específico:

```java
@Test
void place_active_rejected_for_evolution_with_evolves_from_but_basic_subtype() {
    // Una carta con subtype "Basic" Y "Stage 1" Y evolvesFrom seteado 
    // (simula dato corrupto de la API: evolución marcada como Basic)
    Card corruptCard = Card.builder()
        .id("corrupt-1")
        .name("BadPokemon")
        .supertype("Pokemon")
        .subtypes(List.of("Basic", "Stage 1"))   // "Basic" incorrecto
        .evolvesFrom("SomePokemon")               // tiene pre-evolución
        .hp("80")
        .build();
    // registrar en el lookup y en la mano del jugador...
    // intentar PLACE_ACTIVE → debe fallar con "Card must be a Basic Pokemon"
}
```

### Backend: `MainPhaseStateTest.java`
**Ruta:** `BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/state/MainPhaseStateTest.java`

```java
@Test
void play_basic_rejected_if_card_has_evolves_from_set() {
    // Carta con subtype "Basic" pero con evolvesFrom seteado
    Card pseudoBasic = Card.builder()
        .id("pseudo-1")
        .name("FakeBasic")
        .supertype("Pokemon")
        .subtypes(List.of("Basic"))
        .evolvesFrom("AnotherPokemon")   // tiene pre-evolución → no es básico
        .hp("80")
        .build();
    // registrar, poner en mano, intentar PLAY_BASIC_POKEMON → debe fallar
}
```

---

## 5. Orden de ejecución

1. Modificar los 4 métodos `isBasicPokemon` del backend
2. Modificar los 2 archivos del frontend (`game-board.component.ts` y `hand-zone.component.ts`)
3. Ejecutar tests del backend: `./mvnw test -pl . -Dtest="SetupStateTest,MainPhaseStateTest,BotAgentTest,GameEngineTest"`
4. Agregar los tests nuevos y verificar que pasan
5. Compilar el frontend y verificar que no hay errores: `npm run build` en `/FE`

---

## 6. Notas importantes para la sesión que aplique el plan

- **NO** modificar `isEvolutionPokemon` en `MainPhaseState` — esa definición (`!hasSubtype("Basic")`) es correcta e independiente.
- El `resolveHandAction` y `resolveDropAction` en `game-board.component.ts` ya tienen guards para EVOLVE_POKEMON (agregados en sesión anterior). El fix del frontend en este plan complementa esos guards pero no los reemplaza.
- La corrección `!card.evolvesFrom` en TypeScript es safe: si `evolvesFrom` es `undefined`, `null` o string vacío `""`, el check falla y la carta no es básica. Eso es el comportamiento correcto.
- En Java, usar `card.getEvolvesFrom() == null || card.getEvolvesFrom().isBlank()` — `isBlank()` cubre tanto `""` como strings de solo espacios.
- Los 4 métodos Java son **privados y duplicados** por diseño (arquitectura hexagonal sin Spring en el engine). No hay una clase utilitaria compartida. Hay que editar los 4 por separado.
- El test helper `cardFor()` en `SetupStateTest` ya distingue stage1/stage2/mega por nombre del cardId. Al agregar el nuevo test de "dato corrupto", hay que construir la Card manualmente (no usar `cardFor()`).

---

## 7. Verificación post-fix

Para confirmar que el fix funciona en juego:
1. Iniciar una partida PVE
2. Intentar colocar un Pokémon Stage 1 desde la mano sin tener su Basic en juego → debe ser no-jugable (opaco, sin hover reactivo)
3. Intentar drag & drop de un Stage 2 sobre cualquier Pokémon que no sea su Stage 1 → la acción no debe ejecutarse
4. Confirmar que los Pokémon Basic EX legítimos (ej: Mewtwo-EX con `evolvesFrom = null`) SIGUEN siendo jugables como básicos
