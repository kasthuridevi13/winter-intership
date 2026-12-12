# CivicLens
AI-assisted public grievance platform (MERN + Python AI service).

## Run
1. MongoDB running locally (or set MONGO_URI).
2. Server: `cd server && cp .env.example .env && npm i && npm run seed && npm run dev` (port 5000)
3. AI service (optional, server falls back to built-in keyword rules): `cd ai-service && pip install -r requirements.txt && uvicorn app:app --port 8000`
4. Client: `cd client && npm i && npm run dev` (port 5173)

Seed logins (password `password123`): admin@civic.test, officer@civic.test, worker@civic.test, citizen@civic.test

## Implemented
Roles (citizen/officer/worker/admin, JWT+RBAC), complaint submit with photo upload + GPS, classification, duplicate grouping (2dsphere + text similarity), department assignment, priority score, status workflow with Socket.IO live updates, resolution evidence + feedback/reopen, heatmap, analytics, audit log.

## Next steps
YOLO image detection in ai-service, Cloudinary, Tamil UI, voice input, SLA/escalation jobs, embeddings for similarity.
