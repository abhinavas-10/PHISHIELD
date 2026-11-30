import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from "recharts";
import { PageHeader } from "@/components/PageHeader";
import { accountRequest } from "@/lib/account-api";

interface Stats {
  total_scans: number; safe_urls: number; phishing_urls: number;
  daily: Array<{ date: string; scans: number }>;
}
export const Route = createFileRoute("/dashboard")({ component: DashboardPage });
function DashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { accountRequest<{ data: Stats }>("/dashboard/stats")
    .then(result => setStats(result.data))
    .catch(cause => {
      const message = cause instanceof Error ? cause.message : "Unable to load analytics.";
      setError(message);
      if (message.startsWith("Sign in")) void navigate({ to: "/login" });
    });
  }, [navigate]);
  return <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8 lg:py-16">
    <div className="flex items-end justify-between gap-4"><PageHeader eyebrow="Private analytics" title="Your dashboard" description="Analytics from scans saved to your account." /><Link to="/history" className="text-sm text-primary underline">Scan history</Link></div>
    {error && <p role="alert" className="mt-6 rounded-lg border border-destructive/40 p-4 text-sm text-destructive">{error}</p>}
    {!stats && !error && <p role="status" className="mt-8 animate-pulse rounded-xl border bg-card p-8 text-sm text-muted-foreground">Loading your analytics…</p>}
    {stats && <>
      <section className="mt-8 grid gap-3 sm:grid-cols-3">
        {[
          ["Total scans", stats.total_scans], ["Safe", stats.safe_urls], ["Phishing", stats.phishing_urls],
        ].map(([label, value]) => <div key={label} className="rounded-2xl border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p></div>)}
      </section>
      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-4"><h2 className="font-semibold">Scans over time</h2>
          {stats.daily.length ? <div className="mt-3 h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={stats.daily}><CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" /><XAxis dataKey="date" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} /><Tooltip /><Line type="monotone" dataKey="scans" stroke="#67e8f9" strokeWidth={2} /></LineChart></ResponsiveContainer></div> : <p className="py-16 text-center text-sm text-muted-foreground">No scans to chart yet.</p>}
        </div>
        <div className="rounded-2xl border bg-card p-4"><h2 className="font-semibold">Verdict mix</h2>
          {stats.total_scans ? <div className="mt-3 h-64"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={[{ name: "Safe", value: stats.safe_urls }, { name: "Phishing", value: stats.phishing_urls }]} dataKey="value" nameKey="name" innerRadius={62} outerRadius={92} label>{[0, 1].map(index => <Cell key={index} fill={index ? "#a78bfa" : "#67e8f9"} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div> : <p className="py-16 text-center text-sm text-muted-foreground">Scan a URL while signed in to see your analytics.</p>}
        </div>
      </section>
    </>}
  </main>;
}
