"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const TABS = ["For you", "Course catalogue", "My learning", "Assessments"];

export default function LearningWorkspace({ onAsk }) {
  const [workspace, setWorkspace] = useState({ courses: [], enrollments: {}, paths: [], aiAvailable: false });
  const [tab, setTab] = useState("For you");
  const [goal, setGoal] = useState("");
  const [role, setRole] = useState("");
  const [level, setLevel] = useState("Developing");
  const [weeklyHours, setWeeklyHours] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [openModule, setOpenModule] = useState(null);
  const [answers, setAnswers] = useState({});
  const [assessmentResult, setAssessmentResult] = useState(null);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/learning", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load learning records.");
    setWorkspace(data);
    return data;
  }, []);

  useEffect(() => { refresh().catch((reason) => setError(reason.message)); }, [refresh]);

  const selectedCourse = workspace.courses.find((course) => course.id === selectedCourseId);
  const enrolledCourses = useMemo(() => workspace.courses.filter((course) => workspace.enrollments[course.id]), [workspace]);
  const completedCount = useMemo(() => Object.values(workspace.enrollments).reduce((sum, item) => sum + (item.completedModules?.length || 0), 0), [workspace]);

  async function post(path, payload) {
    const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "The learning request could not be completed.");
    return data;
  }

  async function generatePath(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const data = await post("/api/learning/paths", { goal, role, currentLevel: level, weeklyHours: Number(weeklyHours) });
      await refresh(); setNotice(`Path created with ${data.path.provider} using your selected goal, role, level, and weekly study time.`);
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }

  async function enroll(course) {
    setError(""); setNotice("");
    try { await post("/api/learning/progress", { action: "enroll", courseId: course.id }); await refresh(); setSelectedCourseId(course.id); setOpenModule(course.modules[0]?.id || null); setTab("My learning"); setNotice(`${course.title} added to My learning.`); }
    catch (reason) { setError(reason.message); }
  }

  async function completeModule(course, module) {
    setError("");
    try { await post("/api/learning/progress", { action: "complete-module", courseId: course.id, moduleId: module.id }); await refresh(); setNotice(`${module.title} marked complete.`); setOpenModule(null); }
    catch (reason) { setError(reason.message); }
  }

  async function submitAssessment(course) {
    setError(""); setAssessmentResult(null);
    const selected = course.assessment.map((_, index) => answers[`${course.id}:${index}`]);
    if (selected.some((answer) => answer === undefined)) { setError("Answer every question before submitting."); return; }
    try {
      const data = await post("/api/learning/progress", { action: "submit-assessment", courseId: course.id, answers: selected });
      setAssessmentResult({ courseId: course.id, ...data.result }); await refresh();
    } catch (reason) { setError(reason.message); }
  }

  function courseCard(course, actionLabel) {
    const progress = workspace.enrollments[course.id];
    const done = progress?.completedModules?.length || 0;
    return <article className="lms-course-card" key={course.id}>
      <div className="lms-course-card-top"><span className="lms-category">{course.category}</span><span className="lms-level">{course.level}</span></div>
      <h3>{course.title}</h3><p>{course.description}</p>
      <div className="lms-skill-tags">{course.skills.map((skill) => <span key={skill}>{skill}</span>)}</div>
      <div className="lms-course-meta"><span>{course.modules.length} lessons</span><span>{course.durationHours} hours</span>{progress && <span>{done}/{course.modules.length} complete</span>}</div>
      <button className="button button-primary" type="button" onClick={() => progress ? (setSelectedCourseId(course.id), setTab("My learning")) : enroll(course)}>{progress ? "Continue course" : actionLabel}</button>
    </article>;
  }

  return <>
    <div className="workspace-hero lms-hero"><div><div className="eyebrow">LEARNING INTELLIGENCE</div><h1>Develop skills through structured learning.</h1><p className="subtitle">Build a role-related pathway, work through guided lessons, and check understanding with assessments.</p></div><div className="lms-hero-stat"><strong>{enrolledCourses.length}</strong><span>courses in progress</span></div></div>
    <nav className="lms-tabs" aria-label="Learning sections">{TABS.map((item) => <button type="button" key={item} className={tab === item ? "selected" : ""} onClick={() => { setTab(item); setError(""); }}>{item}{item === "My learning" && enrolledCourses.length > 0 && <span>{enrolledCourses.length}</span>}</button>)}</nav>
    {error && <div className="lms-alert" role="alert">{error}</div>}{notice && <div className="lms-notice" role="status">{notice}</div>}

    {tab === "For you" && <>
      <section className="lms-personalise pipeline-card"><div className="lms-section-title"><div><div className="eyebrow">AI PATHWAY BUILDER</div><h2>Start with a skill goal</h2><p>PeopleOS uses your stated goal and role to sequence courses from the catalogue. It does not infer skills from employee records.</p></div><span className={`ai-availability ${workspace.aiAvailable ? "available" : ""}`}><i />{workspace.aiAvailable ? "AI provider connected" : "AI provider not configured"}</span></div>
        <form className="lms-goal-form" onSubmit={generatePath}>
          <label>Learning goal<input required minLength="3" maxLength="160" value={goal} onChange={(event) => setGoal(event.target.value)} placeholder="e.g. assess workforce trends responsibly" /></label>
          <label>Current role<input required minLength="2" maxLength="120" value={role} onChange={(event) => setRole(event.target.value)} placeholder="e.g. People Operations Partner" /></label>
          <label>Self-reported level<select value={level} onChange={(event) => setLevel(event.target.value)}><option>Starting out</option><option>Developing</option><option>Experienced</option></select></label>
          <label>Study time per week<select value={weeklyHours} onChange={(event) => setWeeklyHours(event.target.value)}>{[1, 2, 3, 4, 5, 6, 8, 10].map((hours) => <option key={hours} value={hours}>{hours} hours</option>)}</select></label>
          <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Building your pathway…" : "Build learning pathway"}</button>
        </form>
        {!workspace.aiAvailable && <p className="lms-setup-note">Add `GEMINI_API_KEY` or `OPENAI_API_KEY` to `.env` to generate personalized pathways. Catalogue courses and progress tracking remain available.</p>}
      </section>
      <section className="lms-section"><div className="lms-section-title"><div><h2>Your learning pathways</h2><p>AI-generated plans are saved to your signed-in learner profile.</p></div></div>{workspace.paths.length ? <div className="lms-path-list">{workspace.paths.map((path) => <article className="lms-path-card" key={path.id}><div className="lms-path-head"><span className="lms-category">{path.role} · {path.level}</span><span className="lms-level">{path.weeklyHours} hrs/week</span></div><h3>{path.title}</h3><p>{path.rationale}</p>{path.outcome && <div className="lms-outcome"><strong>Target outcome</strong><span>{path.outcome}</span></div>}<div className="lms-path-courses"><strong>Course sequence</strong><ol>{path.courseIds.map((id) => <li key={id}>{workspace.courses.find((course) => course.id === id)?.title || id}</li>)}</ol></div><details><summary>View weekly plan</summary><ul>{path.weeklyPlan.map((week, index) => <li key={`${path.id}-${index}`}><strong>{week.week}</strong> {week.focus}</li>)}</ul></details><small>Generated with {path.provider} · {new Date(path.createdAt).toLocaleDateString()}</small></article>)}</div> : <div className="lms-empty">No pathway yet. Enter a goal, role, and study time above to create one.</div>}</section>
      <section className="lms-section"><div className="lms-section-title"><div><h2>Explore courses</h2><p>Structured courses with objectives, lessons, and an end-of-course assessment.</p></div><button className="text-button" type="button" onClick={() => setTab("Course catalogue")}>Open catalogue →</button></div><div className="lms-course-grid">{workspace.courses.slice(0, 3).map((course) => courseCard(course, "Add to my learning"))}</div></section>
    </>}

    {tab === "Course catalogue" && <section className="lms-section"><div className="lms-section-title"><div><h2>Course catalogue</h2><p>{workspace.courses.length} structured courses · learning goals, lesson content, skill tags, and knowledge checks.</p></div></div><div className="lms-course-grid">{workspace.courses.map((course) => courseCard(course, "Enroll"))}</div></section>}

    {tab === "My learning" && <section className="lms-section"><div className="lms-section-title"><div><h2>My learning</h2><p>Progress is saved to your signed-in profile and available when you return.</p></div><div className="lms-progress-total">{completedCount} lessons completed</div></div>{!enrolledCourses.length ? <div className="lms-empty">You have no active courses. Browse the catalogue to enroll.</div> : <div className="lms-course-grid">{enrolledCourses.map((course) => courseCard(course, "Continue course"))}</div>}
      {selectedCourse && workspace.enrollments[selectedCourse.id] && <section className="lms-course-detail"><div className="lms-section-title"><div><span className="lms-category">{selectedCourse.category}</span><h2>{selectedCourse.title}</h2><p>{selectedCourse.description}</p></div><button className="text-button" type="button" onClick={() => setSelectedCourseId(null)}>Close course</button></div><div className="lms-lesson-list">{selectedCourse.modules.map((module, index) => { const complete = workspace.enrollments[selectedCourse.id].completedModules?.includes(module.id); return <article className={`lms-lesson${complete ? " complete" : ""}`} key={module.id}><div className="lms-lesson-index">{complete ? "✓" : String(index + 1).padStart(2, "0")}</div><div className="lms-lesson-main"><div className="lms-lesson-heading"><div><strong>{module.title}</strong><span>{module.minutes} min · {module.objective}</span></div><button className="button button-secondary" type="button" disabled={complete} onClick={() => setOpenModule(openModule === module.id ? null : module.id)}>{complete ? "Completed" : openModule === module.id ? "Hide lesson" : "Open lesson"}</button></div>{openModule === module.id && <div className="lms-lesson-content"><p>{module.content}</p><button className="button button-primary" type="button" onClick={() => completeModule(selectedCourse, module)}>Mark lesson complete</button></div>}</div></article>; })}</div></section>}
    </section>}

    {tab === "Assessments" && <section className="lms-section"><div className="lms-section-title"><div><h2>Knowledge checks</h2><p>Complete the course lessons to unlock an assessment. Results are attached to the course record.</p></div></div>{enrolledCourses.length ? <div className="lms-assessment-list">{enrolledCourses.map((course) => { const enrollment = workspace.enrollments[course.id]; const unlocked = enrollment.completedModules?.length >= course.modules.length; const latest = enrollment.assessmentAttempts?.[0]; return <article className="lms-assessment-card" key={course.id}><div><span className="lms-category">{course.category}</span><h3>{course.title}</h3><p>{course.assessment.length} questions · {unlocked ? "Ready" : `${course.modules.length - (enrollment.completedModules?.length || 0)} lessons remaining`}</p>{latest && <span className="assessment-latest">Latest: {latest.score}% · {latest.passed ? "Passed" : "Try again"}</span>}</div><button className="button button-primary" type="button" disabled={!unlocked} onClick={() => { setSelectedCourseId(course.id); setAnswers({}); setAssessmentResult(null); }}>{unlocked ? "Start assessment" : "Complete lessons first"}</button></article>; })}</div> : <div className="lms-empty">Enroll in a course to view its assessment.</div>}
      {selectedCourse && workspace.enrollments[selectedCourse.id] && workspace.enrollments[selectedCourse.id].completedModules?.length >= selectedCourse.modules.length && <div className="lms-assessment-taking"><div className="lms-section-title"><div><span className="lms-category">ASSESSMENT</span><h2>{selectedCourse.title}</h2><p>Choose one answer for each question. A passing score is 70%; you can retry.</p></div></div>{selectedCourse.assessment.map((question, index) => <fieldset className="lms-question" key={`${selectedCourse.id}-${index}`}><legend>{index + 1}. {question.question}</legend>{question.options.map((option, optionIndex) => <label key={option}><input type="radio" name={`q-${selectedCourse.id}-${index}`} checked={answers[`${selectedCourse.id}:${index}`] === optionIndex} onChange={() => setAnswers((current) => ({ ...current, [`${selectedCourse.id}:${index}`]: optionIndex }))} />{option}</label>)}</fieldset>)}<button className="button button-primary" type="button" onClick={() => submitAssessment(selectedCourse)}>Submit assessment</button>{assessmentResult?.courseId === selectedCourse.id && <div className={`lms-assessment-result${assessmentResult.passed ? " passed" : ""}`}><strong>{assessmentResult.score}% · {assessmentResult.passed ? "Assessment passed" : "Not passed yet — review the lessons and retry"}</strong>{assessmentResult.feedback.map((item, index) => <p key={index}>{item.correct ? "Correct." : "Review."} {item.explanation}</p>)}</div>}</div>}
    </section>}

    <section className="learning-help"><div><div className="eyebrow">LEARNING SUPPORT</div><h2>Questions about the catalogue?</h2><p>Ask PeopleOS about course topics. Learner progress stays in your profile.</p></div><button className="button button-secondary" type="button" onClick={onAsk}>Ask PeopleOS <span>↗</span></button></section>
    <footer className="page-footer">PeopleOS <span>·</span> Course materials are internal prototype content; complete company policy training in the approved system.</footer>
  </>;
}
