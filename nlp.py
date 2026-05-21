"""
NLP Module — French Medical Symptom Analysis
Uses spaCy for entity extraction + rule-based risk scoring.
Falls back gracefully if spaCy model is not installed.
"""
import json
import re
from typing import TypedDict
import httpx
import logging


logger = logging.getLogger("nlp")

# Try to import spaCy; if not available, use rule-based fallback
try:
    import spacy
    try:
        nlp = spacy.load("fr_core_news_sm")
        SPACY_AVAILABLE = True
    except OSError:
        SPACY_AVAILABLE = False
        nlp = None
except ImportError:
    SPACY_AVAILABLE = False
    nlp = None


# --- Medical keyword dictionaries ---

SYMPTOM_KEYWORDS = [
    "douleur", "mal", "fièvre", "fievre", "toux", "fatigue", "essoufflement",
    "nausée", "nausee", "vomissement", "maux", "vertige", "palpitation",
    "diarrhée", "diarrhee", "constipation", "brûlure", "brulure", "gonflement",
    "enflure", "éruption", "eruption", "démangeaison", "demangeaison",
    "insomnie", "anxiété", "anxiete", "froid", "chaud", "transpiration",
    "saignement", "hémorragie", "hemorragie", "infection", "inflammation",
    "raideur", "crampe", "paralysie", "convulsion", "perte",
]

BODY_PARTS = [
    "tête", "tete", "gorge", "poitrine", "dos", "ventre", "abdomen", "estomac",
    "bras", "jambe", "genou", "cheville", "épaule", "epaule", "cou",
    "oreille", "oeil", "yeux", "nez", "bouche", "dent", "pied", "main",
    "coeur", "cœur", "poumon", "foie", "rein", "muscle", "articulation",
]

DURATION_PATTERNS = [
    r"\d+\s*(jour|jours|semaine|semaines|mois|heure|heures|an|ans)",
    r"depuis\s+\w+",
    r"il y a\s+\w+",
]

# High-risk symptoms that escalate the risk score
HIGH_RISK_KEYWORDS = [
    "poitrine", "thoracique", "cœur", "coeur", "essoufflement", "paralysie",
    "convulsion", "saignement", "hémorragie", "hemorragie", "perte de conscience",
    "palpitation", "douleur thoracique", "infarctus",
]

CRITICAL_THRESHOLD = 0.70
HIGH_THRESHOLD = 0.45
MEDIUM_THRESHOLD = 0.25


class Entity(TypedDict):
    text: str
    label: str
    start: int
    end: int


def _extract_entities_spacy(text: str) -> list[Entity]:
    """Extract named entities using spaCy NER."""
    doc = nlp(text)  # type: ignore
    entities: list[Entity] = []

    for ent in doc.ents:
        entities.append({
            "text": ent.text,
            "label": ent.label_,
            "start": ent.start_char,
            "end": ent.end_char,
        })

    # Add custom medical entities via rule matching
    text_lower = text.lower()

    for kw in SYMPTOM_KEYWORDS:
        if kw in text_lower:
            start = text_lower.find(kw)
            entities.append({"text": kw, "label": "SYMPTOME", "start": start, "end": start + len(kw)})

    for bp in BODY_PARTS:
        if bp in text_lower:
            start = text_lower.find(bp)
            entities.append({"text": bp, "label": "PARTIE_CORPS", "start": start, "end": start + len(bp)})

    for pattern in DURATION_PATTERNS:
        for m in re.finditer(pattern, text_lower):
            entities.append({"text": m.group(), "label": "DUREE", "start": m.start(), "end": m.end()})

    # Deduplicate by text
    seen = set()
    unique = []
    for e in entities:
        if e["text"] not in seen:
            seen.add(e["text"])
            unique.append(e)
    return unique


def _extract_entities_rules(text: str) -> list[Entity]:
    """Fallback pure rule-based entity extraction."""
    entities: list[Entity] = []
    text_lower = text.lower()

    for kw in SYMPTOM_KEYWORDS:
        if kw in text_lower:
            start = text_lower.find(kw)
            entities.append({"text": kw, "label": "SYMPTOME", "start": start, "end": start + len(kw)})

    for bp in BODY_PARTS:
        if bp in text_lower:
            start = text_lower.find(bp)
            entities.append({"text": bp, "label": "PARTIE_CORPS", "start": start, "end": start + len(bp)})

    for pattern in DURATION_PATTERNS:
        for m in re.finditer(pattern, text_lower):
            entities.append({"text": m.group(), "label": "DUREE", "start": m.start(), "end": m.end()})

    seen = set()
    unique = []
    for e in entities:
        if e["text"] not in seen:
            seen.add(e["text"])
            unique.append(e)
    return unique


def _compute_risk_score(text: str, entities: list[Entity]) -> float:
    """
    Compute a risk score [0, 1] based on:
    - Number of distinct symptoms detected
    - Presence of high-risk keywords
    - Duration: longer = higher risk
    - Word count density
    """
    text_lower = text.lower()
    score = 0.0

    # Base: symptoms detected
    symptom_count = sum(1 for e in entities if e["label"] == "SYMPTOME")
    if symptom_count > 0:
        score += 0.10  # Base score for any symptom
        score += min(symptom_count * 0.10, 0.30)  # max 0.40 total from symptoms

    # High-risk keywords boost
    risk_boosters = {
        "poitrine": 0.25, "thoracique": 0.25, "cœur": 0.25, "coeur": 0.25,
        "étouffe": 0.20, "respirer": 0.20, "essoufflement": 0.20,
        "paralysie": 0.30, "sang": 0.15, "conscience": 0.30,
        "infarctus": 0.40, "AVC": 0.40, "suicide": 0.50
    }
    for kw, boost in risk_boosters.items():
        if kw in text_lower:
            score += boost

    # Duration
    if re.search(r"\d+\s*(semaine|semaines|mois)", text_lower):
        score += 0.15
    elif re.search(r"\d+\s*(jour|jours|heure|heures)", text_lower):
        score += 0.05

    # Intensity words
    intensity_words = ["intense", "fort", "sévère", "severe", "grave", "aigu", "aiguë", "insupportable", "terrible"]
    for w in intensity_words:
        if w in text_lower:
            score += 0.10
            break

    # Cap at 1.0
    return min(round(score, 4), 1.0)


def _score_to_level(score: float) -> str:
    if score >= CRITICAL_THRESHOLD:
        return "CRITICAL"
    elif score >= HIGH_THRESHOLD:
        return "HIGH"
    elif score >= MEDIUM_THRESHOLD:
        return "MEDIUM"
    return "LOW"


def _build_alert_message(risk_level: str, entities: list[Entity]) -> str | None:
    symptom_texts = [e["text"] for e in entities if e["label"] == "SYMPTOME"]
    sample = ", ".join(symptom_texts[:3]) if symptom_texts else "vos symptômes"

    if risk_level == "CRITICAL":
        return (
            f"⚠️ Votre analyse indique un risque critique concernant {sample}. "
            "Consultez un médecin immédiatement ou appelez le 15 (SAMU)."
        )
    elif risk_level == "HIGH":
        return (
            f"Votre description ({sample}) indique un risque élevé. "
            "Nous vous recommandons de consulter un médecin dans les 24h."
        )
    elif risk_level == "MEDIUM":
        return (
            f"L'analyse de vos symptômes ({sample}) indique un risque modéré. "
            "Reposez-vous, et si cela persiste ou s'aggrave, consultez un médecin."
        )
    return None

def _build_darija_alert_message(risk_level: str) -> str | None:
    """Retourne une alerte médicale standardisée et compréhensible en Darija marocain"""
    if risk_level == "CRITICAL":
        return "⚠️ Hadchi li katchki meno s3ib chwia. Khassk tmchi tchoof tbib daba, wla siri sbitar (Urgence) 7alan!"
    elif risk_level == "HIGH":
        return "⚠️ Had l'a3rad li 3andek khassk tred liha lbal. Nss7ok tchoof tbib f a9rab wa9t (f 24 sa3a jaya)."
    elif risk_level == "MEDIUM":
        return "A3radk mtwssta. B9a mrta7, w lakan hadchi zayd ola mat7ssntich, mn a7ssan dwez 3nd tbib."
    return None


def analyze_text(text: str) -> dict:
    """
    Main NLP analysis function.
    Returns: entities, risk_score, risk_level, alert (optional)
    """
    if SPACY_AVAILABLE:
        entities = _extract_entities_spacy(text)
    else:
        entities = _extract_entities_rules(text)

    risk_score = _compute_risk_score(text, entities)
    risk_level = _score_to_level(risk_score)
    alert_message = _build_alert_message(risk_level, entities)

    return {
        "entities": entities,
        "entities_json": json.dumps(entities, ensure_ascii=False),
        "risk_score": risk_score,
        "risk_level": risk_level,
        "alert_message": alert_message,
        "alert_type": "CRITICAL" if risk_level == "CRITICAL" else "REMINDER" if risk_level in ("HIGH", "MEDIUM") else None,
        "diagnoses": [],
        "diagnoses_json": "[]",
    }

def _repair_json(s: str) -> str:
    """Tente de réparer un JSON tronqué en fermant les structures ouvertes."""
    s = s.strip()
    
    # On ferme les chaînes de caractères si nécessaire
    if s.count('"') % 2 != 0:
        s += '"'
        
    # On supprime les clés/valeurs incomplètes à la fin
    s = re.sub(r',\s*"[^"]*"?$', '', s)
    s = re.sub(r',\s*$', '', s)
    
    # On compte les ouvertures/fermetures
    obj_open = s.count('{')
    obj_close = s.count('}')
    arr_open = s.count('[')
    arr_close = s.count(']')
    
    # On ferme les listes puis les objets
    if arr_open > arr_close:
        s += ']' * (arr_open - arr_close)
    if obj_open > obj_close:
        s += '}' * (obj_open - obj_close)
        
    return s

async def _call_llama3(text: str) -> dict:
    instruction = """You are a medical AI. Analyze the patient's symptoms and respond ONLY with a VALID JSON object.
Language: Respond in the SAME LANGUAGE as the input (French or Darija).

TASKS:
1. List 3 potential medical conditions with probabilities (total 100%).
2. Extract symptoms using EXACT words from the text.
3. Risk score: 0.0 (none) to 1.0 (emergency).

JSON STRUCTURE:
{
  "diagnoses": [
    {"disease": "Condition Name", "p": 60},
    {"disease": "Condition Name", "p": 25},
    {"disease": "Condition Name", "p": 15}
  ],
  "entities": [
    {"text": "word_from_text", "label": "SYMPTOME"}
  ],
  "risk_score": 0.5
}"""
    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://unshaken-vending-scone.ngrok-free.dev/predict",
            json={"instruction": instruction, "input_text": text},
            timeout=120.0
        )
        response.raise_for_status()
        data = response.json()
        
        result_text = ""
        if isinstance(data, dict):
            if "entities" in data and "diagnoses" in data: return data
            result_text = data.get("prediction") or data.get("response") or data.get("output") or ""
        elif isinstance(data, str):
            result_text = data
            
        if result_text:
            import re
            # Extraction du bloc JSON
            match = re.search(r'(\{.*)', result_text, re.DOTALL)
            if match:
                candidate = match.group(1)
                # Nettoyage
                candidate = re.sub(r'[\x00-\x1F\x7F]', '', candidate)
                try:
                    return json.loads(candidate)
                except:
                    # Tentative de réparation
                    try:
                        repaired = _repair_json(candidate)
                        return json.loads(repaired)
                    except:
                        # Fallback ultime : extraction par regex
                        logger.info("JSON repair failed. Extracting via Regex.")
                        extracted_data = {"diagnoses": [], "entities": [], "risk_score": 0.0}
                        
                        diag_matches = re.finditer(r'{\s*"disease"\s*:\s*"([^"]+)"\s*,\s*"p"\s*:\s*(\d+)\s*}', candidate)
                        for m in diag_matches:
                            extracted_data["diagnoses"].append({"disease": m.group(1), "p": int(m.group(2))})
                            
                        ent_matches = re.finditer(r'{\s*"text"\s*:\s*"([^"]+)"\s*,\s*"label"\s*:\s*"([^"]+)"\s*}', candidate)
                        for m in ent_matches:
                            extracted_data["entities"].append({"text": m.group(1), "label": m.group(2)})
                            
                        risk_match = re.search(r'"risk_score"\s*:\s*([\d.]+)', candidate)
                        if risk_match:
                            try:
                                extracted_data["risk_score"] = float(risk_match.group(1))
                            except:
                                pass
                                
                        if extracted_data["diagnoses"] or extracted_data["entities"]:
                            return extracted_data
        
        return data if isinstance(data, dict) else {}

async def analyze_text_async(text: str) -> dict:
    """
    Analyse NLP asynchrone utilisant Llama-3 8B.
    Bascule automatiquement sur l'analyseur par règles en cas d'erreur ou de réponse vide.
    """
    try:
        llm_output = await _call_llama3(text)
        
        # Si l'IA a renvoyé une réponse sans diagnostics ET sans entités, on utilise le fallback
        if not llm_output or (not llm_output.get("diagnoses") and not llm_output.get("entities") and not llm_output.get("risk_score")):
            logger.info("LLM returned empty data. Falling back to local analysis.")
            with open("debug_nlp.txt", "w", encoding="utf-8") as f:
                f.write(f"LLM Empty Data Fallback. Output was: {llm_output}\n")
            return analyze_text(text)
            
        raw_entities = llm_output.get("entities", [])
        entities = []
        text_lower = text.lower()
        
        # Reconstruction du format Entity natif avec positions
        for e in raw_entities:
            e_text = e.get("text", "")
            if not e_text:
                continue
            e_label = e.get("label", "SYMPTOME")
            start = text_lower.find(e_text.lower())
            # On ajoute l'entité même si la position n'est pas trouvée (start=-1)
            # pour garantir que des données s'affichent
            entities.append({
                "text": e_text,
                "label": e_label,
                "start": start,
                "end": start + len(e_text) if start != -1 else -1
            })
                
        risk_score = float(llm_output.get("risk_score", 0.0))
        
        # If LLM didn't provide a risk score or gave 0.0 despite finding symptoms, compute it locally
        if (risk_score <= 0.0 or risk_score == 0.5) and entities:
            local_score = _compute_risk_score(text, entities)
            # Use local score if it's higher than what LLM gave (often LLM defaults to 0.5 or 0)
            risk_score = max(risk_score, local_score)
            logger.info(f"Refined risk_score locally: {risk_score}")

        risk_level = _score_to_level(risk_score)
        
        # Obtenir l'alerte pré-écrite en français
        alert_message = _build_alert_message(risk_level, entities)
        
        raw_diagnoses = llm_output.get("diagnoses", [])
        filtered_diagnoses = []
        seen_diseases = set()
        
        # Normalisation du champ probabilité et filtrage des doublons/0%
        if isinstance(raw_diagnoses, list):
            # Trier par probabilité décroissante pour garder les plus pertinents d'abord
            for d in raw_diagnoses:
                if isinstance(d, dict) and "p" in d and "probability" not in d:
                    d["probability"] = d["p"]
            
            # Tri sécurisé
            raw_diagnoses.sort(key=lambda x: int(x.get("probability", 0) if isinstance(x, dict) else 0), reverse=True)
            
            for d in raw_diagnoses:
                if isinstance(d, dict):
                    disease_name = str(d.get("disease", "")).strip().lower()
                    prob = int(d.get("probability", 0))
                    
                    if not disease_name:
                        continue
                        
                    # On ignore les doublons (même maladie)
                    if disease_name in seen_diseases:
                        continue
                        
                    # On ignore les probabilités 0% ou moins, sauf si c'est le tout premier résultat
                    if prob <= 0 and len(filtered_diagnoses) > 0:
                        continue
                        
                    seen_diseases.add(disease_name)
                    filtered_diagnoses.append(d)
                    
            raw_diagnoses = filtered_diagnoses
        else:
            raw_diagnoses = []
                
        alert_type = "CRITICAL" if risk_level == "CRITICAL" else "REMINDER" if risk_level in ("HIGH", "MEDIUM") else None

        return {
            "description_fr": "",
            "entities": entities,
            "entities_json": json.dumps(entities, ensure_ascii=False),
            "risk_score": risk_score,
            "risk_level": risk_level,
            "alert_message": alert_message,
            "alert_type": alert_type,
            "diagnoses": raw_diagnoses,
            "diagnoses_json": json.dumps(raw_diagnoses, ensure_ascii=False),
        }
    except Exception as e:
        logger.warning(f"Ollama local fallback error: {repr(e)}. Using standard analyze_text.")
        with open("debug_nlp_error.txt", "w", encoding="utf-8") as f:
            import traceback
            f.write(traceback.format_exc())
        return analyze_text(text)
