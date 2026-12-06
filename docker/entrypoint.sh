#!/bin/bash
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

mkdir -p /data/mosquitto /data/audio-out
chmod 755 /data

# --- MQTT accounts, rebuilt from .env at every start ---
rm -f /data/mosquitto/passwd
mosquitto_passwd -b -c /data/mosquitto/passwd server "$MQTT_PASS"
mosquitto_passwd -b /data/mosquitto/passwd doll1 "$DOLL_MQTT_PASS"
chown -R mosquitto:mosquitto /data/mosquitto
chmod 600 /data/mosquitto/passwd

pids=()
shutdown() {
  trap - EXIT TERM INT
  [ ${#pids[@]} -eq 0 ] || kill "${pids[@]}" 2>/dev/null || true
  wait || true
}
trap shutdown EXIT
trap 'exit 0' TERM INT

mosquitto -c /etc/smart-doll/mosquitto.conf &
pids+=($!)

# --- Database: json-server on db.json (localhost only: it has no authentication) ---
mkdir -p /data/json-server
[ -f /data/json-server/db.json ] || cp /opt/db.seed.json /data/json-server/db.json
# Lessons belong to one child: give a child_id to lessons created before that change (no-op otherwise)
python /app/migrate_topics_per_child.py /data/json-server/db.json
export JSON_SERVER_URL="${JSON_SERVER_URL:-http://127.0.0.1:3000}"
node /opt/json-server/node_modules/json-server/lib/cli/bin.js --watch /data/json-server/db.json \
  --host 127.0.0.1 --port 3000 --quiet &
pids+=($!)
echo "Database: json-server"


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
