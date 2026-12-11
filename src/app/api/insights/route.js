import { auth } from "../../../auth.js";
import { readCandidates } from "../../../lib/candidates.js";
import { readWorkspaceStore } from "../../../lib/workspaceStore.js";

export async function GET() {
  if (!(await auth())?.user) return Response.json({ error: "Sign in to view workforce insights." }, { status: 401 });
  const [candidates, people, experience, learning] = await Promise.all([
    readCandidates(),
    readWorkspaceStore("people.json", { profiles: {} }),
    readWorkspaceStore("experience.json", { requests: [], pulseResponses: [] }),
    readWorkspaceStore("learning.json", { learners: {} }),
  ]);
  const stages = {};
  for (const candidate of candidates) stages[candidate.stage] = (stages[candidate.stage] || 0) + 1;

  const teams = {};
  for (const profile of Object.values(people.profiles || {})) {
    const team = profile.team || "Unassigned";
    const group = teams[team] ||= { name: team, people: 0, mapped: 0, skills: {} };
    group.people += 1;
    if (profile.skills?.length) group.mapped += 1;
    for (const skill of profile.skills || []) group.skills[skill.name] = (group.skills[skill.name] || 0) + 1;
  }
  const teamRows = Object.values(teams).map((team) => ({ name: team.name, profiles: team.people, coverage: Math.round(team.mapped / team.people * 100), mappedSkills: Object.keys(team.skills).length }));

  const learners = Object.values(learning.learners || {});
  const moduleCounts = { "people-analytics-foundations": 4, "manager-feedback": 3, "inclusive-hiring": 3, "accessible-product": 3, "secure-people-data": 3 };
  const enrollments = learners.flatMap((learner) => Object.entries(learner.enrollments || {}).map(([courseId, enrollment]) => ({ courseId, enrollment })));
  const completedLessons = enrollments.reduce((sum, item) => sum + (item.enrollment.completedModules?.length || 0), 0);
  const totalLessons = enrollments.reduce((sum, item) => sum + (moduleCounts[item.courseId] || 0), 0);
  const attempts = enrollments.flatMap((item) => item.enrollment.assessmentAttempts || []);
  const month = new Date().toISOString().slice(0, 7);
  const pulse = (experience.pulseResponses || []).filter((item) => item.month === month);
  const requests = experience.requests || [];

  return Response.json({
    generatedAt: new Date().toISOString(),
    recruiting: { candidates: candidates.length, stages },
    people: { profiles: Object.keys(people.profiles || {}).length, teams: teamRows },
    learning: { learners: learners.length, activeCourses: enrollments.length, completedLessons, lessonSlotsTracked: totalLessons, assessmentAttempts: attempts.length, averageAssessmentScore: attempts.length ? Math.round(attempts.reduce((sum, attempt) => sum + attempt.score, 0) / attempts.length) : null },
    experience: { openRequests: requests.filter((request) => request.status !== "Closed").length, pulseResponses: pulse.length, pulseAverage: pulse.length >= 5 ? Math.round(pulse.reduce((sum, item) => sum + item.rating, 0) / pulse.length * 10) / 10 : null },
    dataNotes: ["Candidate pipeline includes synthetic starter records until replaced with company records.", "People and learning metrics come from profiles and activity recorded in this local instance.", "Pulse averages are hidden until five responses are available."],
  });
}
