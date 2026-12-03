# Test the Smart Doll server with Docker

One container: Mosquitto (MQTT), PostgreSQL, the API and the parents' web app.
Needed: Docker (with Compose) and an internet connection (AI model and voice are online services).

## Start
1. Stop any other Mosquitto using port 1883 (`docker stop mosquitto`).
2. Copy `.env.example` to `.env` and fill it in (ask the developer for the AI key).
3. Run `docker compose up -d --build` (the first build takes several minutes).
4. Run `docker compose ps` and wait for `healthy`. Logs: `docker compose logs -f`

## Use
- Web app: http://localhost:4200 . Register, add a child, add a lesson, then start it.
- API docs: http://localhost:8000/docs

## Test without hardware
    docker compose exec smart-doll python sim.py
Start a lesson in the web app, then type the child's answers. The doll's replies appear
in `docker compose logs -f`; the audio is saved in the container:
    docker compose cp smart-doll:/data/audio-out ./audio-out
(`sim.py --mic` does not work inside Docker.)

## Connect the real doll (ESP32)
The ESP32 and the computer must be on the same Wi-Fi (2.4 GHz for the ESP32).
Allow incoming TCP port 1883 in the computer's firewall.

- Broker: the computer's LAN IP (not "localhost"), port 1883
- User `doll1`, password = `DOLL_MQTT_PASS`

| Topic | Direction | Content |
|---|---|---|
| `doll/doll1/status` | doll to server | `online` (retained). Set a retained last will `offline` |
| `doll/doll1/event` | doll to server | free text, logged |
| `doll/doll1/audio/up` | doll to server | raw PCM, 16 kHz, 16-bit, mono, 1024-byte chunks, sent continuously (silence too) |
| `doll/doll1/audio/down` | server to doll | same PCM format, to play |
| `doll/doll1/cmd` | server to doll | `{"type":"led","color":"green"}` (or `red`, ...) |

- With the PubSubClient library, call `setBufferSize(1200)` or more (the default is 256 bytes).
- The server sends 1024 bytes (32 ms of audio) about every 20 ms, so buffer playback.
- The server ends an utterance after about 20 quiet chunks. The loudness threshold is
  `RMS_THRESHOLD = 500` in `voice.py` and may need calibration with the real microphone.

## Stop
    docker compose down        # keeps the data
    docker compose down -v     # erases the data
