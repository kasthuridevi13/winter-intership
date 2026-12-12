# Transform2Shape - AI Image → 3D Model Generation

Photograph it. Print it. Upload an image (or several, or just a text prompt) → AI detects the object → reconstructs a coloured 3D mesh → repairs it, scales it to real-world size, scores its printability → interactive 3D preview → download **STL / OBJ / GLB** or send it straight to a 3D printer.

```
transform2shape/
├── client/       React 18 + Vite + Three.js (R3F) + Framer Motion   (burgundy / champagne-gold UI)
├── server/       Node + Express + MongoDB  - auth, API, job queue, printers, sharing
├── ai-service/   Python + FastAPI          - YOLO, TripoSR, OpenCV, Trimesh, print analysis
├── scripts/      setup-env.mjs (generates all .env files with random secrets)
└── docker-compose.yml
```

## Architecture
```
Browser ──/api──► Express (JWT cookies, Mongo, queue) ──x-api-key──► FastAPI AI engine
   ▲                     │ stores files in server/storage                │ detect → reconstruct → repair → analyse → export
   └──── GLB via axios ◄─┘                                               └ TripoSR (GPU)  or  built-in 2.5D relief fallback
```
Pipeline stages shown live in the UI: Queued → Detect → Reconstruct → Repair & measure → Package.

## Features
**Required** - image upload (PNG/JPG, magic-byte validated) · object recognition (YOLOv8) · AI 3D reconstruction (TripoSR) · colour/texture (vertex colours) · interactive viewer (orbit/zoom, clay/wire/normal modes) · STL/OBJ/GLB export.
**Bonus** - multi-image fusion · text-to-3D · automatic mesh repair · real-world dimension estimation · OctoPrint / Klipper (Moonraker) integration · printable STL.
**Our innovations** - Print-readiness score (0-100) · auto print-orientation (tests 6 orientations) · time / filament / ₹ cost estimator with material, infill, layer height · in-viewer millimetre measuring tool · live resize & re-analysis without re-running the AI · private revocable share links · screenshot capture · favourites, search, stats dashboard.
**Security** - bcrypt(12) · JWT access (15 min) + refresh (7 d) in httpOnly cookies · refresh-token rotation with reuse detection · account lockout (5 fails / 15 min) · timing-equalised login · zod validation · helmet · strict CORS · CSRF header + Origin check · rate limits · mongo-sanitize · hpp · upload type/size/magic-byte checks · AES-256-GCM encrypted printer API keys · SSRF guard on printer URLs · path-traversal-safe storage · service-to-service API key.

## Quick start (local, no Docker)
Prereqs: Node ≥ 20, Python ≥ 3.10, MongoDB running locally (or an Atlas URI).

```bash
node scripts/setup-env.mjs                       # creates server/.env, ai-service/.env, client/.env

# 1) AI engine  (terminal 1)
cd ai-service
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn app.main:app --port 8000

# 2) API server (terminal 2)
cd server && npm install && npm run dev

# 3) Frontend   (terminal 3)
cd client && npm install && npm run dev                # http://localhost:5173
```
This already works end-to-end using the built-in fallback reconstruction. For real AI quality, add the optional GPU stack below.

## Enabling the real AI models (recommended for the demo)
```bash
cd ai-service
pip install -r requirements-ai.txt           # torch, ultralytics (YOLO), rembg, diffusers ...
git clone https://github.com/VAST-AI-Research/TripoSR.git vendor/TripoSR
pip install -r vendor/TripoSR/requirements.txt     # includes torchmcubes - needs a C++ compiler / CUDA toolkit
```
Check `GET http://localhost:8000/health` → `"triposr": true, "yolo": true`. If the reconstructed object lies on its side, flip `TRIPOSR_Y_UP` in `ai-service/.env`.
No local GPU? Run `ai-service` on Google Colab / a cloud GPU, expose it with a tunnel (ngrok / cloudflared) and set `AI_SERVICE_URL` in `server/.env`.
Real text-to-3D: set `ENABLE_TEXT2IMG=true` (needs diffusers + GPU).

## Docker
```bash
node scripts/setup-env.mjs && docker compose up --build      # http://localhost:8080
```

## Tests / checks
`cd ai-service && python tests/smoke_test.py` · `cd server && npm run check` · `cd client && npm run build`

## API overview
`POST /api/auth/{register,login,refresh,logout,logout-all,change-password}` · `GET /api/auth/me`
`POST /api/models` (multipart `images`) · `POST /api/models/text` · `GET /api/models` · `GET|PATCH|DELETE /api/models/:id` · `GET /api/models/:id/files/{glb|obj|stl}` · `POST /api/models/:id/print-settings` · `POST /api/models/:id/print`
`GET /api/share/:token[/files/:fmt]` · `GET|POST|DELETE /api/printers` · `GET /api/stats` · `GET /api/health`

## Honest limitations
* Without TripoSR the fallback produces a 2.5D inflated relief (watertight, coloured, printable) - good for demos and CI, not a true 360° reconstruction.
* Print time / weight / cost are estimates (≈ ±25 %). Exact figures need a slicer.
* Dimension estimation from a single photo uses class priors unless the user gives a real measurement.
* Moonraker needs G-code → requires PrusaSlicer CLI configured (`PRUSA_SLICER_BIN`). OctoPrint accepts the STL directly.
