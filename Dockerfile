# ---------- 1. build the Angular web app ----------
FROM node:24-bookworm-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build && npm prune --omit=dev
RUN mkdir /json-server && cd /json-server && npm init -y >/dev/null && npm i json-server@0.17.4
# ---------- 2. runtime ----------
FROM python:3.12-slim-bookworm

ENV PYTHONUNBUFFERED=1 HF_HOME=/opt/hf PIP_DEFAULT_TIMEOUT=120 PIP_RETRIES=10

RUN apt-get update \
 && apt-get install -y --no-install-recommends mosquitto libportaudio2 \
 && rm -rf /var/lib/apt/lists/* \
 && command -v mosquitto_passwd

WORKDIR /app
COPY requirements.txt ./
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install -r requirements.txt

# Download the local Whisper model now (fallback when cloud speech-to-text fails)
RUN python -c "from faster_whisper import WhisperModel; WhisperModel('base', device='cpu', compute_type='int8')"

COPY --from=web /usr/local/bin/node /usr/local/bin/node
COPY --from=web /json-server /opt/json-server
COPY db.json /opt/db.seed.json
COPY --from=web /web/dist /srv/web/dist
COPY --from=web /web/node_modules /srv/web/node_modules
COPY --from=web /web/package.json /srv/web/package.json

COPY *.py ./
COPY docker/mosquitto.conf /etc/smart-doll/mosquitto.conf
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
COPY docker/afplay /usr/local/bin/afplay
# sed: stay safe if the files were checked out with Windows line endings
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh /usr/local/bin/afplay /etc/smart-doll/mosquitto.conf \
 && chmod +x /usr/local/bin/entrypoint.sh /usr/local/bin/afplay

EXPOSE 1883 8000 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=5 CMD python -c "import json,urllib.request as u; assert json.load(u.urlopen('http://127.0.0.1:8000/health'))['mqtt_connected']; u.urlopen('http://127.0.0.1:4000/')"

CMD ["/usr/local/bin/entrypoint.sh"]
