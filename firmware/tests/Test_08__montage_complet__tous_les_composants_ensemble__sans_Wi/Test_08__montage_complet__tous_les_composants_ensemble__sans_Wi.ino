// Test 08 : montage complet (tous les composants ensemble, sans Wi-Fi)
// Au demarrage : auto-test de chaque composant.
// Ensuite : secouer la poupee ou parler pres du micro.
// Commandes du moniteur serie (9600 bauds) :
//   b = bonne reponse, m = mauvaise reponse, t = refaire l'auto-test

#include <Wire.h>
#include <ESP32Servo.h>
#include <driver/i2s.h>
#include <esp_system.h>

// ---------- Broches (identiques aux tests 01 a 05) ----------
const int BROCHE_ROUGE = 16, BROCHE_VERTE = 17, BROCHE_BLEUE = 18;
const int BROCHE_SERVO = 13;
const int BROCHE_SDA = 21, BROCHE_SCL = 22;
const int AMPLI_BCLK = 26, AMPLI_LRC = 27, AMPLI_DIN = 23;
const int MICRO_SCK = 32, MICRO_WS = 25, MICRO_SD = 33;

// ---------- Reglages ----------
const bool ANODE_COMMUNE = false;
const int ANGLE_BRAS_BAISSE = 0, ANGLE_BRAS_LEVE = 120;
const int VOLUME = 15000;            // limite pour un haut-parleur de 0,5 W
const int FREQUENCE = 16000;
const int MPU = 0x68;
const float G = 9.81;
const float SEUIL_SECOUSSE = 6.0;    // m/s2
const float SEUIL_ROTATION = 2.5;    // rad/s
const long SEUIL_VOIX_MINIMUM = 300; // ajuste ensuite selon le bruit ambiant

const i2s_port_t PORT_MICRO = I2S_NUM_0;
const i2s_port_t PORT_AMPLI = I2S_NUM_1;

Servo servoBras;
int32_t tampon[256];                 // 128 paires (gauche, droite)
bool mpuPresent = false, microPret = false, ampliPret = false;
long seuilVoix = SEUIL_VOIX_MINIMUM;

// ---------- LED ----------
void allumer(bool r, bool v, bool b) {
  digitalWrite(BROCHE_ROUGE, (r != ANODE_COMMUNE) ? HIGH : LOW);
  digitalWrite(BROCHE_VERTE, (v != ANODE_COMMUNE) ? HIGH : LOW);
  digitalWrite(BROCHE_BLEUE, (b != ANODE_COMMUNE) ? HIGH : LOW);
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

void jouerNote(float frequence, int dureeMs) {
  int n = FREQUENCE * dureeMs / 1000;
  int fondu = FREQUENCE / 200;
  size_t ecrits;
  for (int i = 0; i < n; i++) {
    float env = 1.0;
    if (i < fondu) env = i / (float)fondu;
    else if (i > n - fondu) env = (n - i) / (float)fondu;
    int16_t v = (int16_t)(VOLUME * env * sin(2.0 * PI * frequence * i / FREQUENCE));
    int16_t trame[2] = { v, v };
    i2s_write(PORT_AMPLI, trame, sizeof(trame), &ecrits, portMAX_DELAY);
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
  c.dma_buf_count = 8;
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

// Niveau sonore moyen d'un bloc (canal gauche). Renvoie -1 si rien n'est lu.
long lireBloc() {
  size_t lus = 0;
  i2s_read(PORT_MICRO, tampon, sizeof(tampon), &lus, pdMS_TO_TICKS(100));
  int paires = lus / (2 * sizeof(int32_t));
  if (paires == 0) return -1;
  long long somme = 0;
  for (int i = 0; i < paires; i++) somme += (tampon[2 * i] >> 14);
  long moyenne = somme / paires;
  long long ecart = 0;
  for (int i = 0; i < paires; i++) ecart += labs((tampon[2 * i] >> 14) - moyenne);
  return ecart / paires;
}

long niveauSonore() {
  long somme = 0;
  int nombre = 0;
  for (int i = 0; i < 6; i++) {      // environ 50 ms
    long v = lireBloc();
    if (v >= 0) { somme += v; nombre++; }
  }
  return nombre ? somme / nombre : -1;
}

// Jette le son enregistre pendant que la poupee jouait ou bougeait
void viderMicro() {
  for (int i = 0; i < 50; i++) lireBloc();   // environ 400 ms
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
  Wire.write(0x75);                  // WHO_AM_I
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(MPU, 1) != 1) return false;
  byte id = Wire.read();
  Serial.print("  Identite de la puce : 0x");
  Serial.println(id, HEX);
  return ecrireMpu(0x6B, 0x00) && ecrireMpu(0x1C, 0x10) && ecrireMpu(0x1B, 0x08);
}

bool lireMpu(float &total, float &rot) {
  Wire.beginTransmission(MPU);
  Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(MPU, 14) != 14) return false;
  int16_t v[7];
  for (int i = 0; i < 7; i++) {
    int haut = Wire.read();
    int bas = Wire.read();
    v[i] = (int16_t)((haut << 8) | bas);
  }
  float x = v[0] / 4096.0 * G, y = v[1] / 4096.0 * G, z = v[2] / 4096.0 * G;
  total = sqrt(x * x + y * y + z * z);
  rot = sqrt(sq(v[4] / 65.5) + sq(v[5] / 65.5) + sq(v[6] / 65.5)) * 0.01745;
  return true;
}

// ---------- Reactions de la poupee ----------
void bras(int angle) {
  servoBras.write(angle);
  delay(500);
}

void reagir(const char *nom, bool r, bool v, bool b, float f1, float f2, bool leverLeBras) {
  Serial.print(">>> ");
  Serial.println(nom);
  allumer(r, v, b);
  if (leverLeBras) bras(ANGLE_BRAS_LEVE);
  if (ampliPret) { jouerNote(f1, 200); jouerNote(f2, 350); }
  delay(500);
  if (leverLeBras) bras(ANGLE_BRAS_BAISSE);
  allumer(false, false, false);
  if (microPret) viderMicro();
}

void bonneReponse()    { reagir("Bonne reponse", false, true, false, 1000, 1600, true); }
void mauvaiseReponse() { reagir("Mauvaise reponse", true, false, false, 1100, 800, false); }

// ---------- Auto-test ----------
void autoTest() {
  Serial.println("--- Auto-test ---");

  Serial.println("1. LED : rouge, vert, bleu");
  allumer(true, false, false); delay(600);
  allumer(false, true, false); delay(600);
  allumer(false, false, true); delay(600);
  allumer(false, false, false);

  Serial.println("2. Servo : le bras se leve puis se baisse");
  bras(ANGLE_BRAS_LEVE);
  bras(ANGLE_BRAS_BAISSE);

  Serial.println("3. MPU6050");
  mpuPresent = demarrerMpu();
  Serial.println(mpuPresent ? "  OK" : "  ECHEC : verifier VCC, GND, SDA 21, SCL 22");

  Serial.println("4. Haut-parleur : deux notes");
  if (ampliPret) { jouerNote(1000, 250); jouerNote(1400, 250); }
  Serial.println("  A verifier a l'oreille");
  delay(500);

  Serial.println("5. Micro : restez silencieux 2 secondes");
  viderMicro();
  long somme = 0;
  int nombre = 0;
  for (int i = 0; i < 30; i++) {
    long n = niveauSonore();
    if (n >= 0) { somme += n; nombre++; }
  }
  long ambiant = nombre ? somme / nombre : 0;
  if (!microPret || ambiant == 0) {
    Serial.println("  ECHEC : aucun signal, verifier VDD, GND, L/R, SCK 32, WS 25, SD 33");
  } else {
    seuilVoix = max(ambiant * 4, SEUIL_VOIX_MINIMUM);
    Serial.printf("  OK : bruit ambiant %ld, seuil de voix %ld\n", ambiant, seuilVoix);
  }
  Serial.println("--- Fin de l'auto-test ---");
}

void setup() {
  Serial.begin(9600);
  delay(1000);
  Serial.println("=== Test 08 : montage complet ===");
  if (esp_reset_reason() == ESP_RST_BROWNOUT)
    Serial.println("ATTENTION : redemarrage par chute de tension (alimentation insuffisante)");

  pinMode(BROCHE_ROUGE, OUTPUT);
  pinMode(BROCHE_VERTE, OUTPUT);
  pinMode(BROCHE_BLEUE, OUTPUT);
  allumer(false, false, false);

  servoBras.setPeriodHertz(50);
  servoBras.attach(BROCHE_SERVO, 500, 2400);

  Wire.begin(BROCHE_SDA, BROCHE_SCL);
  Wire.setTimeOut(1000);

  ampliPret = demarrerAmpli();
  microPret = demarrerMicro();

  autoTest();
  viderMicro();
}

void loop() {
  if (Serial.available()) {
    char c = Serial.read();
    if (c == 'b') bonneReponse();
    else if (c == 'm') mauvaiseReponse();
    else if (c == 't') { autoTest(); viderMicro(); }
  }

  float total, rot;
  if (mpuPresent && lireMpu(total, rot)) {
    if (fabs(total - G) > SEUIL_SECOUSSE) {
      reagir("SECOUSSE detectee", true, false, true, 1400, 1000, true);
      return;
    }
    if (rot > SEUIL_ROTATION) {
      reagir("MOUVEMENT detecte", true, true, false, 900, 1200, false);
      return;
    }
  }

  if (microPret) {
    long n = niveauSonore();
    if (n > seuilVoix) {
      Serial.printf(">>> VOIX detectee (niveau %ld)\n", n);
      allumer(false, false, true);   // bleu : la poupee ecoute
      delay(800);
      allumer(false, false, false);
      viderMicro();
    }
  }
}
