import re
import json

def _repair_json(s: str) -> str:
    s = s.strip()
    
    if s.count('"') % 2 != 0:
        s += '"'
        
    # Remove trailing incomplete keys
    s = re.sub(r',\s*"[^"]*"?$', '', s)
    s = re.sub(r',\s*$', '', s)
    
    obj_open = s.count('{')
    obj_close = s.count('}')
    arr_open = s.count('[')
    arr_close = s.count(']')
    
    if arr_open > arr_close:
        s += ']' * (arr_open - arr_close)
    if obj_open > obj_close:
        s += '}' * (obj_open - obj_close)
        
    return s

s = """{
  "diagnoses": [
    {"disease": "Angine de poitrine", "p": 80},
    {"disease": "Infarctus du myocarde", "p": 15},
    {"disease": "Myocarde insuffisant", "p": 5}
  ],
  "entities": [
    {"text": "poitrine", "label": "SYMPTOME"},
    {"text": "bras", "label": "SYMPTOME"},
    {"text": "transpirer", "label": "SYMPTOME"}
  ],
  " """

print("ORIGINAL:")
print(repr(s))
repaired = _repair_json(s)
print("REPAIRED:")
print(repr(repaired))
try:
    data = json.loads(repaired)
    print("PARSED:", data.keys())
except Exception as e:
    print("ERROR:", e)
