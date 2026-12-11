import { auth } from "../../../auth.js";
import { pythonServiceUrl } from "../../../lib/pythonService.js";

export const maxDuration = 60;

export async function POST(request) {
  if (!(await auth())?.user) return Response.json({ error: "Sign in to use the HR assistant." }, { status: 401 });
  let input;
  try { input = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (typeof input.question !== "string" || !input.question.trim() || input.question.length > 1200) {
    return Response.json({ error: "Enter a question under 1,200 characters." }, { status: 400 });
  }
  try {
    const upstream = await fetch(pythonServiceUrl("/assistant"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: input.question.trim() }),
      signal: AbortSignal.timeout(45000),
      cache: "no-store",
    });
    const data = await upstream.json();
    if (!upstream.ok) return Response.json({ error: data.detail || data.error || "The HR assistant could not answer." }, { status: upstream.status });
    return Response.json(data);
  } catch (error) {
    return Response.json({ error: error.message || "PeopleOS AI is unavailable. Start the Python service and check your API key." }, { status: 503 });
  }
}
