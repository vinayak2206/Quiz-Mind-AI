import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { TID } from "@/lib/testIds";
import { Brain, House, Sparkle, ClockCounterClockwise, ChatCircleDots, Notebook, Moon, Sun, SignOut, List, X } from "@phosphor-icons/react";

const links = [
  { to: "/dashboard", label: "Dashboard", icon: House, tid: TID.navDashboard },
  { to: "/create", label: "Create Quiz", icon: Sparkle, tid: TID.navCreate },
  { to: "/history", label: "History", icon: ClockCounterClockwise, tid: TID.navHistory },
  { to: "/chat", label: "Study Chat", icon: ChatCircleDots, tid: TID.navChat },
  { to: "/notes", label: "AI Notes", icon: Notebook, tid: TID.navNotes },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [dark, setDark] = useState(() => localStorage.getItem("qm_theme") === "dark");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("qm_theme", dark ? "dark" : "light");
  }, [dark]);

  const doLogout = () => {
    logout();
    nav("/");
  };

  return (
    <div className="min-h-screen bg-background text-foreground grid-bg">
      <header className="sticky top-0 z-40 border-b-2 border-foreground bg-background/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <Link to="/dashboard" data-testid={TID.navLogo} className="flex items-center gap-2">
            <span className="w-9 h-9 grid place-items-center bg-primary neo-border neo-shadow-sm rounded-md">
              <Brain weight="fill" className="text-primary-foreground" size={20} />
            </span>
            <span className="font-heading font-black text-lg tracking-tight">QUIZMIND<span className="text-primary">.AI</span></span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {links.map((l) => {
              const Active = loc.pathname.startsWith(l.to);
              const Icon = l.icon;
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  data-testid={l.tid}
                  className={`px-3 py-2 rounded-md text-sm font-semibold flex items-center gap-2 transition-colors ${
                    Active ? "bg-secondary text-secondary-foreground neo-border" : "hover:bg-muted"
                  }`}
                >
                  <Icon size={16} weight="bold" /> {l.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              data-testid={TID.navTheme}
              onClick={() => setDark((d) => !d)}
              className="w-9 h-9 grid place-items-center neo-border neo-shadow-sm bg-card rounded-md"
              aria-label="Toggle theme"
            >
              {dark ? <Sun size={16} weight="bold" /> : <Moon size={16} weight="bold" />}
            </button>
            {user && (
              <div className="hidden sm:flex items-center gap-2 pl-2">
                <span className="label-caps hidden lg:inline" data-testid={TID.navUser}>{user.name}</span>
                <button
                  data-testid={TID.navLogout}
                  onClick={doLogout}
                  className="px-3 py-2 bg-primary text-primary-foreground rounded-md neo-btn text-sm flex items-center gap-2"
                >
                  <SignOut size={14} weight="bold" /> Logout
                </button>
              </div>
            )}
            <button
              className="md:hidden w-9 h-9 grid place-items-center neo-border neo-shadow-sm bg-card rounded-md"
              onClick={() => setOpen((o) => !o)}
              aria-label="Menu"
            >
              {open ? <X size={16} weight="bold" /> : <List size={16} weight="bold" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="md:hidden border-t-2 border-foreground bg-card">
            <div className="px-4 py-3 flex flex-col gap-1">
              {links.map((l) => {
                const Icon = l.icon;
                return (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setOpen(false)}
                    className="px-3 py-2 rounded-md text-sm font-semibold flex items-center gap-2 hover:bg-muted"
                  >
                    <Icon size={16} weight="bold" /> {l.label}
                  </Link>
                );
              })}
              {user && (
                <button
                  onClick={doLogout}
                  className="mt-2 px-3 py-2 bg-primary text-primary-foreground rounded-md neo-btn text-sm flex items-center gap-2 w-fit"
                >
                  <SignOut size={14} weight="bold" /> Logout
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10">{children}</main>
    </div>
  );
}
