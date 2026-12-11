"use client";

import { useCallback, useEffect, useState } from "react";

export default function UpstashIntegrationPage() {
  const [state, setState] = useState({ loading: true, databases: null, error: "" });
  const load = useCallback(async () => {
    setState({ loading: true, databases: null, error: "" });
    try {
      const response = await fetch("/api/integrations/upstash", { cache: "no-store" });
      const data = await response.json();
      if (data.authorizationUrl) {
        window.location.assign(data.authorizationUrl);
        return;
      }
      if (!response.ok) throw new Error(data.error || "Upstash connection failed.");
      setState({ loading: false, databases: data.databases, error: "" });
    } catch (error) {
      setState({ loading: false, databases: null, error: error.message || "Upstash connection failed." });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <main style={{ maxWidth: 760, margin: "64px auto", padding: "0 24px", color: "#20242b", fontFamily: "Arial, sans-serif" }}>
      <a href="/" style={{ color: "#555", textDecoration: "none" }}>← Back to PeopleOS</a>
      <p style={{ marginTop: 36, color: "#777", fontSize: 12, letterSpacing: 1.2 }}>INTEGRATIONS</p>
      <h1 style={{ margin: "8px 0", fontSize: 32 }}>Upstash Redis</h1>
      <p style={{ color: "#626873", lineHeight: 1.6 }}>Connect your Upstash account to inspect available Redis databases. PeopleOS requests access for your signed-in account and keeps the provider token on the server.</p>
      {state.loading ? <p role="status">Connecting to Upstash…</p> : null}
      {state.error ? <section role="alert" style={{ marginTop: 24, padding: 18, border: "1px solid #efb8b8", borderRadius: 10, color: "#8c2626" }}>{state.error}<div><button onClick={load} style={{ marginTop: 14, padding: "9px 14px", cursor: "pointer" }}>Try again</button></div></section> : null}
      {state.databases ? <section style={{ marginTop: 24, padding: 20, border: "1px solid #e3e5e8", borderRadius: 12 }}><h2 style={{ marginTop: 0, fontSize: 18 }}>Connection active</h2><p style={{ color: "#626873" }}>The Upstash connector responded successfully.</p><pre style={{ overflowX: "auto", padding: 14, background: "#f6f7f8", borderRadius: 8, fontSize: 12 }}>{JSON.stringify(state.databases, null, 2)}</pre><button onClick={load} style={{ padding: "9px 14px", cursor: "pointer" }}>Refresh databases</button></section> : null}
    </main>
  );
}
