import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Download } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { ScanHistory } from "@/components/ScanHistory";
import { accountRequest, type HistoryResponse } from "@/lib/account-api";
import type { ScanResult } from "@/lib/scan";

export const Route = createFileRoute("/history")({ component: HistoryPage });
function HistoryPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [prediction, setPrediction] = useState("");
  const [response, setResponse] = useState<HistoryResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true); setError("");
    const query = new URLSearchParams({ page: String(page), per_page: "10" });
    if (search.trim()) query.set("search", search.trim());
    if (prediction) query.set("prediction", prediction);
    try {
      const result = await accountRequest<{ data: HistoryResponse }>(`/history?${query}`);
      setResponse(result.data);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to load scan history.";
      setError(message);
      if (message.startsWith("Sign in")) void navigate({ to: "/login" });
    }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, [page, search, prediction]);

  async function remove(id: number) {
    await accountRequest(`/history/${id}`, { method: "DELETE" });
    await load();
  }

  async function download() {
    try {
      const blob = await accountRequest<Blob>("/history/export", { headers: { Accept: "text/csv" } });
      const anchor = document.createElement("a");
      anchor.href = URL.createObjectURL(blob); anchor.download = "my-scan-history.csv"; anchor.click();
      URL.revokeObjectURL(anchor.href);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Export failed."); }
  }

  return <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 lg:py-16">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <PageHeader eyebrow="Private activity" title="Your scan history" description="Only scans made while signed in appear here." />
      <div className="flex gap-2">
        <Link to="/dashboard" className="inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm hover:border-primary">Analytics <ArrowRight className="size-4" /></Link>
        <button onClick={() => void download()} className="inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm hover:border-primary"><Download className="size-4" />Export CSV</button>
      </div>
    </div>
    <div className="mt-8 flex flex-wrap gap-3">
      <label className="sr-only" htmlFor="history-search">Search URLs</label>
      <input id="history-search" value={search} onChange={e => { setPage(1); setSearch(e.target.value); }} maxLength={200} placeholder="Search URL" className="h-10 min-w-48 rounded-lg border bg-card px-3 text-sm" />
      <label className="sr-only" htmlFor="history-filter">Filter by verdict</label>
      <select id="history-filter" value={prediction} onChange={e => { setPage(1); setPrediction(e.target.value); }} className="h-10 rounded-lg border bg-card px-3 text-sm">
        <option value="">All verdicts</option><option value="Safe">Safe</option><option value="Phishing">Phishing</option>
      </select>
    </div>
    {error && <p role="alert" className="mt-4 rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{error} <button onClick={() => void load()} className="underline">Retry</button></p>}
    {loading ? <p role="status" className="mt-8 animate-pulse rounded-xl border bg-card p-8 text-sm text-muted-foreground">Loading your scans…</p>
        : response && <><div className="mt-6"><ScanHistory entries={response.scans.map((scan): ScanResult => ({
          id: scan.id, url: scan.url, host: new URL(scan.url).hostname,
          verdict: scan.prediction === "Safe" ? "safe" : "malicious",
          score: scan.confidence, risk: scan.risk, scannedAt: scan.created_at,
          signals: [], headline: scan.prediction,
          message: scan.reason,
        }))} onDelete={remove} /></div>
        <div className="mt-5 flex items-center justify-between text-sm text-muted-foreground">
          <span>{response.pagination.total} scans</span><div className="flex gap-2">
            <button disabled={!response.pagination.has_previous} onClick={() => setPage(value => value - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Previous</button>
            <span className="px-2 py-2">Page {response.pagination.page} of {Math.max(1, response.pagination.pages)}</span>
            <button disabled={!response.pagination.has_next} onClick={() => setPage(value => value + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Next</button>
          </div>
        </div></>}
  </div>;
}
