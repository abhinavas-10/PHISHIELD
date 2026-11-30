import { useState } from "react";
import { Trash2 } from "lucide-react";
import { formatWhen, type ScanResult } from "@/lib/scan";
import { ScanResultCard } from "./ScanResult";

export function ScanHistory({ entries, onDelete }: { entries: ScanResult[]; onDelete?: (id: number) => Promise<void> }) {
  const [selected, setSelected] = useState<ScanResult | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [error, setError] = useState("");
  if (!entries.length) return <div className="rounded-2xl border bg-card px-5 py-12 text-center"><h2 className="font-semibold">No saved scans yet</h2><p className="mt-2 text-sm text-muted-foreground">Sign in before scanning to add scans to your account history.</p></div>;
  return <div className="overflow-hidden rounded-2xl border">
    <div className="hidden grid-cols-[1fr_130px_150px_100px] gap-3 border-b bg-surface/50 px-5 py-3 text-[11px] uppercase tracking-wider text-muted-foreground sm:grid"><span>URL</span><span>Verdict</span><span>Date</span><span>Actions</span></div>
    {entries.map(entry => <div key={entry.id} className="grid gap-2 border-b px-4 py-4 last:border-0 sm:grid-cols-[1fr_130px_150px_100px] sm:items-center sm:px-5">
      <button onClick={() => setSelected(entry)} className="truncate text-left font-mono text-sm hover:text-primary">{entry.host}</button>
      <span className={entry.verdict === "safe" ? "text-sm text-primary" : "text-sm text-destructive"}>{entry.verdict === "safe" ? "Safe" : "Phishing"}</span>
      <span className="text-xs text-muted-foreground">{formatWhen(entry.scannedAt)}</span>
      {onDelete && entry.id !== undefined && <button disabled={deleting === entry.id} onClick={async () => {
        if (!window.confirm("Delete this scan from your account history?")) return;
        setDeleting(entry.id!); setError("");
        try { await onDelete(entry.id!); } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to delete scan."); }
        finally { setDeleting(null); }
      }} className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-destructive disabled:opacity-50"><Trash2 className="size-4" />Delete</button>}
    </div>)}
    {error && <p role="alert" className="p-3 text-sm text-destructive">{error}</p>}
    {selected && <div className="border-t p-4"><button onClick={() => setSelected(null)} className="mb-3 text-sm text-primary">Close details</button><ScanResultCard result={selected} showHistoryLink={false} /></div>}
  </div>;
}
