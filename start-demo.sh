#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════
# Levanta el stack completo de Codemon para evaluación / demo local.
#
# Requisitos:
#   - Docker Desktop instalado y corriendo.
#   - (Opcional) Un archivo .env con credenciales propias. Si no existe,
#     el script lo genera automáticamente desde .env.example con valores
#     de demo que funcionan sin configuración adicional.
#
# Uso:
#   ./start-demo.sh
#
# Eso es todo. El script genera el .env si falta, construye y levanta
# api · front · postgres · redis · minio · monitoreo.
# ═══════════════════════════════════════════════════════════════════
set -euo pipefail

cd "$(dirname "$0")"

# ── 1. Asegurar que exista el .env ──
if [[ ! -f .env ]]; then
  if [[ -f .env.example ]]; then
    cp .env.example .env
    echo "▶ .env creado automáticamente desde .env.example con los valores por defecto."
    echo "  (email, OAuth y Mercado Pago opcionales — la app funciona sin ellos en demo)"
  else
    echo "✖ No se encontró el archivo .env ni .env.example en $(pwd)"
    echo "  Contactá al equipo para obtener el .env de demo."
    exit 1
  fi
fi

# ── 2. Verificar que Docker esté corriendo ──
if ! docker info >/dev/null 2>&1; then
  echo "✖ Docker no está corriendo. Abrí Docker Desktop y reintentá."
  exit 1
fi

COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.demo.yml --env-file .env)

echo "▶ Construyendo y levantando el stack..."
"${COMPOSE[@]}" up -d --build

echo
echo "✔ Contenedores iniciados."
echo
echo "  ⚠  PRIMERA CORRIDA: la API descarga las imágenes de las cartas (~292 archivos)"
echo "     y las sube a MinIO local. Esto puede tardar 5-10 min según la conexión."
echo "     Corridas siguientes arrancan en ~1-2 min (las imágenes ya están en MinIO)."
echo
echo "  Podés ver el progreso con:"
echo "    docker compose -f docker-compose.yml -f docker-compose.demo.yml logs -f api"
echo "  La app está lista cuando aparezca: 'X cards loaded successfully'"
echo
echo "  App:        http://localhost:8088"
echo "  Swagger:    http://localhost:8088/swagger-ui.html"
echo "  Grafana:    http://localhost:3000  (admin / admin)"
echo "  Prometheus: http://localhost:9090"
echo
echo "  Estado:  docker compose -f docker-compose.yml -f docker-compose.demo.yml ps"
echo "  Parar:   docker compose -f docker-compose.yml -f docker-compose.demo.yml down"
