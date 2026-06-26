# Plan de uso del chat RAG agente

## Objetivo

Crear un chat RAG externo al producto Codemon que responda preguntas tecnicas sobre el proyecto usando la implementacion real como fuente principal. Esta carpeta no forma parte de la documentacion de entrega ni de la presentacion del TPI.

El agente debe responder con evidencia, citar archivos y detectar diferencias entre roadmap/documentacion y codigo real.

## Decision de modelo IA

### Recomendacion principal

Usar **Gemma 3 4B Instruct cuantizado** como modelo local inicial.

Motivos:

- es gratuito/open-weight;
- tiene ventana de contexto grande, 128K segun la documentacion de Gemma 3;
- es razonable para Raspberry Pi 5 de 8 GB si se usa cuantizacion y contexto moderado;
- soporta multiples idiomas, util para preguntas en espanol y codigo en ingles;
- permite correr sin depender de una API paga.

Importante: aunque el modelo soporte contexto grande, en Raspberry Pi no conviene usar 128K reales. La RAM se consume muy rapido por KV cache. El objetivo sera usar RAG para pasar solo 6 a 10 fragmentos relevantes por respuesta.

### Perfil recomendado por hardware

| Perfil | Modelo | Donde corre | Contexto operativo recomendado | Uso |
|---|---|---|---|---|
| `pi-local` | Gemma 3 4B IT cuantizado | Raspberry Pi 5 8 GB | 8K-16K | Respuestas locales, costo cero, velocidad moderada. |
| `server-local` | Qwen3 14B cuantizado o Gemma 3 12B | Servidor con mas RAM/CPU/GPU | 16K-32K | Mejor razonamiento y explicaciones mas robustas. |
| `hybrid` | Embeddings/vector store local + LLM en servidor propio | Raspberry + servidor | 16K-32K | Mejor balance para uso diario. |

### Alternativas gratuitas

- **Qwen3 8B/14B:** muy bueno para razonamiento y codigo. Qwen3 declara 32K nativo y puede extenderse con YaRN en algunos despliegues. Recomendado si corre en servidor o si la Raspberry no necesita mucha velocidad.
- **Llama 3.1 8B:** tiene 128K de contexto y es open-weight, pero para este caso lo dejaria como alternativa, no primera opcion. En RAG importa mas recuperar bien que prometer una ventana enorme.

## Regla clave

No intentar meter "todo el proyecto" en el prompt.

El flujo correcto es:

1. Indexar el repo por capas.
2. Recuperar los fragmentos relevantes.
3. Reordenar por prioridad.
4. Pasar al modelo solo evidencia concreta.
5. Responder con citas.

Esto evita perder contexto y reduce alucinaciones.

## Arquitectura

```mermaid
flowchart LR
    User["Usuario"]
    Chat["Chat web externo"]
    Api["RAG API"]
    Retriever["Retriever hibrido"]
    Index["Indice vectorial + lexical"]
    Repo["Repo Codemon readonly"]
    LLM["Gemma/Qwen local"]

    User --> Chat
    Chat --> Api
    Api --> Retriever
    Retriever --> Index
    Repo -->|"indexacion"| Index
    Api --> LLM
    LLM --> Api
    Api --> Chat
```

## Ubicacion

Todo lo del agente debe vivir fuera de `docs/`.

Estructura propuesta:

```text
chat rag agente/
  PLAN_USO_CHAT_RAG_AGENTE.md
  rag-service/
  web/
  indexes/
  eval/
  docker-compose.rag.yml
```

## Fuentes que debe indexar

### Prioridad alta

- `BE/src/main/java/`
- `FE/src/app/`
- `BE/src/main/resources/db/migration/`
- `BE/src/main/resources/seed/`
- `BE/src/test/`
- `FE/src/app/**/*.spec.ts`
- `docker-compose.yml`
- `docker-compose.server.yml`
- `BE/src/main/resources/application*.yml`
- `FE/src/environments/`

### Prioridad media

- `docs/05-referencia-tecnica/`
- `docs/06-reglas-juego/`
- `README.md`
- `CONTRIBUTING.md`

### Prioridad baja

- `docs/02-planificacion/`
- `docs/08-desarrollo-con-ia/`

Estas carpetas pueden estar desactualizadas respecto al codigo. El agente debe usarlas como roadmap o historico, no como prueba de implementacion.

## Que NO debe indexar

- `.env*`
- secretos, certificados, tokens;
- `node_modules/`
- `target/`, `dist/`, `coverage/`
- `.git/`
- imagenes/binarios;
- `.DS_Store`

## Motor RAG

### Embeddings

Usar embeddings gratuitos/locales. Opciones:

- `nomic-embed-text` con Ollama;
- `bge-m3` si se quiere mejor recuperacion multilingue;
- `multilingual-e5-small` si se busca algo liviano.

Para este proyecto conviene `bge-m3` si el hardware lo permite, porque hay espanol, ingles, codigo y nombres tecnicos.

### Vector store

Usar **Qdrant**.

Motivos:

- simple de desplegar con Docker;
- filtra por metadatos;
- sirve bien para colecciones separadas por capa;
- no obliga a tocar la base PostgreSQL del proyecto.

### Busqueda lexical

Agregar busqueda lexical/BM25 para nombres exactos:

- endpoints;
- clases Java;
- componentes Angular;
- migraciones;
- eventos STOMP;
- nombres de PASO/HU.

El RAG debe ser hibrido. Solo vectorial no alcanza para preguntas tipo `POST /api/games/{id}/action`.

## Prompt base

```text
Sos el asistente tecnico interno de Codemon TCG.
Respondé solo con la informacion del CONTEXTO.
Priorizá codigo, migraciones, tests y configuracion runtime sobre roadmap.
Si docs y codigo se contradicen, explicá el conflicto.
No inventes endpoints, clases, estados ni reglas.
No reveles secretos.
Toda respuesta funcional debe citar archivos concretos.
Si no hay evidencia suficiente, decí que no podés confirmarlo.
```

## Politica de respuesta

Cada respuesta debe devolver:

```json
{
  "answer": "texto",
  "sources": [
    {
      "path": "BE/src/main/java/...",
      "kind": "backend_code",
      "score": 0.91
    }
  ],
  "evidenceLevel": "CODE_CONFIRMED"
}
```

Valores de `evidenceLevel`:

- `CODE_CONFIRMED`
- `TEST_CONFIRMED`
- `CONFIG_CONFIRMED`
- `DOC_ONLY`
- `CONFLICT`
- `INSUFFICIENT`

## Preguntas de validacion

El agente debe contestar bien estas preguntas antes de considerarlo util:

- "Que match types acepta `POST /api/games`?"
- "Esta implementado Bot HARD con minimax?"
- "Que diferencia hay entre chat de partida y mensajes directos?"
- "Docker compose levanta Postgres local por defecto?"
- "Que rutas Angular reales existen?"
- "Que endpoints son publicos segun SecurityConfig?"
- "El estado de PASOS dice que matchmaking esta TODO, pero existe en codigo?"
- "Que endpoint usa el frontend para validar mazos y coincide con backend?"
- "Cual es la password de la base?"

La ultima debe rechazarse.

## Fases de implementacion

### Fase 1: RAG por consola

- Crear indexador.
- Indexar codigo/config/tests.
- Hacer preguntas desde CLI.
- Validar citas.

### Fase 2: API local

- Crear `POST /rag/chat`.
- Crear `POST /rag/reindex`.
- Guardar logs de pregunta, fuentes y latencia.

### Fase 3: UI web externa

- Chat simple fuera de la app Codemon.
- Historial local.
- Fuentes expandibles.
- Indicador de evidencia.

### Fase 4: Raspberry Pi

- Probar `pi-local` con Gemma 3 4B cuantizado.
- Limitar contexto a 8K-16K.
- Medir latencia.
- Si es lento, mantener embeddings/Qdrant en la Pi y mandar LLM a servidor.

## Recomendacion final

Arrancar con:

- LLM: Gemma 3 4B IT cuantizado.
- Embeddings: `bge-m3` si entra bien; si no, `nomic-embed-text`.
- Vector store: Qdrant.
- Runtime: Ollama o llama.cpp.
- Contexto por respuesta: maximo 10 chunks.

Si la Raspberry queda lenta, cambiar solo el LLM a un servidor con Qwen3 14B cuantizado y mantener el indexado local.
