# PeopleOS

PeopleOS is a signed-in HR operations application for Acevector. It combines recruiting, structured learning, competency profiles, employee support, and HR workflow management in one workspace.


### Recruiting and ATS

- Google sign-in and authenticated candidate API routes.
- Candidate pipeline with search, role and stage filters, pagination, candidate creation, and stage changes.
- Candidate matching against role-specific skill criteria, with matched and unlisted skills shown for review.
- PDF resume scorer. Upload a text-based PDF up to 8 MB and paste a job description. The service rejects documents without readable resume-length text, contact details, section headings, and date evidence. Most of the score comes from job terms found in experience statements with action or result evidence; terms elsewhere carry less weight. The server extracts PDF text with `pypdf`; resume content is not sent to an AI provider for this score.
- Candidate fit review that sends role, experience, and skills to the configured Gemini or OpenAI provider. The response is intended as a review aid and does not make a hiring recommendation.
- Human-controlled candidate stage changes and a pipeline that retains candidate records in the local store.

The resume score is an estimate based on extracted text and the supplied job description. It does not reproduce the scoring rules of every ATS. Image-only or scanned PDFs are not OCR processed and cannot be scored until uploaded in a text-based format.

### Learning Intelligence

- A separate learner workspace with a five-course catalogue, skill tags, lesson objectives, lesson content, and knowledge checks.
- AI-generated pathways based on the learner's stated goal, role, level, and weekly study time. The model can select only from the published course catalogue; each pathway includes a rationale, outcome, ordered courses, and weekly focus.
- Enrollment, module completion, assessment attempts, pass status, and pathway history are stored against the signed-in learner profile.
- Assessments unlock after all course lessons are completed. The learner receives question-level explanations and can retry.

The course content is curated project content. AI pathway generation requires `GEMINI_API_KEY` or `OPENAI_API_KEY`. Learner records use local JSON in development and Upstash Redis REST in Vercel when its REST URL and token are configured.

### People, employee experience, and workflows

- **People Intelligence:** signed-in users maintain a self-reported team and skill profile. Team views aggregate profile counts and average self-ratings; they do not treat self-ratings as performance scores.
- **Organisational insights:** a current snapshot combines candidate stage counts, team skill coverage, course progress, assessment outcomes, open support requests, and pulse responses. Small-group pulse averages are withheld. Historical trends are not available because this app does not yet retain a time-series analytics model.
- **Employee Experience:** searchable, source-linked guide pages, PeopleOS assistant access, private support requests with IDs/status/history, and a monthly employee pulse. Pulse averages stay hidden until five responses are recorded.
- **Onboarding:** create a 30-day employee plan from a 12-task checklist, assign task owners, track due dates, update statuses, and monitor completion. Plans persist across sessions.
- **Autonomous Workflows:** an AI workflow designer proposes a trigger, action, required data, failure handling, and approval step. Users can edit and save drafts, enable or pause workflows, approve a run, and review a persistent run history.

### Other workspaces

The candidate pipeline starts with synthetic records. Candidate changes and onboarding plans, people profiles, support requests, pulse responses, workflow definitions, and approval records persist in local JSON stores during development and in Upstash Redis REST when deployed with the required credentials. Workflow run approval records do not send messages or change HR records; production use requires an event scheduler, queue, and approved integrations.

The Upstash integration screen uses the Vercel Connect connector `upstash-redis/people-os` to request per-user consent and list Redis databases through Upstash's hosted MCP endpoint. The application data store uses a Redis REST URL and token; it accepts either `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` or Vercel Marketplace's `KV_REST_API_URL` / `KV_REST_API_TOKEN`.

### PeopleOS assistant

The assistant retrieves relevant passages from three sample HR guides and can answer using a configured Gemini or OpenAI model. It includes source links in the response. The sample material is not company policy. Candidate fit review uses the same AI provider configuration.

## Languages and main technologies

- **JavaScript (ES modules):** Next.js route handlers, authentication setup, client state, and the local candidate store.
- **JSX:** React pages and dashboard components.
- **Python:** FastAPI assistant and PDF text extraction/scoring.
- **CSS:** responsive dashboard, dialogs, and light/dark themes.
- **Markdown:** project documentation and sample HR guides.
- **Frameworks and libraries:** Next.js 16, React 19, Auth.js, FastAPI, `pypdf`, and the OpenAI Python SDK. Gemini is called through the Python service with `httpx`.

## System architecture

```text
Browser
  │
  ├── Next.js pages and React dashboard (src/app, src/components)
  ├── Auth.js session and Google sign-in (src/auth.js)
  └── Authenticated Next.js route handlers (src/app/api)
         ├── Candidate pipeline/matching and onboarding ── workspace store
         ├── Skill profiles/support/workflows ── workspace store
         └── Python FastAPI service (local in development; separately deployed for Vercel)
                ├── PDF extraction and transparent ATS estimate (pypdf)
                ├── AI candidate fit review and source-grounded HR assistant
                ├── AI course pathway generation + learner progress (data/learning.json)
                └── AI workflow draft design
Production Next.js storage: Upstash Redis REST (when configured)
Upstash account discovery: Vercel Connect → Upstash MCP (per-user OAuth)
Development storage: local JSON files under data/
```

`npm run dev` starts Next.js on port 3000 and the Python service on port 8000. The development launcher enables Uvicorn reload for Python source changes. The browser calls authenticated Next.js routes; Next.js forwards AI and PDF work to FastAPI. The Python service reads the root `.env` for AI credentials. Candidate, profile, support, workflow, and learner records are persisted in local JSON files under `data/`.

## Project structure

```text
src/
  app/
    api/                 Authenticated recruiting, onboarding, learning, people, support, workflow, and insights routes
    api/integrations/    Authenticated Vercel Connect and Upstash MCP database listing
    integrations/        Upstash connection status and database listing screen
    signin/              Google sign-in page
    signout/             Sign-out route
    layout.jsx           Root document and shared stylesheet
    page.jsx             Signed-in application entry point
  auth.js                Auth.js configuration
  proxy.js               Request protection for signed-in pages
  components/dashboard/
    Dashboard.jsx        Dashboard state and workspace composition
    HiringPipeline.jsx   Candidate table, filters, and fit review
    CandidateDialog.jsx  Candidate entry form
    ResumeScorerDialog.jsx PDF upload and score results
    OnboardingWorkspace.jsx Onboarding plan creation, owners, tasks, and progress
    LearningWorkspace.jsx Course catalogue, AI pathways, lessons, and assessments
    PeopleExperienceWorkspaces.jsx Competency profiles, support cases, workflow design and history
    WorkspacePage.jsx    Sample screens for onboarding and insights
  hooks/useCandidates.js Candidate list and mutation state
  lib/candidates.js      Candidate store access and sample records
  lib/learningService.js Authenticated gateway from Next.js to FastAPI learning routes
  lib/pythonService.js   Local/deployed Python service URL validation
  lib/workspaceStore.js  Local JSON and Upstash persistence for workspace records
python/
  service.py             FastAPI assistant, recruiting AI, PDF scorer, LMS, and workflow designer
  requirements.txt       Python dependencies
data/                    Local candidate, learner, profile, support, and workflow records
public/
  styles.css             Shared responsive and theme styles
  documents/             Sample HR guide pages
scripts/
  dev.mjs                Starts/stops the web and Python services
  install-python.mjs     Creates .venv and installs Python requirements
```

## Run locally

Requirements: Node.js 20.9 or later and Python 3.10 or later.

```bash
npm install
```

Create a `.env` file from `.env.example`, then configure `AUTH_SECRET`, `AUTH_GOOGLE_ID`, and `AUTH_GOOGLE_SECRET`. Set the Google OAuth redirect URI to `http://localhost:3000/api/auth/callback/google`. `AUTH_ALLOWED_EMAIL_DOMAIN` is optional.

For the Vercel production deployment, also register `https://people-os-iota.vercel.app/api/auth/callback/google` as an authorized Google OAuth redirect URI. Auth.js uses this canonical domain in Vercel production even if an old `AUTH_URL` or `NEXTAUTH_URL` value points to localhost. For previews, it uses Vercel's deployment host.

The `npm install` postinstall step creates `.venv` and installs `python/requirements.txt`. Configure `GEMINI_API_KEY` or `OPENAI_API_KEY` for assistant answers, fit reviews, AI learning pathways, and workflow design. Resume text scoring and the course catalogue work without an AI key.

On Vercel, provide `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, or the Marketplace equivalents `KV_REST_API_URL` and `KV_REST_API_TOKEN`, for candidate, onboarding, people, experience, workflow, and insights data. Those stores use Upstash in Vercel and local JSON files during development. The Upstash Connect screen lists databases after the signed-in user authorizes access; listing databases does not provision one or configure application storage. Deploy the Python FastAPI service separately and set `PYTHON_SERVICE_URL` to its HTTPS `/assistant` endpoint; Vercel routes refuse localhost Python URLs.

Start both services:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with Google. For separate processes, use `npm run dev:web` or `npm run dev:api`.

## Demo data and deployment limits

- Candidate records and course materials are sample content. Employee skill profiles and support requests are user-entered local records.
- HR guide passages and onboarding/insights metrics are examples, not Acevector policy or live HRIS data.
- JSON files are not suitable for concurrent production workers, multi-tenant access control, backups, retention policy, or regulatory audit requirements.
- Workflow approvals are recorded, but integrations and a background execution queue are not included. No approved run sends an email or changes an external HR record.
- PDF extraction is limited to text in the uploaded PDF; scanned pages need OCR, which is not included.
