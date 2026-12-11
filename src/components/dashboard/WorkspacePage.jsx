"use client";

import { useState } from "react";

const WORKSPACES = {
  Onboarding: {
    eyebrow: "EMPLOYEE EXPERIENCE", title: "A smoother first day starts here.", subtitle: "Coordinate onboarding plans, tasks, and handoffs in one place.",
    stats: [["Starting this month", "6", "2 in the next 7 days"], ["Tasks completed", "84%", "Across active plans"], ["Needs attention", "3", "Overdue owner tasks"]],
    heading: "Onboarding plans", rows: [["Engineering · New hire", "Priya Nair", "Day 3 of 10", "On track"], ["People team · New hire", "Rohan Das", "Day 1 of 10", "Starting"], ["Design · New hire", "Maya Singh", "Day 7 of 10", "Needs attention"]],
    action: "Create onboarding plan", help: "Turn repeatable onboarding checklists into clear owner-based plans."
  },
  People: {
    eyebrow: "PEOPLE INTELLIGENCE", title: "See the shape of your workforce.", subtitle: "Explore workforce trends and competency coverage with transparent, team-level signals.",
    stats: [["Active employees", "248", "+8 this quarter"], ["Skills mapped", "76%", "Across 12 teams"], ["Teams represented", "18", "4 business groups"]],
    heading: "Workforce snapshot", rows: [["Product & Design", "54 people", "92% skills mapped", "Healthy"], ["Engineering", "81 people", "78% skills mapped", "Growing"], ["People & Operations", "29 people", "69% skills mapped", "Needs focus"]],
    action: "Explore competency map", help: "Compare capability coverage by team and identify areas for development."
  },
  Learning: {
    eyebrow: "LEARNING INTELLIGENCE", title: "Learning that moves people forward.", subtitle: "Build personalised learning journeys around role skills and team goals.",
    stats: [["Active journeys", "32", "Across 9 skill paths"], ["Learning hours", "1,284", "This quarter"], ["Completion rate", "81%", "+6% this month"]],
    heading: "Featured learning journeys", rows: [["New manager essentials", "6 modules", "4.8 / 5 learner rating", "Popular"], ["People analytics foundations", "8 modules", "5 skills assessed", "In progress"], ["Accessible product design", "5 modules", "12 learners enrolled", "New"]],
    action: "Build a learning journey", help: "Recommend practice and learning resources from a selected skill goal."
  },
  Insights: {
    eyebrow: "PEOPLE INTELLIGENCE", title: "Make people decisions with context.", subtitle: "Review hiring, growth, and engagement trends with clear definitions and time periods.",
    stats: [["Hiring this quarter", "18", "Across 6 roles"], ["Median time to hire", "27 days", "−4 days vs. last quarter"], ["Engagement pulse", "78 / 100", "Based on 186 responses"]],
    heading: "Organisational signals", rows: [["Hiring pipeline health", "6 open roles", "14 candidates in interview", "On track"], ["Learning participation", "81% completion", "+6% this month", "Improving"], ["Skills coverage", "76% mapped", "Engineering is the largest gap", "Review"]],
    action: "Open people report", help: "Use aggregate insights to guide planning. Individual employees are never scored or ranked."
  },
  Experience: {
    eyebrow: "EMPLOYEE EXPERIENCE", title: "A helpful home for every employee.", subtitle: "Give employees a simple place to find answers, complete tasks, and connect with People Ops.",
    stats: [["Self-service resolution", "72%", "Past 30 days"], ["Open requests", "14", "5 need an owner"], ["Portal satisfaction", "4.7 / 5", "From 92 responses"]],
    heading: "Employee self-service", rows: [["Leave and time off", "Policy and request links", "Updated 2 days ago", "Published"], ["First-week checklist", "7 tasks and resources", "Updated last week", "Published"], ["Work arrangements", "Team-level guidance", "Review due in 30 days", "Review"]],
    action: "Preview employee portal", help: "Publish source-linked information and route unanswered questions to the right team."
  },
  Automations: {
    eyebrow: "AUTONOMOUS WORKFLOWS", title: "Give repetitive work a reliable path.", subtitle: "Create human-reviewed automations for handoffs, reminders, and routine People Ops work.",
    stats: [["Active workflows", "8", "2 paused for review"], ["Tasks routed", "126", "This month"], ["Time returned", "31 hrs", "Estimated this month"]],
    heading: "Workflow library", rows: [["New hire task handoff", "Onboarding", "Owner reminders enabled", "Active"], ["Interview feedback reminder", "Recruiting", "Human review required", "Active"], ["Learning renewal notice", "Learning", "Runs every Monday", "Paused"]],
    action: "Create a workflow", help: "Every workflow shows its owner and requires a person to approve consequential changes."
  },
};

export default function WorkspacePage({ view, onAction }) {
  const [checkedTasks, setCheckedTasks] = useState([true, false, false]);
  const workspace = WORKSPACES[view] || WORKSPACES.Experience;
  return (
    <>
      <div className="workspace-hero">
        <div><div className="eyebrow">{workspace.eyebrow}</div><h1>{workspace.title}</h1><p className="subtitle">{workspace.subtitle}</p></div>
        <button className="button button-primary" type="button" onClick={() => onAction(workspace.action)}><span>＋</span>{workspace.action}</button>
      </div>
      <div className="metric-grid feature-metrics">{workspace.stats.map(([label, value, note]) => <article className="metric" key={label}><div className="metric-top">{label}<span className="metric-icon red">✳</span></div><div className="metric-number">{value}</div><div className="metric-foot">{note}</div></article>)}</div>
      <div className="feature-grid">
        <section className="pipeline-card feature-table"><div className="feature-card-heading"><div><h2>{workspace.heading}</h2><p>Updated moments ago · Demo workspace data</p></div><button className="text-button" type="button" onClick={() => onAction(`Opened ${view} overview`)}>View overview →</button></div>
          <div className="feature-list">{workspace.rows.map(([title, detail, context, status]) => <article className="feature-row" key={title}><span className="feature-mark">✳</span><div className="feature-main"><strong>{title}</strong><small>{detail}</small></div><div className="feature-context">{context}</div><span className="feature-status">{status}</span><button className="row-menu" type="button" aria-label={`Open ${title}`} onClick={() => onAction(`Opened ${title}`)}>···</button></article>)}</div>
        </section>
        <aside className="feature-side-card"><div className="feature-side-icon">✦</div><div className="eyebrow">PEOPLEOS COPILOT</div><h2>Move work forward</h2><p>{workspace.help}</p><button className="button button-secondary" type="button" onClick={() => onAction("Ask PeopleOS")}>Ask PeopleOS <span>↗</span></button></aside>
      </div>
      <section className="quick-checklist"><div><div className="eyebrow">YOUR NEXT STEPS</div><h2>Keep the workspace moving</h2><p>Small, clear actions make the people experience easier for everyone.</p></div><div className="checklist-items">{["Review this week’s priorities", "Check items that need an owner", "Share an update with your team"].map((task, index) => <label key={task}><input type="checkbox" checked={checkedTasks[index]} onChange={() => setCheckedTasks((items) => items.map((checked, itemIndex) => itemIndex === index ? !checked : checked))} />{task}</label>)}</div></section>
      <footer className="page-footer">PeopleOS <span>·</span> Built for better work, together.</footer>
    </>
  );
}
