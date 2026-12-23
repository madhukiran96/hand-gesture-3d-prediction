# Gesture 3D Studio

A local Flask application that lets you draw using hand gestures, asks Gemini to interpret the sketch, and builds an approximate procedural 3D model in Three.js.

## Requirements
- Python 3.10+
- Google Chrome
- Internet connection for MediaPipe Tasks, Three.js and Google Fonts CDN assets
- Gemini API key from https://aistudio.google.com/api-keys

## Run on macOS / Linux
```bash
cd Gesture-3D-Studio
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

## Run on Windows PowerShell
```powershell
cd Gesture-3D-Studio
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000 in Chrome. Paste your Gemini API key in the key dialog, then click Enable webcam.

## Gestures
- Raise index finger and lower middle finger: draw.
- Raise middle finger too / other gesture: pause drawing.
- Mouse or touch input also works on the drawing canvas.

## API routes
- `GET /` serves the interface.
- `GET /health` reports backend status.
- `POST /configure` stores the Gemini key in server memory for this running process.
- `POST /analyze` accepts `{"image":"data:image/png;base64,..."}` and returns Gemini's JSON model specification.
- `POST /generate-3d` validates and returns the model specification for the browser renderer.
- `POST /download` accepts raw GLB bytes and responds with a downloadable GLB. The UI currently exports the GLB directly in the browser using Three.js GLTFExporter.

## Important notes
- Gemini is the only external AI service. Three.js builds primitive geometry procedurally; no separate image-to-3D API is used.
- The generated model is an interpretation/approximation. A single 2D sketch cannot reliably provide hidden geometry or exact dimensions.
- The API key is not hardcoded into frontend JavaScript. The `/configure` route stores it in process memory. Restarting Flask clears it unless `GEMINI_API_KEY` is configured in the environment.
- For production, do not run Flask's development server; add authentication, CSRF protection, rate limiting, HTTPS, and a proper secrets manager.
- If GPU delegate initialization fails on a device, change `delegate:"GPU"` to `delegate:"CPU"` in `static/js/gestures.js`.
- Webcam access is supported on localhost or HTTPS. Allow camera permission in Chrome.
