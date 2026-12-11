import { auth } from "../../../../auth.js";

export const maxDuration = 60;

export async function POST(request) {
  if (!(await auth())?.user) return Response.json({ error: "Sign in to design a workflow." }, { status: 401 });
  let body; try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (typeof body.process !== "string" || body.process.trim().length < 20 || body.process.length > 1500) return Response.json({ error: "Describe a recurring process in 20 to 1,500 characters." }, { status: 400 });
  const configuredUrl = process.env.PYTHON_SERVICE_URL || "http://127.0.0.1:8000/assistant";
  const baseUrl = configuredUrl.replace(/\/assistant\/?$/, "");
  try {
    const upstream = await fetch(`${baseUrl}/workflow/design`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(50000), cache: "no-store" });
    const data = await upstream.json();
    if (upstream.status === 404) return Response.json({ error: "The Python service is running an older version. Restart `npm run dev` to load the workflow designer." }, { status: 503 });
    if (!upstream.ok) return Response.json({ error: data.detail || "Could not design the workflow." }, { status: upstream.status });
    return Response.json(data);
  } catch {
    return Response.json({ error: "The AI workflow designer is unavailable. Check the Python service and AI provider configuration." }, { status: 503 });
  }
}
