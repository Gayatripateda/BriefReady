# BriefReady

**Never Guess. Clarify Before You Build.**

BriefReady is an AI-powered requirements clarification workspace for freelancers and small development teams. It turns vague client requests into structured, evidence-backed project briefs by distinguishing what the client stated from what is unclear or still needs confirmation.

## Try BriefReady

- **[Live Application](https://briefready-frontend-ryf9.onrender.com/)**
- **[GitHub Repository](https://github.com/Gayatripateda/BriefReady)**
- **[Backend API](https://briefready-api-30g6.onrender.com/)**
- **[Interactive API Documentation](https://briefready-api-30g6.onrender.com/docs)**

## The problem

Client requests often leave important scope, cost, timeline, and implementation decisions unanswered. Treating assumptions as confirmed requirements can lead to rework and mismatched expectations. BriefReady helps teams surface those unknowns and discuss them with the client before committing to a project plan.

It is intended for freelancers and small software or development teams working from informal client briefs. The AI-generated findings are decision support: people should review and confirm the requirements.

## How it works

1. **Analyze** the original client request. BriefReady organizes findings as stated, unclear, or to be confirmed.
2. **Trace** findings to supporting phrases in the request, and review the generated brief and deliverables.
3. **Clarify** unanswered decisions with the client. Questions include impact-based priority, an explanation, relevant impact areas, dependencies, and source evidence where available.
4. **Reanalyze** the original request together with recorded client answers. Answers provide context but are not treated as quotes from the original request.
5. **Review and confirm** the editable project brief, requirements, deliverables, and remaining questions. Signed-in users can save projects to their account and create a revocable read-only share link for the brief.

## Round 3 commitments

1. **Requirement Traceability & Evidence Mapping** — Requirements receive stable IDs. Supporting phrases are checked against the original request, and clarification questions can link to relevant source evidence. Unsupported statements are not treated as confirmed facts.
2. **Impact-Based Clarification Prioritization** — Unanswered questions are prioritized High, Medium, or Low with explanations and affected scope, cost, timeline, or implementation areas. Dependencies can raise a prerequisite question's priority; reanalysis uses answers to reassess open decisions and identify relevant follow-ups.
3. **Secure Persistent Projects and Shareable Briefs** — Authenticated users can create, retrieve, edit, and delete their own server-stored projects. They can share a revocable, read-only view of selected brief fields and deliverables. Hosting storage durability and share-link limitations are described below.

## Product highlights

- Submit a client request for structured analysis: **Stated**, **Unclear**, and **To be confirmed**.
- Review the returned project brief, deliverables, and clarification questions.
- Edit brief fields, mark checklist items and questions, and copy useful content.
- Save projects to an account for retrieval across browsers, or keep guest drafts in browser storage.
- Edit and delete account projects, import guest briefs, and download briefs as Markdown.
- Create revocable read-only share links for a brief and its deliverables.
- Load an example request to preview the workflow. Loading it does not run or invent an analysis.
- Switch themes and use the responsive desktop/mobile navigation.

Analysis requires a configured backend and Gemini API key. The frontend does not contain or receive the Gemini key.

## Architecture

```text
frontend/  React single-page application (Vite)
    ├── POST /api/analyze ─────> backend/ FastAPI ──> Gemini generateContent API
    └── /api/auth and /api/projects ─> SQLite account and project storage
```

- `frontend/src/features/` contains the analysis, project brief, and clarification views.
- `frontend/src/services/` contains the API client, response mapping, and guest browser persistence.
- `backend/app/api/` contains analysis, chat, authentication, and project routes.
- `backend/app/storage.py` stores account credentials, sessions, projects, and share-token hashes in SQLite.
- `backend/app/services/` validates structured analysis and calls the configured Gemini provider.
- `backend/tests/` contains Python unit tests for the routes, analysis service, provider, and rate limiter.

Account projects are stored server-side. The current workspace and guest briefs remain in browser storage until explicitly saved or imported into an account.

## Technology stack

- **Frontend:** React, JavaScript, Vite, CSS
- **Backend:** Python, FastAPI, Pydantic
- **Project storage:** SQLite (Python standard library)
- **Authentication:** Email/password accounts, PBKDF2 password hashes, revocable bearer sessions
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

The backend creates `backend/data/briefready.sqlite3` for account and project data by default. Set the non-secret `BRIEFREADY_DB_PATH` environment variable to use another SQLite file. The database stores password hashes and hashed session/share tokens; project content is stored as SQLite data and should be protected with appropriate host-level disk access and encryption.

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
In local development, the frontend falls back to `http://127.0.0.1:8000` if this variable is omitted. Production builds do not fall back to localhost; an unset value produces a clear configuration error in the app.

The backend variable `CORS_ORIGINS` is a comma-separated list of exact frontend origins, without paths (for example, `https://briefready.example`). If it is unset or blank in local development, Vite loopback origins are allowed. Set `APP_ENV=production` and configure `CORS_ORIGINS` on a deployed backend; production startup fails clearly if the allowlist is missing. Setting an explicit list replaces the development allowlist, so include every deployed frontend origin that should call the API.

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

## Deployment

The frontend is a static Vite build and the backend is a standalone FastAPI service. The frontend API URL is embedded at build time; changing `VITE_API_BASE_URL` requires a new frontend build/deployment. The Gemini key must exist only as a backend environment secret.

### Current deployment and alternative setup

The live application is served at [briefready-frontend-ryf9.onrender.com](https://briefready-frontend-ryf9.onrender.com/), and its frontend bundle is configured to call [briefready-api-30g6.onrender.com](https://briefready-api-30g6.onrender.com/). The checked-in `render.yaml` describes the backend service only. The Cloudflare Pages + Render steps below are an alternative deployment setup, not the configuration of the verified live frontend:

1. Create a Cloudflare Pages project from the repository. Set the root directory to `frontend`, the build command to `npm run build`, and the build output directory to `dist`. Set `NODE_VERSION` to a supported version (22.12 or later) and set the build-time variable `VITE_API_BASE_URL` to the verified backend origin, `https://briefready-api-30g6.onrender.com` (no trailing slash). Pages can deploy the static frontend while you finish backend configuration.
2. Create a Render service using the repository's `render.yaml` Blueprint. It configures a free Python web service rooted at `backend`, installs `requirements.txt`, starts Uvicorn on Render's `$PORT`, and uses `/health` as its health check. When prompted, set `GEMINI_API_KEY` as a secret and `CORS_ORIGINS` to the exact Cloudflare Pages origin generated for your project (for example, `https://<your-project>.pages.dev`). Include any custom frontend origin too. Do not put the key in repository files or any `VITE_` variable. If you create the service manually instead, use this start command:

   ```sh
   python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT
   ```

3. Wait for the backend service to be ready and verify `https://<backend-host>/health` returns `{"status":"healthy"}`. If Render assigned a different backend origin, update the Pages build variable `VITE_API_BASE_URL` and redeploy. Submit a real request from the deployed site to verify Gemini and CORS together.

Cloudflare Pages documents a free plan with up to 500 builds per month and supports Vite's `npm run build` / `dist` configuration ([Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)). Render currently offers free web services, but its documentation warns that free instances are not for production: they spin down after 15 minutes without traffic, may take about a minute to wake, have 512 MB RAM, and use a shared 750 free-instance-hour monthly allowance per workspace ([free instance limitations](https://render.com/docs/free), [web services](https://render.com/docs/web-services)). That can be acceptable for a hackathon demo, but not for a reliability-sensitive launch. Render also offers free static sites if you prefer to host both pieces there.

### Production configuration and smoke checks

- `VITE_API_BASE_URL` must be the backend's public HTTPS origin only; it is public browser configuration, not a secret. If it is absent from a production build, BriefReady explains that the API URL must be configured rather than silently requesting localhost.
- Production frontend code rejects non-HTTPS remote API URLs and API URLs containing paths, credentials, queries, or fragments. HTTP loopback is permitted for a local production-preview test.
- Configure `CORS_ORIGINS` on the backend with the frontend's exact origin(s), comma-separated and without paths. Malformed origins fail backend startup with a clear configuration error. Changing CORS settings requires restarting/redeploying the backend.
- `GET /health` checks that the API process is serving requests; it does not check Gemini credentials or provider availability. If the Gemini key is missing, analysis returns HTTP 503 with a clear configuration message and never substitutes sample results.
- Keep `.env`, `.env.*` (except `.env.example`), and hosting secrets out of Git and deployment artifacts. The checked-in example files contain placeholders only.

For a local test of the production frontend build, configure the API URL before building, and allow the Vite preview origin in the backend's `CORS_ORIGINS` (Vite preview defaults to port `4173`). Start FastAPI, build the frontend, then run `npm run preview`; verify the page can reach `/health` and that an analysis request shows either a real provider result or the expected missing-key/provider error.

Provider pricing and limits above were checked against their official documentation on 2026-12-07 and may change.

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
- `POST /api/auth/register` creates an account (email and password of at least 12 characters) and returns a bearer session.
- `POST /api/auth/login`, `GET /api/auth/me`, and `POST /api/auth/logout` manage and revoke sessions.
- Authenticated `GET` and `POST /api/projects`, and `GET`, `PUT`, and `DELETE /api/projects/{id}`, list, create, retrieve, update, and delete projects owned by the signed-in account.
- Authenticated `POST` and `DELETE /api/projects/{id}/share` create or revoke a public read-only share link. `GET /api/shared/{token}` returns only the brief fields and deliverables; anyone with the link can view them.
- `GET /` returns backend service status.
- `GET /health` returns `{"status": "healthy"}`.

## Known limitations

- Gemini analysis cannot run without a valid backend `GEMINI_API_KEY`; live Gemini behavior depends on provider access and model availability.
- Analysis is schema-validated and prompted not to invent requirements, but generated content should still be reviewed by a person.
- Guest workspaces remain local to one browser. Account projects are synchronized through the API, but the default SQLite file has no backup or replication.
- The default SQLite file is stored on the service filesystem. The current Render configuration does not provision durable storage; on that deployment, projects may be lost when the service is replaced or its filesystem is cleared. Configure a persistent disk or managed database separately before relying on hosted cross-device persistence. Deployment settings were not changed for this feature.
- Account signup has no email verification or password-recovery flow. Passwords require at least 12 characters; sessions expire after 30 days and are revocable at logout.
- The browser stores bearer sessions in local storage, which is accessible to scripts running on the same origin. Use HTTPS and maintain strong XSS protections; this is not a substitute for a hardened production identity provider.
- Share links are bearer capabilities without an expiry; anyone holding one can view the curated brief until the owner revokes or replaces it. Original request text, analysis/evidence, clarification answers, and review history are not included in the public view.
- Rate limiting is in-memory and per backend process; it resets on restart and is not shared across multiple workers.
- CORS allows Vite development origins on loopback ports 5170–5179 by default. Set `CORS_ORIGINS` to an exact allowlist before serving the frontend from another origin.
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
