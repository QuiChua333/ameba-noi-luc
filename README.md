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
pip install -r requirements.txt
uvicorn app.main:app --reload
```

---

## Deployment

* **Frontend**: Deployed on Vercel (root directory: `apps/frontend`)
* **Backend**: Deploy separately (Docker / Cloud Run / VPS)

Configure the frontend to point to the backend API via environment variables.

