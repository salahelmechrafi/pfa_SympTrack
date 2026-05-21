import httpx
import asyncio
import json

async def test():
    text = "Bonjour, depuis ce matin j'ai un mal de tête intense d'un seul côté, avec une sensibilité à la lumière et un peu de nausée."
    try:
        from nlp import analyze_text_async
        res = await analyze_text_async(text)
        with open("output.json", "w", encoding="utf-8") as f:
            json.dump(res, f, ensure_ascii=False, indent=2)
    except Exception as e:
        with open("output_error.txt", "w", encoding="utf-8") as f:
            f.write(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(test())
