import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { accountRequest, notifyAccountChanged, refreshCsrf } from "@/lib/account-api";
import { AuthLayout } from "./login";

export const Route = createFileRoute("/register")({ component: RegisterPage });
function RegisterPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      await refreshCsrf();
      await accountRequest("/auth/register", { method: "POST", body: JSON.stringify({ email, password }) });
      await refreshCsrf();
      notifyAccountChanged();
      await navigate({ to: "/history" });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to create account."); }
    finally { setBusy(false); }
  }
  return <AuthLayout title="Create your account" onSubmit={submit} email={email} setEmail={setEmail}
    password={password} setPassword={setPassword} error={error} busy={busy} action="Create account"
    footer={<>Already registered? <Link className="text-primary" to="/login">Sign in</Link></>} />;
}
