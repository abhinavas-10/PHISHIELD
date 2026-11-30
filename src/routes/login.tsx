import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { accountRequest, notifyAccountChanged, refreshCsrf } from "@/lib/account-api";

export const Route = createFileRoute("/login")({ component: LoginPage });

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      await refreshCsrf();
      await accountRequest("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      await refreshCsrf();
      notifyAccountChanged();
      await navigate({ to: "/history" });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to sign in."); }
    finally { setBusy(false); }
  }
  return <AuthLayout title="Welcome back" onSubmit={submit} email={email} setEmail={setEmail}
    password={password} setPassword={setPassword} error={error} busy={busy} action="Sign in"
    footer={<>New to PHISHIELD? <Link className="text-primary" to="/register">Create an account</Link></>} />;
}

export function AuthLayout(props: {
  title: string; action: string; error: string; busy: boolean; email: string;
  password: string; setEmail: (value: string) => void; setPassword: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void; footer: React.ReactNode;
}) {
  return <main className="mx-auto max-w-md px-5 py-16 sm:py-24"><div className="rounded-2xl border bg-card p-6 shadow-panel sm:p-8">
    <p className="label-eyebrow">Secure account</p><h1 className="mt-2 text-3xl font-semibold">{props.title}</h1>
    <form className="mt-7 space-y-4" onSubmit={props.onSubmit}>
      <label className="block text-sm">Email<input required type="email" autoComplete="email" value={props.email}
        onChange={e => props.setEmail(e.target.value)} className="mt-1 h-11 w-full rounded-lg border bg-background px-3" /></label>
      <label className="block text-sm">Password<input required type="password" autoComplete="current-password" value={props.password}
        onChange={e => props.setPassword(e.target.value)} className="mt-1 h-11 w-full rounded-lg border bg-background px-3" /></label>
      {props.error && <p role="alert" className="text-sm text-destructive">{props.error}</p>}
      <button disabled={props.busy} className="h-11 w-full rounded-lg bg-primary font-semibold text-primary-foreground disabled:opacity-60">{props.busy ? "Please wait…" : props.action}</button>
    </form><p className="mt-5 text-sm text-muted-foreground">{props.footer}</p>
  </div></main>;
}
