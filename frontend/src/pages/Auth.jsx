import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { formatApiError } from "@/lib/api";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Brain, ArrowRight } from "@phosphor-icons/react";
import { TID } from "@/lib/testIds";

export default function Auth({ mode: initialMode }) {
  const { login, register, user } = useAuth();
  const [mode, setMode] = useState(initialMode || "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nav = useNavigate();

  useEffect(() => {
    if (user) nav("/dashboard", { replace: true });
  }, [user, nav]);

  useEffect(() => {
    setMode(initialMode || "login");
  }, [initialMode]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
        toast.success("Welcome back!");
      } else {
        await register(name.trim(), email.trim(), password);
        toast.success("Account created! Let's start learning.");
      }
      nav("/dashboard");
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background text-foreground">
      {/* Left visual */}
      <div className="hidden lg:flex relative bg-secondary items-center justify-center p-12 border-r-2 border-foreground overflow-hidden">
        <div className="absolute inset-0 grid-bg opacity-40" />
        <div className="relative max-w-md">
          <Link to="/" className="flex items-center gap-2">
            <span className="w-10 h-10 grid place-items-center bg-primary neo-border neo-shadow-sm rounded-md">
              <Brain weight="fill" className="text-primary-foreground" size={22} />
            </span>
            <span className="font-heading font-black text-xl">QUIZMIND<span className="text-primary">.AI</span></span>
          </Link>
          <h2 className="mt-10 font-heading font-black text-4xl xl:text-5xl leading-[0.95] uppercase tracking-tighter">
            One quiz away<br /> from your next<br /><span className="text-primary">breakthrough.</span>
          </h2>
          <p className="mt-6 text-base leading-relaxed">
            Join thousands of students turning notes into knowledge with AI-generated quizzes,
            targeted feedback, and streak-based motivation.
          </p>
          <div className="mt-10 neo-card bg-card p-4 rounded-lg">
            <div className="label-caps text-muted-foreground">Today&apos;s stat</div>
            <div className="font-heading font-black text-3xl">🔥 12-day streak</div>
            <div className="text-sm text-muted-foreground mt-1">Keep going, top 5% learner.</div>
          </div>
        </div>
      </div>

      {/* Right form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <motion.form
          data-testid={TID.authForm}
          onSubmit={submit}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-md neo-card rounded-xl bg-card p-6 sm:p-8"
        >
          <div className="lg:hidden mb-6 flex items-center gap-2">
            <span className="w-9 h-9 grid place-items-center bg-primary neo-border rounded-md">
              <Brain weight="fill" className="text-primary-foreground" size={20} />
            </span>
            <span className="font-heading font-black">QUIZMIND<span className="text-primary">.AI</span></span>
          </div>
          <h1 className="font-heading font-black text-3xl tracking-tight">
            {mode === "login" ? "Welcome back." : "Create your account."}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "login" ? "Log in to keep the streak alive." : "Free forever. No credit card needed."}
            &nbsp;
          </p>

          <div className="mt-6 space-y-4">
            {mode === "register" && (
              <div>
                <label className="label-caps mb-1 block">Name</label>
                <input
                  data-testid={TID.authName}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={1}
                  className="w-full px-3 py-2.5 bg-background neo-border rounded-md focus:outline-none focus:border-primary text-sm font-medium"
                  placeholder="Aarav Sharma"
                />
              </div>
            )}
            <div>
              <label className="label-caps mb-1 block">Email</label>
              <input
                data-testid={TID.authEmail}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3 py-2.5 bg-background neo-border rounded-md focus:outline-none focus:border-primary text-sm font-medium"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="label-caps mb-1 block">Password</label>
              <input
                data-testid={TID.authPassword}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="w-full px-3 py-2.5 bg-background neo-border rounded-md focus:outline-none focus:border-primary text-sm font-medium"
                placeholder="At least 6 characters"
              />
            </div>
          </div>

          {error && (
            <div data-testid={TID.authError} className="mt-4 px-3 py-2 bg-destructive/10 neo-border border-destructive text-destructive rounded-md text-sm font-medium">
              {error}
            </div>
          )}

          <button
            data-testid={TID.authSubmit}
            disabled={busy}
            className="mt-6 w-full py-3 bg-primary text-primary-foreground rounded-md neo-btn inline-flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
            {!busy && <ArrowRight size={16} weight="bold" />}
          </button>

          <button
            type="button"
            data-testid={TID.authSwitch}
            onClick={() => {
              setError("");
              setMode(mode === "login" ? "register" : "login");
            }}
            className="mt-4 text-sm text-center w-full text-muted-foreground hover:text-foreground"
          >
            {mode === "login" ? "New here? Create an account →" : "Already have an account? Log in →"}
          </button>
        </motion.form>
      </div>
    </div>
  );
}
