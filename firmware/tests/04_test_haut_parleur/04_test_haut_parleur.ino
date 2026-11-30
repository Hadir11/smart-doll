#include <driver/i2s.h>

const int BROCHE_BCLK = 26;
const int BROCHE_LRC  = 27;
const int BROCHE_DIN  = 23;

const i2s_port_t PORT_I2S = I2S_NUM_1;
const int FREQUENCE_ECHANTILLONNAGE = 16000;

// Volume maximum (0 a 32767). Baisser a 20000 si ca grésille.
const int VOLUME = 30000;

// Onde carree = plus de volume sur un petit haut-parleur
// Mettre false pour un son plus doux (sinusoide)
const bool ONDE_CARREE = false;

float gamme[] = { 800, 1000, 1200, 1400, 1600 };

void demarrerAmplificateur() {
  i2s_config_t configuration = {};
  configuration.mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_TX);
  configuration.sample_rate = FREQUENCE_ECHANTILLONNAGE;
  configuration.bits_per_sample = I2S_BITS_PER_SAMPLE_16BIT;
  configuration.channel_format = I2S_CHANNEL_FMT_RIGHT_LEFT;
  configuration.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  configuration.intr_alloc_flags = ESP_INTR_FLAG_LEVEL1;
  configuration.dma_buf_count = 8;
  configuration.dma_buf_len = 256;
  configuration.use_apll = false;
  configuration.tx_desc_auto_clear = true;

  i2s_pin_config_t broches = {};
  broches.mck_io_num = I2S_PIN_NO_CHANGE;
  broches.bck_io_num = BROCHE_BCLK;
  broches.ws_io_num = BROCHE_LRC;
  broches.data_out_num = BROCHE_DIN;
  broches.data_in_num = I2S_PIN_NO_CHANGE;

  i2s_driver_install(PORT_I2S, &configuration, 0, NULL);
  i2s_set_pin(PORT_I2S, &broches);
}

// frequence en Hz (0 = silence), duree en millisecondes
void jouerNote(float frequence, int dureeMs) {
  int nombreEchantillons = FREQUENCE_ECHANTILLONNAGE * dureeMs / 1000;
  int fondu = FREQUENCE_ECHANTILLONNAGE / 200;
  size_t octetsEcrits;

  for (int i = 0; i < nombreEchantillons; i++) {
    float enveloppe = 1.0;
    if (i < fondu) enveloppe = i / (float)fondu;
    else if (i > nombreEchantillons - fondu) enveloppe = (nombreEchantillons - i) / (float)fondu;

    int16_t valeur = 0;
    if (frequence > 0) {
      float s = sin(2.0 * PI * frequence * i / FREQUENCE_ECHANTILLONNAGE);
      if (ONDE_CARREE) s = (s >= 0) ? 1.0 : -1.0;
      valeur = (int16_t)(VOLUME * enveloppe * s);
    }

    int16_t trame[2] = { valeur, valeur };
    i2s_write(PORT_I2S, trame, sizeof(trame), &octetsEcrits, portMAX_DELAY);
  }
}

// Bonne reponse : trois notes aigues qui montent
void sonBonneReponse() {
  jouerNote(1000, 150);
  jouerNote(1250, 150);
  jouerNote(1600, 300);
}

// Mauvaise reponse : deux notes qui descendent (pas trop graves)
void sonMauvaiseReponse() {
  jouerNote(1100, 250);
  jouerNote(800, 450);
}

void setup() {
  Serial.begin(9600);
  delay(1000);
  Serial.println("=== Test 04 : haut-parleur (volume max) ===");
  demarrerAmplificateur();
}

void loop() {
  Serial.println("Phase 1 : gamme");
  for (int i = 0; i < 5; i++) {
    jouerNote(gamme[i], 300);
  }
  jouerNote(0, 800);

  Serial.println("Phase 2 : bonne reponse");
  sonBonneReponse();
  jouerNote(0, 800);

  Serial.println("Phase 3 : mauvaise reponse");
  sonMauvaiseReponse();
  jouerNote(0, 2000);
}
