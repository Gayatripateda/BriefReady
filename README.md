# BriefReady

BriefReady helps freelancers and small development teams turn informal client requests into a structured, editable project plan. The backend can use Gemini to classify requirements and draft a brief, deliverables, and clarification questions.

## Features

- Submit a client request for structured analysis: **Stated**, **Unclear**, and **To be confirmed**.
- Review the returned project brief, deliverables, and clarification questions.
- Edit brief fields, mark checklist items and questions, and copy useful content.
- Persist the request and workspace edits in the current browser using local storage.
- Load an example request to preview the workflow. Loading it does not run or invent an analysis.
- Switch themes and use the responsive desktop/mobile navigation.

Analysis requires a configured backend and Gemini API key. The frontend does not contain or receive the Gemini key.

## Architecture

```text
frontend/  React single-page application (Vite)
    └── POST /api/analyze ──> backend/ FastAPI
                                  └── Gemini generateContent API
```

- `frontend/src/features/` contains the analysis, project brief, and clarification views.
- `frontend/src/services/` contains the API client, response mapping, and browser persistence.
- `backend/app/api/` contains the analysis and existing chat routes.
- `backend/app/services/` validates structured analysis and calls the configured Gemini provider.
- `backend/tests/` contains Python unit tests for the routes, analysis service, provider, and rate limiter.

The browser stores workspace state locally; the backend does not save projects or user accounts.

## Technology stack

- **Frontend:** React, JavaScript, Vite, CSS
- **Backend:** Python, FastAPI, Pydantic
- **AI provider:** Gemini API, called only from the backend
- **Frontend tooling and tests:** ESLint, Vitest, React Testing Library, jsdom, npm
- **Backend tests:** Python `unittest`

## Requirements

- Node.js `20.19+` or `22.12+` (required by the current Vite version) and npm.
- Python 3.10 or newer.
- A Gemini API key for live analysis.

## Installation and environment configuration

Clone the repository, then set up the backend in one terminal. From the repository root, the following commands use Windows PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` and set `GEMINI_API_KEY` to a key held privately on the backend. `AI_PROVIDER` defaults to `gemini`; `GEMINI_MODEL` can be set to a model available to your account. The checked-in `.env.example` contains placeholders only. Never put the Gemini key in a `VITE_` variable or frontend file.

### Configure Gemini securely

1. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey). Follow Google's current key guidance: use an Authorization key, or restrict a standard key to the Gemini API. Unrestricted standard keys are rejected.
2. From the repository root, copy the backend template and open the local file:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   notepad backend\.env
   ```

3. In `backend/.env`, replace the placeholder with your key. The template's defaults select Gemini and the stable `gemini-3.5-flash-lite` model:

   ```dotenv
   AI_PROVIDER=gemini
   GEMINI_MODEL=gemini-3.5-flash-lite
   GEMINI_API_KEY=replace_this_with_your_key
   ```

   Keep the real key only in this ignored local file. Do not put it in source code, `frontend/.env.local`, a `VITE_` variable, shell commands, screenshots, chat messages, or commits. The backend reads the key when it starts; restart it after changing the file.

The browser sends analysis requests only to the backend. The backend adds the key in its HTTPS request to Gemini; it never returns the key to the frontend. `frontend/.env.local` should contain only `VITE_API_BASE_URL`.

The backend uses Google's documented `v1beta/models/{model}:generateContent` endpoint with JSON response mode, then validates the returned analysis itself. The model and request format match the current [model](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite), [GenerateContent](https://ai.google.dev/api/generate-content/generate-content), and [structured output](https://ai.google.dev/gemini-api/docs/structured-output) documentation. This documentation check is not a live Gemini test; live access still depends on a valid key and project permissions.

In another terminal, configure and install the frontend:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env.local
```

Set `VITE_API_BASE_URL` in `frontend/.env.local` to the backend origin, for example:

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:8000
```

`VITE_` variables are included in browser code, so this setting must contain only the API base URL, never credentials.

## Local development

Start the backend from the `backend/` directory, with its virtual environment activated:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Start the frontend from the `frontend/` directory:

```powershell
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). FastAPI's interactive API documentation is available at `http://127.0.0.1:8000/docs`; its health check is `GET /health`.

Run frontend checks from `frontend/`:

```powershell
npm test
npm run lint
npm run build
```

Frontend tests use clearly labeled fixture responses and do not call Gemini.

Run backend tests from `backend/` with the Python environment activated:

```powershell
python -m unittest discover -s tests -v
```

## API

### `POST /api/analyze`

Accepts a JSON request with `request_text` (1–4,000 characters):

```json
{
  "request_text": "We need a mobile-friendly website for our neighborhood bakery."
}
```

On success, the response contains the following fields:

```json
{
  "stated": ["The client needs a website for a neighborhood bakery."],
  "unclear": [],
  "to_be_confirmed": ["Target launch date"],
  "project_brief": {
    "project_name": null,
    "client_name": null,
    "objective": "Create a website for a neighborhood bakery.",
    "target_audience": null,
    "scope": ["Mobile-friendly website"],
    "experience": null,
    "timeline": null,
    "open_items": ["Target launch date"]
  },
  "deliverables": ["Mobile-friendly bakery website"],
  "clarification_questions": [
    {
      "question": "When should the website launch?",
      "reason": "The request does not specify a target launch date."
    }
  ]
}
```

This is an example of the response shape, not output from a live analysis. Project brief fields may be `null` when the request does not support a value; list fields may be empty. The backend rejects invalid input and malformed provider output instead of returning a sample analysis. Endpoint and provider failures use HTTP errors with a `detail` message; requests are rate limited.

### Existing endpoints

- `POST /api/ai/chat` accepts `{"prompt": "..."}` and returns `{"reply": "..."}`. It remains available for existing clients; the current main workspace UI is focused on structured analysis.
- `GET /` returns backend service status.
- `GET /health` returns `{"status": "healthy"}`.

## Known limitations

- Gemini analysis cannot run without a valid backend `GEMINI_API_KEY`; live Gemini behavior depends on provider access and model availability.
- Analysis is schema-validated and prompted not to invent requirements, but generated content should still be reviewed by a person.
- Workspace persistence is local to one browser and is not synchronized or backed up on a server.
- Rate limiting is in-memory and per backend process; it resets on restart and is not shared across multiple workers.
- CORS allows Vite development origins on loopback ports 5170–5179. Configure an appropriate allowlist before serving the frontend from another origin.
- Frontend tests run in jsdom; there is no automated real-browser end-to-end suite.
- `AiChat.jsx` is retained as a component, but it is not mounted in the current workspace navigation.
- The starter `OverviewDashboard.jsx` component is also retained but is not part of the active workspace.

## Hackathon origin and team responsibilities

BriefReady was created for CodeCrafters India – Round 2.

| Member | Responsibility |
|---|---|
| Ramcharan | Frontend and team coordination |
| Gayatri | AI analysis and prompt design |
| Jashwanth | Backend and API integration |
| Sravani | Requirement classification |
| Nandheshwari | Project brief and deliverables checklist |
| Yashaswini | Clarification questions and testing |
