"""AI service. Keyword baseline; swap classify() for a Hugging Face / LLM call and add /detect-image (YOLO + OpenCV)."""
from fastapi import FastAPI
from pydantic import BaseModel
app = FastAPI(title="CivicLens AI")
RULES = {
 "Roads": ("Pothole / road damage", ["pothole","road","crack","pavement"]),
 "Sanitation": ("Garbage accumulation", ["garbage","waste","trash","smell","dump"]),
 "Water Supply": ("Water leakage / shortage", ["water","leak","pipe","tap"]),
 "Drainage": ("Drain blockage", ["drain","sewage","overflow","clog"]),
 "Electrical": ("Streetlight fault", ["streetlight","lamp","electric","wire"]),
}
class Req(BaseModel):
    text: str
@app.post("/classify")
def classify(r: Req):
    t = r.text.lower()
    scores = {c: sum(w in t for w in ws) for c, (_, ws) in RULES.items()}
    c = max(scores, key=scores.get)
    if scores[c] == 0:
        return {"category": "Public Infrastructure", "subcategory": "General", "confidence": 0.4}
    return {"category": c, "subcategory": RULES[c][0], "confidence": min(0.95, 0.4 + 0.2 * scores[c])}
