import httpx
import asyncio
import json

async def test():
    from nlp import _call_ollama_phi3
    text = "J'ai mal à la tête."
    res = await _call_ollama_phi3(text)
    print("FINAL OBJ RETURNED BY _call_ollama_phi3:")
    print(res)

if __name__ == "__main__":
    asyncio.run(test())
