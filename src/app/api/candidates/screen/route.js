import { auth } from "../../../../auth.js";

export const maxDuration = 45;

export async function POST(request) {
  if (!(await auth())?.user) return Response.json({ error: "Sign in to use AI candidate fit review." }, { status: 401 });
  let candidate;
  try { candidate = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (!candidate || typeof candidate.role !== "string" || !Array.isArray(candidate.skills)) {
    return Response.json({ error: "Candidate role and skills are required." }, { status: 400 });
  }
  try {
    const configuredUrl = process.env.PYTHON_SERVICE_URL || "http://127.0.0.1:8000/assistant";
    const baseUrl = configuredUrl.replace(/\/assistant\/?$/, "");
    const upstream = await fetch(`${baseUrl}/screen-candidate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(candidate),
      signal: AbortSignal.timeout(40000),
      cache: "no-store",
    });
    const data = await upstream.json();
    if (!upstream.ok) return Response.json({ error: data.detail || "AI fit review could not be completed." }, { status: upstream.status });
    return Response.json(data);
  } catch {
    return Response.json({ error: "PeopleOS AI is unavailable. Start the Python service and check OPENAI_API_KEY." }, { status: 503 });
  }
}
