
const int LED_CARTE = 2;  // LED bleue intégrée à la plupart des cartes ESP32

void setup() {
  Serial.begin(9600);
  delay(1000);
  pinMode(LED_CARTE, OUTPUT);

  Serial.println("=== Test de la carte ESP32 ===");
  Serial.print("Modèle de la puce : ");
  Serial.println(ESP.getChipModel());
  Serial.print("Nombre de coeurs : ");
  Serial.println(ESP.getChipCores());
  Serial.print("Fréquence du processeur (MHz) : ");
  Serial.println(ESP.getCpuFreqMHz());
  Serial.print("Mémoire flash (octets) : ");
  Serial.println(ESP.getFlashChipSize());
}

void loop() {
  digitalWrite(LED_CARTE, HIGH);
  Serial.println("LED allumée");
  delay(500);
  digitalWrite(LED_CARTE, LOW);
  Serial.println("LED éteinte");
  delay(500);
}
