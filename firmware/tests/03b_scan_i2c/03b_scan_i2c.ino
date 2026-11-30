// Test 03b : scanner I2C et identité de la puce
// Cherche les appareils sur SDA (GPIO 21) et SCL (GPIO 22),
// puis lit l'identité du MPU6050 (registre WHO_AM_I, adresse 0x75).
// Le résultat est répété toutes les 2 secondes.

#include <Wire.h>

const int BROCHE_SDA = 21;
const int BROCHE_SCL = 22;

void setup() {
  Serial.begin(9600);
  delay(1000);
  Wire.begin(BROCHE_SDA, BROCHE_SCL);
}

void loop() {
  Serial.println("=== Test 03b : scanner I2C ===");
  int trouves = 0;

  for (int adresse = 1; adresse < 127; adresse++) {
    Wire.beginTransmission(adresse);
    if (Wire.endTransmission() == 0) {
      trouves++;
      Serial.print("Appareil trouvé à l'adresse 0x");
      if (adresse < 16) Serial.print("0");
      Serial.println(adresse, HEX);

      // Si c'est une adresse de MPU6050, on lit son identité
      if (adresse == 0x68 || adresse == 0x69) {
        Wire.beginTransmission(adresse);
        Wire.write(0x75);                 // registre WHO_AM_I
        Wire.endTransmission(false);
        Wire.requestFrom(adresse, 1);
        if (Wire.available()) {
          byte identite = Wire.read();
          Serial.print("  Identité de la puce : 0x");
          Serial.println(identite, HEX);
          if (identite == 0x68) {
            Serial.println("  -> MPU6050 d'origine : la bibliothèque Adafruit doit fonctionner.");
          } else {
            Serial.println("  -> Puce différente (clone) : la bibliothèque Adafruit la refuse.");
            Serial.println("     On utilisera un code sans cette bibliothèque.");
          }
        }
      }
    }
  }

  if (trouves == 0) {
    Serial.println("Aucun appareil I2C trouvé : problème de câblage, de soudure ou de fil.");
  }
  Serial.println();
  delay(2000);
}