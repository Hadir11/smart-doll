

#include <ESP32Servo.h>

const int BROCHE_SERVO = 13;
const int ANGLE_BRAS_BAISSE = 0;
const int ANGLE_BRAS_LEVE   = 120;

Servo servoBras;

void leverBras() {
  servoBras.write(ANGLE_BRAS_LEVE);
}

void baisserBras() {
  servoBras.write(ANGLE_BRAS_BAISSE);
}

void setup() {
  Serial.begin(9600);
  delay(1000);

  // Le SG90 attend des impulsions entre 500 et 2400 microsecondes
  servoBras.setPeriodHertz(50);
  servoBras.attach(BROCHE_SERVO, 500, 2400);

  Serial.println("=== Test 02 : servomoteur ===");
  baisserBras();
  delay(1000);
}

void loop() {
  Serial.println("Phase 1 : positions du bras");
  Serial.println("Le bras se lève");
  leverBras();
  delay(1500);
  Serial.println("Le bras se baisse");
  baisserBras();
  delay(1500);

  Serial.println("Phase 2 : balayage lent de 0 à 180 degrés");
  for (int angle = 0; angle <= 180; angle += 5) {
    servoBras.write(angle);
    delay(30);
  }
  for (int angle = 180; angle >= 0; angle -= 5) {
    servoBras.write(angle);
    delay(30);
  }

  Serial.println("Pause");
  baisserBras();
  delay(2000);
}
