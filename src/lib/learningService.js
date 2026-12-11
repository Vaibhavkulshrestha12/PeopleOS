import { auth } from "../auth.js";

export async function learningRequest(path, request, method = "GET") {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "Sign in to access learning records." }, { status: 401 });
  const learnerId = session.user.email || session.user.id;
  if (!learnerId) return Response.json({ error: "Your account needs a learner identifier." }, { status: 400 });

  let body;
  if (method !== "GET") {
    try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  }
  const configuredUrl = process.env.PYTHON_SERVICE_URL || "http://127.0.0.1:8000/assistant";
  const baseUrl = configuredUrl.replace(/\/assistant\/?$/, "");
  try {
    const upstream = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { "X-Learner-ID": learnerId, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(45000),
      cache: "no-store",
    });
    const data = await upstream.json();
    if (upstream.status === 404) return Response.json({ error: "The Python service is running an older version. Restart `npm run dev` to load the learning routes." }, { status: 503 });
    if (!upstream.ok) return Response.json({ error: data.detail || "The learning request could not be completed." }, { status: upstream.status });
    return Response.json(data);
  } catch {
    return Response.json({ error: "The learning service is unavailable. Start it with `npm run dev` and try again." }, { status: 503 });
  }
}
