"use client";

export default function Topbar({ view, theme, onToggleTheme }) {
  return (
    <header className="topbar">
      <div className="breadcrumbs">Workspace <span>/</span> <strong>{view}</strong></div>
      <div className="top-actions">
        <button className="icon-button theme-toggle" type="button" onClick={onToggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>{theme === "dark" ? "☀" : "☾"}</button>
      </div>
    </header>
  );
}
