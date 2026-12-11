import { auth } from "../../../../auth.js";
import { readCandidates } from "../../../../lib/candidates.js";

const requirements = {
  "Senior Product Designer": ["product design", "figma", "research", "prototyping", "accessibility", "design systems"],
  "People Operations Lead": ["hr operations", "employee relations", "onboarding", "workday", "analytics", "people analytics"],
  "Data Analyst": ["sql", "python", "experimentation", "tableau", "looker", "power bi"],
};

export async function POST(request) {
  if (!(await auth())?.user) return Response.json({ error: "Sign in to match candidates." }, { status: 401 });
  let payload; try { payload = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (!requirements[payload.role]) return Response.json({ error: "Choose a supported open role." }, { status: 400 });
  const requiredSkills = requirements[payload.role];
  const candidates = await readCandidates();
  const matches = candidates.filter((candidate) => candidate.role === payload.role).map((candidate) => {
    const skills = (candidate.skills || []).map((skill) => skill.toLowerCase());
    const matchedSkills = requiredSkills.filter((required) => skills.some((skill) => skill.includes(required) || required.includes(skill)));
    return { id: candidate.id, name: candidate.name, role: candidate.role, stage: candidate.stage, score: Math.round(matchedSkills.length / requiredSkills.length * 100), matchedSkills, missingSkills: requiredSkills.filter((skill) => !matchedSkills.includes(skill)), evidence: candidate.skills || [] };
  }).sort((a, b) => b.score - a.score);
  return Response.json({ role: payload.role, criteria: requiredSkills, matches, method: "Required-skill overlap using candidate profile fields. No demographic or other protected information is used." });
}
