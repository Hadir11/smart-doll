
#include <WiFi.h>
#include "secrets.h"   // contient WIFI_SSID et WIFI_PASSWORD (fichier privé)

const unsigned long DELAI_CONNEXION_MS = 20000;  // on abandonne après 20 secondes

// Affiche la liste des réseaux 2,4 GHz visibles par la carte
void chercherReseaux() {
  Serial.println("Recherche des réseaux Wi-Fi...");
  int nombre = WiFi.scanNetworks();
  if (nombre == 0) {
    Serial.println("Aucun réseau trouvé.");
    return;
  }
  Serial.print(nombre);
  Serial.println(" réseau(x) trouvé(s) :");
  for (int i = 0; i < nombre; i++) {
    Serial.print("  - ");
    Serial.print(WiFi.SSID(i));
    Serial.print("  (signal : ");
    Serial.print(WiFi.RSSI(i));
    Serial.println(" dBm)");
  }
  Serial.println();
}

// Tente de se connecter. Renvoie true si la connexion réussit.
bool connecterWifi() {
  Serial.print("Connexion au réseau : ");
  Serial.println(WIFI_SSID);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long debut = millis();
  while (WiFi.status() != WL_CONNECTED) {
    if (millis() - debut > DELAI_CONNEXION_MS) {
      Serial.println();
      Serial.println("ÉCHEC : délai dépassé. Vérifie le nom, le mot de passe et la bande 2,4 GHz.");
      return false;
    }
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.println("Connecté au Wi-Fi.");
  Serial.print("Adresse IP : ");
  Serial.println(WiFi.localIP());
  Serial.print("Force du signal : ");
  Serial.print(WiFi.RSSI());
  Serial.println(" dBm");
  Serial.print("Adresse MAC de la carte : ");
  Serial.println(WiFi.macAddress());
  return true;
}

void setup() {
  Serial.begin(9600);
  delay(1000);
  Serial.println("=== Test 06 : Wi-Fi ===");

  WiFi.mode(WIFI_STA);   // mode "station" : la carte se connecte à un réseau existant
  chercherReseaux();
  connecterWifi();
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Connexion active, signal : ");
    Serial.print(WiFi.RSSI());
    Serial.println(" dBm");
  } else {
    Serial.println("Connexion perdue : nouvelle tentative...");
    WiFi.disconnect();
    connecterWifi();
  }
  delay(5000);
}
