// Test 03c : diagnostic du capteur MPU6050 sur le bus I2C
// Chaque étape est annoncée AVANT d'être exécutée : la dernière ligne
// affichée indique donc où le programme s'arrête, s'il s'arrête.

#include <Wire.h>

const int BROCHE_SDA = 21;
const int BROCHE_SCL = 22;

void setup() {
  Serial.begin(9600);
  delay(1500);
  Serial.println("=== Test 03c : diagnostic I2C ===");
  Serial.println("Étape 1 : la carte démarre et affiche ce message.");

  Serial.println("Étape 2 : démarrage du bus I2C...");
  Wire.begin(BROCHE_SDA, BROCHE_SCL);
  Wire.setTimeOut(1000);   // évite de rester bloqué si le bus ne répond pas
  Serial.println("Étape 2 terminée : bus I2C démarré.");

  Serial.print("Niveau de la broche SDA (21) au repos : ");
  Serial.println(digitalRead(BROCHE_SDA));
  Serial.print("Niveau de la broche SCL (22) au repos : ");
  Serial.println(digitalRead(BROCHE_SCL));
  Serial.println("(Les deux doivent valoir 1 si le capteur est branché et alimenté.)");
}

void loop() {
  Serial.println();
  Serial.println("Étape 3 : recherche des appareils I2C...");
  int trouves = 0;

  for (int adresse = 1; adresse < 127; adresse++) {
    Wire.beginTransmission(adresse);
    if (Wire.endTransmission() == 0) {
      trouves++;
      Serial.print("Appareil trouvé à l'adresse 0x");
      if (adresse < 16) Serial.print("0");
      Serial.println(adresse, HEX);

      if (adresse == 0x68 || adresse == 0x69) {
        Wire.beginTransmission(adresse);
        Wire.write(0x75);                 // registre WHO_AM_I (identité de la puce)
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
          }
        }
      }
    }
  }

  if (trouves == 0) {
    Serial.println("Aucun appareil I2C trouvé.");
  }
  Serial.print("Secondes depuis le démarrage : ");
  Serial.println(millis() / 1000);
  delay(2000);
}