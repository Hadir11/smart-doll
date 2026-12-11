# Smart Doll : poupée éducative intelligente

Poupée connectée (IoT) qui fait la conversation avec un enfant pour l'aider à apprendre :
elle pose une question, écoute la réponse, la corrige avec bienveillance et **adapte la
difficulté** au fil de la leçon. Les parents créent les leçons et suivent les progrès
depuis une application web.

> Projet réalisé dans le cadre du module IoT à l'ISIMS.

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Architecture](#architecture)
- [Stack technique](#stack-technique)
- [Structure du dépôt](#structure-du-dépôt)
- [Démarrage rapide (Docker)](#démarrage-rapide-docker)
- [Installation manuelle (sans Docker)](#installation-manuelle-sans-docker)
- [Tester sans matériel (simulateur)](#tester-sans-matériel-simulateur)
- [La poupée ESP32 (firmware et câblage)](#la-poupée-esp32-firmware-et-câblage)
- [Protocole MQTT](#protocole-mqtt)
- [API REST](#api-rest)
- [Configuration (.env)](#configuration-env)
- [Sécurité](#sécurité)

---

## Fonctionnalités

**Pour l'enfant**
- Conversation vocale en français : parole de l'enfant → texte → réponse de la poupée.
- Réactions physiques : bras qui salue (servo), LED verte/rouge selon la réponse,
  détection de secousse (MPU6050) avec un « Attention, doucement ! ».
- Sons de bienvenue et d'alerte joués localement (mélodies de secours si `sons.h` absent).

**Pour les parents (application web)**
- Comptes parents sécurisés (inscription, connexion JWT, profil, avatar, mot de passe).
- Gestion de plusieurs enfants (nom, âge, poupée associée).
- Création de leçons par enfant (thème, matière, contenu), activation/désactivation.
- Démarrage / arrêt d'une leçon à distance, LED de contrôle, statut de la poupée en direct.
- Historique des sessions, conversations et réponses, statistiques de progression et conseils.

**Côté pédagogique**
- Difficulté adaptative en 3 niveaux : 3 bonnes réponses → on monte d'un niveau ;
  2 erreurs → on redescend.
- 5 questions par session, arrêt possible à la voix (« stop », « au revoir »…)
  ou automatique après 2 minutes d'inactivité.

---

## Architecture

```
        Voix                MQTT (broker Mosquitto)                HTTP
 Enfant ──────►  ESP32  ◄──────────────────────────►  Backend FastAPI  ◄──────► App parent Angular
 (micro/HP)        │   audio/up  /  audio/down           │  STT ➜ LLM ➜ TTS        (navigateur)
                   │   cmd, status, event                │
             LED, servo, MPU6050                          ▼
                                                   json-server (db.json)
```

1. L'ESP32 diffuse en continu le son du micro (PCM brut) sur `doll/<id>/audio/up`.
2. Le backend détecte une prise de parole, transcrit (STT), interroge le LLM et synthétise
   la réponse (TTS).
3. La réponse est renvoyée en PCM sur `doll/<id>/audio/down`, l'ESP32 la joue via I2S.
4. En parallèle, le backend met à jour la base et l'application parent suit tout en direct.

---

## Stack technique

| Couche            | Technologie |
|-------------------|-------------|
| Firmware          | ESP32 (Arduino C++), I2S, PubSubClient, ESP32Servo, MPU6050 |
| Backend           | Python 3.12, FastAPI, Uvicorn, aiomqtt |
| IA / voix         | STT Groq (repli local faster-whisper), LLM compatible OpenAI, TTS edge-tts + ffmpeg |
| Authentification  | bcrypt, JWT (HS256) |
| Base de données   | json-server (fichier `db.json` exposé en REST) |
| Frontend          | Angular 22 (SSR), TailwindCSS 4, Chart.js |
| Broker MQTT       | Mosquitto |
| Déploiement       | Docker / Docker Compose (un seul conteneur pour tout le serveur) |

---

## Structure du dépôt

```
.
├── main.py            # point d'entrée FastAPI + boucle MQTT
├── routes.py          # API REST (comptes, enfants, leçons, sessions, poupée)
├── auth.py            # hachage bcrypt et JWT
├── db.py              # couche de données au-dessus de json-server
├── voice.py           # machine à états de la leçon (écoute, LLM, synthèse)
├── llm.py             # prompt et appel au modèle de langage (JSON)
├── audio.py           # STT (Groq/local) et TTS (edge-tts → PCM 16 kHz)
├── sim.py             # simulateur de poupée (sans matériel)
├── generate/bench     # generer_sons.py, bench.py, test_*.py (outils de dev)
├── db.json            # base de démonstration (json-server)
├── docker/            # entrypoint, conf Mosquitto, script audio
├── Dockerfile         # build multi-étapes (Angular + runtime Python)
├── docker-compose.yml
├── DOCKER.md          # guide Docker détaillé
├── firmware/          # code Arduino de la poupée
│   └── tests/         # 00..09 : tests unitaires des composants puis firmware complet
└── frontend/          # application parent Angular
    └── src/app/       # core (services, guards), features (pages), shared (UI)
```

---

## Démarrage rapide (Docker)

C'est la méthode recommandée : un seul conteneur lance Mosquitto, json-server, l'API et
l'application web.

**Prérequis :** Docker avec Compose, et une connexion Internet (IA et voix sont des
services en ligne).

```bash
# 1. Créer le fichier .env (voir la section Configuration)
cp .env.example .env      # puis renseigner les valeurs

# 2. Construire et démarrer (le premier build prend plusieurs minutes)
docker compose up -d --build

# 3. Vérifier l'état
docker compose ps         # attendre "healthy"
docker compose logs -f
```

- Application web : <http://localhost:4200>
- Documentation API (Swagger) : <http://localhost:8000/docs>

Arrêt :

```bash
docker compose down        # conserve les données (volume)
docker compose down -v     # efface les données
```

Un guide plus détaillé (test, connexion de la vraie poupée, dépannage) est disponible dans
[`DOCKER.md`](DOCKER.md).

---

## Installation manuelle (sans Docker)

Il faut alors lancer soi-même **quatre** services : un broker MQTT, json-server, l'API et
l'application web.

### 1. Backend (Python)

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows : .venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Base de données (json-server)

```bash
npx json-server@0.17.4 --watch db.json --port 3000
```

### 3. Broker MQTT (Mosquitto)

Installer Mosquitto, puis créer les comptes utilisés par le serveur et la poupée
(`server` / `doll1`) avec `mosquitto_passwd`. Pour un essai local rapide, un broker
public ou `allow_anonymous true` peut suffire au début.

### 4. API

```bash
export MQTT_HOST=localhost        # et les autres variables du .env
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 5. Application web (Angular)

```bash
cd frontend
npm install
npm start                          # http://localhost:4200
```

L'URL de l'API et l'identifiant de la poupée se règlent dans
`frontend/src/environments/environment.ts`.

---

## Tester sans matériel (simulateur)

`sim.py` se fait passer pour une poupée ESP32 et permet de tester toute la chaîne
(stt/llm/tts) sans le matériel.

```bash
# Avec Docker
docker compose exec smart-doll python sim.py

# En local (le backend et le broker doivent tourner)
python sim.py            # taper les réponses au clavier
python sim.py --mic      # utiliser le vrai microphone
```

Le mode `--mic` ne fonctionne pas dans Docker. Les réponses de la poupée apparaissent dans
les logs (`docker compose logs -f`) et l'audio est enregistré dans le conteneur
(`docker compose cp smart-doll:/data/audio-out ./audio-out`).

---

## La poupée ESP32 (firmware et câblage)

Le firmware complet est `firmware/tests/Test_09_doll_mqtt.ino/`. Le dossier `firmware/tests/`
contient aussi des programmes de test par composant (00 → 08) et des diagnostics.

**Bibliothèques Arduino :** `PubSubClient`, `ESP32Servo`, `WiFi`, `Wire`, `driver/i2s`.

**Brochage utilisé :**

| Composant            | Broches GPIO |
|----------------------|--------------|
| LED RGB n°1          | R 16, V 17, B 18 |
| LED RGB n°2          | R 19, V 4, B 14 |
| Servo (bras)         | 13 |
| MPU6050 (I2C)        | SDA 21, SCL 22 |
| Micro I2S            | SCK 32, WS 25, SD 33 |
| Amplificateur I2S    | BCLK 26, LRC 27, DIN 23 |

**Configuration Wi-Fi :** copier `firmware/secrets.example.h` en `firmware/secrets.h` et
renseigner `WIFI_SSID` / `WIFI_PASSWORD` (l'ESP32 se connecte en **2,4 GHz**).

**Connexion au serveur :** renseigner `MQTT_HOST` (IP LAN de l'ordinateur, pas `localhost`)
dans le sketch, et utiliser l'utilisateur `doll1` avec le mot de passe `DOLL_MQTT_PASS`.

> Schéma de câblage et photos : *(à ajouter dans un dossier `docs/`)*.

---

## Protocole MQTT

Sujets utilisés (l'`<id>` de la poupée vaut `doll1` par défaut) :

| Topic                   | Sens             | Contenu |
|-------------------------|------------------|---------|
| `doll/<id>/status`      | poupée → serveur | `online` (retained). Last will retained : `offline` |
| `doll/<id>/event`       | poupée → serveur | texte libre (ex. `{"type":"motion"}`), journalisé |
| `doll/<id>/audio/up`    | poupée → serveur | PCM brut 16 kHz, 16 bits, mono, blocs de 1024 octets |
| `doll/<id>/audio/down`  | serveur → poupée | même format, à jouer |
| `doll/<id>/cmd`         | serveur → poupée | ex. `{"type":"led","color":"green"}` |

Contraintes côté firmware : `setBufferSize(2048)` (défaut 256 trop petit) et un tampon de
lecture (ring buffer) puisque le serveur émet ~32 ms d'audio toutes les ~20 ms.
Le seuil de silence `RMS_THRESHOLD` (dans `voice.py`) peut nécessiter un calibrage sur le
vrai microphone.

---

## API REST

Toutes les routes (sauf `register`, `login`, `health` et `events`) exigent un en-tête
`Authorization: Bearer <token>`.

| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/auth/register` | Créer un compte parent |
| POST | `/auth/login` | Se connecter (renvoie un JWT) |
| GET / PUT | `/me` | Lire / modifier le profil |
| PUT | `/me/email` · `/me/password` · `/me/avatar` · `/me/doll-name` | Modifier l'email, le mot de passe, l'avatar, le nom de la poupée |
| GET / POST | `/children` | Lister / ajouter un enfant |
| PUT / DELETE | `/children/{id}` | Modifier / supprimer un enfant (et ses données) |
| GET | `/children/{id}/progress` | Progression par leçon |
| GET / POST | `/topics` | Lister / créer une leçon (rattachée à un enfant) |
| PUT / DELETE | `/topics/{id}` | Modifier / supprimer une leçon |
| GET | `/sessions?child_id=` | Historique des sessions d'un enfant |
| GET | `/sessions/{id}` | Détail d'une session (messages + réponses) |
| GET | `/doll/{doll_id}/status` | État en direct (en ligne, occupée, leçon en cours) |
| POST | `/doll/{doll_id}/led/{color}` | Changer la couleur des LED |
| POST | `/doll/{doll_id}/start` | Démarrer une leçon (`child_id`, `topic_id`) |
| POST | `/doll/{doll_id}/stop` | Arrêter la leçon en cours |
| GET | `/health` | Santé du service (inclut l'état MQTT) |

---

## Configuration (.env)

Le serveur lit ces variables au démarrage (voir `docker/entrypoint.sh`) :

| Variable | Obligatoire | Rôle |
|----------|-------------|------|
| `LLM_API_KEY` | oui | Clé de l'API IA (aussi utilisée pour le STT cloud) |
| `LLM_BASE_URL` | oui | URL de base compatible OpenAI |
| `LLM_MODEL` | oui | Nom du modèle de langage |
| `JWT_SECRET` | oui | Clé de signature des jetons |
| `MQTT_PASS` | oui | Mot de passe du compte MQTT `server` |
| `DOLL_MQTT_PASS` | oui | Mot de passe du compte MQTT `doll1` |
| `STT_BACKEND` | non | `groq` (défaut) ou local |
| `STT_MODEL` | non | Modèle STT (défaut `whisper-large-v3-turbo`) |
| `PUBLIC_HOST` | non | Hôte public pour l'app web (défaut `localhost`) |

> Un fichier `.env.example` sera ajouté avec des valeurs fictives pour faciliter la prise en main.

---

## Sécurité

- Les mots de passe parents sont hachés avec bcrypt ; l'authentification utilise des JWT
  (expiration 12 h).
- Le broker MQTT refuse les connexions anonymes (comptes `server` et `doll1`).
- ⚠️ Le `db.json` versionné contient des **données de démonstration réelles** (emails,
  hashes de mots de passe). À nettoyer avant toute publication, et à ne jamais utiliser en
  production. La route `GET /events` est publique et devrait être protégée.

---

## Auteur

**Hadir11** — projet IoT (ISIMS).
