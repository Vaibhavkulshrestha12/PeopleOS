"use client";

import { useEffect, useRef, useState } from "react";

export default function ResumeScorerDialog({ open, onClose }) {
  const dialogRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true); setError(""); setResult(null);
    try {
      const response = await fetch("/api/candidates/score-resume", { method: "POST", body: new FormData(event.currentTarget) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Resume scoring failed.");
      setResult(data);
    } catch (reason) { setError(reason.message || "Resume scoring failed."); }
    finally { setBusy(false); }
  }

  function close() { setResult(null); setError(""); onClose(); }

  return <dialog ref={dialogRef} className="scorer-dialog" onClose={close} onCancel={(event) => { event.preventDefault(); close(); }}>
    <form className="dialog-card scorer-form" onSubmit={handleSubmit}>
      <button className="dialog-close" type="button" aria-label="Close" onClick={close}>×</button>
      <div className="eyebrow">RECRUITING · RESUME REVIEW</div><h2>Resume score</h2>
      <p>Upload a text-based PDF and compare it with a role description. Role terms found in achievement or action statements carry most of the score; terms listed elsewhere carry less. This is a review aid, not a hiring decision.</p>
      <label>Resume PDF<input name="resume" type="file" accept="application/pdf,.pdf" required /></label>
      <label>Job description<textarea name="jobDescription" rows="5" minLength="30" maxLength="20000" required placeholder="Paste the role responsibilities and required skills…" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary" disabled={busy}>{busy ? "Reading and scoring PDF…" : "Score resume"}</button>
      {result && <section className="score-result" aria-live="polite">
        <div className="score-result-top"><strong>{result.score}<small>/100</small></strong><span>Resume alignment estimate</span></div>
        <p>{result.summary}</p>
        <div className="score-breakdown">{result.breakdown.map((item) => <div key={item.name}><span>{item.name}</span><strong>{item.score}/{item.max}</strong></div>)}</div>
        <div className="score-terms"><div><strong>Found in resume</strong><p>{result.matchedTerms.join(", ") || "No target terms found"}</p></div><div><strong>Not found</strong><p>{result.missingTerms.join(", ") || "No missing required terms"}</p></div></div>
        {result.evidenceTerms && <div className="resume-checks"><strong>Found in experience evidence</strong><span>{result.evidenceTerms.join(", ") || "No role terms found in action or result statements"}</span></div>}
        {result.documentChecks && <div className="resume-checks"><strong>Document checks</strong><span>{result.documentChecks.wordCount} words · {result.documentChecks.sectionsDetected.join(", ")} sections · contact details {result.documentChecks.contactDetailsDetected ? "found" : "not found"} · date evidence {result.documentChecks.dateEvidenceDetected ? "found" : "not found"}</span></div>}
        <small className="score-disclaimer">Based on extracted PDF text. Scanned image PDFs may not contain readable text. Review the resume directly before making a decision.</small>
      </section>}
    </form>
  </dialog>;
}
