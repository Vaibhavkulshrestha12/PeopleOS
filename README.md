# PeopleOS

PeopleOS is a signed-in HR operations application for Acevector. It combines recruiting, structured learning, competency profiles, employee support, and HR workflow management in one workspace.


### Recruiting and ATS

- Google sign-in and authenticated candidate API routes.
- Candidate pipeline with search, role and stage filters, pagination, candidate creation, and stage changes.
- Candidate matching against role-specific skill criteria, with matched and unlisted skills shown for review.
- PDF resume scorer. Upload a text-based PDF up to 8 MB, paste a job description, and receive a score out of 100 with role-term coverage, resume section, contact detail, and readable-text breakdowns. The server extracts PDF text with `pypdf`; resume content is not sent to an AI provider for this score.
- Candidate fit review that sends role, experience, and skills to the configured Gemini or OpenAI provider. The response is intended as a review aid and does not make a hiring recommendation.
- Human-controlled candidate stage changes and a pipeline that retains candidate records in the local store.

The resume score is an estimate based on extracted text and the supplied job description. It does not reproduce the scoring rules of every ATS. Image-only or scanned PDFs are not OCR processed and cannot be scored until uploaded in a text-based format.

### Learning Intelligence

- A separate learner workspace with a five-course catalogue, skill tags, lesson objectives, lesson content, and knowledge checks.
- AI-generated pathways based on the learner's stated goal, role, level, and weekly study time. The model can select only from the published course catalogue; each pathway includes a rationale, outcome, ordered courses, and weekly focus.
- Enrollment, module completion, assessment attempts, pass status, and pathway history are stored against the signed-in learner profile.
- Assessments unlock after all course lessons are completed. The learner receives question-level explanations and can retry.

The course content is curated project content. AI pathway generation requires `GEMINI_API_KEY` or `OPENAI_API_KEY`; learner records are stored in `data/learning.json` and need a managed database before multi-instance deployment.

### People, employee experience, and workflows

- **People Intelligence:** signed-in users maintain a self-reported team and skill profile. Team views aggregate profile counts and average self-ratings; they do not treat self-ratings as performance scores.
- **Organisational insights:** a current snapshot combines candidate stage counts, team skill coverage, course progress, assessment outcomes, open support requests, and pulse responses. Small-group pulse averages are withheld. Historical trends are not available because this app does not yet retain a time-series analytics model.
- **Employee Experience:** searchable, source-linked guide pages, PeopleOS assistant access, private support requests with IDs/status/history, and a monthly employee pulse. Pulse averages stay hidden until five responses are recorded.
- **Autonomous Workflows:** an AI workflow designer proposes a trigger, action, required data, failure handling, and approval step. Users can edit and save drafts, enable or pause workflows, approve a run, and review a persistent run history.

### Other workspaces

Onboarding still shows example metrics. People profiles, support requests, pulse responses, workflow definitions, and approval records persist in local JSON stores. The candidate pipeline starts with synthetic records. Workflow run approval records do not send messages or change HR records; production use requires a managed database, event scheduler, queue, and approved integrations.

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
         ├── Candidate pipeline/matching ── local candidate store (data/candidates.json)
         ├── Skill profiles/support/workflows ── local JSON stores under data/
         └── Python FastAPI service
                ├── PDF extraction and transparent ATS estimate (pypdf)
                ├── AI candidate fit review and source-grounded HR assistant
                ├── AI course pathway generation + learner progress (data/learning.json)
                └── AI workflow draft design
```

`npm run dev` starts Next.js on port 3000 and the Python service on port 8000. The development launcher enables Uvicorn reload for Python source changes. The browser calls authenticated Next.js routes; Next.js forwards AI and PDF work to FastAPI. The Python service reads the root `.env` for AI credentials. Candidate, profile, support, workflow, and learner records are persisted in local JSON files under `data/`.

## Project structure

```text
src/
  app/
    api/                 Authenticated recruiting, learning, people, support, workflow, and insights routes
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
    LearningWorkspace.jsx Course catalogue, AI pathways, lessons, and assessments
    PeopleExperienceWorkspaces.jsx Competency profiles, support cases, workflow design and history
    WorkspacePage.jsx    Sample screens for onboarding and insights
  hooks/useCandidates.js Candidate list and mutation state
  lib/candidates.js      Local candidate JSON store and sample records
  lib/learningService.js Authenticated gateway from Next.js to FastAPI learning routes
  lib/workspaceStore.js  Atomic local JSON persistence for people, support, and workflow data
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

The `npm install` postinstall step creates `.venv` and installs `python/requirements.txt`. Configure `GEMINI_API_KEY` or `OPENAI_API_KEY` for assistant answers, fit reviews, AI learning pathways, and workflow design. Resume text scoring and the course catalogue work without an AI key.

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
