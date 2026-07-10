import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { TID } from "@/lib/testIds";
import { motion } from "framer-motion";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, BarChart, Bar, CartesianGrid } from "recharts";
import { Fire, Trophy, Target, Clock, Sparkle, ArrowRight, ChartLineUp, BookOpen, Star } from "@phosphor-icons/react";

function StatCard({ icon: Icon, label, value, hint, tid, tone = "bg-card" }) {
  return (
    <div data-testid={tid} className={`neo-card rounded-xl p-5 ${tone}`}>
      <div className="flex items-center justify-between">
        <span className="label-caps text-muted-foreground">{label}</span>
        <span className="w-8 h-8 grid place-items-center neo-border bg-background rounded-md">
          <Icon size={16} weight="bold" />
        </span>
      </div>
      <div className="mt-3 font-heading font-black text-3xl lg:text-4xl leading-none">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/dashboard/stats");
        setStats(data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading || !stats) {
    return <div className="label-caps text-muted-foreground">Loading dashboard…</div>;
  }

  const hasData = stats.total_quizzes > 0;

  return (
    <div data-testid={TID.dashboard} className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap justify-between items-end gap-4">
        <div>
          <span className="label-caps text-muted-foreground">Welcome back</span>
          <h1 className="mt-1 font-heading font-black text-4xl sm:text-5xl lg:text-6xl tracking-tighter uppercase leading-[0.95]">
            {user?.name?.split(" ")[0] || "Learner"}<span className="text-primary">.</span>
          </h1>
        </div>
        <Link to="/create" className="px-5 py-3 bg-primary text-primary-foreground rounded-md neo-btn inline-flex items-center gap-2">
          <Sparkle size={16} weight="fill" /> New quiz
        </Link>
      </div>

      {/* Bento grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <StatCard tid={TID.statTotalQuizzes} icon={BookOpen} label="Quizzes taken" value={stats.total_quizzes} hint="Total attempts" tone="bg-card" />
        <StatCard tid={TID.statAvgAccuracy} icon={Target} label="Avg accuracy" value={`${stats.avg_accuracy}%`} hint="Across all quizzes" tone="bg-secondary" />
        <StatCard tid={TID.statXp} icon={Trophy} label="Total XP" value={stats.xp} hint="Keep learning" tone="bg-accent" />
        <StatCard tid={TID.statTimeMin} icon={Clock} label="Time studied" value={`${stats.total_time_min}m`} hint="Total minutes" tone="bg-card" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Trend chart - spans 2 */}
        <motion.div
          data-testid={TID.chartTrend}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="lg:col-span-2 neo-card rounded-xl bg-card p-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="label-caps text-muted-foreground">Progress</span>
              <h2 className="font-heading font-extrabold text-2xl mt-1">Accuracy Trend</h2>
            </div>
            <ChartLineUp size={24} weight="bold" />
          </div>
          <div className="h-64 mt-4">
            {hasData ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.trend}>
                  <CartesianGrid stroke="hsl(var(--foreground) / 0.1)" strokeDasharray="4 4" />
                  <XAxis dataKey="idx" stroke="hsl(var(--foreground))" tick={{ fontSize: 12, fontWeight: 700 }} />
                  <YAxis domain={[0, 100]} stroke="hsl(var(--foreground))" tick={{ fontSize: 12, fontWeight: 700 }} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "2px solid hsl(var(--foreground))",
                      borderRadius: 6,
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  />
                  <Line type="monotone" dataKey="accuracy" stroke="hsl(var(--primary))" strokeWidth={3} dot={{ r: 5, fill: "hsl(var(--primary))" }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState />
            )}
          </div>
        </motion.div>

        {/* Streaks / XP badges */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="neo-card rounded-xl bg-secondary p-5"
        >
          <div className="flex items-center justify-between">
            <span className="label-caps">Streak</span>
            <Fire size={24} weight="fill" className="text-primary" />
          </div>
          <div className="mt-3 font-heading font-black text-6xl">{user?.streak || 0}</div>
          <div className="mt-1 text-sm text-muted-foreground">days in a row</div>
          <div className="mt-6">
            <div className="label-caps">Next Milestone</div>
            <div className="mt-2 h-4 bg-card neo-border rounded-full overflow-hidden">
              <div className="h-full bg-primary" style={{ width: `${Math.min(100, ((stats.xp % 500) / 500) * 100)}%` }} />
            </div>
            <div className="mt-2 text-xs font-semibold">{stats.xp % 500} / 500 XP</div>
          </div>
        </motion.div>
      </div>

      <div className="grid lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Topics bar chart */}
        <div className="lg:col-span-2 neo-card rounded-xl bg-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="label-caps text-muted-foreground">Topics</span>
              <h2 className="font-heading font-extrabold text-2xl mt-1">Subject Strength</h2>
            </div>
            <Star size={24} weight="bold" />
          </div>
          <div className="h-64 mt-4">
            {stats.topics?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.topics.slice(0, 6)}>
                  <CartesianGrid stroke="hsl(var(--foreground) / 0.08)" strokeDasharray="4 4" />
                  <XAxis dataKey="topic" stroke="hsl(var(--foreground))" tick={{ fontSize: 11, fontWeight: 700 }} interval={0} angle={-12} textAnchor="end" height={60} />
                  <YAxis domain={[0, 100]} stroke="hsl(var(--foreground))" tick={{ fontSize: 12, fontWeight: 700 }} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "2px solid hsl(var(--foreground))",
                      borderRadius: 6,
                    }}
                  />
                  <Bar dataKey="avg_accuracy" fill="hsl(var(--accent))" stroke="hsl(var(--foreground))" strokeWidth={2} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState />
            )}
          </div>
        </div>

        {/* Weak/Strong */}
        <div className="space-y-4">
          <div className="neo-card rounded-xl bg-card p-5">
            <span className="label-caps text-muted-foreground">Strong topics</span>
            <div className="mt-3 flex flex-wrap gap-2">
              {stats.strong_topics.length ? stats.strong_topics.map((t) => (
                <span key={t} className="px-3 py-1 bg-accent neo-border rounded-full text-xs font-bold">{t}</span>
              )) : <span className="text-sm text-muted-foreground">Take a quiz to see this.</span>}
            </div>
          </div>
          <div className="neo-card rounded-xl bg-card p-5">
            <span className="label-caps text-muted-foreground">Focus areas</span>
            <div className="mt-3 flex flex-wrap gap-2">
              {stats.weak_topics.length ? stats.weak_topics.map((t) => (
                <span key={t} className="px-3 py-1 bg-primary text-primary-foreground neo-border rounded-full text-xs font-bold">{t}</span>
              )) : <span className="text-sm text-muted-foreground">No weak areas yet — nice!</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Recent */}
      <div data-testid={TID.recentQuizzes} className="neo-card rounded-xl bg-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading font-extrabold text-2xl">Recent quizzes</h2>
          <Link to="/history" className="text-sm font-semibold inline-flex items-center gap-1">
            All history <ArrowRight size={14} weight="bold" />
          </Link>
        </div>
        {stats.recent?.length ? (
          <ul className="divide-y-2 divide-foreground/10">
            {stats.recent.map((r) => (
              <li key={r.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-heading font-bold text-base">{r.quiz_title}</div>
                  <div className="text-xs text-muted-foreground">{r.topic} · {new Date(r.created_at).toLocaleDateString()}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-0.5 neo-border rounded text-xs font-bold ${r.accuracy >= 70 ? "bg-accent" : "bg-secondary"}`}>{r.accuracy}%</span>
                  <Link to={`/result/${r.id}`} className="text-xs font-semibold underline">View</Link>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Your first quiz result will appear here.</p>
        )}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="h-full grid place-items-center text-center">
      <div>
        <div className="label-caps text-muted-foreground">Nothing yet</div>
        <p className="mt-2 text-sm text-muted-foreground">Take your first quiz to unlock progress charts.</p>
        <Link to="/create" className="mt-4 inline-block px-4 py-2 bg-primary text-primary-foreground rounded-md neo-btn text-sm">Start now</Link>
      </div>
    </div>
  );
}
