import { auth } from "../../../../../auth.js";
import { updateCandidates, validStages } from "../../../../../lib/candidates.js";

export async function PATCH(request, { params }) {
  if (!(await auth())?.user) return Response.json({ error: "Sign in to update candidate stages." }, { status: 401 });
  let input;
  try { input = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  const { id } = await params;
  if (!input || !validStages.includes(input.stage)) return Response.json({ error: "Choose a valid candidate stage." }, { status: 400 });
  const result = await updateCandidates((candidates) => {
    const candidate = candidates.find((item) => item.id === id);
    if (!candidate) return { items: candidates, result: null };
    candidate.stage = input.stage;
    return { items: candidates, result: candidate };
  });
  if (!result) return Response.json({ error: "Candidate not found." }, { status: 404 });
  return Response.json(result);
}
