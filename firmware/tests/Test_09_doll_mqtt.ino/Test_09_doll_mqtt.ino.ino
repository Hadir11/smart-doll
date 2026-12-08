#include <WiFi.h>
#include <PubSubClient.h>
#include <ESP32Servo.h>
#include <Wire.h>
#include <driver/i2s.h>
#include "secrets.h"

// Sons enregistres (facultatif) : si sons.h n'existe pas, la poupee joue des melodies
#if __has_include("sons.h")
#include "sons.h"
#define A_SONS 1
#endif

// ---------- Broches ----------
const int NB_LEDS = 2;
const int LED_R[NB_LEDS] = {16, 19};       // rouge  : LED 1, LED 2
const int LED_V[NB_LEDS] = {17, 4};        // vert
const int LED_B[NB_LEDS] = {18, 14};       // bleu
const bool LED_ANODE_COMMUNE[NB_LEDS] = {false, false};   // true si anode commune

const int BROCHE_SERVO = 13;
const int BROCHE_SDA = 21, BROCHE_SCL = 22;
const int MICRO_SCK = 32, MICRO_WS = 25, MICRO_SD = 33;
const int AMPLI_BCLK = 26, AMPLI_LRC = 27, AMPLI_DIN = 23;

// ---------- Reglages ----------
const int ANGLE_BRAS_BAISSE = 0, ANGLE_BRAS_LEVE = 120;
const int FREQUENCE = 16000;
const int DECALAGE = 14;                   // gain micro : 13 = plus fort, 16 = plus faible
const int VOLUME_POURCENT = 250;           // volume de depart (change en direct avec + et -)
const size_t TAILLE_RING = 48 * 1024;      // tampon de lecture
const size_t SEUIL_DEMARRAGE = 4096;       // octets en memoire avant de jouer
const unsigned long FIN_REPONSE_MS = 700;  // sans nouveau son : la reponse est finie
const unsigned long GARDE_MICRO_MS = 400;  // micro coupe apres la fin du son

const int MPU = 0x68;
const float G = 9.81;
const float SEUIL_SECOUSSE = 6.0;          // m/s2 : plus grand = moins sensible
const unsigned long PAUSE_SECOUSSE_MS = 4000;  // delai minimum entre deux "Attention"

const i2s_port_t PORT_MICRO = I2S_NUM_0;
const i2s_port_t PORT_AMPLI = I2S_NUM_1;

const char* T_STATUS     = "doll/doll1/status";
const char* T_CMD        = "doll/doll1/cmd";
const char* T_AUDIO_UP   = "doll/doll1/audio/up";
const char* T_AUDIO_DOWN = "doll/doll1/audio/down";
const char* T_EVENT      = "doll/doll1/event";

WiFiClient wifi;
PubSubClient mqtt(wifi);
Servo servoBras;

volatile int volumePct = VOLUME_POURCENT;
unsigned long ledJusqua = 0;
unsigned long servoBaisseMs = 0, servoFinMs = 0, derniereOndeMs = 0;
bool onde = false;
unsigned long inhibeMpuJusqua = 0, dernierMpuMs = 0;

int32_t brut[1024];                // 512 paires (gauche, droite)
int16_t pcm[512];                  // 512 echantillons = 1024 octets
bool microPret = false, ampliPret = false, mpuPresent = false;
bool envoyer = true;               // 'p' coupe / reprend l'envoi MQTT
bool dejaSalue = false;
int compteurRms = 0;

// ---------- Tampon circulaire (ecrit par la boucle, lu par la tache de lecture) ----------
uint8_t* ring = nullptr;
volatile size_t wrPos = 0, rdPos = 0;
volatile bool lecture = false;
volatile bool finReponse = false;
volatile unsigned long dernierChunkMs = 0;   // derniere ecriture dans le tampon
volatile unsigned long dernierSonMs = 0;     // dernier son reellement joue

size_t ringUtilise() {
  return (wrPos + TAILLE_RING - rdPos) % TAILLE_RING;
}

void ringEcrire(const uint8_t* d, size_t n) {
  if (!ring) return;
  size_t libre = TAILLE_RING - 1 - ringUtilise();
  if (n > libre) n = libre;                  // plein : on jette l'exces
  size_t w = wrPos;
  for (size_t i = 0; i < n; i++) {
    ring[w] = d[i];
    w = (w + 1) % TAILLE_RING;
  }
  __sync_synchronize();
  wrPos = w;
}

// ---------- LED (2 LED RGB) ----------
void allumerLed(int i, bool r, bool v, bool b) {
  digitalWrite(LED_R[i], (r != LED_ANODE_COMMUNE[i]) ? HIGH : LOW);
  digitalWrite(LED_V[i], (v != LED_ANODE_COMMUNE[i]) ? HIGH : LOW);
  digitalWrite(LED_B[i], (b != LED_ANODE_COMMUNE[i]) ? HIGH : LOW);
}

void allumer(bool r, bool v, bool b) {       // les deux LED en meme temps
  for (int i = 0; i < NB_LEDS; i++) allumerLed(i, r, v, b);
}

void montrerCouleur(bool r, bool v, bool b, unsigned long dureeMs = 2000) {
  allumer(r, v, b);
  ledJusqua = millis() + dureeMs;            // retour au noir ensuite
}

// Test a la demande (touche 'l') : chaque LED seule, puis les deux ensemble
void testLeds(int pauseMs) {
  for (int i = 0; i < NB_LEDS; i++) {
    Serial.printf("LED %d : rouge, vert, bleu\n", i + 1);
    allumerLed(i, true, false, false); delay(pauseMs);
    allumerLed(i, false, true, false); delay(pauseMs);
    allumerLed(i, false, false, true); delay(pauseMs);
    allumerLed(i, false, false, false);
  }
  Serial.println("Les deux LED : blanc");
  allumer(true, true, true); delay(pauseMs);
  allumer(false, false, false);
}

// Diagnostic du cablage : pilote directement les broches (sans tenir compte de l'anode commune)
void diagnosticLed(int i) {
  int broches[3] = {LED_R[i], LED_V[i], LED_B[i]};
  const char* noms[3] = {"ROUGE", "VERTE", "BLEUE"};
  Serial.printf("--- Diagnostic LED %d ---\n", i + 1);

  for (int k = 0; k < 3; k++) digitalWrite(broches[k], LOW);
  Serial.println("Les 3 broches a LOW : une LED a cathode commune doit etre ETEINTE");
  delay(2500);

  for (int k = 0; k < 3; k++) {
    for (int j = 0; j < 3; j++) digitalWrite(broches[j], (j == k) ? HIGH : LOW);
    Serial.printf("GPIO %d seul a HIGH : la LED doit etre %s\n", broches[k], noms[k]);
    delay(2500);
  }

  for (int k = 0; k < 3; k++) digitalWrite(broches[k], HIGH);
  Serial.println("Les 3 broches a HIGH : la LED doit etre BLANCHE");
  delay(2500);

  allumer(false, false, false);
  Serial.println("--- Fin du diagnostic ---");
}

// ---------- Bras ----------
void leverBras(unsigned long dureeMs) {      // le bras se leve et salue, puis redescend
  if (!servoBras.attached()) servoBras.attach(BROCHE_SERVO, 500, 2400);
  servoBras.write(ANGLE_BRAS_LEVE);
  onde = true;
  derniereOndeMs = millis();
  servoBaisseMs = millis() + dureeMs;
  servoFinMs = 0;
  inhibeMpuJusqua = millis() + dureeMs + 2000;   // le mouvement du bras ne compte pas comme une secousse
}

void gererBras() {
  unsigned long t = millis();
  if (servoBaisseMs) {
    if (t > servoBaisseMs) {
      servoBras.write(ANGLE_BRAS_BAISSE);
      servoBaisseMs = 0;
      servoFinMs = t + 800;
    } else if (t - derniereOndeMs > 350) {   // petit mouvement de salut
      onde = !onde;
      servoBras.write(onde ? ANGLE_BRAS_LEVE : ANGLE_BRAS_LEVE - 40);
      derniereOndeMs = t;
    }
  }
  if (servoFinMs && t > servoFinMs) {        // on detache pour eviter le bruit du servo
    servoBras.detach();
    servoFinMs = 0;
  }
}

// ---------- Sons joues localement ----------
const int16_t* clipDonnees = nullptr;
size_t clipTotal = 0, clipPos = 0;

void jouerSon(const int16_t* d, size_t n) {
  if (!ampliPret || clipDonnees) return;
  clipDonnees = d;
  clipTotal = n;
  clipPos = 0;
}

// Envoie le son enregistre dans le tampon, petit a petit
void alimenterClip() {
  if (!clipDonnees) return;
  int16_t bloc[256];
  while (clipPos < clipTotal) {
    size_t libre = TAILLE_RING - 1 - ringUtilise();
    if (libre < 600) return;                 // tampon presque plein : on continue au prochain tour
    size_t k = min((size_t)256, clipTotal - clipPos);
    memcpy(bloc, clipDonnees + clipPos, k * 2);
    ringEcrire((uint8_t*)bloc, k * 2);
    clipPos += k;
    dernierChunkMs = millis();
  }
  clipDonnees = nullptr;
}

// Note de musique (melodies de secours et bip de test)
void ecrireNote(float frequence, int dureeMs) {
  if (!ampliPret) return;
  const int n = FREQUENCE * dureeMs / 1000;
  const int fondu = 120;
  int16_t bloc[256];
  int i = 0;
  while (i < n) {
    int k = min(256, n - i);
    for (int j = 0; j < k; j++) {
      int idx = i + j;
      float env = 1.0;
      if (idx < fondu) env = idx / (float)fondu;
      else if (idx > n - fondu) env = (n - idx) / (float)fondu;
      bloc[j] = (int16_t)(12000 * env * sin(2.0 * PI * frequence * idx / FREQUENCE));
    }
    ringEcrire((uint8_t*)bloc, k * 2);
    i += k;
  }
  dernierChunkMs = millis();
}

// ---------- Reactions de la poupee ----------
void saluer() {                              // quand la poupee est en ligne
  Serial.println(">>> Bonjour !");
  montrerCouleur(false, true, false, 2500);  // vert, les deux LED
  leverBras(2500);
#ifdef A_SONS
  jouerSon(SON_BONJOUR, SON_BONJOUR_N);
#else
  ecrireNote(660, 120); ecrireNote(880, 120); ecrireNote(1100, 220);
#endif
}

void reagirSecousse() {                      // quand on secoue la poupee
  Serial.println(">>> SECOUSSE : Attention !");
  montrerCouleur(true, false, true, 3000);   // violet, les deux LED
  inhibeMpuJusqua = millis() + PAUSE_SECOUSSE_MS;
#ifdef A_SONS
  jouerSon(SON_ATTENTION, SON_ATTENTION_N);
#else
  ecrireNote(1000, 150); ecrireNote(700, 150); ecrireNote(1000, 150); ecrireNote(700, 150);
#endif
  if (mqtt.connected()) mqtt.publish(T_EVENT, "{\"type\":\"motion\"}");
}

// ---------- MPU6050 (lecture directe des registres) ----------
bool ecrireMpu(byte reg, byte val) {
  Wire.beginTransmission(MPU);
  Wire.write(reg);
  Wire.write(val);
  return Wire.endTransmission() == 0;
}

bool demarrerMpu() {
  Wire.beginTransmission(MPU);
  Wire.write(0x75);                          // WHO_AM_I
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(MPU, 1) != 1) return false;
  byte id = Wire.read();
  Serial.print("MPU6050 : identite 0x");
  Serial.println(id, HEX);
  return ecrireMpu(0x6B, 0x00) && ecrireMpu(0x1C, 0x10) && ecrireMpu(0x1B, 0x08);
}

bool lireAcceleration(float &total) {
  Wire.beginTransmission(MPU);
  Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(MPU, 6) != 6) return false;
  int16_t v[3];
  for (int i = 0; i < 3; i++) {
    int haut = Wire.read();
    int bas = Wire.read();
    v[i] = (int16_t)((haut << 8) | bas);
  }
  float x = v[0] / 4096.0 * G, y = v[1] / 4096.0 * G, z = v[2] / 4096.0 * G;
  total = sqrt(x * x + y * y + z * z);
  return true;
}

void surveillerMouvement() {
  if (!mpuPresent) return;
  unsigned long t = millis();
  if (t - dernierMpuMs < 30) return;
  dernierMpuMs = t;

  float total;
  if (!lireAcceleration(total)) return;

  // On ignore les secousses pendant que la poupee parle ou bouge son bras
  bool occupe = lecture || t < inhibeMpuJusqua || (t - dernierSonMs) < 1000;
  if (occupe) return;

  float ecart = fabs(total - G);
  if (ecart > SEUIL_SECOUSSE) {
    Serial.printf("secousse : %.1f m/s2\n", ecart);
    reagirSecousse();
  }
}

// ---------- Commandes recues du serveur ----------
void traiterCommande(const String &msg) {
  if (msg.indexOf("servo") >= 0) {
    int i = msg.indexOf("angle");
    if (i >= 0) {
      int deux = msg.indexOf(':', i);
      if (deux >= 0) {
        int angle = constrain(msg.substring(deux + 1).toInt(), 0, 180);
        if (!servoBras.attached()) servoBras.attach(BROCHE_SERVO, 500, 2400);
        servoBras.write(angle);
        servoBaisseMs = 0;
        servoFinMs = millis() + 1000;        // detache apres 1 s
        inhibeMpuJusqua = millis() + 2500;
        Serial.printf("servo -> %d\n", angle);
      }
    }
  } else if (msg.indexOf("green") >= 0)  montrerCouleur(false, true, false);   // bonne reponse
  else if (msg.indexOf("red") >= 0)      montrerCouleur(true, false, false);   // mauvaise reponse
  else if (msg.indexOf("blue") >= 0)     montrerCouleur(false, false, true);
  else if (msg.indexOf("yellow") >= 0)   montrerCouleur(true, true, false);
  else if (msg.indexOf("white") >= 0)    montrerCouleur(true, true, true);
}

void onMessage(char* topic, byte* payload, unsigned int len) {
  if (strcmp(topic, T_AUDIO_DOWN) == 0) {    // son a jouer
    ringEcrire(payload, len);
    dernierChunkMs = millis();
    return;
  }
  String msg;
  for (unsigned int i = 0; i < len; i++) msg += (char)payload[i];
  Serial.println(String("cmd: ") + msg);
  traiterCommande(msg);
}

// ---------- Wi-Fi et MQTT ----------
void scannerWifi() {
  int n = WiFi.scanNetworks();
  Serial.printf("%d reseaux vus par l'ESP32 :\n", n);
  for (int i = 0; i < n; i++) {
    Serial.printf("  \"%s\"  signal %d dBm  canal %d\n",
                  WiFi.SSID(i).c_str(), WiFi.RSSI(i), WiFi.channel(i));
  }
}

const char* texteStatutWifi(int s) {
  switch (s) {
    case 1: return "reseau introuvable (nom errone, 5 GHz ou partage coupe)";
    case 4: return "connexion refusee (mot de passe ou securite)";
    case 5: return "connexion perdue";
    case 6: return "deconnecte";
    default: return "autre";
  }
}

void connecterWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  while (WiFi.status() != WL_CONNECTED) {
    Serial.printf("Wi-Fi : connexion a \"%s\" ", WIFI_SSID);
    WiFi.disconnect(true);
    delay(200);
    WiFi.begin(WIFI_SSID, WIFI_PASS);
    unsigned long debut = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - debut < 15000) {
      delay(500);
      Serial.print(".");
    }
    Serial.println();
    if (WiFi.status() != WL_CONNECTED) {
      Serial.printf("Echec : %s (code %d)\n", texteStatutWifi(WiFi.status()), (int)WiFi.status());
      scannerWifi();
    }
  }
  Serial.print("Wi-Fi OK, IP : ");
  Serial.println(WiFi.localIP());
}

void connecterMqtt() {
  while (!mqtt.connected()) {
    connecterWifi();
    Serial.printf("MQTT vers %s ... ", MQTT_HOST);
    if (mqtt.connect("doll1-esp32", MQTT_USER, MQTT_PASS, T_STATUS, 1, true, "offline")) {
      mqtt.publish(T_STATUS, "online", true);
      mqtt.subscribe(T_CMD);
      mqtt.subscribe(T_AUDIO_DOWN);
      Serial.println("MQTT ok");
      if (!dejaSalue) {                      // bonjour une fois, des qu'elle est en ligne
        dejaSalue = true;
        saluer();
      }
    } else {
      Serial.printf("echec (%d)\n", mqtt.state());   // -2 reseau/pare-feu, 5 mot de passe
      delay(2000);
    }
  }
}

// ---------- Haut-parleur ----------
bool demarrerAmpli() {
  i2s_config_t c = {};
  c.mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_TX);
  c.sample_rate = FREQUENCE;
  c.bits_per_sample = I2S_BITS_PER_SAMPLE_16BIT;
  c.channel_format = I2S_CHANNEL_FMT_RIGHT_LEFT;
  c.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  c.intr_alloc_flags = ESP_INTR_FLAG_LEVEL1;
  c.dma_buf_count = 8;
  c.dma_buf_len = 256;
  c.tx_desc_auto_clear = true;

  i2s_pin_config_t p = {};
  p.mck_io_num = I2S_PIN_NO_CHANGE;
  p.bck_io_num = AMPLI_BCLK;
  p.ws_io_num = AMPLI_LRC;
  p.data_out_num = AMPLI_DIN;
  p.data_in_num = I2S_PIN_NO_CHANGE;

  return i2s_driver_install(PORT_AMPLI, &c, 0, NULL) == ESP_OK
      && i2s_set_pin(PORT_AMPLI, &p) == ESP_OK;
}

// Volume avec limiteur doux : au-dela de 24000, le signal est comprime au lieu d'etre coupe net
int16_t appliquerVolume(int16_t s) {
  int32_t v = (int32_t)s * volumePct / 100;
  if (v > 24000) v = 24000 + (v - 24000) / 4;
  else if (v < -24000) v = -24000 + (v + 24000) / 4;
  if (v > 32767) v = 32767;
  if (v < -32768) v = -32768;
  return (int16_t)v;
}

// Tache de lecture : vide le tampon vers l'ampli (mono -> stereo)
void tacheLecture(void*) {
  int16_t trame[256 * 2];
  for (;;) {
    size_t dispo = ringUtilise();
    if (!lecture) {
      bool pret = dispo >= SEUIL_DEMARRAGE ||
                  (dispo > 0 && millis() - dernierChunkMs > 200);   // son tres court
      if (pret) lecture = true;
      else { vTaskDelay(pdMS_TO_TICKS(5)); continue; }
    }

    size_t r = rdPos;
    int n = 0;
    while (n < 256 && dispo >= 2) {
      int16_t s = (int16_t)((uint16_t)ring[r] | ((uint16_t)ring[(r + 1) % TAILLE_RING] << 8));
      r = (r + 2) % TAILLE_RING;
      dispo -= 2;
      int16_t v = appliquerVolume(s);
      trame[2 * n] = v;
      trame[2 * n + 1] = v;
      n++;
    }
    rdPos = r;

    if (n > 0) {
      dernierSonMs = millis();
    } else {
      if (millis() - dernierChunkMs > FIN_REPONSE_MS) {   // plus rien : fin du son
        lecture = false;
        finReponse = true;
        continue;
      }
      n = 128;                               // sinon : un peu de silence
      memset(trame, 0, n * 4);
    }
    size_t ecrits;
    i2s_write(PORT_AMPLI, trame, n * 4, &ecrits, portMAX_DELAY);
  }
}

// ---------- Micro ----------
bool demarrerMicro() {
  i2s_config_t c = {};
  c.mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_RX);
  c.sample_rate = FREQUENCE;
  c.bits_per_sample = I2S_BITS_PER_SAMPLE_32BIT;
  c.channel_format = I2S_CHANNEL_FMT_RIGHT_LEFT;
  c.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  c.intr_alloc_flags = ESP_INTR_FLAG_LEVEL1;
  c.dma_buf_count = 16;
  c.dma_buf_len = 128;

  i2s_pin_config_t p = {};
  p.mck_io_num = I2S_PIN_NO_CHANGE;
  p.bck_io_num = MICRO_SCK;
  p.ws_io_num = MICRO_WS;
  p.data_out_num = I2S_PIN_NO_CHANGE;
  p.data_in_num = MICRO_SD;

  return i2s_driver_install(PORT_MICRO, &c, 0, NULL) == ESP_OK
      && i2s_set_pin(PORT_MICRO, &p) == ESP_OK;
}

// La poupee parle (ou vient de parler) : on ne l'ecoute pas
bool micMuet() {
  unsigned long a = dernierSonMs;
  unsigned long b = dernierChunkMs;
  unsigned long dernier = (a > b) ? a : b;
  return lecture || (millis() - dernier < GARDE_MICRO_MS);
}

void envoyerMicro() {
  size_t lus = 0;

  if (micMuet()) {                           // on vide le micro sans attendre
    i2s_read(PORT_MICRO, brut, sizeof(brut), &lus, 0);
    delay(2);
    return;
  }

  i2s_read(PORT_MICRO, brut, sizeof(brut), &lus, pdMS_TO_TICKS(100));
  if (lus < sizeof(brut)) return;

  long long sg = 0;
  for (int i = 0; i < 512; i++) sg += (brut[2 * i] >> DECALAGE);
  long mg = sg / 512;                        // retire la composante continue

  double carres = 0;
  for (int i = 0; i < 512; i++) {
    long g = (brut[2 * i] >> DECALAGE) - mg;
    pcm[i] = (int16_t)constrain(g, -32768, 32767);
    carres += (double)g * g;
  }

  if (envoyer) mqtt.publish(T_AUDIO_UP, (const uint8_t*)pcm, sizeof(pcm));

  if (++compteurRms >= 30) {                 // environ toutes les secondes
    compteurRms = 0;
    Serial.printf("RMS : %.0f\n", sqrt(carres / 512));
  }
}

// ---------- setup / loop ----------
void setup() {
  Serial.begin(9600);
  delay(300);
  Serial.println("=== Smart Doll : version finale (2 LED) ===");
  Serial.println("Commandes : h = bonjour, s = secousse, + / - = volume, l = test des LED,");
  Serial.println("            x = diagnostic LED 2, y = diagnostic LED 1, b = bip, g/r = vert/rouge,");
  Serial.println("            p = couper l'envoi du micro, d/a = detacher/rattacher le servo");
#ifdef A_SONS
  Serial.println("Sons enregistres : OUI (sons.h trouve)");
#else
  Serial.println("Sons enregistres : NON (melodies de secours)");
#endif
  Serial.printf("Volume : %d %%\n", (int)volumePct);

  for (int i = 0; i < NB_LEDS; i++) {        // LED eteintes, aucun jeu de lumiere au demarrage
    pinMode(LED_R[i], OUTPUT);
    pinMode(LED_V[i], OUTPUT);
    pinMode(LED_B[i], OUTPUT);
  }
  allumer(false, false, false);

  ring = (uint8_t*)malloc(TAILLE_RING);
  if (!ring) Serial.println("ERREUR : pas assez de memoire pour le tampon audio");

  connecterWifi();

  ampliPret = ring && demarrerAmpli();
  Serial.println(ampliPret ? "Haut-parleur OK" : "Haut-parleur ECHEC");
  microPret = demarrerMicro();
  Serial.println(microPret ? "Micro OK" : "Micro ECHEC");

  Wire.begin(BROCHE_SDA, BROCHE_SCL);
  Wire.setTimeOut(1000);
  mpuPresent = demarrerMpu();
  Serial.println(mpuPresent ? "MPU6050 OK" : "MPU6050 ECHEC : verifier VCC, GND, SDA 21, SCL 22");
  inhibeMpuJusqua = millis() + 3000;         // on laisse le capteur se stabiliser

  if (ampliPret) xTaskCreatePinnedToCore(tacheLecture, "lecture", 4096, NULL, 3, NULL, 1);

  mqtt.setServer(MQTT_HOST, 1883);
  mqtt.setBufferSize(2048);
  mqtt.setKeepAlive(30);
  mqtt.setCallback(onMessage);
}

void loop() {
  if (!mqtt.connected()) connecterMqtt();
  mqtt.loop();

  alimenterClip();
  gererBras();
  surveillerMouvement();

  if (microPret && mqtt.connected()) envoyerMicro();

  if (finReponse) {                          // le son est termine
    finReponse = false;
    mqtt.publish(T_EVENT, "{\"type\":\"playback_done\"}");
  }

  if (ledJusqua && millis() > ledJusqua) {
    allumer(false, false, false);
    ledJusqua = 0;
  }

  if (Serial.available()) {
    char c = Serial.read();
    if (c == 'h') saluer();
    if (c == 's') reagirSecousse();
    if (c == 'l') testLeds(400);
    if (c == 'x') diagnosticLed(1);          // LED 2
    if (c == 'y') diagnosticLed(0);          // LED 1
    if (c == 'b') ecrireNote(800, 400);
    if (c == 'g') montrerCouleur(false, true, false);
    if (c == 'r') montrerCouleur(true, false, false);
    if (c == 'p') envoyer = !envoyer;
    if (c == '+') { volumePct = min(400, (int)volumePct + 10); Serial.printf("Volume : %d %%\n", (int)volumePct); }
    if (c == '-') { volumePct = max(10, (int)volumePct - 10);  Serial.printf("Volume : %d %%\n", (int)volumePct); }
    if (c == 'd') { servoBras.detach(); servoBaisseMs = 0; servoFinMs = 0; Serial.println("servo detache"); }
    if (c == 'a') {
      servoBras.attach(BROCHE_SERVO, 500, 2400);
      servoBras.write(ANGLE_BRAS_BAISSE);
      servoBaisseMs = 0;
      servoFinMs = 0;
      Serial.println("servo attache");
    }
  }
}
