import httpx
import asyncio

async def test():
    instruction = """Tu es un assistant médical.
Le texte suivant est la description des symptômes d'un patient en français.
Tâche 1 : Comprendre les symptômes.
Tâche 2 : Extraire les entités.
Tâche 3 : Calculer le score de risque médical (0.0 à 1.0, Critique = 0.8 à 1.0).
Tâche 4 : Fournir une liste de diagnostics possibles (maladies) avec leur pourcentage de probabilité (0 à 100).

Renvoie UNIQUEMENT un objet JSON valide avec ce format exact :
{
  "entities": [
    {"text": "douleur", "label": "SYMPTOME"}
  ],
  "risk_score": 0.85,
  "diagnoses": [
    {"disease": "Nom de la maladie", "probability": 80}
  ]
}"""
    text = "Bonjour, depuis ce matin j'ai un mal de tête intense d'un seul côté, avec une sensibilité à la lumière et un peu de nausée."
    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://unshaken-vending-scone.ngrok-free.dev/predict",
            json={
                "instruction": instruction,
                "input_text": text
            },
            timeout=120.0
        )
        print("RAW RESPONSE JSON:")
        print(response.json())

if __name__ == "__main__":
    asyncio.run(test())
