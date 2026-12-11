from pathlib import Path
from io import BytesIO
from datetime import datetime, timezone
from threading import Lock
import json
import os
import re
import logging
import uuid

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Header, File, Form, UploadFile
from openai import OpenAI
from pypdf import PdfReader
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")
app = FastAPI(title="PeopleOS AI", docs_url=None, redoc_url=None)
logger = logging.getLogger("peopleos.ai")
GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

DOCUMENTS = [
    {
        "id": "leave-guide",
        "title": "Leave and time off guide",
        "url": "/documents/leave-and-time-off.html",
        "text": "Full-time employees receive 18 days of annual paid leave per calendar year. Leave requests should be submitted in the People portal at least 5 working days in advance when possible. Managers approve requests. Unused annual leave can be carried forward up to 5 days, subject to manager approval. Public holidays are separate from annual leave.",
    },
    {
        "id": "first-week",
        "title": "New employee first-week checklist",
        "url": "/documents/first-week-checklist.html",
        "text": "During your first week, complete your personal profile, review the employee handbook, set up multi-factor authentication, meet your manager, and finish assigned security and workplace conduct training. Contact People Operations if an account or equipment is missing. Your manager confirms role-specific priorities.",
    },
    {
        "id": "work-arrangements",
        "title": "Work arrangements overview",
        "url": "/documents/work-arrangements.html",
        "text": "Teams may support hybrid work when role responsibilities allow. Agree your regular schedule with your manager. Employees should attend required in-person team sessions and follow company data-security rules from any work location. This overview does not establish a guaranteed remote-work entitlement; ask your manager or People Operations about your team's arrangement.",
    },
]


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=1200)


class CandidateScreen(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    role: str = Field(min_length=1, max_length=120)
    skills: list[str] = Field(default_factory=list, max_length=30)
    experience: str = Field(default="Not provided", max_length=120)
    location: str = Field(default="Not provided", max_length=120)
    source: str = Field(default="Not provided", max_length=120)


class LearningPlanInput(BaseModel):
    goal: str = Field(min_length=3, max_length=160)
    role: str = Field(min_length=2, max_length=120)
    currentLevel: str = Field(default="Developing", max_length=40)
    weeklyHours: int = Field(default=2, ge=1, le=20)


class LearningProgressInput(BaseModel):
    action: str
    courseId: str = Field(min_length=1, max_length=80)
    moduleId: str | None = Field(default=None, max_length=80)
    answers: list[int] = Field(default_factory=list, max_length=20)


class WorkflowDesignInput(BaseModel):
    process: str = Field(min_length=20, max_length=1500)
    team: str = Field(default="People Operations", min_length=2, max_length=100)


LEARNING_FILE = ROOT / "data" / "learning.json"
LEARNING_LOCK = Lock()
LEARNING_COURSES = [
    {
        "id": "people-analytics-foundations", "title": "People analytics foundations", "category": "People analytics", "level": "Foundation", "durationHours": 3.5,
        "description": "Build a sound approach to workforce questions, metric definitions, data quality, and responsible interpretation.", "skills": ["People analytics", "Data literacy", "Measurement"],
        "modules": [
            {"id": "pa-question", "title": "Start with a workforce question", "minutes": 25, "objective": "Turn a broad people question into a measurable one.", "content": "Write down the decision the analysis should support. Define the population, time period, comparison, and one outcome before choosing a metric. For example, replace ‘Is onboarding working?’ with ‘What share of employees hired last quarter completed the required first-week steps within ten working days?’"},
            {"id": "pa-metrics", "title": "Define measures and denominators", "minutes": 35, "objective": "Choose metrics that can be interpreted consistently.", "content": "Document each metric’s numerator, denominator, exclusions, and refresh date. A completion rate needs a defined eligible group. Report counts beside percentages when small groups could make a rate misleading."},
            {"id": "pa-quality", "title": "Check data quality and coverage", "minutes": 30, "objective": "Identify missing, duplicated, or inconsistent records.", "content": "Check unique identifiers, missing values, date ranges, and category spelling. Compare source totals with the expected population and disclose who is absent from the data. Treat a change in coverage as a possible explanation for a trend."},
            {"id": "pa-interpret", "title": "Interpret patterns with care", "minutes": 40, "objective": "Separate observed changes from causal claims.", "content": "A difference between groups or periods does not establish why it happened. Check response rates, organisational changes, and other plausible context. Avoid reporting groups so small that a person could be identified."},
        ],
        "assessment": [{"question": "A survey score changed after a reorganisation. What is the best first check?", "options": ["Check response coverage and define comparable groups", "State that the reorganisation caused the change", "Remove responses that do not match the trend"], "correct": 0, "explanation": "Coverage and comparability should be checked before interpreting a change."}, {"question": "What should accompany a completion percentage?", "options": ["The numerator and eligible population", "Only the highest team score", "An employee-level ranking"], "correct": 0, "explanation": "The numerator and denominator make the measure interpretable."}]
    },
    {
        "id": "manager-feedback", "title": "Everyday coaching and feedback", "category": "Management", "level": "Foundation", "durationHours": 2.5,
        "description": "Practice clear expectations, useful feedback, coaching questions, and follow-up conversations.", "skills": ["Coaching", "Feedback", "Team leadership"],
        "modules": [
            {"id": "mf-contract", "title": "Set expectations together", "minutes": 25, "objective": "Agree on outcomes, ownership, and check-in points.", "content": "State the outcome and constraints, then ask what support is needed. Confirm who owns the next step and when you will review progress. Revisit expectations when priorities change."},
            {"id": "mf-feedback", "title": "Make feedback specific", "minutes": 35, "objective": "Describe an observable action and its effect.", "content": "Use a recent, concrete example. Describe what happened and its effect, then invite the other person’s view. Agree on a practical next step. Avoid labels about personality or intent."},
            {"id": "mf-coaching", "title": "Use coaching questions", "minutes": 30, "objective": "Help a teammate reason through options.", "content": "Ask what outcome they want, what they have tried, and what options they see. Listen before offering advice. If you give a suggestion, explain it as an option and ask whether it fits the situation."},
        ],
        "assessment": [{"question": "Which feedback is most actionable?", "options": ["You are careless", "In yesterday’s handoff, the owner field was blank, so the next team could not route the request", "You always need to improve"], "correct": 1, "explanation": "It names a specific event and impact without assigning intent."}]
    },
    {
        "id": "inclusive-hiring", "title": "Structured and inclusive interviewing", "category": "Recruiting", "level": "Intermediate", "durationHours": 3,
        "description": "Build job-related interview questions, consistent evidence capture, and calibrated debriefs.", "skills": ["Structured interviewing", "Candidate assessment", "Bias-aware hiring"],
        "modules": [
            {"id": "ih-criteria", "title": "Set job-related criteria", "minutes": 30, "objective": "Connect each assessment criterion to role outcomes.", "content": "Choose a small set of capabilities that are necessary for the role. Define what evidence could demonstrate each one. Remove requirements that do not connect to work outcomes or that screen for familiarity unrelated to the job."},
            {"id": "ih-questions", "title": "Ask consistent questions", "minutes": 35, "objective": "Give candidates comparable opportunities to show evidence.", "content": "Prepare the core questions and follow-ups in advance. Ask each candidate the same core questions for a role. Allow reasonable adjustments and record evidence rather than impressions."},
            {"id": "ih-debrief", "title": "Calibrate a debrief", "minutes": 35, "objective": "Compare evidence against agreed criteria.", "content": "Review evidence criterion by criterion before discussing an overall view. Separate observed evidence from assumptions. Note missing information and decide whether a consistent follow-up is appropriate."},
        ],
        "assessment": [{"question": "What should interview notes capture?", "options": ["Evidence related to the agreed role criteria", "A personality impression", "A comparison to the previous candidate"], "correct": 0, "explanation": "Structured notes record job-related evidence against the same criteria."}]
    },
    {
        "id": "accessible-product", "title": "Accessible product design", "category": "Product design", "level": "Intermediate", "durationHours": 3,
        "description": "Include accessibility in discovery, interface design, and product testing.", "skills": ["Accessibility", "Product design", "Inclusive research"],
        "modules": [
            {"id": "ap-discovery", "title": "Include access needs in discovery", "minutes": 30, "objective": "Plan research that includes varied access needs.", "content": "Consider who may be excluded by the recruitment method, format, or location. Offer accessible participation options and ask about accommodations without requiring unnecessary disclosure."},
            {"id": "ap-interface", "title": "Design operable interfaces", "minutes": 40, "objective": "Check keyboard access, focus, labels, and contrast.", "content": "Ensure controls work by keyboard, focus is visible and ordered, fields have labels, and information is not conveyed by color alone. Check contrast and zoom with the actual interface."},
            {"id": "ap-test", "title": "Test with assistive technology", "minutes": 35, "objective": "Add practical accessibility checks to product testing.", "content": "Test key journeys with keyboard-only use and screen reader navigation. Record barriers with steps to reproduce, impact, and expected behavior. Include disabled participants in research when appropriate."},
        ],
        "assessment": [{"question": "A form field is identified only by placeholder text. What is the concern?", "options": ["The field may lack a persistent accessible name", "The field loads too quickly", "The field has too many options"], "correct": 0, "explanation": "Placeholder text is not a reliable replacement for a persistent label."}]
    },
    {
        "id": "secure-people-data", "title": "Handling people data responsibly", "category": "People operations", "level": "Foundation", "durationHours": 1.5,
        "description": "Apply practical data minimisation, access, retention, and small-group reporting safeguards.", "skills": ["Data protection", "People operations", "Responsible reporting"],
        "modules": [
            {"id": "sd-minimise", "title": "Collect only what is needed", "minutes": 25, "objective": "Match data collection to a defined work purpose.", "content": "Before collecting a field, write down why it is needed, who uses it, and how long it is retained. Avoid collecting sensitive information without an approved purpose and process."},
            {"id": "sd-access", "title": "Limit access and sharing", "minutes": 25, "objective": "Share people information with the smallest appropriate audience.", "content": "Use approved systems and access controls. Check recipients before sharing and avoid placing individual employee information in broad channels or unapproved tools."},
            {"id": "sd-report", "title": "Protect small groups", "minutes": 20, "objective": "Reduce the chance that aggregate reporting identifies a person.", "content": "Use minimum group sizes defined by company policy. Combine or suppress small groups and avoid combinations of attributes that make someone easy to identify."},
        ],
        "assessment": [{"question": "A team dashboard includes a group of two people. What is the safer action?", "options": ["Suppress or combine the group using the approved reporting rule", "Add more employee attributes", "Share it only in a wider email"], "correct": 0, "explanation": "Small-group controls reduce re-identification risk."}]
    },
]

def learner_key(value: str | None) -> str:
    key = (value or "").strip().lower()
    if not key or len(key) > 254:
        raise HTTPException(status_code=401, detail="A signed-in learner profile is required.")
    return key


def read_learning_store() -> dict:
    LEARNING_FILE.parent.mkdir(parents=True, exist_ok=True)
    if not LEARNING_FILE.exists():
        LEARNING_FILE.write_text(json.dumps({"learners": {}}, indent=2), encoding="utf-8")
    try:
        return json.loads(LEARNING_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        logger.exception("Could not read learning store.")
        raise HTTPException(status_code=500, detail="Learning records could not be read.") from exc


def write_learning_store(store: dict) -> None:
    temporary = LEARNING_FILE.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(store, indent=2), encoding="utf-8")
    temporary.replace(LEARNING_FILE)


def course_progress(learner: dict, course_id: str) -> dict:
    return learner.setdefault("enrollments", {}).setdefault(course_id, {"completedModules": [], "assessmentAttempts": [], "enrolledAt": datetime.now(timezone.utc).isoformat()})


def retrieve(question: str) -> list[dict]:
    terms = set(re.findall(r"[a-z0-9]+", question.lower())) - {"the", "and", "for", "does", "can", "what", "how", "much", "are", "is", "do", "i", "my", "a", "to", "in", "of", "on", "get"}
    ranked = []
    for doc in DOCUMENTS:
        words = set(re.findall(r"[a-z0-9]+", (doc["title"] + " " + doc["text"]).lower()))
        overlap = len(terms & words)
        if overlap:
            ranked.append((overlap, doc))
    ranked.sort(key=lambda item: item[0], reverse=True)
    return [doc for _, doc in ranked[:2]]


def gemini_api_key() -> str | None:
    return os.getenv("GEMINI_API_KEY") or os.getenv("gemini-key") or os.getenv("GOOGLE_API_KEY")


def generate_with_gemini(instructions: str, prompt: str) -> str:
    api_key = gemini_api_key()
    if not api_key:
        raise RuntimeError("Gemini API key is not configured.")
    preferred_model = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
    models = [preferred_model]
    if preferred_model != "gemini-3.5-flash-lite":
        models.append("gemini-3.5-flash-lite")
    last_error = None
    for model in models:
        try:
            response = httpx.post(
                GEMINI_API_URL.format(model=model),
                headers={"x-goog-api-key": api_key},
                json={
                    "systemInstruction": {"parts": [{"text": instructions}]},
                    "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                    "generationConfig": {"temperature": 0.2},
                },
                timeout=35,
            )
            if response.is_error:
                try:
                    detail = response.json().get("error", {}).get("message", "")
                except ValueError:
                    detail = ""
                if api_key:
                    detail = detail.replace(api_key, "[redacted]")
                logger.warning("Gemini model %s returned HTTP %s: %s", model, response.status_code, detail[:240])
                last_error = RuntimeError(f"Gemini model {model} returned HTTP {response.status_code}.")
                if response.status_code not in (404, 429, 503):
                    break
                continue
            data = response.json()
            parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
            text = "\n".join(part.get("text", "") for part in parts if part.get("text")).strip()
            if not text:
                last_error = RuntimeError(f"Gemini model {model} returned an empty response.")
                continue
            return text
        except httpx.HTTPError as exc:
            last_error = exc
            logger.warning("Gemini request to model %s failed (%s).", model, type(exc).__name__)
    raise last_error or RuntimeError("Gemini did not return a response.")


def generate_text(instructions: str, prompt: str) -> tuple[str, str]:
    gemini_failed = False
    if gemini_api_key():
        try:
            return generate_with_gemini(instructions, prompt), "gemini"
        except Exception as exc:
            gemini_failed = True
            logger.warning("Gemini request failed (%s); trying OpenAI fallback.", type(exc).__name__)

    openai_key = os.getenv("OPENAI_API_KEY")
    if openai_key:
        try:
            client = OpenAI(api_key=openai_key, timeout=30, max_retries=0)
            response = client.responses.create(
                model=os.getenv("OPENAI_MODEL", "gpt-4.1-mini"),
                instructions=instructions,
                input=prompt,
                store=False,
            )
            text = response.output_text.strip()
            if not text:
                raise RuntimeError("OpenAI returned an empty response.")
            return text, "openai"
        except Exception as exc:
            logger.exception("OpenAI fallback failed (%s).", type(exc).__name__)
            raise HTTPException(
                status_code=502,
                detail="Gemini and OpenAI could not complete this request. Check both API keys and the configured model settings.",
            ) from exc

    if not openai_key:
        if gemini_failed:
            raise HTTPException(status_code=502, detail="Gemini could not complete this request. Check GEMINI_API_KEY and GEMINI_MODEL.")
        raise HTTPException(
            status_code=503,
            detail="Configure OPENAI_API_KEY or GEMINI_API_KEY in the project .env file to enable PeopleOS AI.",
        )
    raise HTTPException(status_code=503, detail="No AI provider is available. Check GEMINI_API_KEY and OPENAI_API_KEY in the project .env file.")


@app.get("/health")
def health():
    providers = {"openai": bool(os.getenv("OPENAI_API_KEY")), "gemini": bool(gemini_api_key())}
    return {"status": "ok", "configured": any(providers.values()), "providers": providers}


@app.get("/learning")
def get_learning(x_learner_id: str | None = Header(default=None)):
    key = learner_key(x_learner_id)
    with LEARNING_LOCK:
        store = read_learning_store()
        learner = store.setdefault("learners", {}).get(key, {"enrollments": {}, "paths": []})
        public_courses = []
        for course in LEARNING_COURSES:
            public_course = {**course, "assessment": [{"question": q["question"], "options": q["options"]} for q in course["assessment"]]}
            public_courses.append(public_course)
        return {"courses": public_courses, "enrollments": learner.get("enrollments", {}), "paths": learner.get("paths", []), "aiAvailable": bool(gemini_api_key() or os.getenv("OPENAI_API_KEY"))}


@app.post("/learning/paths")
def create_learning_path(payload: LearningPlanInput, x_learner_id: str | None = Header(default=None)):
    key = learner_key(x_learner_id)
    course_summary = [{"id": c["id"], "title": c["title"], "skills": c["skills"], "level": c["level"], "hours": c["durationHours"], "description": c["description"]} for c in LEARNING_COURSES]
    with LEARNING_LOCK:
        existing_store = read_learning_store()
        existing_learner = existing_store.get("learners", {}).get(key, {})
        prior_learning = []
        for course in LEARNING_COURSES:
            enrollment = existing_learner.get("enrollments", {}).get(course["id"])
            if enrollment:
                attempts = enrollment.get("assessmentAttempts", [])
                prior_learning.append({"courseId": course["id"], "skills": course["skills"], "completedLessons": len(enrollment.get("completedModules", [])), "totalLessons": len(course["modules"]), "latestAssessmentScore": attempts[0].get("score") if attempts else None, "passed": attempts[0].get("passed") if attempts else False})
    instructions = (
        "You are a workplace learning designer. Create a practical learning pathway from only the supplied course catalogue. "
        "Recommend 2 to 4 course IDs, in order. Do not invent courses, promise promotion or certification, infer sensitive traits, or claim to evaluate the learner. "
        "Return only valid JSON with keys title, rationale, outcome, courseIds, and weeklyPlan. weeklyPlan must be an array of 2 to 8 objects with week and focus keys."
    )
    prompt = json.dumps({"learnerGoal": payload.goal, "role": payload.role, "selfReportedLevel": payload.currentLevel, "hoursPerWeek": payload.weeklyHours, "priorLearningAndAssessmentResults": prior_learning, "catalogue": course_summary}, ensure_ascii=False)
    response_text, provider = generate_text(instructions, prompt)
    try:
        start, end = response_text.find("{"), response_text.rfind("}")
        recommendation = json.loads(response_text[start:end + 1])
        valid_ids = {c["id"] for c in LEARNING_COURSES}
        course_ids = list(dict.fromkeys(course_id for course_id in recommendation.get("courseIds", []) if course_id in valid_ids))[:4]
        if len(course_ids) < 2:
            raise ValueError("The model did not return enough valid catalogue course IDs.")
        raw_weeks = recommendation.get("weeklyPlan", [])
        if not isinstance(raw_weeks, list): raw_weeks = []
        weeks = [{"week": str(item.get("week", ""))[:40], "focus": str(item.get("focus", ""))[:180]} for item in raw_weeks[:8] if isinstance(item, dict)]
        if not weeks:
            weeks = [{"week": f"Week {index + 1}", "focus": course["title"]} for index, course in enumerate([c for c in LEARNING_COURSES if c["id"] in course_ids])]
    except (ValueError, TypeError, json.JSONDecodeError) as exc:
        logger.warning("Learning pathway response was invalid (%s).", type(exc).__name__)
        raise HTTPException(status_code=502, detail="The learning provider returned an invalid pathway. Please try again.") from exc

    path = {
        "id": str(uuid.uuid4()), "title": str(recommendation.get("title", "Personal learning pathway"))[:120],
        "goal": payload.goal, "role": payload.role, "level": payload.currentLevel, "weeklyHours": payload.weeklyHours,
        "rationale": str(recommendation.get("rationale", ""))[:700], "outcome": str(recommendation.get("outcome", ""))[:300],
        "courseIds": course_ids, "weeklyPlan": weeks, "provider": provider, "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    with LEARNING_LOCK:
        store = read_learning_store()
        learner = store.setdefault("learners", {}).setdefault(key, {"enrollments": {}, "paths": []})
        learner.setdefault("paths", []).insert(0, path)
        for course_id in course_ids:
            course_progress(learner, course_id)
        write_learning_store(store)
    return {"path": path}


@app.post("/learning/progress")
def update_learning_progress(payload: LearningProgressInput, x_learner_id: str | None = Header(default=None)):
    key = learner_key(x_learner_id)
    course = next((item for item in LEARNING_COURSES if item["id"] == payload.courseId), None)
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    if payload.action not in {"enroll", "complete-module", "submit-assessment"}:
        raise HTTPException(status_code=400, detail="Unsupported learning action.")
    with LEARNING_LOCK:
        store = read_learning_store()
        learner = store.setdefault("learners", {}).setdefault(key, {"enrollments": {}, "paths": []})
        enrollment = course_progress(learner, payload.courseId)
        if payload.action == "complete-module":
            if not payload.moduleId or payload.moduleId not in {module["id"] for module in course["modules"]}:
                raise HTTPException(status_code=400, detail="Choose a module in this course.")
            if payload.moduleId not in enrollment["completedModules"]:
                enrollment["completedModules"].append(payload.moduleId)
            result = {"completedModules": enrollment["completedModules"]}
        elif payload.action == "submit-assessment":
            if len(enrollment["completedModules"]) < len(course["modules"]):
                raise HTTPException(status_code=409, detail="Complete all course modules before taking the assessment.")
            questions = course["assessment"]
            if len(payload.answers) != len(questions) or any(answer < 0 or answer >= len(question["options"]) for answer, question in zip(payload.answers, questions)):
                raise HTTPException(status_code=400, detail="Answer every assessment question.")
            feedback = [{"correct": answer == question["correct"], "explanation": question["explanation"]} for answer, question in zip(payload.answers, questions)]
            score = round(100 * sum(item["correct"] for item in feedback) / len(questions))
            attempt = {"score": score, "passed": score >= 70, "submittedAt": datetime.now(timezone.utc).isoformat()}
            enrollment.setdefault("assessmentAttempts", []).insert(0, attempt)
            result = {**attempt, "feedback": feedback}
        else:
            result = {"enrolledAt": enrollment["enrolledAt"]}
        write_learning_store(store)
    return {"courseId": payload.courseId, "enrollment": enrollment, "result": result}


@app.post("/workflow/design")
def design_workflow(payload: WorkflowDesignInput):
    instructions = (
        "Design a draft for a People Operations workflow. Return only JSON with keys name, trigger, action, approval, requiredData, and failureHandling. "
        "Keep actions limited to preparing a checklist, routing a task, or drafting a reminder. Never make hiring, pay, performance, eligibility, or disciplinary decisions. "
        "Require a named human approval before contacting employees or changing a record. Minimise personal data and state what happens if required data is missing."
    )
    text, provider = generate_text(instructions, json.dumps({"team": payload.team, "repetitiveProcess": payload.process}, ensure_ascii=False))
    try:
        start, end = text.find("{"), text.rfind("}")
        draft = json.loads(text[start:end + 1])
        required = [str(value)[:100] for value in draft.get("requiredData", [])[:8]] if isinstance(draft.get("requiredData"), list) else []
        result = {"name": str(draft.get("name", "Workflow draft"))[:100], "trigger": str(draft.get("trigger", ""))[:300], "action": str(draft.get("action", ""))[:500], "approval": str(draft.get("approval", "Human approval required"))[:300], "requiredData": required, "failureHandling": str(draft.get("failureHandling", "Pause and ask the workflow owner to review."))[:300], "provider": provider}
        if not result["trigger"] or not result["action"]:
            raise ValueError("Workflow draft is missing a trigger or action.")
        return {"draft": result}
    except (ValueError, TypeError, json.JSONDecodeError) as exc:
        logger.warning("Workflow design response was invalid (%s).", type(exc).__name__)
        raise HTTPException(status_code=502, detail="The AI provider returned an invalid workflow draft. Please try again.") from exc


@app.post("/assistant")
def answer(payload: Question):
    docs = retrieve(payload.question)
    if not docs:
        return {"answer": "I couldn't find a relevant section in the available HR guide. Please ask People Operations to confirm.", "sources": []}
    context = "\n\n".join(f"[{doc['id']}] {doc['title']}: {doc['text']}" for doc in docs)
    instructions = (
        "You are PeopleOS, an HR information assistant. Answer only from the supplied HR source passages. "
        "Do not infer policy or invent entitlements. If the passages do not answer the question, say you could not find it and direct the employee to People Operations. "
        "Be concise and kind. Include inline source markers exactly as [source-id] for every policy claim. "
        "Never make hiring decisions or recommend decisions about an individual."
    )
    text, provider = generate_text(
        instructions,
        f"HR source passages:\n{context}\n\nEmployee question: {payload.question}",
    )
    cited_ids = set(re.findall(r"\[([a-z-]+)\]", text))
    sources = [{"title": doc["title"], "url": doc["url"]} for doc in docs if doc["id"] in cited_ids]
    if not sources:
        sources = [{"title": doc["title"], "url": doc["url"]} for doc in docs]
    return {"answer": text, "sources": sources, "provider": provider}


@app.post("/screen-candidate")
def screen_candidate(candidate: CandidateScreen):
    instructions = (
        "You help recruiters review role-related evidence consistently. Do not make or recommend a hiring decision, "
        "rank people, infer protected characteristics, or use a person's name, location, or source in the assessment. "
        "Return a short evidence-based fit review with three headings: Relevant evidence, Questions to verify, and Limits. "
        "Only use supplied skills and experience. Say when information is missing. Keep the review under 120 words."
    )
    review, provider = generate_text(
        instructions,
        f"Role: {candidate.role}\nExperience: {candidate.experience}\nSkills: {', '.join(candidate.skills) or 'Not provided'}",
    )
    return {"review": review, "provider": provider}


@app.post("/score-resume")
async def score_resume(resume: UploadFile = File(...), jobDescription: str = Form(...)):
    if resume.content_type != "application/pdf" and not (resume.filename or "").lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Choose a PDF resume.")
    if len(jobDescription.strip()) < 30 or len(jobDescription) > 20000:
        raise HTTPException(status_code=400, detail="Enter a job description between 30 and 20,000 characters.")
    content = await resume.read(8 * 1024 * 1024 + 1)
    if len(content) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="PDFs must be 8 MB or smaller.")
    if not content.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="The selected file is not a valid PDF.")
    try:
        reader = PdfReader(BytesIO(content), strict=False)
        if reader.is_encrypted:
            raise HTTPException(status_code=400, detail="This PDF is password protected. Upload an unlocked copy.")
        if len(reader.pages) > 40:
            raise HTTPException(status_code=400, detail="Resume PDFs must have 40 pages or fewer.")
        resume_text = "\n".join((page.extract_text() or "") for page in reader.pages).strip()
    except HTTPException:
        raise
    except Exception as exc:
        logger.info("PDF extraction failed (%s).", type(exc).__name__)
        raise HTTPException(status_code=400, detail="The PDF could not be read. Upload a valid, text-based PDF.") from exc
    if len(resume_text) < 300:
        raise HTTPException(status_code=422, detail="No readable resume text was found. This may be a scanned or non-resume PDF.")

    word_count = len(re.findall(r"\b[\w+#.-]+\b", resume_text))
    if word_count < 100 or word_count > 6000:
        raise HTTPException(status_code=422, detail="This document does not have a typical resume length. Upload a resume or CV PDF.")

    resume_lower = re.sub(r"\s+", " ", resume_text.lower())
    has_email = bool(re.search(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", resume_text, re.I))
    has_phone = bool(re.search(r"(?:\+?\d[\d\s().-]{7,}\d)", resume_text))
    if not (has_email or has_phone):
        raise HTTPException(status_code=422, detail="This PDF does not appear to contain resume contact details. Upload a candidate resume.")

    section_patterns = {
        "experience": r"\b(?:professional\s+experience|work\s+experience|employment\s+history|work\s+history|experience)\b",
        "education": r"\b(?:education|academic\s+background|qualifications)\b",
        "skills": r"\b(?:technical\s+skills|core\s+skills|skills|competencies|expertise)\b",
        "projects": r"\b(?:selected\s+projects|projects|certifications|licenses)\b",
    }
    section_hits = [name for name, pattern in section_patterns.items() if re.search(pattern, resume_lower)]
    resume_years = [int(year) for year in re.findall(r"\b(?:19|20)\d{2}\b", resume_text)]
    if len(section_hits) < 2 or not resume_years:
        raise HTTPException(status_code=422, detail="This PDF is missing resume structure. A candidate resume needs at least two sections (such as Experience, Education, or Skills) and a date or year.")

    stop_words = {
        "about", "above", "across", "after", "along", "also", "and", "any", "are", "as", "at", "based", "be", "because", "before", "between", "both", "by", "can", "candidate", "company", "data", "day", "demonstrated", "develop", "do", "does", "during", "each", "either", "employee", "etc", "experience", "for", "from", "good", "have", "having", "help", "how", "if", "in", "include", "including", "into", "is", "it", "its", "job", "join", "knowledge", "make", "manage", "more", "most", "must", "new", "not", "of", "on", "or", "our", "people", "position", "provide", "role", "should", "skill", "skills", "team", "than", "that", "the", "their", "them", "then", "there", "these", "this", "through", "to", "use", "using", "various", "we", "well", "what", "which", "who", "will", "with", "work", "year", "you", "your", "ability", "advanced", "basic", "excellent", "preferred", "proven", "related", "required", "strong", "years", "analyst", "designer", "manager", "senior", "junior", "lead", "associate", "specialist", "responsibilities", "responsible", "candidate"
    }

    def tokens(text):
        return re.findall(r"[a-z][a-z0-9+#.-]{1,}", text.lower())

    description_tokens = tokens(jobDescription)
    skill_vocabulary = [
        "machine learning", "deep learning", "data engineering", "data analysis", "data visualization", "statistical analysis", "A B testing", "product analytics", "people analytics", "financial modeling", "project management", "stakeholder management", "employee relations", "talent acquisition", "performance management", "learning management", "user research", "UX research", "product design", "design systems", "user experience", "user interface", "accessibility", "prototyping", "Figma", "SQL", "Python", "R programming", "JavaScript", "TypeScript", "Java", "C++", "C#", ".NET", "React", "Node.js", "Angular", "Vue", "HTML", "CSS", "REST API", "GraphQL", "AWS", "Amazon Web Services", "Azure", "Google Cloud Platform", "GCP", "Docker", "Kubernetes", "Terraform", "CI/CD", "Git", "Linux", "PostgreSQL", "MySQL", "MongoDB", "Snowflake", "dbt", "ETL", "Apache Spark", "Kafka", "Tableau", "Power BI", "Looker", "Excel", "Workday", "HRIS", "SAP SuccessFactors", "Oracle HCM", "payroll", "benefits administration", "compensation", "recruiting", "onboarding", "employee engagement", "change management", "Agile", "Scrum", "forecasting", "accounting", "budgeting", "salesforce", "CRM", "SEO", "content strategy", "copywriting", "customer support", "supply chain", "inventory management", "quality assurance", "test automation", "cybersecurity", "information security", "risk management", "privacy", "compliance", "communication", "coaching", "facilitation", "workforce planning"
    ]
    description_lower = re.sub(r"\s+", " ", jobDescription.lower())
    skill_terms = [term.lower() for term in sorted(skill_vocabulary, key=len, reverse=True) if re.search(r"(?<![a-z0-9])" + re.escape(term.lower()) + r"(?![a-z0-9])", description_lower)]
    terms = list(dict.fromkeys(skill_terms))
    if not terms:
        terms = list(dict.fromkeys(word for word in description_tokens if word not in stop_words))
        for left, right in zip(description_tokens, description_tokens[1:]):
            phrase = f"{left} {right}"
            if left not in stop_words and right not in stop_words and phrase not in terms:
                terms.append(phrase)
    terms = terms[:30]
    aliases = {
        "js": ["javascript"], "javascript": ["js"], "ts": ["typescript"], "typescript": ["ts"],
        "node.js": ["node js", "nodejs"], "node js": ["node.js", "nodejs"], "react.js": ["react", "reactjs"],
        "power bi": ["powerbi"], "powerbi": ["power bi"], "postgres": ["postgresql"], "postgresql": ["postgres"],
        "amazon web services": ["aws"], "aws": ["amazon web services"], "google cloud platform": ["gcp"], "gcp": ["google cloud platform"],
        "ms excel": ["excel", "microsoft excel"], "microsoft excel": ["excel", "ms excel"], "machine learning": ["ml"],
        "ml": ["machine learning"], "artificial intelligence": ["ai"], "ai": ["artificial intelligence"],
    }

    def term_found(term, text):
        variations = [term, *aliases.get(term, [])]
        return any(re.search(r"(?<![a-z0-9])" + re.escape(value) + r"(?![a-z0-9])", text) for value in variations)

    matched = [term for term in terms if term_found(term, resume_lower)]
    missing = [term for term in terms if term not in matched]
    experience_section = re.search(r"(?:professional\s+experience|work\s+experience|employment\s+history|work\s+history|experience)(.*?)(?:education|technical\s+skills|core\s+skills|skills|projects|certifications|summary|$)", resume_lower, re.S)
    experience_text = experience_section.group(1) if experience_section else ""
    experience_match_count = sum(1 for term in matched if term_found(term, experience_text))
    action_pattern = re.compile(r"\b(?:built|created|designed|developed|delivered|improved|reduced|increased|led|launched|implemented|automated|analyzed|analysed|managed|owned|shipped|deployed|integrated|maintained|migrated|optimized|optimised|saved|grew|achieved|supported|tested|reported|forecasted|coordinated|conducted|established|generated|streamlined|resolved|processed)\b", re.I)
    evidence_lines = [line for line in experience_text.splitlines() if action_pattern.search(line) or re.search(r"\b\d+(?:\.\d+)?\s*(?:%|percent|users|customers|employees|projects|months|years|hours|days|weeks|million|thousand|k|m)\b", line, re.I)]
    evidence_text = " ".join(evidence_lines)
    evidence_match_count = sum(1 for term in matched if term_found(term, evidence_text))
    experience_score = round(75 * evidence_match_count / max(len(terms), 1))
    role_term_score = round(15 * len(matched) / max(len(terms), 1))
    structure_score = round(10 * min(len(section_hits), 4) / 4)
    total = min(100, experience_score + role_term_score + structure_score)
    return {
        "score": total,
        "summary": f"{evidence_match_count} of {len(terms)} role-specific terms have evidence in an experience statement; {len(matched)} appear somewhere in the resume. The score also checks resume structure, contact details, dates, and text length.",
        "breakdown": [
            {"name": "Role terms in evidence statements", "score": experience_score, "max": 75},
            {"name": "Role terms across resume", "score": role_term_score, "max": 15},
            {"name": "Resume section structure", "score": structure_score, "max": 10},
        ],
        "matchedTerms": matched[:12],
        "missingTerms": missing[:8],
        "evidenceTerms": [term for term in matched if term_found(term, evidence_text)][:12],
        "documentChecks": {"wordCount": word_count, "sectionsDetected": section_hits, "contactDetailsDetected": has_email or has_phone, "dateEvidenceDetected": bool(resume_years)},
    }
