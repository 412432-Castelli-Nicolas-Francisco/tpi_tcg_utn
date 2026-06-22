#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Sube los modelos 3D del mundo (FE/src/assets/models/*.glb) al bucket
# `codemon-models` de MinIO. Pensado para correr EN EL SERVER tras el deploy:
# se conecta al contenedor `minio` por la red Docker del stack (codemon_net).
#
# Idempotente: re-correrlo re-sube/actualiza los .glb (mc cp sobrescribe).
#
# Uso (en capa8, desde la raíz del repo):
#   ./scripts/upload-models.sh
#
# Requiere: docker, .env.server (MINIO_USER / MINIO_PASSWORD), y el stack
# levantado (docker-compose.yml + docker-compose.server.yml).
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODELS_DIR="$ROOT/FE/src/assets/models"
ENV_FILE="$ROOT/.env.server"
BUCKET="codemon-models"

[ -f "$ENV_FILE" ] || { echo "✗ Falta $ENV_FILE"; exit 1; }
[ -d "$MODELS_DIR" ] || { echo "✗ No existe $MODELS_DIR"; exit 1; }

# Credenciales de MinIO desde .env.server (con defaults del compose).
# shellcheck disable=SC1090
set -a; source "$ENV_FILE"; set +a
MINIO_USER="${MINIO_USER:-codemon}"
MINIO_PASSWORD="${MINIO_PASSWORD:-codemon123}"

# Nombre real de la red Docker del stack (docker-compose le antepone el proyecto).
NET="$(docker network ls --format '{{.Name}}' | grep -E 'codemon_net$' | head -1)"
[ -n "$NET" ] || { echo "✗ No encuentro la red codemon_net (¿stack levantado?)"; exit 1; }

echo "→ Subiendo $(ls "$MODELS_DIR"/*.glb | wc -l | tr -d ' ') modelos a $BUCKET (red: $NET)…"

docker run --rm --network "$NET" \
  -v "$MODELS_DIR:/models:ro" \
  --entrypoint /bin/sh \
  minio/mc:latest -c "
    mc alias set codemon http://minio:9000 '$MINIO_USER' '$MINIO_PASSWORD' &&
    mc mb --ignore-existing codemon/$BUCKET &&
    mc anonymous set download codemon/$BUCKET &&
    mc cp /models/*.glb codemon/$BUCKET/ &&
    echo '── Contenido del bucket ──' &&
    mc ls codemon/$BUCKET/
  "

echo "✓ Modelos subidos a MinIO ($BUCKET)."
