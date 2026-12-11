import { auth } from "../../../../auth.js";

export const maxDuration = 45;

export async function POST(request) {
  if (!(await auth())?.user) return Response.json({ error: "Sign in to score a resume." }, { status: 401 });

  let form;
  try { form = await request.formData(); } catch { return Response.json({ error: "Upload a PDF resume and enter a job description." }, { status: 400 }); }
  const resume = form.get("resume");
  const jobDescription = form.get("jobDescription");
  if (!resume || typeof resume.arrayBuffer !== "function" || !resume.name?.toLowerCase().endsWith(".pdf")) {
    return Response.json({ error: "Choose a PDF resume." }, { status: 400 });
  }
  if (resume.size > 8 * 1024 * 1024) return Response.json({ error: "PDFs must be 8 MB or smaller." }, { status: 413 });
  if (typeof jobDescription !== "string" || jobDescription.trim().length < 30 || jobDescription.length > 20000) {
    return Response.json({ error: "Enter a job description between 30 and 20,000 characters." }, { status: 400 });
  }

  const bytes = Buffer.from(await resume.arrayBuffer());
  if (bytes.subarray(0, 5).toString() !== "%PDF-") return Response.json({ error: "The selected file is not a valid PDF." }, { status: 400 });
  const body = new FormData();
  body.set("resume", new Blob([bytes], { type: "application/pdf" }), resume.name);
  body.set("jobDescription", jobDescription.trim());

  try {
    const configuredUrl = process.env.PYTHON_SERVICE_URL || "http://127.0.0.1:8000/assistant";
    const baseUrl = configuredUrl.replace(/\/assistant\/?$/, "");
    const upstream = await fetch(`${baseUrl}/score-resume`, { method: "POST", body, signal: AbortSignal.timeout(40000), cache: "no-store" });
    const data = await upstream.json();
    if (upstream.status === 404) return Response.json({ error: "The Python service is running an older version without PDF scoring. Restart `npm run dev` to load the latest routes." }, { status: 503 });
    if (!upstream.ok) return Response.json({ error: data.detail || "Resume scoring failed." }, { status: upstream.status });
    return Response.json(data);
  } catch {
    return Response.json({ error: "Resume scoring is unavailable. Start the Python service and try again." }, { status: 503 });
  }
}
