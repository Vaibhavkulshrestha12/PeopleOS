"use client";

const NAVIGATION = [
  ["Recruiting", "◫"], ["Onboarding", "↗"], ["People", "♧"], ["Learning", "▤"], ["Insights", "▥"], ["Experience", "♡"], ["Automations", "⟳"],
];

export default function Sidebar({ activeView, onNavigate, onAsk, user }) {
  const initials = (user?.name || user?.email || "SP").split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return (
    <aside className="sidebar">
      <a className="brand" href="/" aria-label="PeopleOS home"><span className="brand-mark">p</span><span>people<span className="brand-light">os</span></span></a>
      <div className="workspace"><div className="workspace-icon">A</div><div><strong>Acevector</strong><small>People team</small></div><span className="chevron">⌄</span></div>
      <div className="side-label">WORKSPACE</div>
      <nav className="nav" aria-label="Main navigation">
        {NAVIGATION.map(([label, icon]) => (
          <button key={label} type="button" className={`nav-item${activeView === label ? " active" : ""}`} onClick={() => onNavigate(label)}>
            <span className="nav-icon" aria-hidden="true">{icon}</span>{label}{label === "Recruiting" && <span className="nav-count">ATS</span>}
          </button>
        ))}
      </nav>
      <div className="side-label tools-label">YOUR TOOLS</div>
      <button className="nav-item" id="askPeopleOS" type="button" onClick={onAsk}><span className="nav-icon" aria-hidden="true">✳</span> Ask PeopleOS <span className="sparkle">✦</span></button>
      <a className="nav-item" href="/integrations/upstash"><span className="nav-icon" aria-hidden="true">↔</span> Upstash integration</a>
      <div className="sidebar-bottom">
        <a className="help-card" href="/help/index.html"><span className="help-icon">?</span><span className="help-copy"><strong>Need a hand?</strong><small>Visit the help center</small></span><span className="arrow">↗</span></a>
        <div className="profile"><span className="avatar avatar-profile">{initials}</span><span><strong>{user?.name || "Simran Patel"}</strong><small>{user?.email || "HR administrator"}</small></span><a className="chevron signout-link" href="/signout" aria-label="Sign out" title="Sign out">↪</a></div>
      </div>
    </aside>
  );
}
