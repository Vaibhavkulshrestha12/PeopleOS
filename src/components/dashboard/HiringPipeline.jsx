"use client";

import { useState } from "react";

const ROLES = ["All roles", "Senior Product Designer", "People Operations Lead", "Data Analyst"];
const STAGES = ["Review", "Screening", "Interview", "Offer", "Hired"];

export default function HiringPipeline({ candidates, loading, pagination, page, setPage, query, setQuery, stage, setStage, role, setRole, onUpdateStage, onViewRoles, onScreenCandidate }) {
  const [openMenu, setOpenMenu] = useState(null);
  const [reviewCandidate, setReviewCandidate] = useState(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const [matchOpen, setMatchOpen] = useState(false);
  const [matchRole, setMatchRole] = useState(ROLES[1]);
  const [matchResults, setMatchResults] = useState(null);
  const [matchBusy, setMatchBusy] = useState(false);
  const [matchError, setMatchError] = useState("");
  const filters = ["All", "Review", "Screening", "Interview", "Offer", "Hired"];

  function toggleMenu(candidateId, event) {
    if (openMenu === candidateId) { setOpenMenu(null); return; }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuWidth = 190;
    const menuHeight = 272;
    const top = rect.bottom + menuHeight + 8 <= window.innerHeight
      ? rect.bottom + 4
      : Math.max(8, rect.top - menuHeight - 4);
    const left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth));
    setMenuPosition({ top, left });
    setOpenMenu(candidateId);
  }

  async function requestReview(candidate) {
    setReviewCandidate(candidate);
    setReviewText("");
    setReviewBusy(true);
    const result = await onScreenCandidate(candidate);
    setReviewText(result?.review || (typeof result === "string" ? result : "AI review could not be completed. Check the configured AI providers and try again."));
    setReviewBusy(false);
  }

  async function matchCandidates() {
    setMatchBusy(true); setMatchError(""); setMatchResults(null);
    try {
      const response = await fetch("/api/candidates/match", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: matchRole }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Candidate matching failed.");
      setMatchResults(data);
    } catch (error) { setMatchError(error.message); }
    finally { setMatchBusy(false); }
  }

  return (
    <>
      <div className="section-heading">
        <div><h2>Hiring pipeline</h2><p>Review candidates and keep every role moving.</p></div>
        <div className="section-heading-actions"><button className="button button-secondary" type="button" onClick={() => { setMatchOpen(true); setMatchResults(null); setMatchError(""); }}>Match candidates</button><button className="text-button" type="button" onClick={onViewRoles}>View open roles <span>→</span></button></div>
      </div>
      <div className="pipeline-card">
        <div className="pipeline-toolbar">
          <div className="tabs" role="tablist" aria-label="Filter candidates">
            {filters.map((name) => {
              return <button key={name} type="button" role="tab" aria-selected={stage === name} className={`tab${stage === name ? " selected" : ""}`} onClick={() => { setStage(name); setPage(1); }}>
                {name === "All" ? "All candidates" : name} <span>{pagination.counts?.[name] ?? (name === "All" ? pagination.total : 0)}</span>
              </button>;
            })}
          </div>
          <div className="table-tools">
            <label className="search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search candidates" aria-label="Search candidates" /></label>
            <select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }} aria-label="Filter by role">{ROLES.map((item) => <option key={item}>{item}</option>)}</select>
          </div>
        </div>
        <div className="table-scroll"><table><thead><tr><th>Candidate</th><th>Applied for</th><th>Stage</th><th>Match</th><th>Applied</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{loading ? <tr><td colSpan="6" className="empty-row">Loading candidates…</td></tr> : candidates.length ? candidates.map((candidate) => (
            <tr key={candidate.id}>
              <td><div className="candidate"><span className={`avatar ${candidate.color}`}>{candidate.initials}</span><div><div className="candidate-name">{candidate.name}</div><div className="candidate-email">{candidate.email}</div></div></div></td>
              <td>{candidate.role}</td><td><span className={`stage ${candidate.stage}`}>{candidate.stage}</span></td>
              <td><div className="score"><span>{candidate.score}%</span><span className="score-track"><i style={{ width: `${candidate.score}%` }} /></span></div></td>
              <td>{candidate.applied}</td><td className="candidate-actions"><button className="row-menu" type="button" onClick={(event) => toggleMenu(candidate.id, event)} aria-label={`Open actions for ${candidate.name}`} aria-expanded={openMenu === candidate.id}>···</button>
              </td>
            </tr>
          )) : <tr><td colSpan="6" className="empty-row">No candidates match these filters.</td></tr>}</tbody>
        </table></div>
        <div className="table-footer"><span>{pagination.total ? `Showing ${(page - 1) * pagination.pageSize + 1}–${Math.min(page * pagination.pageSize, pagination.total)} of ${pagination.total} candidates` : "No candidates"}</span><div className="pagination"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)} aria-label="Previous page">←</button><button type="button" className="page-current" aria-current="page">{page} / {pagination.totalPages}</button><button type="button" disabled={page >= pagination.totalPages || loading} onClick={() => setPage(page + 1)} aria-label="Next page">→</button></div></div>
      </div>
      {openMenu && <div className="row-menu-panel" style={{ top: menuPosition.top, left: menuPosition.left }}><strong>Move to stage</strong>{STAGES.map((nextStage) => { const candidate = candidates.find((item) => item.id === openMenu); return <button type="button" key={nextStage} disabled={!candidate || candidate.stage === nextStage} onClick={async () => { if (candidate) await onUpdateStage(candidate, nextStage); setOpenMenu(null); }}>{nextStage}{candidate?.stage === nextStage ? " · Current" : ""}</button>; })}{onScreenCandidate && <button type="button" className="menu-ai-action" onClick={() => { const candidate = candidates.find((item) => item.id === openMenu); if (candidate) requestReview(candidate); setOpenMenu(null); }}>✳ AI fit review</button>}</div>}
      {reviewCandidate && <div className="review-overlay" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setReviewCandidate(null); }}><section className="review-dialog" role="dialog" aria-modal="true" aria-labelledby="review-title"><button className="dialog-close" type="button" aria-label="Close AI review" onClick={() => setReviewCandidate(null)}>×</button><div className="eyebrow">AI-ASSISTED, HUMAN-REVIEWED</div><h2 id="review-title">Role fit review</h2><p className="review-candidate">{reviewCandidate.name} · {reviewCandidate.role}</p><div className="review-content">{reviewBusy ? "Reviewing role-related evidence…" : reviewText}</div><p className="review-footnote">This review is a summary aid, not a hiring recommendation. Verify evidence with the candidate.</p></section></div>}
      {matchOpen && <div className="review-overlay" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setMatchOpen(false); }}><section className="review-dialog match-dialog" role="dialog" aria-modal="true" aria-labelledby="match-title"><button className="dialog-close" type="button" aria-label="Close candidate matching" onClick={() => setMatchOpen(false)}>×</button><div className="eyebrow">RECRUITING · ROLE-RELATED EVIDENCE</div><h2 id="match-title">Candidate match</h2><p className="review-candidate">Compare profile skills with the role’s defined requirements.</p><label className="match-role-label">Open role<select value={matchRole} onChange={(event) => { setMatchRole(event.target.value); setMatchResults(null); }}>{ROLES.slice(1).map((role) => <option key={role}>{role}</option>)}<option>{ROLES[0]}</option></select></label><button className="button button-primary" type="button" disabled={matchBusy} onClick={matchCandidates}>{matchBusy ? "Comparing profile skills…" : "Compare candidates"}</button>{matchError && <p className="form-error" role="alert">{matchError}</p>}{matchResults && <><p className="match-method">{matchResults.method}</p>{matchResults.matches.length ? <div className="match-results">{matchResults.matches.map((match) => <article key={match.id}><div className="match-result-head"><strong>{match.name}</strong><span>{match.score}% skill overlap · {match.stage}</span></div><p><b>Profile evidence:</b> {match.evidence.join(", ") || "No skills recorded"}</p><p><b>Matched requirements:</b> {match.matchedSkills.join(", ") || "None listed"}</p><p><b>Not listed:</b> {match.missingSkills.join(", ") || "All listed role criteria appear"}</p></article>)}</div> : <div className="lms-empty">No candidates are currently in this role’s pipeline.</div>}<p className="review-footnote">Skill overlap is a navigation aid, not a suitability score or hiring decision. Candidate profiles may be incomplete; review evidence consistently and invite the candidate to clarify.</p></>}</section></div>}
    </>
  );
}
