"use client";

import { useCallback, useEffect, useState } from "react";
import AssistantDialog from "./AssistantDialog.jsx";
import CandidateDialog from "./CandidateDialog.jsx";
import HiringPipeline from "./HiringPipeline.jsx";
import MetricGrid from "./MetricGrid.jsx";
import Sidebar from "./Sidebar.jsx";
import Toast from "./Toast.jsx";
import Topbar from "./Topbar.jsx";
import WorkspacePage from "./WorkspacePage.jsx";
import ResumeScorerDialog from "./ResumeScorerDialog.jsx";
import LearningWorkspace from "./LearningWorkspace.jsx";
import PeopleExperienceWorkspaces from "./PeopleExperienceWorkspaces.jsx";
import OnboardingWorkspace from "./OnboardingWorkspace.jsx";
import useCandidates from "../../hooks/useCandidates.js";

export default function Dashboard({ user }) {
  const [view, setView] = useState("Recruiting");
  const [toast, setToast] = useState("");
  const [theme, setTheme] = useState("light");
  const [candidateOpen, setCandidateOpen] = useState(false);
  const [scorerOpen, setScorerOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const showToast = useCallback((message) => setToast(message), []);
  const { candidates, loading, addCandidate, updateCandidateStage, pagination, page, setPage, query, setQuery, stage, setStage, role, setRole } = useCandidates(showToast);

  useEffect(() => {
    const initial = localStorage.getItem("peopleos-theme") || (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem("peopleos-theme", next);
  }

  async function handleUpdateStage(candidate, nextStage) {
    try {
      const result = await updateCandidateStage(candidate, nextStage);
      if (result.unchanged) showToast(`${candidate.name} is already in ${nextStage}.`);
      else {
        const queueSize = (pagination.counts?.[result.candidate.stage] || 0) + 1;
        const queueLabel = `${queueSize} candidate${queueSize === 1 ? "" : "s"} in ${result.candidate.stage} queue`;
        showToast(`${candidate.name} moved to ${result.candidate.stage}. ${queueLabel}${result.candidate.stage === "Hired" ? ". Onboarding can now begin." : "."}`);
      }
    } catch (error) { showToast(error.message || "Stage update failed. Please try again."); }
  }

  async function handleScreenCandidate(candidate) {
    try {
      const response = await fetch("/api/candidates/screen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(candidate) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI fit review failed.");
      showToast(`AI fit review is ready for ${candidate.name}.`);
      return { review: data.review, provider: data.provider };
    } catch (error) { const message = error.message || "AI fit review failed."; showToast(message); return message; }
  }

  async function handleAdd(details) {
    const candidate = await addCandidate(details);
    setStage("All");
    setRole("All roles");
    setQuery("");
    showToast(`${candidate.name} added to your pipeline.`);
    return candidate;
  }

  function navigate(nextView) { setView(nextView); }

  return (
    <div className="app-shell">
      <Sidebar activeView={view} onNavigate={navigate} onAsk={() => setAssistantOpen(true)} user={user} />
      <main className="main">
        <Topbar view={view} theme={theme} onToggleTheme={toggleTheme} />
        <section className="content">
          {view === "Recruiting" ? <>
            <div className="page-heading"><div><div className="eyebrow">AI-POWERED RECRUITMENT</div><h1>Good morning, {user?.name?.split(" ")[0] || "Simran"} <span className="wave">✳</span></h1><p className="subtitle">Your ATS, candidate pipeline, resume scoring, and evidence-based fit reviews.</p></div><div className="recruiting-actions"><button className="button button-secondary" type="button" onClick={() => setScorerOpen(true)}>Score a resume</button><button className="button button-primary" type="button" onClick={() => setCandidateOpen(true)}><span>＋</span> Add candidate</button></div></div>
            <MetricGrid />
            <HiringPipeline candidates={candidates} loading={loading} pagination={pagination} page={page} setPage={setPage} query={query} setQuery={setQuery} stage={stage} setStage={setStage} role={role} setRole={setRole} onUpdateStage={handleUpdateStage} onScreenCandidate={handleScreenCandidate} onViewRoles={() => showToast("Open roles: Product Designer, People Operations Lead, Data Analyst.")} />
            <footer className="page-footer">PeopleOS <span>·</span> Built for better work, together.</footer>
          </> : view === "Learning" ? <LearningWorkspace onAsk={() => setAssistantOpen(true)} /> : view === "Onboarding" ? <OnboardingWorkspace /> : ["People", "Experience", "Automations", "Insights"].includes(view) ? <PeopleExperienceWorkspaces view={view} onAsk={() => setAssistantOpen(true)} /> : <WorkspacePage view={view} onAction={(action) => action === "Ask PeopleOS" ? setAssistantOpen(true) : showToast(`${action} is ready in this demo workspace.`)} />}
        </section>
      </main>
      <CandidateDialog open={candidateOpen} onClose={() => setCandidateOpen(false)} onSubmit={handleAdd} />
      <ResumeScorerDialog open={scorerOpen} onClose={() => setScorerOpen(false)} />
      <AssistantDialog open={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <Toast message={toast} />
    </div>
  );
}
