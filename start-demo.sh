#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════
# Levanta el stack completo de Codemon para evaluación / demo local.
#
# Requisitos:
#   - Docker Desktop instalado y corriendo.
#   - Un archivo .env en esta misma carpeta (te lo pasamos aparte).
#
# Uso:
#   ./start-demo.sh
#
# Eso es todo. El script carga el .env local, construye y levanta
# api · front · postgres · redis · minio · monitoreo.
# ═══════════════════════════════════════════════════════════════════
set -euo pipefail

cd "$(dirname "$0")"

# ── 1. Validar que exista el .env ──
if [[ ! -f .env ]]; then
  echo "✖ No se encontró el archivo .env en $(pwd)"
  echo "  Copiá el .env que te compartimos a esta carpeta y volvé a ejecutar."
  echo "  (o partí de la plantilla: cp .env.example .env y completá los valores)"
  exit 1
fi

# ── 2. Verificar que Docker esté corriendo ──
if ! docker info >/dev/null 2>&1; then
  echo "✖ Docker no está corriendo. Abrí Docker Desktop y reintentá."
  exit 1
fi

COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.demo.yml --env-file .env)

echo "▶ Construyendo y levantando el stack (puede tardar 2-3 min la primera vez)..."
"${COMPOSE[@]}" up -d --build

echo
echo "✔ Stack levantado. Esperá ~2-3 min a que la API termine de iniciar (JVM)."
echo
echo "  App:        http://localhost:8088"
echo "  Swagger:    http://localhost:8088/swagger-ui.html"
echo "  Grafana:    http://localhost:3000  (admin / admin)"
echo "  Prometheus: http://localhost:9090"
echo
echo "  Estado:  docker compose -f docker-compose.yml -f docker-compose.demo.yml ps"
echo "  Logs:    docker compose -f docker-compose.yml -f docker-compose.demo.yml logs -f api"
echo "  Parar:   docker compose -f docker-compose.yml -f docker-compose.demo.yml down"
