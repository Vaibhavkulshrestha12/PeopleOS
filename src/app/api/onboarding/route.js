import { randomUUID } from "node:crypto";
import { auth } from "../../../auth.js";
import { readWorkspaceStore, updateWorkspaceStore } from "../../../lib/workspaceStore.js";

const initial = { plans: [] };
const templates = [
  ["Confirm role goals and first-month outcomes", "Before start", "Hiring manager", -2],
  ["Prepare laptop, accounts, and required access", "Before start", "IT", -2],
  ["Send first-day schedule and joining information", "Before start", "People Operations", -1],
  ["Welcome the new hire and review the day plan", "Day 1", "Hiring manager", 0],
  ["Complete personal details and company documents", "Day 1", "New hire", 0],
  ["Review security and workplace policies", "Week 1", "New hire", 3],
  ["Meet team members and key partners", "Week 1", "Buddy", 4],
  ["Review role tools, access, and working agreements", "Week 1", "Hiring manager", 5],
  ["Agree on first deliverable and support needed", "Week 2", "Hiring manager", 10],
  ["Check training and access blockers", "Week 2", "People Operations", 12],
  ["Review progress and adjust priorities", "Day 30", "Hiring manager", 30],
  ["Collect onboarding feedback", "Day 30", "New hire", 30],
];
const person = (session) => (session?.user?.email || session?.user?.id || "").trim().toLowerCase();

function summarize(plan) {
  const total = plan.tasks.length;
  const complete = plan.tasks.filter((task) => task.status === "completed").length;
  return { ...plan, totalTasks: total, completedTasks: complete, progress: total ? Math.round(complete / total * 100) : 0, status: complete === total ? "Completed" : complete ? "In progress" : "Not started" };
}

export async function GET() {
  const session = await auth(); const key = person(session);
  if (!key) return Response.json({ error: "Sign in to access onboarding plans." }, { status: 401 });
  const store = await readWorkspaceStore("onboarding.json", initial);
  return Response.json({ plans: store.plans.map(summarize).sort((a, b) => a.startDate.localeCompare(b.startDate)), templateTasks: templates.length });
}

export async function POST(request) {
  const session = await auth(); const key = person(session);
  if (!key) return Response.json({ error: "Sign in to create an onboarding plan." }, { status: 401 });
  let input; try { input = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const role = typeof input.role === "string" ? input.role.trim() : "";
  const startDate = typeof input.startDate === "string" ? input.startDate : "";
  if (name.length < 2 || name.length > 120 || role.length < 2 || role.length > 120 || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || Number.isNaN(Date.parse(`${startDate}T00:00:00Z`))) return Response.json({ error: "Enter the new hire's name, role, and a valid start date." }, { status: 400 });
  const buddy = typeof input.buddy === "string" ? input.buddy.trim().slice(0, 120) : "";
  const now = new Date().toISOString();
  const plan = { id: `ONB-${randomUUID().slice(0, 8).toUpperCase()}`, name, role, startDate, buddy, createdBy: key, createdAt: now, tasks: templates.map(([title, phase, owner, day]) => ({ id: randomUUID(), title, phase, owner: owner === "Buddy" && buddy ? buddy : owner, dueDate: new Date(Date.parse(`${startDate}T00:00:00Z`) + day * 86400000).toISOString().slice(0, 10), status: "not_started", completedAt: null })) };
  await updateWorkspaceStore("onboarding.json", initial, (store) => { store.plans.unshift(plan); });
  return Response.json({ plan: summarize(plan) }, { status: 201 });
}

export async function PATCH(request) {
  const session = await auth(); const key = person(session);
  if (!key) return Response.json({ error: "Sign in to update onboarding tasks." }, { status: 401 });
  let input; try { input = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (typeof input.planId !== "string" || typeof input.taskId !== "string" || !["not_started", "in_progress", "completed"].includes(input.status)) return Response.json({ error: "Choose a plan, task, and valid task status." }, { status: 400 });
  let result;
  await updateWorkspaceStore("onboarding.json", initial, (store) => {
    const plan = store.plans.find((item) => item.id === input.planId);
    if (!plan) return;
    const task = plan.tasks.find((item) => item.id === input.taskId);
    if (!task) return;
    task.status = input.status;
    task.completedAt = input.status === "completed" ? new Date().toISOString() : null;
    if (typeof input.owner === "string" && input.owner.trim()) task.owner = input.owner.trim().slice(0, 120);
    result = summarize(plan);
  });
  if (!result) return Response.json({ error: "The onboarding plan or task was not found." }, { status: 404 });
  return Response.json({ plan: result });
}
