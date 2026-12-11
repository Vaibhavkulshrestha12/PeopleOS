"use client";

import { useCallback, useEffect, useState } from "react";

export default function useCandidates(showToast) {
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [stage, setStage] = useState("All");
  const [role, setRole] = useState("All roles");
  const [refreshKey, setRefreshKey] = useState(0);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 8, total: 0, totalPages: 1, counts: { All: 0 } });

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let mounted = true;
    const params = new URLSearchParams({ page: String(page), pageSize: "8", q: searchTerm, stage, role });
    setLoading(true);
    fetch(`/api/candidates?${params}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load candidate data.");
        return response.json();
      })
      .then((data) => { if (mounted) { setCandidates(data.candidates); setPagination(data); } })
      .catch(() => { if (mounted) showToast("Could not load candidate data. Refresh to try again."); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [showToast, page, searchTerm, stage, role, refreshKey]);

  const addCandidate = useCallback(async (details) => {
    const response = await fetch("/api/candidates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(details),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not add candidate.");
    setPage(1);
    setCandidates((items) => [data, ...items].slice(0, pagination.pageSize));
    setPagination((current) => ({ ...current, total: current.total + 1, counts: { ...current.counts, All: (current.counts?.All || 0) + 1, Review: (current.counts?.Review || 0) + 1 } }));
    return data;
  }, [pagination.pageSize]);

  const updateCandidateStage = useCallback(async (person, stage) => {
    if (stage === person.stage) return { candidate: person, unchanged: true };
    const response = await fetch(`/api/candidates/${encodeURIComponent(person.id)}/stage`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Stage update failed.");
    setPagination((current) => ({
      ...current,
      counts: {
        ...current.counts,
        [person.stage]: Math.max(0, (current.counts?.[person.stage] || 0) - 1),
        [data.stage]: (current.counts?.[data.stage] || 0) + 1,
      },
    }));
    if (stage !== "All" && stage !== data.stage) {
      setPagination((current) => ({ ...current, total: Math.max(0, current.total - 1) }));
      setRefreshKey((current) => current + 1);
    } else {
      setCandidates((items) => items.map((item) => item.id === data.id ? data : item));
    }
    return { candidate: data, unchanged: false };
  }, [stage]);

  return { candidates, loading, addCandidate, updateCandidateStage, pagination, page, setPage, query, setQuery, stage, setStage, role, setRole };
}
