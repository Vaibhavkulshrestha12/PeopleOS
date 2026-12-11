"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

function dateInputValue(date = new Date()) { const offset = date.getTimezoneOffset(); return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10); }

export default function OnboardingWorkspace() {
  const [plans, setPlans] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: "", role: "", startDate: dateInputValue(), buddy: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");

  const refresh = useCallback(async () => {
    const response = await fetch("/api/onboarding", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load onboarding plans.");
    setPlans(data.plans);
    setSelectedId((current) => current && data.plans.some((plan) => plan.id === current) ? current : data.plans[0]?.id || null);
  }, []);

  useEffect(() => { refresh().catch((reason) => setError(reason.message)).finally(() => setLoading(false)); }, [refresh]);

  const filteredPlans = useMemo(() => plans.filter((plan) => `${plan.name} ${plan.role} ${plan.id}`.toLowerCase().includes(query.toLowerCase())), [plans, query]);
  const selected = plans.find((plan) => plan.id === selectedId);
  const tasks = selected?.tasks || [];
  const dueSoon = plans.filter((plan) => { const delta = (Date.parse(`${plan.startDate}T00:00:00Z`) - Date.now()) / 86400000; return delta >= 0 && delta <= 7 && plan.status !== "Completed"; }).length;
  const totalTasks = plans.reduce((sum, plan) => sum + plan.totalTasks, 0);
  const completedTasks = plans.reduce((sum, plan) => sum + plan.completedTasks, 0);

  async function createPlan(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/onboarding", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create onboarding plan.");
      await refresh(); setSelectedId(data.plan.id); setCreateOpen(false); setForm({ name: "", role: "", startDate: dateInputValue(), buddy: "" }); setNotice(`Created a 30-day onboarding plan for ${data.plan.name} with ${data.plan.totalTasks} assigned tasks.`);
    } catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  }

  async function updateTask(task, status, owner = task.owner) {
    if (!selected) return;
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/onboarding", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ planId: selected.id, taskId: task.id, status, owner }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update task.");
      setPlans((current) => current.map((plan) => plan.id === data.plan.id ? data.plan : plan));
      setNotice(`${task.title} updated.`);
    } catch (reason) { setError(reason.message); }
  }

  return <>
    <div className="workspace-hero"><div><div className="eyebrow">EMPLOYEE EXPERIENCE · ONBOARDING</div><h1>Give every new hire a clear start.</h1><p className="subtitle">Create a 30-day plan, assign owners, and track setup, introductions, training, and check-ins.</p></div><button className="button button-primary" type="button" onClick={() => { setCreateOpen(true); setError(""); }}><span>＋</span>Create onboarding plan</button></div>
    {error && <div className="lms-alert" role="alert">{error}</div>}{notice && <div className="lms-notice" role="status">{notice}</div>}
    <div className="learning-summary"><div><strong>{plans.length}</strong><span>active onboarding plans</span></div><div><strong>{dueSoon}</strong><span>starting in the next 7 days</span></div><div><strong>{completedTasks}/{totalTasks}</strong><span>tasks completed</span></div></div>
    <div className="onboarding-layout"><section className="pipeline-card onboarding-plan-list"><div className="employee-portal-head"><div><h2>Onboarding plans</h2><p>Search and select a plan to review owners and due dates.</p></div><label className="search"><span aria-hidden="true">⌕</span><input aria-label="Search onboarding plans" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search plans" /></label></div>{loading ? <div className="lms-empty">Loading onboarding plans…</div> : filteredPlans.length ? <div className="onboarding-plan-items">{filteredPlans.map((plan) => <button type="button" className={`onboarding-plan-item${selectedId === plan.id ? " selected" : ""}`} key={plan.id} onClick={() => setSelectedId(plan.id)}><span className="onboarding-avatar">{plan.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span><span className="onboarding-plan-item-copy"><strong>{plan.name}</strong><small>{plan.role} · Starts {new Date(`${plan.startDate}T00:00:00`).toLocaleDateString()}</small><span className="onboarding-progress-track"><i style={{ width: `${plan.progress}%` }} /></span></span><span className="onboarding-plan-progress"><b>{plan.progress}%</b><small>{plan.status}</small></span></button>)}</div> : <div className="onboarding-empty"><div className="feature-mark">↗</div><h3>No onboarding plans yet</h3><p>Create the first plan to set up the hire's first month.</p><button className="button button-primary" type="button" onClick={() => setCreateOpen(true)}>Create onboarding plan</button></div>}</section>
      {selected ? <section className="pipeline-card onboarding-detail"><div className="onboarding-detail-head"><div><div className="eyebrow">{selected.id} · {selected.status.toUpperCase()}</div><h2>{selected.name}</h2><p>{selected.role} · Start date {new Date(`${selected.startDate}T00:00:00`).toLocaleDateString()}{selected.buddy ? ` · Buddy: ${selected.buddy}` : ""}</p></div><strong>{selected.progress}%</strong></div><div className="onboarding-progress-track large"><i style={{ width: `${selected.progress}%` }} /></div><div className="onboarding-tasks">{tasks.map((task) => <article className={`onboarding-task ${task.status}`} key={task.id}><span className="onboarding-task-check">{task.status === "completed" ? "✓" : "·"}</span><div className="onboarding-task-main"><div className="onboarding-task-title"><strong>{task.title}</strong><span>{task.phase} · Due {new Date(`${task.dueDate}T00:00:00`).toLocaleDateString()}</span></div><label>Owner<input aria-label={`Owner for ${task.title}`} value={task.owner} onChange={(event) => setPlans((current) => current.map((plan) => plan.id !== selected.id ? plan : { ...plan, tasks: plan.tasks.map((item) => item.id === task.id ? { ...item, owner: event.target.value } : item) }))} onBlur={(event) => updateTask(task, task.status, event.target.value)} /></label></div><select aria-label={`Status for ${task.title}`} value={task.status} onChange={(event) => updateTask(task, event.target.value)}><option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Complete</option></select></article>)}</div></section> : <section className="pipeline-card onboarding-no-selection"><div className="lms-empty">Choose a plan to see its tasks, owners, and progress.</div></section>}</div>
    <div className="workspace-note"><strong>Plan structure</strong><span>Each new plan starts with 12 tasks across pre-start, day one, week one, week two, and day 30. Owners and due dates can be adjusted for each hire.</span></div>
    {createOpen && <div className="review-overlay" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setCreateOpen(false); }}><section className="review-dialog onboarding-create-dialog" role="dialog" aria-modal="true" aria-labelledby="onboarding-create-title"><button className="dialog-close" type="button" aria-label="Close" onClick={() => setCreateOpen(false)}>×</button><div className="eyebrow">NEW EMPLOYEE · 30-DAY PLAN</div><h2 id="onboarding-create-title">Create onboarding plan</h2><p className="review-candidate">Set the hire's role and start date. PeopleOS will create pre-start, first-week, and day-30 tasks with owners.</p><form onSubmit={createPlan}><label>New hire name<input required minLength="2" maxLength="120" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Priya Sharma" /></label><label>Role or team<input required minLength="2" maxLength="120" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} placeholder="e.g. Data Analyst · Growth" /></label><label>Start date<input required type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></label><label>Onboarding buddy<input maxLength="120" value={form.buddy} onChange={(event) => setForm({ ...form, buddy: event.target.value })} placeholder="Optional" /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-primary" disabled={saving}>{saving ? "Creating plan…" : "Create 30-day plan"}</button></form></section></div>}
  </>;
}
