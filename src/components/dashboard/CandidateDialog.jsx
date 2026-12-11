"use client";

import { useEffect, useRef, useState } from "react";

const ROLES = ["Senior Product Designer", "People Operations Lead", "Data Analyst"];

export default function CandidateDialog({ open, onClose, onSubmit }) {
  const dialogRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setSaving(true);
    setError("");
    try {
      const candidate = await onSubmit({
        name: formData.get("name"), email: formData.get("email"), role: formData.get("role"),
      });
      form.reset();
      onClose(candidate);
    } catch (reason) {
      setError(reason.message || "Could not add candidate.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialogRef} id="candidateDialog" onClose={() => onClose()} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <form className="dialog-card" onSubmit={handleSubmit}>
        <button className="dialog-close" type="button" aria-label="Close" onClick={() => onClose()}>×</button>
        <div className="eyebrow">ADD TO YOUR PIPELINE</div><h2>New candidate</h2>
        <p>Capture a candidate to keep your hiring process moving.</p>
        <label>Full name<input name="name" required placeholder="e.g. Priya Sharma" /></label>
        <label>Email address<input name="email" type="email" required placeholder="name@example.com" /></label>
        <label>Role<select name="role">{ROLES.map((role) => <option key={role}>{role}</option>)}</select></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary" disabled={saving}>{saving ? "Adding…" : "Add candidate"}</button>
      </form>
    </dialog>
  );
}
