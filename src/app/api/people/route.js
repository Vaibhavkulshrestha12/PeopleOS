import { auth } from "../../../auth.js";
import { readWorkspaceStore, updateWorkspaceStore } from "../../../lib/workspaceStore.js";

const initial = { profiles: {} };
function person(session) { return (session?.user?.email || session?.user?.id || "").trim().toLowerCase(); }
function unauthorized() { return Response.json({ error: "Sign in to access skill profiles." }, { status: 401 }); }

export async function GET() {
  const session = await auth(); const key = person(session);
  if (!key) return unauthorized();
  const store = await readWorkspaceStore("people.json", initial);
  const groups = {};
  for (const profile of Object.values(store.profiles || {})) {
    const team = profile.team || "Unassigned";
    const group = groups[team] ||= { team, people: 0, mapped: 0, skills: {} };
    group.people += 1;
    if (profile.skills?.length) group.mapped += 1;
    for (const item of profile.skills || []) {
      const skill = group.skills[item.name] ||= { name: item.name, ratings: 0, count: 0 };
      skill.ratings += item.level; skill.count += 1;
    }
  }
  return Response.json({ profile: store.profiles?.[key] || { team: "", skills: [] }, teams: Object.values(groups).map((group) => ({ ...group, coverage: group.people ? Math.round(group.mapped / group.people * 100) : 0, skills: Object.values(group.skills).map((skill) => ({ name: skill.name, level: Math.round(skill.ratings / skill.count * 10) / 10, count: skill.count })) })) });
}

export async function POST(request) {
  const session = await auth(); const key = person(session);
  if (!key) return unauthorized();
  let input; try { input = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (typeof input.team !== "string" || input.team.trim().length < 2 || input.team.trim().length > 100 || !Array.isArray(input.skills) || input.skills.length > 20) return Response.json({ error: "Enter a team and up to 20 skills." }, { status: 400 });
  const skills = [];
  for (const item of input.skills) {
    if (typeof item.name !== "string" || item.name.trim().length < 2 || item.name.trim().length > 80 || !Number.isInteger(item.level) || item.level < 1 || item.level > 5) return Response.json({ error: "Each skill needs a name and a self-rating from 1 to 5." }, { status: 400 });
    const normalized = item.name.trim();
    if (!skills.some((skill) => skill.name.toLowerCase() === normalized.toLowerCase())) skills.push({ name: normalized, level: item.level });
  }
  const profile = { team: input.team.trim(), skills, updatedAt: new Date().toISOString() };
  await updateWorkspaceStore("people.json", initial, (store) => { store.profiles[key] = profile; });
  return Response.json({ profile }, { status: 200 });
}
