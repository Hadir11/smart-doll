#!/bin/bash
# Starts Mosquitto, PostgreSQL, the API and the web app. If one dies, the container stops.
set -euo pipefail

missing=()
for v in LLM_API_KEY LLM_BASE_URL LLM_MODEL JWT_SECRET MQTT_PASS DOLL_MQTT_PASS; do
  [ -n "${!v:-}" ] || missing+=("$v")
done
if [ ${#missing[@]} -gt 0 ]; then
  echo "ERROR: missing in .env: ${missing[*]} (see .env.example)" >&2
  exit 1
fi

PUBLIC_HOST="${PUBLIC_HOST:-localhost}"
export MQTT_HOST=localhost

mkdir -p /data/mosquitto /data/postgres /data/audio-out
chmod 755 /data

# --- MQTT accounts, rebuilt from .env at every start ---
rm -f /data/mosquitto/passwd
mosquitto_passwd -b -c /data/mosquitto/passwd server "$MQTT_PASS"
mosquitto_passwd -b /data/mosquitto/passwd doll1 "$DOLL_MQTT_PASS"
chown -R mosquitto:mosquitto /data/mosquitto
chmod 600 /data/mosquitto/passwd

pids=()
PGDATA=/data/postgres
PGBIN=""
shutdown() {
  trap - EXIT TERM INT
  [ ${#pids[@]} -eq 0 ] || kill "${pids[@]}" 2>/dev/null || true
  if [ -n "$PGBIN" ]; then
    runuser -u postgres -- "$PGBIN/pg_ctl" -D "$PGDATA" -m fast stop >/dev/null 2>&1 || true
  fi
  wait || true
}
trap shutdown EXIT
trap 'exit 0' TERM INT

mosquitto -c /etc/smart-doll/mosquitto.conf &
pids+=($!)

# --- Database: bundled PostgreSQL unless EXTERNAL_DATABASE_URL is set ---
if [ -n "${EXTERNAL_DATABASE_URL:-}" ]; then
  export DATABASE_URL="$EXTERNAL_DATABASE_URL"
  echo "Database: external"
else
  PGBIN="$(echo /usr/lib/postgresql/*/bin)"
  chown -R postgres:postgres "$PGDATA"
  chmod 700 "$PGDATA"
  if [ ! -f "$PGDATA/PG_VERSION" ]; then
    runuser -u postgres -- "$PGBIN/initdb" -D "$PGDATA" -U postgres --auth=trust -E UTF8 --locale=C.UTF-8
  fi
  # reachable only from inside the container
  runuser -u postgres -- "$PGBIN/pg_ctl" -D "$PGDATA" -w -l /data/postgres/server.log \
    -o "-c listen_addresses=127.0.0.1 -k /tmp" start
  if ! "$PGBIN/psql" -h 127.0.0.1 -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='smartdoll'" | grep -q 1; then
    "$PGBIN/createdb" -h 127.0.0.1 -U postgres smartdoll
  fi
  export DATABASE_URL="postgresql://postgres@127.0.0.1:5432/smartdoll"
  echo "Database: bundled PostgreSQL"
fi

# --- API ---
(cd /app && exec python -m uvicorn main:app --host 0.0.0.0 --port 8000) &
pids+=($!)

# --- Web app ---
# The API address is compiled into the Angular build; rewrite it in the built files only.
if [ "$PUBLIC_HOST" != "localhost" ]; then
  grep -rlF 'http://localhost:8000' /srv/web/dist \
    | xargs -r sed -i "s|http://localhost:8000|http://${PUBLIC_HOST}:8000|g"
fi
NG_ALLOWED_HOSTS="localhost,127.0.0.1,${PUBLIC_HOST}" PORT=4000 \
  node /srv/web/dist/smart-doll-parent/server/server.mjs &
pids+=($!)

echo "Smart Doll: web http://${PUBLIC_HOST}:4200 | API http://${PUBLIC_HOST}:8000/docs | MQTT port 1883"
wait -n "${pids[@]}" || true
echo "ERROR: a service stopped unexpectedly, shutting down" >&2
exit 1
