import asyncio
import json
from nlp import analyze_text_async

async def test():
    text = "J'ai de la fièvre et mal à la tête."
    res = await analyze_text_async(text)
    print("FULL ANALYSIS RESULT:")
    print(json.dumps(res, indent=2))

if __name__ == "__main__":
    asyncio.run(test())
