import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { TID } from "@/lib/testIds";
import { ArrowRight, ClockCounterClockwise } from "@phosphor-icons/react";

export default function History() {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    (async () => {
      const { data } = await api.get("/results");
      setRows(data);
    })();
  }, []);

  if (!rows) return <div className="label-caps text-muted-foreground">Loading…</div>;

  return (
    <div data-testid={TID.historyPage} className="space-y-6">
      <div>
        <span className="label-caps text-muted-foreground">Every attempt, tracked</span>
        <h1 className="mt-1 font-heading font-black text-4xl sm:text-5xl tracking-tighter uppercase">History</h1>
      </div>

      {rows.length === 0 ? (
        <div className="neo-card rounded-xl bg-card p-10 text-center">
          <ClockCounterClockwise size={36} weight="bold" className="mx-auto" />
          <p className="mt-3 font-heading font-bold text-lg">No quizzes yet</p>
          <p className="text-sm text-muted-foreground">Once you take your first quiz it&apos;ll show up here.</p>
          <Link to="/create" className="mt-4 inline-block px-5 py-2 bg-primary text-primary-foreground rounded-md neo-btn text-sm">Start now</Link>
        </div>
      ) : (
        <div className="neo-card rounded-xl bg-card overflow-hidden">
          <table className="w-full text-left">
            <thead className="border-b-2 border-foreground">
              <tr className="label-caps text-muted-foreground">
                <th className="p-3">Quiz</th>
                <th className="p-3 hidden sm:table-cell">Topic</th>
                <th className="p-3">Score</th>
                <th className="p-3 hidden md:table-cell">Accuracy</th>
                <th className="p-3 hidden lg:table-cell">Date</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-testid={TID.historyRow} className="border-b border-foreground/10 hover:bg-muted/40">
                  <td className="p-3 font-heading font-bold">{r.quiz_title}</td>
                  <td className="p-3 hidden sm:table-cell text-sm">{r.topic}</td>
                  <td className="p-3 font-bold">{r.score}/{r.total}</td>
                  <td className="p-3 hidden md:table-cell">
                    <span className={`px-2 py-0.5 neo-border rounded text-xs font-bold ${r.accuracy >= 70 ? "bg-accent" : "bg-secondary"}`}>{r.accuracy}%</span>
                  </td>
                  <td className="p-3 hidden lg:table-cell text-sm text-muted-foreground">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="p-3">
                    <Link to={`/result/${r.id}`} className="inline-flex items-center gap-1 text-xs font-bold underline">
                      View <ArrowRight size={12} weight="bold" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
