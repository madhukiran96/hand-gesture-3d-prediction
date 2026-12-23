import os, io, json, base64, re
from flask import Flask, render_template, request, jsonify, send_file
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024

# API key is kept server-side in memory for this local development app.
# For production, use a secret manager and per-user authentication.
_runtime_api_key = os.getenv("GEMINI_API_KEY", "").strip()
_last_glb = None

@app.get("/")
def index():
    return render_template("index.html")

@app.get("/health")
def health():
    return jsonify({"ok": True, "gemini_configured": bool(_runtime_api_key)})

@app.post("/configure")
def configure():
    global _runtime_api_key
    data = request.get_json(silent=True) or {}
    key = (data.get("api_key") or "").strip()
    if len(key) < 20:
        return jsonify({"error": "Please enter a valid Gemini API key."}), 400
    _runtime_api_key = key
    return jsonify({"ok": True, "message": "Gemini API key accepted for this server session."})

def clean_json(text):
    text = text.strip()
    text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.I)
    text = re.sub(r"\s*```$", "", text)
    return json.loads(text)

@app.post("/analyze")
def analyze():
    if not _runtime_api_key:
        return jsonify({"error": "Add your Gemini API key first."}), 401
    data = request.get_json(silent=True) or {}
    image_data = data.get("image", "")
    if "," in image_data:
        image_data = image_data.split(",", 1)[1]
    try:
        image_bytes = base64.b64decode(image_data, validate=True)
    except Exception:
        return jsonify({"error": "The drawing image is missing or invalid."}), 400
    if len(image_bytes) > 8 * 1024 * 1024:
        return jsonify({"error": "Drawing image is too large. Please use a smaller canvas."}), 413

    prompt = """
You analyze a user's simple hand-drawn sketch and prepare a procedural 3D model specification.
Return ONLY valid JSON with this schema:
{
 "object_name": "short name",
 "category": "house|car|tree|chair|building|human|other",
 "description": "brief description",
 "confidence": 0.0,
 "dimensions": {"width": 4.0, "height": 3.0, "depth": 3.0},
 "primary_color": "#b9a17a",
 "components": [
   {"type":"box|cylinder|cone|sphere|torus", "name":"component", "position":[0,0,0],
    "scale":[1,1,1], "rotation":[0,0,0], "color":"#b9a17a"}
 ]
}
Use sensible world units. Y is up. Positions are relative to the object center.
Create a useful composition, not a generic fixed model. Include distinct components where appropriate.
For known categories use these component conventions:
- house: foundation, walls, roof (cone or box rotated for a gable approximation), door, windows
- car: body, cabin, four wheels, windows, lights
- tree: trunk, foliage (spheres/cones), optional branches
- chair: seat, backrest, four legs
- building: foundation, main structure, roof and window rows
- human: torso, head, arms and legs
For an unsupported object, use suitable primitive shapes.
Do not claim exact reconstruction. If the image is unclear, choose the most plausible object and lower confidence.
Ensure all numeric arrays have 3 values, positive scales, valid hex colours, and no more than 40 components.
"""
    try:
        client = genai.Client(api_key=_runtime_api_key)
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=[
                types.Part.from_bytes(data=image_bytes, mime_type="image/png"),
                prompt
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.2
            )
        )
        result = clean_json(response.text or "")
        required = ["object_name", "category", "description", "confidence", "dimensions", "components"]
        if not all(k in result for k in required) or not isinstance(result["components"], list):
            raise ValueError("Gemini returned an incomplete model specification.")
        result["confidence"] = max(0, min(1, float(result.get("confidence", 0.5))))
        result["components"] = result["components"][:40]
        return jsonify(result)
    except Exception as exc:
        message = str(exc)
        if "429" in message or "RESOURCE_EXHAUSTED" in message:
            return jsonify({"error": "Gemini quota or rate limit reached. Check your AI Studio usage and try again."}), 429
        if "401" in message or "API_KEY_INVALID" in message:
            return jsonify({"error": "Gemini rejected the API key. Check the key and try again."}), 401
        return jsonify({"error": "Gemini analysis failed: " + message[:350]}), 502

@app.post("/generate-3d")
def generate_3d():
    """Validate and return the procedural component specification for Three.js."""
    data = request.get_json(silent=True) or {}
    if not isinstance(data.get("components"), list):
        return jsonify({"error": "A component list is required."}), 400
    return jsonify({"ok": True, "model": data})

@app.post("/download")
def download():
    global _last_glb
    if not request.data:
        return jsonify({"error": "No GLB file was uploaded."}), 400
    if len(request.data) > 30 * 1024 * 1024:
        return jsonify({"error": "GLB is too large."}), 413
    _last_glb = request.data
    return send_file(io.BytesIO(_last_glb), mimetype="model/gltf-binary",
                     as_attachment=True, download_name="gesture-3d-model.glb")

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5050, debug=True)
