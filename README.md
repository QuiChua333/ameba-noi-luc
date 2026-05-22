# Structural Diagram Extractor

An AI-assisted tool for extracting structured engineering data from structural diagrams and drawings.

This project allows engineers to upload PDF or image-based structural drawings, slice relevant regions, and use AI (Gemini) to extract tabular data such as internal forces and analysis results.

---

## Project Structure

```
apps/
  frontend/   # Web UI (diagram upload, slicing, extraction)
  backend/    # API service (AI extraction, OCR, data parsing)
```

---

## Features

* Upload PDF and image-based structural drawings
* Crop and slice diagram regions interactively
* Extract tabular data from diagrams using AI
* Support for multiple extraction formats (V, H, R, C, My, etc.)
* Export extracted results as JSON / CSV

---

## Development

### Frontend

```
cd apps/frontend
npm install
npm run dev
```

### Backend

```
cd apps/backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

---

## Deployment

* **Frontend**: Deployed on Vercel (root directory: `apps/frontend`)
* **Backend**: Deploy separately (Docker / Cloud Run / VPS)

Configure the frontend to point to the backend API via environment variables.

---

## Docker Setup (Recommended For New Machines)

### Prerequisites

* Docker Desktop (or Docker Engine + Docker Compose plugin)

### 1. Create environment file

From project root:

```bash
cp .env.example .env
```

Open `.env` and set at least:

```env
GEMINI_API_KEY=your_real_gemini_api_key
```

### 2. Build and start all services

From project root:

```bash
docker compose up -d --build
```

### 3. Access application

* Frontend: `http://localhost:3000`
* Backend: `http://localhost:8123`

### 4. Stop services

```bash
docker compose down
```

### Notes

* Docker files are placed at root and each app folder:
  * `docker-compose.yml` (root)
  * `apps/backend/Dockerfile`
  * `apps/frontend/Dockerfile`
* Frontend uses `NEXT_PUBLIC_API_URL` from `.env` to call backend.

