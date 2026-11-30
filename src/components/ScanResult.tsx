import { Link } from "@tanstack/react-router";
import { ArrowRight, ShieldAlert, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { VERDICT_LABEL, type ScanResult } from "@/lib/scan";
import { SecurityMetric } from "./SecurityMetric";

interface Props {
  result: ScanResult;
  title?: string;
  showHistoryLink?: boolean;
  compact?: boolean;
}

export function ScanResultCard({
  result,
  title = "URL assessment",
  showHistoryLink = true,
  compact = false,
}: Props) {
  const safe = result.verdict === "safe";
  const Icon = safe ? ShieldCheck : ShieldAlert;
  const signals = compact ? result.signals.slice(0, 4) : result.signals;

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-panel">
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
        <h3 className="text-sm font-semibold">{title}</h3>
        {showHistoryLink && (
          <Link to="/history" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            History <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        )}
      </header>
      <div className="space-y-4 px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold",
            safe ? "border-primary/40 text-primary" : "border-destructive/40 text-destructive")}>
            <Icon aria-hidden="true" className="size-4" />{VERDICT_LABEL[result.verdict]}
          </span>
          {result.risk && <span className="rounded-full border px-3 py-1 text-xs">{result.risk} risk</span>}
        </div>
        <div>
          <p className="font-mono text-sm [overflow-wrap:anywhere]">{result.url}</p>
          <p className="mt-1 break-all text-xs text-muted-foreground">Domain: {result.host}</p>
        </div>
        <p className="text-sm text-muted-foreground">{result.message}</p>
        {!compact && (
          <>
            <dl className="grid grid-cols-2 gap-2 sm:gap-3">
              <div className="rounded-xl border bg-surface p-3">
                <dt className="text-xs text-muted-foreground">Model confidence</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">{result.score == null ? "Unavailable" : `${result.score}%`}</dd>
              </div>
              <div className="rounded-xl border bg-surface p-3">
                <dt className="text-xs text-muted-foreground">Phishing risk score</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">{result.riskScore == null ? "Unavailable" : `${result.riskScore}%`}</dd>
              </div>
            </dl>
            {result.model && <p className="text-xs text-muted-foreground">{result.model} ? Scores are uncalibrated estimates from URL text. A Safe result does not guarantee the page is safe.</p>}
          </>
        )}
      </div>
      {signals.length > 0 && (
        <div className="border-t px-4 py-4 sm:px-6">
          <h4 className="text-sm font-semibold">Observed URL characteristics</h4>
          <p className="mt-1 text-xs text-muted-foreground">These observations describe the URL. Individual contributions to the verdict are unavailable.</p>
          <div className="mt-3 grid gap-x-5 sm:grid-cols-2">
            {signals.map((signal) => <SecurityMetric key={`${signal.label}:${signal.value}`} signal={signal} />)}
          </div>
        </div>
      )}
    </section>
  );
}
