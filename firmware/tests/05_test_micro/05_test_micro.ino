#include <driver/i2s.h>

// Broches du micro I2S (INMP441)
const int BROCHE_SCK = 32;   // SCK / BCLK
const int BROCHE_WS  = 25;   // WS / LRCL
const int BROCHE_SD  = 33;   // SD / DOUT du micro
// L/R du micro relie a GND -> le micro parle sur le canal GAUCHE

// Port I2S numero 0 (le port 1 est utilise par le haut-parleur)
const i2s_port_t PORT_MICRO = I2S_NUM_0;

const int FREQUENCE_ECHANTILLONNAGE = 16000;
const int TAILLE_TAMPON = 256;   // 128 paires (gauche, droite)

int32_t tampon[TAILLE_TAMPON];

void demarrerMicro() {
  i2s_config_t configuration = {};
  configuration.mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_RX);
  configuration.sample_rate = FREQUENCE_ECHANTILLONNAGE;
  configuration.bits_per_sample = I2S_BITS_PER_SAMPLE_32BIT;
  configuration.channel_format = I2S_CHANNEL_FMT_RIGHT_LEFT;  // on lit les 2 canaux
  configuration.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  configuration.intr_alloc_flags = ESP_INTR_FLAG_LEVEL1;
  configuration.dma_buf_count = 8;
  configuration.dma_buf_len = 128;
  configuration.use_apll = false;

  i2s_pin_config_t broches = {};
  broches.mck_io_num = I2S_PIN_NO_CHANGE;
  broches.bck_io_num = BROCHE_SCK;
  broches.ws_io_num = BROCHE_WS;
  broches.data_out_num = I2S_PIN_NO_CHANGE;
  broches.data_in_num = BROCHE_SD;

  i2s_driver_install(PORT_MICRO, &configuration, 0, NULL);
  i2s_set_pin(PORT_MICRO, &broches);
}

void setup() {
  Serial.begin(9600);
  delay(1000);
  Serial.println("=== Test 05 : micro ===");
  Serial.println("Parlez, tapez des mains ou soufflez pres du micro.");
  demarrerMicro();
}

void loop() {
  // Mesure du niveau sonore sur environ 50 ms (3 blocs)
  long somme = 0;
  long nombre = 0;
  long maximum = 0;

  for (int bloc = 0; bloc < 3; bloc++) {
    size_t octetsLus = 0;
    i2s_read(PORT_MICRO, tampon, sizeof(tampon), &octetsLus, portMAX_DELAY);
    int paires = octetsLus / (2 * sizeof(int32_t));

    // Echantillons du canal GAUCHE = indices pairs (0, 2, 4, ...)
    long moyenneBloc = 0;
    for (int i = 0; i < paires; i++) {
      moyenneBloc += (tampon[2 * i] >> 14);
    }
    if (paires > 0) moyenneBloc /= paires;   // composante continue a retirer

    for (int i = 0; i < paires; i++) {
      long v = labs((tampon[2 * i] >> 14) - moyenneBloc);
      somme += v;
      nombre++;
      if (v > maximum) maximum = v;
    }
  }

  long niveau = (nombre > 0) ? somme / nombre : 0;

  // Barre de niveau : chaque # = 50 unites, 40 # maximum
  int longueur = niveau / 50;
  if (longueur > 40) longueur = 40;

  Serial.print("Niveau ");
  Serial.print(niveau);
  Serial.print("\tPic ");
  Serial.print(maximum);
  Serial.print("\t|");
  for (int i = 0; i < longueur; i++) Serial.print('#');
  Serial.println();
  delay(50);
}
