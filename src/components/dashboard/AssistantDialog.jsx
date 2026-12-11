"use client";

import { useEffect, useRef, useState } from "react";

const PROMPTS = [
  "How much annual leave do employees get?",
  "What should I complete in my first week?",
  "Can I work remotely?",
];

export default function AssistantDialog({ open, onClose }) {
  const dialogRef = useRef(null);
  const messageListRef = useRef(null);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (messageListRef.current) messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
  }, [messages]);

  async function submit(event) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    setQuestion("");
    setMessages((items) => [...items, { id: crypto.randomUUID(), text, kind: "user" }]);
    const pendingId = crypto.randomUUID();
    setMessages((items) => [...items, { id: pendingId, text: "Checking the HR guide…", kind: "assistant pending" }]);
    setBusy(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: text }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The assistant could not answer.");
      setMessages((items) => items.map((item) => item.id === pendingId ? { ...item, text: data.answer, kind: "assistant", sources: data.sources || [], provider: data.provider } : item));
    } catch (reason) {
      setMessages((items) => items.map((item) => item.id === pendingId ? { ...item, text: reason.message || "The assistant could not answer.", kind: "assistant error" } : item));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialogRef} id="assistantDialog" className="assistant-dialog" aria-labelledby="assistantTitle" onClose={onClose} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <section className="assistant-panel">
        <header className="assistant-head"><div><span className="assistant-spark">✳</span><div><strong id="assistantTitle">Ask PeopleOS</strong><small>Answers grounded in your HR guide</small></div></div><button className="dialog-close assistant-close" type="button" aria-label="Close assistant" onClick={onClose}>×</button></header>
        <div className="assistant-messages" ref={messageListRef} aria-live="polite">
          {messages.length === 0 ? <div className="assistant-welcome"><span className="assistant-spark large">✳</span><h2>How can I help?</h2><p>Ask about leave, onboarding, or work arrangements. I’ll show the source I used.</p><div className="prompt-chips">{PROMPTS.map((prompt) => <button type="button" key={prompt} onClick={() => setQuestion(prompt)}>{prompt}</button>)}</div></div> : messages.map((message) => (
            <div className={`chat-message ${message.kind}`} key={message.id}>
              {message.text}
              {message.sources?.length > 0 && <div className="source-list"><strong>Sources</strong>{message.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>)}</div>}
            </div>
          ))}
        </div>
        <form className="assistant-compose" onSubmit={submit}><textarea value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={1200} rows={1} placeholder="Ask an HR question…" aria-label="Ask an HR question" required disabled={busy} /><button className="send-button" aria-label="Send question" disabled={busy}>↑</button></form>
        <div className="assistant-note">AI can make mistakes. Check the linked policy before acting.</div>
      </section>
    </dialog>
  );
}
