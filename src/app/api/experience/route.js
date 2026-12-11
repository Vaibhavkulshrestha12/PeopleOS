import { randomUUID } from "node:crypto";
import { auth } from "../../../auth.js";
import { readWorkspaceStore, updateWorkspaceStore } from "../../../lib/workspaceStore.js";

const initial = { requests: [], pulseResponses: [] };
const articles = [
  { id: "leave-guide", title: "Time off and leave", category: "Benefits", href: "/documents/leave-and-time-off.html", summary: "Leave request timing, annual leave, and manager approval." },
  { id: "first-week", title: "First week at work", category: "Getting started", href: "/documents/first-week-checklist.html", summary: "Profile, security setup, manager introduction, and required training." },
  { id: "work-arrangements", title: "Work arrangements", category: "Ways of working", href: "/documents/work-arrangements.html", summary: "Sample hybrid-work guidance and team schedule questions." },
];
function person(session) { return (session?.user?.email || session?.user?.id || "").trim().toLowerCase(); }

export async function GET() {
  const session = await auth(); const key = person(session);
  if (!key) return Response.json({ error: "Sign in to access employee support." }, { status: 401 });
  const store = await readWorkspaceStore("experience.json", initial);
  const month = new Date().toISOString().slice(0, 7);
  const pulse = store.pulseResponses.filter((item) => item.month === month);
  return Response.json({ articles, requests: store.requests.filter((request) => request.requester === key), pulse: { responded: pulse.some((item) => item.respondent === key), responseCount: pulse.length, average: pulse.length >= 5 ? Math.round(pulse.reduce((sum, item) => sum + item.rating, 0) / pulse.length * 10) / 10 : null } });
}

export async function POST(request) {
  const session = await auth(); const key = person(session);
  if (!key) return Response.json({ error: "Sign in to submit a People request." }, { status: 401 });
  let input; try { input = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (input.action === "pulse") {
    if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) return Response.json({ error: "Choose a pulse rating from 1 to 5." }, { status: 400 });
    const month = new Date().toISOString().slice(0, 7);
    let alreadySubmitted = false;
    await updateWorkspaceStore("experience.json", initial, (store) => {
      store.pulseResponses ||= [];
      alreadySubmitted = store.pulseResponses.some((item) => item.respondent === key && item.month === month);
      if (!alreadySubmitted) store.pulseResponses.push({ respondent: key, month, rating: input.rating, createdAt: new Date().toISOString() });
    });
    if (alreadySubmitted) return Response.json({ error: "Your check-in for this month has already been recorded." }, { status: 409 });
    return Response.json({ submitted: true, message: "Your check-in was recorded. Results are only shown after at least five responses." }, { status: 201 });
  }
  const categories = ["Benefits", "Pay and documents", "Workplace support", "Learning", "Other"];
  if (!categories.includes(input.category) || typeof input.summary !== "string" || input.summary.trim().length < 5 || input.summary.length > 160 || typeof input.details !== "string" || input.details.trim().length < 10 || input.details.length > 2000) return Response.json({ error: "Choose a request type and provide a short summary and details." }, { status: 400 });
  const ticket = { id: `PEO-${randomUUID().slice(0, 8).toUpperCase()}`, requester: key, category: input.category, summary: input.summary.trim(), details: input.details.trim(), status: "Open", createdAt: new Date().toISOString(), updates: [{ status: "Open", at: new Date().toISOString() }] };
  await updateWorkspaceStore("experience.json", initial, (store) => { store.requests.unshift(ticket); });
  return Response.json({ request: { ...ticket, requester: undefined } }, { status: 201 });
}
