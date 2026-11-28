import json
import os
import re

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

MODEL = os.environ["LLM_MODEL"]
_client = None

LEVELS = {1: "très facile", 2: "moyen", 3: "un peu difficile"}

SYSTEM = """Tu es une poupée éducative gentille et joyeuse qui parle en français à un enfant.
Tu fais des phrases COURTES et simples (maximum 2 phrases), adaptées à son âge.
Tu réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, avec ces clés :
- is_correct : vrai/faux selon la réponse de l'enfant à la question précédente, null s'il n'y a pas encore de réponse.
- feedback : si la réponse est correcte, félicite en quelques mots. Si elle est fausse, dis gentiment que ce n'est pas ça ET donne la bonne réponse dans une phrase complète (exemple : « Presque ! Trois plus quatre font sept. »). 15 mots maximum.
- next_question : UNE seule nouvelle question adaptée au niveau, 12 mots maximum.
La réponse parlée totale doit rester courte (moins de 30 mots).
Ta réponse est lue à voix haute : écris les nombres et les opérations en toutes lettres (« trois plus deux »), sans chiffres ni symboles.
Prénom de l'enfant : {name}. Utilise son prénom dans la salutation de départ, puis de temps en temps (pas dans chaque phrase)."""


def teach_turn(topic: dict, level: int, age: int, name: str, history: list,
               last_question: str | None, child_answer: str | None) -> dict:
    system = SYSTEM.format(name=name)       # the only placeholder in SYSTEM is {name}
    past = " | ".join(m["content"] for m in history[-8:] if m["role"] == "assistant")
    context = (f"Thème : {topic['title']} ({topic.get('subject') or ''}). "
               f"Contenu : {topic.get('content') or ''}\n"
               f"Âge de l'enfant : {age} ans. Difficulté : {LEVELS.get(level, 'facile')}.\n"
               f"Ce que tu as déjà dit : {past or 'rien'}\n")
    if last_question:
        user = (context + f'Tu avais demandé : "{last_question}"\n'
                f'L\'enfant répond : "{child_answer}"\n'
                "Évalue sa réponse puis pose une nouvelle question.")
    else:
        user = context + "Commence la leçon : salue l'enfant et pose la première question."

    for _ in range(2):
        r = _get_client().chat.completions.create(
            model=MODEL,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
            max_tokens=800,
            extra_body={"reasoning_effort": "low"},
        )
        data = _parse(r.choices[0].message.content)
        if data:
            if not last_question:
                data["is_correct"] = None
            return data
    return {"is_correct": None, "feedback": "Oups, je n'ai pas bien compris.",
            "next_question": last_question or "On continue ensemble ?"}
    
    
def _get_client():
    global _client
    if _client is None:
        _client = OpenAI(api_key=os.environ["LLM_API_KEY"], base_url=os.environ["LLM_BASE_URL"])
    return _client


def _parse(text):
    text = (text or "").strip()
    a, b = text.find("{"), text.rfind("}")
    if a != -1 and b > a:
        try:
            return json.loads(text[a:b + 1])
        except json.JSONDecodeError:
            pass
    return None