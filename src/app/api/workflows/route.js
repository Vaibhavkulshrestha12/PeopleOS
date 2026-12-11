import { randomUUID } from "node:crypto";
import { auth } from "../../../auth.js";
import { readWorkspaceStore, updateWorkspaceStore } from "../../../lib/workspaceStore.js";

const initial = { configurations: {}, runs: [] };
const definitions = [
  { id: "new-hire-checklist", name: "New hire checklist", area: "Onboarding", trigger: "Hire stage changes to Hired", action: "Create a draft checklist with role-based tasks", approval: "People Operations approves before tasks are assigned" },
  { id: "interview-feedback", name: "Interview feedback follow-up", area: "Recruiting", trigger: "Interview stage has no feedback after 24 hours", action: "Prepare a reminder for the interviewer", approval: "Recruiter approves before the reminder is sent" },
  { id: "learning-renewal", name: "Learning renewal notice", area: "Learning", trigger: "A learner's renewal date is approaching", action: "Prepare a renewal reminder with the course link", approval: "Learner or manager confirms before notification" },
];
const person = (session) => (session?.user?.email || session?.user?.id || "").trim().toLowerCase();

export async function GET() {
  const session = await auth(); const key = person(session);
  if (!key) return Response.json({ error: "Sign in to access workflows." }, { status: 401 });
  const store = await readWorkspaceStore("workflows.json", initial);
  const configurations = store.configurations[key] || {};
  const custom = store.customWorkflows?.[key] || [];
  return Response.json({ workflows: [...definitions, ...custom].map((workflow) => ({ ...workflow, active: configurations[workflow.id]?.active ?? true })), runs: store.runs.filter((run) => run.owner === key).slice(0, 30) });
}

export async function POST(request) {
  const session = await auth(); const key = person(session);
  if (!key) return Response.json({ error: "Sign in to update workflows." }, { status: 401 });
  let input; try { input = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  let store = await readWorkspaceStore("workflows.json", initial);
  const workflow = [...definitions, ...(store.customWorkflows?.[key] || [])].find((item) => item.id === input.workflowId);
  if (input.action === "create-custom") {
    const draft = input.draft;
    if (!draft || typeof draft.name !== "string" || typeof draft.trigger !== "string" || typeof draft.action !== "string" || typeof draft.approval !== "string" || !draft.name.trim() || !draft.trigger.trim() || !draft.action.trim() || !draft.approval.trim()) return Response.json({ error: "Review a complete AI workflow draft before saving." }, { status: 400 });
    const customWorkflow = { id: `custom-${randomUUID()}`, name: draft.name.trim().slice(0, 100), area: "Custom", trigger: draft.trigger.trim().slice(0, 300), action: draft.action.trim().slice(0, 500), approval: draft.approval.trim().slice(0, 300), requiredData: Array.isArray(draft.requiredData) ? draft.requiredData.slice(0, 8) : [], failureHandling: String(draft.failureHandling || "Pause and request review.").slice(0, 300) };
    await updateWorkspaceStore("workflows.json", initial, (latest) => { latest.customWorkflows ||= {}; latest.customWorkflows[key] ||= []; latest.customWorkflows[key].unshift(customWorkflow); });
    return Response.json({ workflow: { ...customWorkflow, active: true } }, { status: 201 });
  }
  if (!workflow) return Response.json({ error: "Workflow not found." }, { status: 404 });

  if (input.action === "set-active" && typeof input.active === "boolean") {
    await updateWorkspaceStore("workflows.json", initial, (store) => { store.configurations[key] ||= {}; store.configurations[key][workflow.id] = { active: input.active, updatedAt: new Date().toISOString() }; });
    return Response.json({ workflowId: workflow.id, active: input.active });
  }
  if (input.action !== "approve-run" || input.approved !== true) return Response.json({ error: "Explicit approval is required before preparing a workflow run." }, { status: 400 });

  const active = store.configurations[key]?.[workflow.id]?.active ?? true;
  if (!active) return Response.json({ error: "Enable this workflow before running it." }, { status: 409 });
  const run = { id: randomUUID(), owner: key, workflowId: workflow.id, name: workflow.name, trigger: workflow.trigger, action: workflow.action, approval: workflow.approval, status: "Approved · queued for review", createdAt: new Date().toISOString(), approvedAt: new Date().toISOString() };
  await updateWorkspaceStore("workflows.json", initial, (latest) => { latest.runs.unshift(run); });
  return Response.json({ run: { ...run, owner: undefined }, message: "The approved run is recorded. Connect a task or messaging integration to execute the action." }, { status: 201 });
}
