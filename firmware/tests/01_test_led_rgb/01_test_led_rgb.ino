
const bool ANODE_COMMUNE = false;

const int BROCHE_ROUGE = 16;
const int BROCHE_VERTE = 17;
const int BROCHE_BLEUE = 18;

// Allume la LED avec la combinaison de couleurs demandée
void allumer(bool rouge, bool vert, bool bleu) {
  // Si la LED est à anode commune, la logique est inversée
  digitalWrite(BROCHE_ROUGE, (rouge != ANODE_COMMUNE) ? HIGH : LOW);
  digitalWrite(BROCHE_VERTE, (vert  != ANODE_COMMUNE) ? HIGH : LOW);
  digitalWrite(BROCHE_BLEUE, (bleu  != ANODE_COMMUNE) ? HIGH : LOW);
}

// Expressions de la poupée
void expressionEcoute()        { allumer(false, false, true);  }  // bleu
void expressionBonneReponse()  { allumer(false, true,  false); }  // vert
void expressionMauvaiseReponse(){ allumer(true,  false, false); } // rouge
void expressionParle()         { allumer(true,  true,  false); }  // jaune
void eteindre()                { allumer(false, false, false); }

void setup() {
  Serial.begin(9600);
  delay(1000);
  pinMode(BROCHE_ROUGE, OUTPUT);
  pinMode(BROCHE_VERTE, OUTPUT);
  pinMode(BROCHE_BLEUE, OUTPUT);
  eteindre();
  Serial.println("=== Test 01 : LED RGB ===");
}

void loop() {
  Serial.println("Phase 1 : couleurs de base");
  Serial.println("Rouge");  allumer(true,  false, false); delay(1000);
  Serial.println("Vert");   allumer(false, true,  false); delay(1000);
  Serial.println("Bleu");   allumer(false, false, true);  delay(1000);
  Serial.println("Blanc");  allumer(true,  true,  true);  delay(1000);
  eteindre(); delay(1000);

  Serial.println("Phase 2 : expressions de la poupée");
  Serial.println("La poupée écoute");          expressionEcoute();         delay(1500);
  Serial.println("La poupée parle");           expressionParle();          delay(1500);
  Serial.println("Bonne réponse");             expressionBonneReponse();   delay(1500);
  Serial.println("Mauvaise réponse");          expressionMauvaiseReponse();delay(1500);
  eteindre(); delay(2000);
}
