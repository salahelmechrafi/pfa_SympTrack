import asyncio
import logging
from nlp import analyze_text_async

logging.basicConfig(level=logging.INFO)

async def main():
    text = "J'ai une forte douleur au niveau de la poitrine et du bras gauche depuis 2 heures. Je transpire beaucoup."
    print(f"Analyzing: {text}")
    import nlp
    llm_output = await nlp._call_ollama_phi3(text)
    print("RAW LLM OUTPUT:")
    print(llm_output)
    result = await analyze_text_async(text)
    import json
    print(json.dumps(result, indent=2, ensure_ascii=False))

if __name__ == "__main__":
    asyncio.run(main())
