---
id: PASO_S07_02_PRE
equipo: C
bloque: 7
dep: []
siguiente: PASO_S07_02
context_files:
  - PATRONES_REDIS.md
  - PLAN_MOTOR_JUEGO_3.md
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shared/redis/RedisKeyBuilder.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/shared/RedisKeyBuilderTest.java
Estado actual: Done!
---

# PASO S07_02_PRE — RedisKeyBuilder (prerequisito de matchmaking)

**Bloque:** 7 | **Equipo:** C | **Dificultad:** 🟢 | **Tiempo:** 30 min

## Contexto

PLAN_MOTOR_JUEGO_3 y PATRONES_REDIS.md (sec 7.2) establecen que todas las claves Redis
deben llevar prefijo de entorno (`<env>:<dominio>:<id>`). PASO_S07_02 referencia un
`RedisKeyBuilder` que no existía en el proyecto. Este sub-paso lo crea como prerequisito
bloqueante.

## Qué construye este paso

Un `@Component` Spring que encapsula la construcción de claves Redis con prefijo de
entorno automático, eliminando el patrón manual `profile + ":clave"` que existe en
`RoomService`.

## Contrato

```java
// Paquete: ar.edu.utn.frc.tup.piii.shared.redis
@Component
public class RedisKeyBuilder {
    // Obtiene el perfil activo: dev | staging | prod
    @Value("${spring.profiles.active:dev}")
    private String env;

    // build("matchmaking", "queue")    → "dev:matchmaking:queue"
    // build("matchmaking", "timestamp", "42") → "dev:matchmaking:timestamp:42"
    // build("lock", "matchmaking", "tick")    → "dev:lock:matchmaking:tick"
    public String build(String... parts) { ... }
}
```

## Definition of Done

- [x] `RedisKeyBuilder` existe y compila sin errores
- [x] `build("matchmaking","queue")` en perfil "dev" retorna `"dev:matchmaking:queue"`
- [x] `build("a","b","c")` retorna `"dev:a:b:c"`
- [x] `RedisKeyBuilderTest` pasa con cobertura del método `build` al 100%
