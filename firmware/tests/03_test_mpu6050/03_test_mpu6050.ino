#include <Wire.h>
const int MPU = 0x68;
const float G = 9.81;
const float SEUIL_SECOUSSE = 6.0;   // m/s2 d'écart à la gravité
const float SEUIL_ROTATION = 2.5;   // rad/s

void ecrire(byte reg, byte val) {
  Wire.beginTransmission(MPU); Wire.write(reg); Wire.write(val); Wire.endTransmission();
}

void setup() {
  Serial.begin(9600); delay(1000);
  Wire.begin(21, 22);
  ecrire(0x6B, 0x00);   // réveille le capteur
  ecrire(0x1C, 0x10);   // accéléromètre ±8 g
  ecrire(0x1B, 0x08);   // gyroscope ±500 °/s
  Serial.println("=== Test 03 : MPU6050 (registres) ===");
}

void loop() {
  Wire.beginTransmission(MPU); Wire.write(0x3B); Wire.endTransmission(false);
  if (Wire.requestFrom(MPU, 14) != 14) { Serial.println("Erreur de lecture"); delay(500); return; }
  int16_t ax = Wire.read() << 8 | Wire.read();
  int16_t ay = Wire.read() << 8 | Wire.read();
  int16_t az = Wire.read() << 8 | Wire.read();
  Wire.read(); Wire.read();                       // température ignorée
  int16_t gx = Wire.read() << 8 | Wire.read();
  int16_t gy = Wire.read() << 8 | Wire.read();
  int16_t gz = Wire.read() << 8 | Wire.read();

  float x = ax / 4096.0 * G, y = ay / 4096.0 * G, z = az / 4096.0 * G;
  float total = sqrt(x * x + y * y + z * z);
  float rot = sqrt(sq(gx / 65.5) + sq(gy / 65.5) + sq(gz / 65.5)) * 0.01745;

  Serial.print("Accélération totale : "); Serial.print(total, 2);
  Serial.print(" m/s2 | Rotation : "); Serial.println(rot, 2);

  if (fabs(total - G) > SEUIL_SECOUSSE) { Serial.println(">>> SECOUSSE détectée"); delay(700); }
  else if (rot > SEUIL_ROTATION)        { Serial.println(">>> MOUVEMENT détecté"); delay(700); }
  delay(200);
}
