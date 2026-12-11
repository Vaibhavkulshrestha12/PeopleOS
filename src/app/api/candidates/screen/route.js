import { auth } from "../../../../auth.js";
import { pythonServiceUrl } from "../../../../lib/pythonService.js";

export const maxDuration = 45;

export async function POST(request) {
  if (!(await auth())?.user) return Response.json({ error: "Sign in to use AI candidate fit review." }, { status: 401 });
  let candidate;
  try { candidate = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (!candidate || typeof candidate.role !== "string" || !Array.isArray(candidate.skills)) {
    return Response.json({ error: "Candidate role and skills are required." }, { status: 400 });
  }
  try {
    const upstream = await fetch(pythonServiceUrl("/screen-candidate"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(candidate),
      signal: AbortSignal.timeout(40000),
      cache: "no-store",
    });
    const data = await upstream.json();
    if (!upstream.ok) return Response.json({ error: data.detail || "AI fit review could not be completed." }, { status: upstream.status });
    return Response.json(data);
  } catch (error) {
    return Response.json({ error: error.message || "PeopleOS AI is unavailable. Start the Python service and check OPENAI_API_KEY." }, { status: 503 });
  }
}
