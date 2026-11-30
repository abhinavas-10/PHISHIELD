import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, ShieldCheck, X } from "lucide-react";
import { accountRequest, type AccountUser } from "@/lib/account-api";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/features", label: "Features" },
  { to: "/how-it-works", label: "How It Works" },
  { to: "/history", label: "Scan History" },
  { to: "/about", label: "About" },
] as const;

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<AccountUser | null>(null);
  useEffect(() => {
    const refresh = () => accountRequest<{ data: { user: AccountUser | null } }>("/auth/me")
      .then(result => setUser(result.data.user)).catch(() => setUser(null));
    void refresh();
    window.addEventListener("phishield-account-changed", refresh);
    return () => window.removeEventListener("phishield-account-changed", refresh);
  }, []);
  async function signOut() {
    try { await accountRequest("/auth/logout", { method: "POST" }); }
    finally { setUser(null); window.dispatchEvent(new Event("phishield-account-changed")); }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <span className="flex size-8 items-center justify-center rounded-lg border border-border-strong bg-surface text-primary">
            <ShieldCheck className="size-4" strokeWidth={1.75} />
          </span>
          <span className="text-sm font-semibold tracking-[0.16em]">PHISHIELD</span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-accent data-[status=active]:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link to="/dashboard" className="hidden rounded-md px-2 py-2 text-sm text-muted-foreground hover:text-primary sm:inline">Dashboard</Link>
          {user ? <><span className="hidden max-w-32 truncate text-xs text-muted-foreground lg:inline">{user.email}</span><button onClick={() => void signOut()} className="rounded-lg border px-3 py-2 text-xs">Sign out</button></>
            : <Link to="/login" className="rounded-lg border px-3 py-2 text-xs">Sign in</Link>}
          <ThemeToggle />
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            onClick={() => setOpen((v) => !v)}
            className="flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground md:hidden"
          >
            {open ? <X className="size-4" strokeWidth={1.75} /> : <Menu className="size-4" strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-navigation" aria-label="Mobile navigation" className="border-t border-border bg-background px-5 py-3 md:hidden">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              onClick={() => setOpen(false)}
              className="block rounded-md px-2 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-accent data-[status=active]:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
