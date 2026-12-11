import { auth } from "../../../auth.js";
import { readCandidates, updateCandidates, validRoles } from "../../../lib/candidates.js";

function unauthorized() {
  return Response.json({ error: "Sign in to access candidate data." }, { status: 401 });
}

export async function GET(request) {
  if (!(await auth())?.user) return unauthorized();
  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(params.get("pageSize") || "8", 10) || 8));
  const search = (params.get("q") || "").trim().toLowerCase();
  const stage = params.get("stage") || "All";
  const role = params.get("role") || "All roles";
  const allCandidates = await readCandidates();
  const matchingSearch = allCandidates.filter((candidate) =>
    (role === "All roles" || candidate.role === role) &&
    (!search || `${candidate.name} ${candidate.role} ${candidate.email}`.toLowerCase().includes(search))
  );
  const counts = { All: matchingSearch.length };
  for (const item of ["Review", "Screening", "Interview", "Offer", "Hired"]) {
    counts[item] = matchingSearch.filter((candidate) => candidate.stage === item).length;
  }
  const filtered = stage === "All" ? matchingSearch : matchingSearch.filter((candidate) => candidate.stage === stage);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * pageSize;
  return Response.json({ candidates: filtered.slice(start, start + pageSize), page: currentPage, pageSize, total: filtered.length, totalPages, counts });
}

export async function POST(request) {
  if (!(await auth())?.user) return unauthorized();
  let input;
  try { input = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (typeof input.name !== "string" || !input.name.trim() || typeof input.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) || !validRoles.includes(input.role)) {
    return Response.json({ error: "Enter a name, valid email, and supported role." }, { status: 400 });
  }
  const name = input.name.trim();
  const candidate = {
    id: `C-${Date.now()}`, name, email: input.email.trim(), role: input.role, stage: "Review", score: 0,
    skills: [], applied: "Just now", initials: name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
    color: "coral", source: "Added manually", experience: "—", location: "—",
  };
  await updateCandidates((current) => ({ items: [candidate, ...current], result: null }));
  return Response.json(candidate, { status: 201 });
}
