#!/usr/bin/env bash
#
# Genera tráfico HTTP de prueba contra la API para poblar el panel
# "Requests por código HTTP" del dashboard "Codemon - Sistema".
#
# Dispara al menos un request de cada clase: 2xx, 3xx, 4xx (y explica 5xx).
# Las métricas las expone Micrometer en /actuator/prometheus como
# http_server_requests_seconds_count{status="...", uri="...", outcome="..."}.
#
# Uso:
#   ./generar-trafico-http.sh                 # contra el gateway local (localhost:8088)
#   BASE=http://capa8.servidin.net.ar ./generar-trafico-http.sh   # contra el server
#   N=20 ./generar-trafico-http.sh            # repite el lote N veces
#
set -u

BASE="${BASE:-http://localhost:8088}"
N="${N:-5}"

# curl: muestra solo el código de estado, sigue NADA de redirecciones (queremos ver el 3xx)
codigo() { curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$@"; }

echo "==> Generando tráfico contra $BASE  (lotes: $N)"
echo

for i in $(seq 1 "$N"); do
  # --- 2xx: health del actuator siempre responde 200 ---
  c2=$(codigo "$BASE/actuator/health")

  # --- 3xx: springdoc redirige /swagger-ui.html -> /swagger-ui/index.html (302) ---
  c3=$(codigo "$BASE/swagger-ui.html")

  # --- 4xx: ruta inexistente bajo /api -> 404 (Micrometer lo registra como uri=NOT_FOUND) ---
  c4a=$(codigo "$BASE/api/ruta-que-no-existe-$RANDOM")
  # --- 4xx: login con credenciales basura -> 400/401 ---
  c4b=$(codigo -X POST -H 'Content-Type: application/json' \
        -d '{"email":"nope@x.com","password":"x"}' "$BASE/api/auth/login")

  printf "lote %2d/%s  ->  2xx:%s  3xx:%s  4xx(404):%s  4xx(login):%s\n" \
    "$i" "$N" "$c2" "$c3" "$c4a" "$c4b"
done

echo
echo "Hecho. Esperá ~30s (scrape de Prometheus) y mirá el panel"
echo "  'Requests por código HTTP' en Grafana -> Codemon - Sistema."
echo
echo "NOTA sobre 5xx: un 500 no se puede forzar 'limpio' porque los errores"
echo "esperados (validación, auth, no encontrado) salen como 4xx. Para ver un 5xx"
echo "real podés provocar una falla de infraestructura, por ejemplo parar Postgres"
echo "y pegarle a un endpoint que consulte la BD:"
echo "    docker compose stop postgres"
echo "    curl -s -o /dev/null -w '%{http_code}\\n' $BASE/api/pokemones"
echo "    docker compose start postgres"
