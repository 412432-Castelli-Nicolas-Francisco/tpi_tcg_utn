# Plan: Energías Tipadas y Escalables (v2 — revisado)

**Estado:** listo para implementar  
**Fecha revisión:** 2026-05-30  
**Revisado sobre:** plan original + análisis de codebase (MainPhaseState, EnergyRequirementValidator, Card entity, seed cards.json)

---

## Contexto y bugs preexistentes que este plan corrige

### Bug #0 — `types: null` en energías básicas (ACTUALMENTE ROTO)

El seed `cards.json` tiene `types: null` para xy1-132 a xy1-139. El método
`EnergyRequirementValidator.resolvePrimaryType()` hace fallback al card ID cuando `types` es null,
por lo que el `EnergyPool` queda con entradas como `{"xy1-133": 1}` en lugar de `{"fire": 1}`.
Al chequear un costo de ataque `["Fire"]`, `consumeSpecific("fire")` no encuentra la clave y falla.

**Efecto actual:** el pago de costos tipados está roto para todas las energías básicas. Solo Rainbow
Energy (wildcard) puede pagar costos específicos hoy. Este plan lo corrige via backfill de `types`.

### Bug #1 — `handleAttachEnergy` no valida que la carta sea una Energía

Actualmente cualquier carta de la mano puede adjuntarse como "energía" sin validación de `supertype`.

---

## Resumen del plan

Implementar metadata estructurada de energías (data-driven, sin hardcodear IDs en el motor),
corregir el bug de `types: null`, aplicar la regla de adjunte con la condición Colorless corregida,
y exponer summaries ricos al frontend.

**Regla de adjunte a implementar (corregida respecto al plan original):**
> Una energía básica puede adjuntarse a un Pokémon si:
> 1. Su tipo coincide con algún tipo del Pokémon (`provides ∩ pokemon.types ≠ ∅`), **o**
> 2. Su tipo coincide con algún costo *específico* (no Colorless) de alguno de sus ataques, **o**
> 3. El Pokémon tiene algún costo Colorless en alguno de sus ataques (cualquier energía básica
>    puede pagar Colorless — regla TCG estándar), **o**
> 4. La energía tiene `attachToAny = true` (DCE, Rainbow).
>
> *Condición 3 es clave: sin ella, Pokémon con ataques puramente Colorless (Mewtwo-EX, Kangaskhan-EX,
> etc.) no podrían recibir ninguna energía básica, rompiendo el juego.*

---

## Cambios backend — datos y seed

### 1. Migración Flyway — nueva columna y backfill

Crear `V26__energy_profiles.sql` (o el siguiente número disponible):

```sql
-- 1. Agregar columna energy_profile a cards_catalog
ALTER TABLE cards_catalog
    ADD COLUMN IF NOT EXISTS energy_profile JSONB;

-- 2. Backfill types para energías básicas (corrige bug de types: null)
UPDATE cards_catalog SET types = ARRAY['Grass']     WHERE id = 'xy1-132';
UPDATE cards_catalog SET types = ARRAY['Fire']      WHERE id = 'xy1-133';
UPDATE cards_catalog SET types = ARRAY['Water']     WHERE id = 'xy1-134';
UPDATE cards_catalog SET types = ARRAY['Lightning'] WHERE id = 'xy1-135';
UPDATE cards_catalog SET types = ARRAY['Psychic']   WHERE id = 'xy1-136';
UPDATE cards_catalog SET types = ARRAY['Fighting']  WHERE id = 'xy1-137';
UPDATE cards_catalog SET types = ARRAY['Darkness']  WHERE id = 'xy1-138';
UPDATE cards_catalog SET types = ARRAY['Metal']     WHERE id = 'xy1-139';
UPDATE cards_catalog SET types = ARRAY['Fairy']     WHERE id = 'xy1-140';

-- 3. Poblar energy_profile para energías básicas XY1
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Grass"],"units":1,"attachToAny":false}'   WHERE id = 'xy1-132';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Fire"],"units":1,"attachToAny":false}'     WHERE id = 'xy1-133';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Water"],"units":1,"attachToAny":false}'    WHERE id = 'xy1-134';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Lightning"],"units":1,"attachToAny":false}' WHERE id = 'xy1-135';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Psychic"],"units":1,"attachToAny":false}'  WHERE id = 'xy1-136';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Fighting"],"units":1,"attachToAny":false}' WHERE id = 'xy1-137';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Darkness"],"units":1,"attachToAny":false}' WHERE id = 'xy1-138';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Metal"],"units":1,"attachToAny":false}'    WHERE id = 'xy1-139';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Fairy"],"units":1,"attachToAny":false}'    WHERE id = 'xy1-140';

-- 4. Especiales
UPDATE cards_catalog SET energy_profile = '{"kind":"SPECIAL","provides":["Colorless"],"units":2,"attachToAny":true}'
    WHERE id = 'xy1-130';  -- Double Colorless Energy

UPDATE cards_catalog SET energy_profile = '{"kind":"SPECIAL","provides":[],"units":1,"attachToAny":true,"providesAny":true,"onAttachDamage":10}'
    WHERE id = 'xy1-131';  -- Rainbow Energy
```

### 2. Actualizar seed JSON (`cards.json`)

Agregar en cada entrada de energía los campos `types` y `energyProfile` para que nuevos entornos
que carguen desde seed también tengan los datos correctos. Esto evita depender solo de la migración.

---

## Cambios backend — Card entity (adapter)

Agregar el campo `energy_profile` a `ar.edu.utn.frc.tup.piii.cards.entity.Card`:

```java
@Column(columnDefinition = "jsonb")
@JdbcTypeCode(SqlTypes.JSON)
private JsonNode energyProfile;
```

Sin más cambios en la entity. No rompe nada existente (campo nullable, aditivo).

---

## Cambios backend — motor POJO

### Nuevos POJOs en `game/engine/model/energy/`

**`EnergyKind` enum:**
```java
public enum EnergyKind { BASIC, SPECIAL }
```

**`EnergyProfile` record:**
```java
public record EnergyProfile(
    EnergyKind kind,
    List<String> provides,   // tipos que provee; vacío = providesAny
    int units,               // unidades de energía que aporta (DCE = 2)
    boolean attachToAny,     // puede adjuntarse a cualquier Pokémon
    boolean providesAny,     // actúa como wildcard de tipo al pagar (Rainbow)
    int onAttachDamage       // daño que se aplica al Pokémon al adjuntarse (Rainbow = 10)
) {}
```

**`EnergyProfileMapper` (POJO):**
- Parsea `card.getEnergyProfile()` (JsonNode) → `EnergyProfile`
- Método estático `buildLookup(Map<String, Card> cardLookup)` → `Map<String, EnergyProfile>`
- Sigue el mismo patrón que `CardMapper`: parseo de JsonNode, sin Spring, determinista
- Se llama UNA SOLA VEZ al construir/restaurar `GameContext` — nunca en runtime de acciones

### Quién llama a `EnergyProfileMapper` — flujo explícito

```
GameEngine (@Service)
  └─ al construir GameContext (nueva partida o restore desde snapshot):
       cardLookup = carga de CardDataPort
       energyProfileLookup = EnergyProfileMapper.buildLookup(cardLookup)
       ctx.setEnergyProfileLookup(energyProfileLookup)
```

`GameEngine` es el único @Service del core — el único que tiene acceso a ambos mundos
(Spring-managed data loading + construcción del POJO core). Este es el punto de integración correcto.

### Cambio en `GameContext`

```java
@Builder.Default
@JsonIgnore   // ← NO serializar en snapshot: es derivable desde cardLookup
private Map<String, EnergyProfile> energyProfileLookup = new HashMap<>();
```

**Importante: `@JsonIgnore` en el snapshot.** `energyProfileLookup` es 100% derivable desde
`cardLookup` + seed. Incluirlo en el snapshot solo aumentaría el tamaño del JSONB sin aportar
información nueva. Al restaurar un snapshot, `GameEngine` reconstruye `energyProfileLookup` antes
de entregar el `GameContext` al motor.

### Refactoring de `EnergyRequirementValidator`

Cambiar la firma de los métodos principales para recibir `Map<String, EnergyProfile>` en lugar de
depender solo de `Map<String, Card>`:

```java
// Antes
public boolean canAfford(List<String> attackCost,
                         List<String> attachedEnergyCardIds,
                         Map<String, Card> cardLookup)

// Después
public boolean canAfford(List<String> attackCost,
                         List<String> attachedEnergyCardIds,
                         Map<String, EnergyProfile> profileLookup)
```

En `expand()`:
- Si el cardId tiene un `EnergyProfile`:
  - `attachToAny=false, providesAny=false` → `pool.add(profile.provides().get(0), profile.units())`
  - `providesAny=true` → `pool.addRainbow(profile.units())`
  - `attachToAny=true, !providesAny` → `pool.add(COLORLESS, profile.units())` (DCE)
- Si no tiene perfil (carta que no es energía, o energía sin perfil): `pool.add(COLORLESS, 1)` como fallback seguro

Eliminar las constantes `DOUBLE_COLORLESS_ENERGY_ID` y `RAINBOW_ENERGY_ID` — ya no se necesitan IDs hardcodeados.

### Lógica de adjunte en `MainPhaseState.handleAttachEnergy`

Reemplazar el cuerpo actual con esta secuencia:

```
1. Verificar energyAttachedThisTurn → fail si ya se adjuntó
2. Verificar card está en la mano del jugador
3. Obtener energyCard desde cardLookup → fail si no existe
4. Verificar supertype == "Energy" → fail si no es energía  [BUG FIX]
5. Obtener EnergyProfile desde energyProfileLookup → fail si no existe perfil
6. Encontrar Pokémon target (bench o activo)
7. Validar canAttach(profile, targetPokemon):
   a. Si profile.attachToAny() → OK siempre
   b. Si profile.provides() ∩ targetPokemon.types ≠ ∅ → OK
   c. Si profile.provides() ∩ specificCostsOf(targetPokemon.attacks) ≠ ∅ → OK
   d. Si targetPokemon.attacks tiene algún costo Colorless → OK  [CONDICIÓN NUEVA]
   e. Sino → fail "Energy type not compatible with this Pokémon"
8. Remover card de la mano
9. Agregar cardId a target.attachedEnergies
10. Si profile.onAttachDamage() > 0 → aplicar daño al target [Rainbow]
11. Marcar energyAttachedThisTurn = true
12. Publicar evento ENERGY_ATTACHED (incluir profile data en payload)
```

**`specificCostsOf`**: recolecta todos los strings del `cost` de cada ataque del Pokémon que NO sean
"Colorless". Si esa lista intersecta con `profile.provides()`, el adjunte es válido (condición c).

**Aplicar `onAttachDamage`**: directamente en `handleAttachEnergy`, después del adjunte:
```java
if (profile.onAttachDamage() > 0) {
    int dmg = profile.onAttachDamage();
    target.setDamage(target.getDamage() + dmg);
    target.setCurrentHp(Math.max(0, target.getCurrentHp() - dmg));
    // No disparar KO aquí — Rainbow no puede KO al adjuntarse según reglas TCG
    // (si HP llega a 0, se ignora el daño de Rainbow — aclarar en tests)
}
```

### Callers de `EnergyRequirementValidator` que necesitan actualización

- `MainPhaseState.handleRetreat` — actualmente llama `canAfford` y `validateEnergyIndices` con `cardLookup`. Pasar `ctx.getEnergyProfileLookup()` en su lugar.
- `AttackPhaseState` / pipeline de ataque — si usa `EnergyRequirementValidator.canAfford` para verificar costos de ataque, mismo cambio.
- Tests de `EnergyRequirementValidator` — actualizar setup para pasar `Map<String, EnergyProfile>` en lugar de `Map<String, Card>`.

---

## Cambios backend — APIs

### `CardResponse`

Agregar campo aditivo (no rompe consumidores existentes):
```java
private EnergyProfileDto energyProfile; // null para cartas que no son energía
```

`EnergyProfileDto` es un DTO simple con los mismos campos que `EnergyProfile` record.

### Estado de partida (respuesta WebSocket/REST)

`InPlayPokemon` POJO mantiene `List<String> attachedEnergies` sin cambios.

Los summaries ricos se construyen en la **capa adaptadora** (el serializer/builder de respuesta),
NO en el POJO:

```json
"attachedEnergySummaries": [
  { "cardId": "xy1-133", "name": "Fire Energy", "kind": "BASIC",
    "provides": ["Fire"], "units": 1, "providesAny": false }
]
```

El adaptador tiene acceso a `energyProfileLookup` y `cardLookup` para construir esto a partir de
los IDs en `attachedEnergies`.

---

## Cambios frontend

### Modelo `Card` Angular

```typescript
interface EnergyProfile {
  kind: 'BASIC' | 'SPECIAL';
  provides: string[];
  units: number;
  attachToAny: boolean;
  providesAny: boolean;
  onAttachDamage: number;
}

interface Card {
  // ... campos existentes
  energyProfile?: EnergyProfile; // nullable para no-energías
}
```

### Validación de targets en el tablero

Antes de resaltar un Pokémon como target válido para adjuntar una energía, aplicar la misma lógica
del backend en TypeScript:

```typescript
function canAttach(profile: EnergyProfile, pokemon: InPlayPokemon): boolean {
  if (profile.attachToAny) return true;
  if (profile.provides.some(t => pokemon.types.includes(t))) return true;
  const specificCosts = pokemon.attacks.flatMap(a => a.cost.filter(c => c !== 'Colorless'));
  if (profile.provides.some(t => specificCosts.includes(t))) return true;
  const hasColorlessCost = pokemon.attacks.some(a => a.cost.includes('Colorless'));
  if (hasColorlessCost) return true;
  return false;
}
```

Esta validación es client-side (UX, para no resaltar targets inválidos). El backend sigue siendo la
fuente de verdad — si el backend rechaza, mostrar el error sin estado optimista.

### Renderizado de energías adjuntas

Usar `attachedEnergySummaries` del estado de partida para íconos y tooltips en lugar de interpretar
card IDs. El componente deck-discard y las zonas de Pokémon deben consumir este array.

### Mocks del frontend

Actualizar mocks para usar IDs reales (xy1-132 a xy1-140) y perfiles de energía coherentes. La
partida real ya usa `useMocks=false` — los mocks son solo para desarrollo de UI aislado.

---

## Test plan

### Seed / migración
- Todas las energías xy1-132 a xy1-140 tienen `types` poblado correctamente
- Todas las energías xy1-130 a xy1-140 tienen `energy_profile` no null
- La migración es idempotente (re-ejecutable sin errores si los datos ya existen)

### Unit tests — `EnergyProfileMapper`
- Parsea BASIC energy → `EnergyProfile{kind=BASIC, provides=["Fire"], units=1, attachToAny=false}`
- Parsea DCE → `{kind=SPECIAL, provides=["Colorless"], units=2, attachToAny=true}`
- Parsea Rainbow → `{kind=SPECIAL, provides=[], units=1, attachToAny=true, providesAny=true, onAttachDamage=10}`
- Card sin `energy_profile` (Pokémon, Trainer) → `buildLookup` no incluye esa entrada

### Unit tests — `canAttach` (regla de adjunte)
- Fire Energy adjunta a Pokémon Fire ✓ (condición b)
- Fire Energy NO adjunta a Pokémon Water sin ataque Fire ✓
- Grass Energy adjunta a Pokémon Water si algún ataque requiere Grass (condición c) ✓
- Fire Energy adjunta a Pokémon Colorless si tiene algún costo Colorless (condición d) ✓  ← NUEVO
- DCE adjunta a cualquier Pokémon (attachToAny) ✓
- Rainbow adjunta a cualquier Pokémon (attachToAny) ✓

### Unit tests — `EnergyRequirementValidator.canAfford`
- Fire Energy paga costo Fire ✓ (ahora que types está backfilleado)
- DCE paga dos costos Colorless ✓
- DCE NO paga un costo Fire (solo Colorless) ✓
- Rainbow paga cualquier tipo específico ✓
- Rainbow + Fire Energy pagan [Fire, Fire]: Rainbow consume el primer Fire, FireEnergy el segundo ✓

### Unit tests — `handleAttachEnergy`
- Rechaza carta no-Energy → `GameActionResult.failure` con mensaje claro
- Rechaza energía sin EnergyProfile → failure
- Segunda energía del turno sigue bloqueada
- Rainbow adjunta y aplica 10 daño al target
- Rainbow no KO al Pokémon target (HP no baja de 1 si estaba en 10 o menos — verificar regla)
- Attach válido publica evento `ENERGY_ATTACHED`

### Unit tests — retreat con nueva firma
- `handleRetreat` funciona igual usando `energyProfileLookup` en lugar de `cardLookup`
- DCE (2 unidades) cubre retreat cost 2 con una sola carta

### Frontend
- `canAttach` TypeScript coincide con lógica backend para todos los casos del test plan
- No resalta targets inválidos al seleccionar energía incompatible
- Muestra error del backend cuando adjunte falla
- `attachedEnergySummaries` renderiza íconos correctos (no interpreta IDs)

---

## Supuestos y decisiones explícitas

| Decisión | Razón |
|---|---|
| `@JsonIgnore` en `energyProfileLookup` del snapshot | Es 100% derivable — serializar solo aumenta tamaño |
| Condición Colorless en regla de adjunte | Sin ella, Pokémon con ataques Colorless-only no pueden recibir energías básicas |
| Rainbow no KO al adjuntarse | Regla TCG oficial — el daño de Rainbow no puede dejar KO |
| No usar enum `cardId → tipo` en el motor | IDs viven en seed/migración para escalar a nuevos sets |
| Cambios de API aditivos | No romper consumidores existentes del contrato REST/WebSocket |
| `InPlayPokemon` mantiene `List<String> attachedEnergies` | Compatibilidad; summaries se computan en adapter |

---

## Orden de implementación sugerido

1. Migración Flyway + actualizar seed JSON (da foundation a todo lo demás)
2. Campo `energyProfile` en entity `Card`
3. POJOs: `EnergyKind`, `EnergyProfile`, `EnergyProfileMapper`
4. Cambio en `GameEngine`: construir `energyProfileLookup` al crear/restaurar contexto
5. Campo `energyProfileLookup` en `GameContext` (con `@JsonIgnore`)
6. Refactoring `EnergyRequirementValidator` (nueva firma + lógica profile-driven)
7. Actualizar callers: `handleRetreat`, pipeline de ataque
8. Lógica de adjunte en `handleAttachEnergy` (con regla corregida + Rainbow damage)
9. `EnergyProfileDto` + extender `CardResponse` y estado de partida (adapter layer)
10. Tests de todo lo anterior
11. Frontend: modelo, validación, renderizado
