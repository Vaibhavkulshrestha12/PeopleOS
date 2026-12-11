"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The request could not be completed.");
  return data;
}

function useRemoteData(url, initial) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => { try { setData(await requestJson(url)); setError(""); } catch (reason) { setError(reason.message); } }, [url]);
  useEffect(() => { refresh(); }, [refresh]);
  return { data, setData, error, setError, refresh };
}

function PeopleWorkspace() {
  const { data, setData, error, setError, refresh } = useRemoteData("/api/people", { profile: { team: "", skills: [] }, teams: [] });
  const [team, setTeam] = useState("");
  const [teamFilter, setTeamFilter] = useState("");
  const [skills, setSkills] = useState([]);
  const [skillName, setSkillName] = useState("");
  const [skillLevel, setSkillLevel] = useState(3);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => { setTeam(data.profile.team || ""); setSkills(data.profile.skills || []); }, [data.profile]);
  useEffect(() => { if (!teamFilter && data.teams.length) setTeamFilter(data.profile.team || data.teams[0].team); }, [data.teams, data.profile.team, teamFilter]);
  const selectedTeam = data.teams.find((item) => item.team === teamFilter);

  function addSkill(event) {
    event.preventDefault();
    const name = skillName.trim();
    if (!name || skills.some((item) => item.name.toLowerCase() === name.toLowerCase())) return;
    setSkills((items) => [...items, { name, level: Number(skillLevel) }]); setSkillName("");
  }
  async function saveProfile(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try { await requestJson("/api/people", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ team, skills }) }); await refresh(); setNotice("Your skill profile is saved. Team reporting uses aggregated self-reported ratings."); }
    catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  }

  return <>
    <div className="workspace-hero"><div><div className="eyebrow">PEOPLE INTELLIGENCE</div><h1>Map capability across your organisation.</h1><p className="subtitle">Collect self-reported skills, review team coverage, and use aggregate signals to plan development.</p></div></div>
    {(error || notice) && <div className={error ? "lms-alert" : "lms-notice"} role={error ? "alert" : "status"}>{error || notice}</div>}
    <div className="learning-summary"><div><strong>{data.teams.reduce((sum, item) => sum + item.people, 0)}</strong><span>profiles in this workspace</span></div><div><strong>{selectedTeam?.coverage ?? 0}%</strong><span>{team || "Selected team"} profile coverage</span></div><div><strong>{selectedTeam?.skills.length ?? 0}</strong><span>skills currently mapped</span></div></div>
    <div className="people-work-grid">
      <section className="pipeline-card people-profile-card"><div className="employee-portal-head"><div><h2>Your competency profile</h2><p>Add skills and rate your current proficiency.</p></div></div><form className="people-profile-form" onSubmit={saveProfile}><label>Team or function<input required minLength="2" maxLength="100" value={team} onChange={(event) => setTeam(event.target.value)} placeholder="e.g. People Operations" /></label><div className="people-add-skill"><label>Skill<input value={skillName} maxLength="80" onChange={(event) => setSkillName(event.target.value)} placeholder="e.g. workforce planning" /></label><label>Self-rating<select value={skillLevel} onChange={(event) => setSkillLevel(event.target.value)}><option value="1">1 · Learning</option><option value="2">2 · Practicing</option><option value="3">3 · Independent</option><option value="4">4 · Advanced</option><option value="5">5 · Can coach others</option></select></label><button className="button button-secondary" type="button" disabled={!skillName.trim()} onClick={addSkill}>Add skill</button></div><div className="people-skill-chips">{skills.length ? skills.map((item) => <button type="button" key={item.name} title="Remove skill" onClick={() => setSkills((items) => items.filter((skill) => skill.name !== item.name))}>{item.name}<span>{item.level}/5</span><b>×</b></button>) : <p>Add skills to start your profile.</p>}</div><button className="button button-primary" disabled={saving || skills.length === 0}>{saving ? "Saving…" : "Save competency profile"}</button></form></section>
      <section className="pipeline-card people-analytics-card"><div className="employee-portal-head"><div><h2>Team capability view</h2><p>Average self-ratings, grouped by team and skill.</p></div><select aria-label="Select team" value={teamFilter} onChange={(event) => setTeamFilter(event.target.value)}><option value="">Select team</option>{data.teams.map((item) => <option key={item.team}>{item.team}</option>)}</select></div>{selectedTeam?.skills.length ? <div className="team-skill-list"><div className="team-skill-heading"><strong>{selectedTeam.team}</strong><span>{selectedTeam.people} profiles · {selectedTeam.coverage}% mapped</span></div>{selectedTeam.skills.map((skill) => <div className="team-skill" key={skill.name}><div><span>{skill.name} <small>{skill.count} self-report{skill.count === 1 ? "" : "s"}</small></span><strong>{skill.level}/5</strong></div><div className="team-skill-track"><i style={{ width: `${skill.level * 20}%` }} /></div></div>)}</div> : <div className="lms-empty">No team skills are available yet. Save profiles to create a team view.</div>}</section>
    </div>
    <div className="workspace-note"><strong>Reporting definition</strong><span>Proficiency levels are self-reported, not performance ratings. Team averages are shown only when profiles exist. This local installation does not yet connect to an HRIS or enforce a minimum group size.</span></div>
  </>;
}

function ExperienceWorkspace({ onAsk }) {
  const { data, setData, error, setError, refresh } = useRemoteData("/api/experience", { articles: [], requests: [], pulse: { responded: false, responseCount: 0, average: null } });
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Benefits");
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [pulseRating, setPulseRating] = useState(3);
  const [notice, setNotice] = useState("");
  const filtered = useMemo(() => data.articles.filter((article) => `${article.title} ${article.category} ${article.summary}`.toLowerCase().includes(query.toLowerCase())), [data.articles, query]);

  async function submitRequest(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const result = await requestJson("/api/experience", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, summary, details }) });
      setData((current) => ({ ...current, requests: [result.request, ...current.requests] })); setSummary(""); setDetails(""); setNotice(`Request ${result.request.id} was recorded with status Open.`);
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }
  async function submitPulse(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try { const result = await requestJson("/api/experience", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "pulse", rating: Number(pulseRating) }) }); await refresh(); setNotice(result.message); }
    catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }

  return <>
    <div className="workspace-hero"><div><div className="eyebrow">EMPLOYEE EXPERIENCE</div><h1>One place for answers and People support.</h1><p className="subtitle">Search source-linked guidance, ask the HR copilot, and track a request to the People team.</p></div><button className="button button-secondary" type="button" onClick={onAsk}>Ask PeopleOS <span>↗</span></button></div>
    {error && <div className="lms-alert" role="alert">{error}</div>}{notice && <div className="lms-notice" role="status">{notice}</div>}
    <div className="learning-summary"><div><strong>{data.articles.length}</strong><span>published help guides</span></div><div><strong>{data.requests.filter((item) => item.status !== "Closed").length}</strong><span>your open requests</span></div><div><strong>PeopleOS</strong><span>source-linked HR copilot</span></div></div>
    <div className="people-work-grid experience-grid"><section className="pipeline-card employee-portal"><div className="employee-portal-head"><div><h2>Help centre</h2><p>Search approved guides and open the source page.</p></div><label className="search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search help articles" aria-label="Search help articles" /></label></div><div className="help-article-list">{filtered.length ? filtered.map((article) => <article key={article.id}><span className="feature-mark">↗</span><div><small>{article.category}</small><strong>{article.title}</strong><p>{article.summary}</p></div><a className="article-link" href={article.href}>Open</a></article>) : <p className="portal-empty">No guide matches that search.</p>}</div></section>
      <section className="pipeline-card request-card"><div className="employee-portal-head"><div><h2>Contact People Operations</h2><p>Requests are saved to this workspace and associated with your account.</p></div></div><form onSubmit={submitRequest}><label>Request type<select value={category} onChange={(event) => setCategory(event.target.value)}>{["Benefits", "Pay and documents", "Workplace support", "Learning", "Other"].map((item) => <option key={item}>{item}</option>)}</select></label><label>Short summary<input required minLength="5" maxLength="160" value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="What do you need help with?" /></label><label>Details<textarea required minLength="10" maxLength="2000" rows="4" value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Add context that will help the People team respond." /></label><button className="button button-primary" disabled={busy}>{busy ? "Submitting…" : "Submit request"}</button></form></section></div>
    <section className="lms-section"><div className="lms-section-title"><div><h2>Your requests</h2><p>Request history is private to your signed-in account.</p></div></div>{data.requests.length ? <div className="people-ticket-list">{data.requests.map((item) => <article key={item.id}><div><span>{item.id} · {item.category}</span><strong>{item.summary}</strong><small>Opened {new Date(item.createdAt).toLocaleString()}</small></div><b className={`ticket-status ${item.status.toLowerCase()}`}>{item.status}</b></article>)}</div> : <div className="lms-empty">No People requests yet.</div>}</section>
    <section className="learning-help pulse-card"><div><div className="eyebrow">EMPLOYEE PULSE · MONTHLY</div><h2>How has work felt for you lately?</h2><p>One optional check-in per month. Individual responses are not shown in the aggregate; the average appears after five responses.</p>{data.pulse.average !== null && <div className="pulse-average"><strong>{data.pulse.average}/5</strong><span>average from {data.pulse.responseCount} responses this month</span></div>}</div><form onSubmit={submitPulse}>{data.pulse.responded ? <span className="request-confirmation">Your monthly check-in is recorded. Thank you.</span> : <><label htmlFor="pulse-rating">Choose a response</label><select id="pulse-rating" value={pulseRating} onChange={(event) => setPulseRating(event.target.value)}><option value="1">1 · Very difficult</option><option value="2">2 · Difficult</option><option value="3">3 · Mixed</option><option value="4">4 · Good</option><option value="5">5 · Very good</option></select><button className="button button-primary" type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit check-in"}</button></>}</form></section>
  </>;
}

function AutomationsWorkspace() {
  const { data, setData, error, setError, refresh } = useRemoteData("/api/workflows", { workflows: [], runs: [] });
  const [selected, setSelected] = useState(null);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [process, setProcess] = useState("");
  const [designing, setDesigning] = useState(false);
  const [draft, setDraft] = useState(null);

  async function setActive(workflow, active) {
    setError("");
    try { await requestJson("/api/workflows", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "set-active", workflowId: workflow.id, active }) }); await refresh(); }
    catch (reason) { setError(reason.message); }
  }
  async function approveRun() {
    if (!selected || !approved) return;
    setBusy(true); setError(""); setNotice("");
    try { const result = await requestJson("/api/workflows", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "approve-run", workflowId: selected.id, approved: true }) }); await refresh(); setNotice(`${result.run.id.slice(0, 8)} approved and recorded. ${result.message}`); setSelected(null); setApproved(false); }
    catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }
  async function designWorkflow(event) {
    event.preventDefault(); setDesigning(true); setError(""); setDraft(null);
    try { const result = await requestJson("/api/workflows/design", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ process, team: "People Operations" }) }); setDraft(result.draft); }
    catch (reason) { setError(reason.message); }
    finally { setDesigning(false); }
  }
  async function saveDraft() {
    setBusy(true); setError("");
    try { const result = await requestJson("/api/workflows", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create-custom", draft }) }); setData((current) => ({ ...current, workflows: [result.workflow, ...current.workflows] })); setDraft(null); setProcess(""); setNotice("Workflow saved. It stays enabled and requires approval for every run."); }
    catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }

  return <>
    <div className="workspace-hero"><div><div className="eyebrow">AUTONOMOUS WORKFLOWS</div><h1>Automate routine HR handoffs with oversight.</h1><p className="subtitle">Control workflow status, review trigger and action details, and keep an approval history.</p></div></div>
    {error && <div className="lms-alert" role="alert">{error}</div>}{notice && <div className="lms-notice" role="status">{notice}</div>}
    <div className="learning-summary"><div><strong>{data.workflows.filter((item) => item.active).length}</strong><span>enabled workflows</span></div><div><strong>{data.runs.length}</strong><span>recent approved runs</span></div><div><strong>Approval required</strong><span>for every run</span></div></div>
    <section className="pipeline-card workflow-builder"><div className="employee-portal-head"><div><div className="eyebrow">AI WORKFLOW DESIGNER</div><h2>Describe a repetitive process</h2><p>Generate an editable workflow proposal with a trigger, action, required data, and approval point.</p></div></div><form onSubmit={designWorkflow}><label htmlFor="workflow-process">What is repeated today?</label><textarea id="workflow-process" value={process} onChange={(event) => setProcess(event.target.value)} minLength={20} maxLength={1500} rows="3" required placeholder="Example: When a candidate reaches Offer, someone has to remind the recruiter to prepare the reference-check request." /><button className="button button-primary" type="submit" disabled={designing}>{designing ? "Drafting workflow…" : "Draft with AI"}</button></form>{draft && <div className="workflow-ai-draft"><div className="workflow-draft-heading"><div><span className="lms-category">AI DRAFT · {draft.provider}</span><h3>Review and edit before saving</h3></div></div><label>Workflow name<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label><label>Trigger<input value={draft.trigger} onChange={(event) => setDraft({ ...draft, trigger: event.target.value })} /></label><label>Proposed action<textarea rows="2" value={draft.action} onChange={(event) => setDraft({ ...draft, action: event.target.value })} /></label><label>Required approval<input value={draft.approval} onChange={(event) => setDraft({ ...draft, approval: event.target.value })} /></label>{draft.requiredData?.length > 0 && <p>Data needed: {draft.requiredData.join(", ")}</p>}<p>Failure handling: {draft.failureHandling}</p><button className="button button-primary" type="button" disabled={busy} onClick={saveDraft}>{busy ? "Saving…" : "Save workflow"}</button></div>}</section>
    <section className="pipeline-card workflow-list"><div className="employee-portal-head"><div><h2>Workflow library</h2><p>Each workflow documents its trigger, proposed action, and approval owner.</p></div></div>{data.workflows.map((workflow) => <article className="workflow-row" key={workflow.id}><div className="workflow-mark">⟳</div><div className="workflow-copy"><strong>{workflow.name}</strong><span>{workflow.area} · Trigger: {workflow.trigger}</span><small>Action: {workflow.action}</small><small>Approval: {workflow.approval}</small></div><label className="workflow-switch"><input type="checkbox" checked={workflow.active} onChange={(event) => setActive(workflow, event.target.checked)} /><span>{workflow.active ? "Enabled" : "Paused"}</span></label><button className="button button-secondary" type="button" disabled={!workflow.active} onClick={() => { setSelected(workflow); setApproved(false); }}>Review run</button></article>)}</section>
    <section className="lms-section"><div className="lms-section-title"><div><h2>Approval history</h2><p>Recorded for your account. No external message or HR record is changed by this prototype.</p></div></div>{data.runs.length ? <div className="people-ticket-list">{data.runs.map((run) => <article key={run.id}><div><span>{run.id.slice(0, 8)} · {new Date(run.createdAt).toLocaleString()}</span><strong>{run.name}</strong><small>{run.status}</small></div><b className="ticket-status open">Approved</b></article>)}</div> : <div className="lms-empty">No workflow runs have been approved.</div>}</section>
    {selected && <div className="review-overlay" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="review-dialog" role="dialog" aria-modal="true" aria-labelledby="workflow-preview-title"><button className="dialog-close" type="button" aria-label="Close preview" onClick={() => setSelected(null)}>×</button><div className="eyebrow">APPROVAL REVIEW</div><h2 id="workflow-preview-title">{selected.name}</h2><p className="assessment-question"><strong>Trigger</strong><br />{selected.trigger}<br /><br /><strong>Proposed action</strong><br />{selected.action}<br /><br /><strong>Approval owner</strong><br />{selected.approval}</p><label className="approval-check"><input type="checkbox" checked={approved} onChange={(event) => setApproved(event.target.checked)} /> I reviewed the trigger and approve recording this run.</label><button className="button button-primary" type="button" disabled={!approved || busy} onClick={approveRun}>{busy ? "Recording…" : "Approve and record run"}</button></section></div>}
    <div className="workspace-note"><strong>Integration boundary</strong><span>Workflow configuration and approval history persist locally. Connectors, scheduled event listeners, and email/task execution still need an approved HR system integration.</span></div>
  </>;
}

function InsightsWorkspace() {
  const { data, error } = useRemoteData("/api/insights", null);
  if (error) return <><div className="workspace-hero"><div><div className="eyebrow">ORGANISATIONAL INSIGHTS</div><h1>Review workforce signals.</h1></div></div><div className="lms-alert" role="alert">{error}</div></>;
  if (!data) return <div className="lms-empty">Loading current workspace metrics…</div>;
  const stageOrder = ["Review", "Screening", "Interview", "Offer", "Hired"];
  const lessonRate = data.learning.lessonSlotsTracked ? Math.round(data.learning.completedLessons / data.learning.lessonSlotsTracked * 100) : null;
  const signals = [];
  if (!data.people.profiles) signals.push("No competency profiles have been submitted yet.");
  else if (data.people.teams.some((team) => team.coverage < 50)) signals.push("At least one team has skill profile coverage below 50%; check whether the profile process is reaching that team.");
  if (!data.learning.activeCourses) signals.push("No learner course enrollments are recorded in this workspace yet.");
  if (data.experience.pulseResponses > 0 && data.experience.pulseAverage === null) signals.push("Pulse results remain hidden until at least five responses are available.");
  if (!signals.length) signals.push("Current records are available across recruiting, learning, and team capability. Review each measure with its data scope before acting.");

  return <>
    <div className="workspace-hero"><div><div className="eyebrow">PEOPLE INTELLIGENCE · ORGANISATIONAL INSIGHTS</div><h1>Review current workforce signals.</h1><p className="subtitle">A snapshot from candidate, skill profile, learning, support, and pulse records in this workspace.</p></div><span className="insight-updated">Updated {new Date(data.generatedAt).toLocaleString()}</span></div>
    <div className="learning-summary"><div><strong>{data.recruiting.candidates}</strong><span>candidates in pipeline</span></div><div><strong>{data.people.profiles}</strong><span>self-reported skill profiles</span></div><div><strong>{lessonRate === null ? "—" : `${lessonRate}%`}</strong><span>lesson completion across enrollments</span></div></div>
    <div className="insight-grid"><section className="pipeline-card insight-panel"><div className="employee-portal-head"><div><h2>Recruiting pipeline</h2><p>Current candidate count by stage.</p></div></div><div className="insight-bars">{stageOrder.map((stage) => { const count = data.recruiting.stages[stage] || 0; const percent = data.recruiting.candidates ? Math.round(count / data.recruiting.candidates * 100) : 0; return <div className="insight-bar-row" key={stage}><span>{stage}</span><div><i style={{ width: `${percent}%` }} /></div><strong>{count}</strong></div>; })}</div></section>
      <section className="pipeline-card insight-panel"><div className="employee-portal-head"><div><h2>Learning activity</h2><p>Progress and assessment from saved learner records.</p></div></div><div className="insight-stat-list"><div><span>Enrolled courses</span><strong>{data.learning.activeCourses}</strong></div><div><span>Lessons completed</span><strong>{data.learning.completedLessons}/{data.learning.lessonSlotsTracked}</strong></div><div><span>Assessment attempts</span><strong>{data.learning.assessmentAttempts}</strong></div><div><span>Average assessment score</span><strong>{data.learning.averageAssessmentScore === null ? "—" : `${data.learning.averageAssessmentScore}%`}</strong></div></div></section>
      <section className="pipeline-card insight-panel"><div className="employee-portal-head"><div><h2>Team skill coverage</h2><p>Self-reported profiles, aggregated by team.</p></div></div>{data.people.teams.length ? <div className="insight-team-list">{data.people.teams.map((team) => <article key={team.name}><div><strong>{team.name}</strong><span>{team.profiles} profiles · {team.mappedSkills} skills</span></div><b>{team.coverage}%</b><div className="team-skill-track"><i style={{ width: `${team.coverage}%` }} /></div></article>)}</div> : <div className="lms-empty">No team profiles available.</div>}</section>
      <section className="pipeline-card insight-panel"><div className="employee-portal-head"><div><h2>Employee support and pulse</h2><p>Open requests and current-month engagement check-in.</p></div></div><div className="insight-stat-list"><div><span>Open support requests</span><strong>{data.experience.openRequests}</strong></div><div><span>Pulse responses this month</span><strong>{data.experience.pulseResponses}</strong></div><div><span>Pulse average</span><strong>{data.experience.pulseAverage === null ? "Withheld" : `${data.experience.pulseAverage}/5`}</strong></div></div></section></div>
    <section className="learning-help insight-signals"><div><div className="eyebrow">SIGNALS TO REVIEW</div><h2>Questions for the People team</h2><ul>{signals.map((signal) => <li key={signal}>{signal}</li>)}</ul></div></section>
    <div className="workspace-note"><strong>Scope</strong><span>{data.dataNotes.join(" ")} This snapshot does not compare historical periods and should not be used to make decisions about individual employees.</span></div>
  </>;
}

export default function PeopleExperienceWorkspaces({ view, onAsk }) {
  if (view === "People") return <PeopleWorkspace />;
  if (view === "Experience") return <ExperienceWorkspace onAsk={onAsk} />;
  if (view === "Insights") return <InsightsWorkspace />;
  return <AutomationsWorkspace />;
}
