// Test 05b : diagnostic du micro INMP441
// Lit le canal gauche ET le canal droit, affiche les valeurs brutes
// et indique sur quel canal le micro répond.

#include <driver/i2s.h>

const int BROCHE_SCK = 32;
const int BROCHE_WS  = 25;
const int BROCHE_SD  = 33;

const i2s_port_t PORT_I2S = I2S_NUM_0;
const int FREQUENCE_ECHANTILLONNAGE = 16000;
const int TRAMES = 256;               // une trame = 1 mesure gauche + 1 mesure droite

int32_t bloc[TRAMES * 2];

void demarrerMicro() {
  i2s_config_t configuration = {};
  configuration.mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_RX);
  configuration.sample_rate = FREQUENCE_ECHANTILLONNAGE;
  configuration.bits_per_sample = I2S_BITS_PER_SAMPLE_32BIT;
  configuration.channel_format = I2S_CHANNEL_FMT_RIGHT_LEFT;   // on lit les deux canaux
  configuration.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  configuration.intr_alloc_flags = ESP_INTR_FLAG_LEVEL1;
  configuration.dma_buf_count = 8;
  configuration.dma_buf_len = 256;
  configuration.use_apll = false;

  i2s_pin_config_t broches = {};
  broches.mck_io_num = I2S_PIN_NO_CHANGE;
  broches.bck_io_num = BROCHE_SCK;
  broches.ws_io_num = BROCHE_WS;
  broches.data_out_num = I2S_PIN_NO_CHANGE;
  broches.data_in_num = BROCHE_SD;

  i2s_driver_install(PORT_I2S, &configuration, 0, NULL);
  i2s_set_pin(PORT_I2S, &broches);
}

unsigned long dernierAffichage = 0;

void setup() {
  Serial.begin(9600);
  delay(1500);
  Serial.println("=== Test 05b : diagnostic du micro ===");
  Serial.println("Parle ou tape dans tes mains près du micro pendant le test.");
  demarrerMicro();
}

void loop() {
  size_t octetsLus = 0;
  i2s_read(PORT_I2S, bloc, sizeof(bloc), &octetsLus, portMAX_DELAY);
  int trames = octetsLus / (2 * sizeof(int32_t));
  if (trames == 0) return;

  // On affiche une analyse toutes les 700 ms
  if (millis() - dernierAffichage < 700) return;
  dernierAffichage = millis();

  // Valeurs ramenées sur 24 bits (le micro fournit 24 bits dans 32)
  long minG = 2147483647, maxG = -2147483647 - 1;
  long minD = 2147483647, maxD = -2147483647 - 1;
  long long sommeG = 0, sommeD = 0;

  for (int i = 0; i < trames; i++) {
    long g = bloc[2 * i] >> 8;
    long d = bloc[2 * i + 1] >> 8;
    if (g < minG) minG = g;
    if (g > maxG) maxG = g;
    if (d < minD) minD = d;
    if (d > maxD) maxD = d;
    sommeG += g;
    sommeD += d;
  }

  long moyenneG = sommeG / trames;
  long moyenneD = sommeD / trames;
  long long ecartG = 0, ecartD = 0;
  for (int i = 0; i < trames; i++) {
    ecartG += labs((bloc[2 * i] >> 8) - moyenneG);
    ecartD += labs((bloc[2 * i + 1] >> 8) - moyenneD);
  }
  long niveauG = ecartG / trames;
  long niveauD = ecartD / trames;

  Serial.println();
  Serial.print("Canal GAUCHE : min = "); Serial.print(minG);
  Serial.print("  max = ");              Serial.print(maxG);
  Serial.print("  niveau = ");           Serial.println(niveauG);
  Serial.print("Canal DROIT  : min = "); Serial.print(minD);
  Serial.print("  max = ");              Serial.print(maxD);
  Serial.print("  niveau = ");           Serial.println(niveauD);

  // Un canal est considéré actif si ses valeurs varient réellement
  bool gaucheActif = (maxG - minG) > 20;
  bool droitActif  = (maxD - minD) > 20;

  if (!gaucheActif && !droitActif) {
    Serial.println("=> AUCUN signal sur les deux canaux : le micro n'envoie rien.");
    Serial.println("   Vérifie VDD (3V3), GND, SD (GPIO 33), SCK, WS et la soudure des broches.");
  } else if (gaucheActif && !droitActif) {
    Serial.println("=> Le micro répond sur le canal GAUCHE : câblage correct (L/R sur GND).");
  } else if (!gaucheActif && droitActif) {
    Serial.println("=> Le micro répond sur le canal DROIT : la broche L/R n'est PAS sur GND.");
    Serial.println("   Relie L/R à GND (elle est sur 3V3 ou ne touche rien).");
  } else {
    Serial.println("=> Signal sur les deux canaux : vérifie que L/R est bien reliée à GND.");
  }
}