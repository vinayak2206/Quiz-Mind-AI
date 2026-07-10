import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { toast } from "sonner";
import { TID } from "@/lib/testIds";
import { motion } from "framer-motion";
import { Trophy, Target, Clock, Sparkle, CheckCircle, XCircle, ArrowRight, Lightbulb } from "@phosphor-icons/react";

export default function QuizResult() {
  const { id } = useParams();
  const [r, setR] = useState(null);
  const nav = useNavigate();

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/results/${id}`);
        setR(data);
      } catch (e) {
        toast.error(formatApiError(e));
      }
    })();
  }, [id]);

  if (!r) return <div className="label-caps text-muted-foreground">Loading result…</div>;

  const passing = r.accuracy >= 70;

  return (
    <div data-testid={TID.resultPage} className="space-y-6 max-w-5xl mx-auto">
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <span className="label-caps text-muted-foreground">{r.topic}</span>
          <h1 className="mt-1 font-heading font-black text-4xl sm:text-5xl tracking-tighter uppercase">{r.quiz_title}</h1>
        </div>
        <div className="flex gap-2">
          <Link to="/create" data-testid={TID.retakeBtn} className="px-4 py-2 bg-secondary neo-border rounded-md neo-btn text-sm inline-flex items-center gap-2">
            New quiz <Sparkle size={14} weight="fill" />
          </Link>
          <Link to="/history" className="px-4 py-2 bg-card neo-border rounded-md neo-btn text-sm">All history</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={`neo-card rounded-xl p-5 ${passing ? "bg-accent" : "bg-secondary"}`}>
          <span className="label-caps">Score</span>
          <div data-testid={TID.resultScore} className="mt-2 font-heading font-black text-4xl">{r.score}<span className="text-xl">/{r.total}</span></div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="neo-card rounded-xl bg-card p-5">
          <span className="label-caps text-muted-foreground">Accuracy</span>
          <div data-testid={TID.resultAccuracy} className="mt-2 font-heading font-black text-4xl">{r.accuracy}%</div>
          <div className="mt-1 text-xs text-muted-foreground">{passing ? "Great work!" : "Room to grow"}</div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="neo-card rounded-xl bg-card p-5">
          <span className="label-caps text-muted-foreground">Avg time</span>
          <div className="mt-2 font-heading font-black text-4xl">{r.avg_time}s</div>
          <div className="mt-1 text-xs text-muted-foreground"><Clock size={12} weight="bold" className="inline mr-1" />per question</div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="neo-card rounded-xl bg-primary text-primary-foreground p-5">
          <span className="label-caps opacity-80">XP earned</span>
          <div className="mt-2 font-heading font-black text-4xl">+{r.xp_earned}</div>
          <div className="mt-1 text-xs opacity-80"><Trophy size={12} weight="fill" className="inline mr-1" />added to profile</div>
        </motion.div>
      </div>

      {/* AI feedback */}
      <div data-testid={TID.resultFeedback} className="neo-card rounded-xl bg-card p-6">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 grid place-items-center bg-accent neo-border rounded-md"><Lightbulb size={18} weight="fill" /></span>
          <h2 className="font-heading font-extrabold text-2xl">AI Feedback</h2>
        </div>
        <p className="mt-3 text-base leading-relaxed">{r.feedback?.summary}</p>
        <div className="grid sm:grid-cols-3 gap-4 mt-5">
          <div>
            <span className="label-caps text-muted-foreground">Strong</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {(r.feedback?.strong_topics || []).map((t) => <span key={t} className="px-3 py-1 bg-accent neo-border rounded-full text-xs font-bold">{t}</span>)}
              {(!r.feedback?.strong_topics?.length) && <span className="text-xs text-muted-foreground">—</span>}
            </div>
          </div>
          <div>
            <span className="label-caps text-muted-foreground">Weak</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {(r.feedback?.weak_topics || []).map((t) => <span key={t} className="px-3 py-1 bg-primary text-primary-foreground neo-border rounded-full text-xs font-bold">{t}</span>)}
              {(!r.feedback?.weak_topics?.length) && <span className="text-xs text-muted-foreground">—</span>}
            </div>
          </div>
          <div>
            <span className="label-caps text-muted-foreground">Confidence</span>
            <div className="mt-2 font-heading font-black text-3xl">{r.feedback?.confidence_score ?? "-"}%</div>
          </div>
        </div>
        {r.feedback?.recommendations?.length > 0 && (
          <div className="mt-5">
            <span className="label-caps">Recommendations</span>
            <ul className="mt-2 space-y-2">
              {r.feedback.recommendations.map((rec, i) => (
                <li key={i} className="flex gap-2 text-sm">
                  <ArrowRight size={14} weight="bold" className="mt-1 shrink-0 text-primary" /> <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Per-question breakdown */}
      <div className="space-y-3">
        <h2 className="font-heading font-extrabold text-2xl">Answer breakdown</h2>
        {r.per_question.map((pq, i) => (
          <div key={pq.question_id} data-testid={`${TID.resultBreakdownItem}-${i}`} className={`neo-card rounded-xl p-5 ${pq.is_correct ? "bg-card" : "bg-card border-primary"}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <span className="label-caps text-muted-foreground">Q{i + 1} · {pq.concept || pq.type}</span>
                <h3 className="mt-1 font-heading font-bold text-lg">{pq.question}</h3>
              </div>
              <span className={`px-2 py-1 neo-border rounded text-xs font-bold flex items-center gap-1 ${pq.is_correct ? "bg-accent" : "bg-primary text-primary-foreground"}`}>
                {pq.is_correct ? <><CheckCircle size={14} weight="fill" /> Correct</> : <><XCircle size={14} weight="fill" /> Wrong</>}
              </span>
            </div>
            <div className="mt-3 grid sm:grid-cols-2 gap-3">
              <div>
                <span className="label-caps text-muted-foreground">Your answer</span>
                <div className={`mt-1 px-3 py-2 rounded-md neo-border text-sm font-medium ${pq.is_correct ? "bg-accent/40" : "bg-primary/10"}`}>
                  {pq.user_answer || <span className="text-muted-foreground italic">No answer</span>}
                </div>
              </div>
              <div>
                <span className="label-caps text-muted-foreground">Correct answer</span>
                <div className="mt-1 px-3 py-2 rounded-md neo-border bg-secondary text-sm font-medium">{pq.correct_answer}</div>
              </div>
            </div>
            {pq.explanation && (
              <div className="mt-3 flex gap-2 text-sm bg-muted p-3 rounded-md">
                <Lightbulb size={16} weight="fill" className="shrink-0 mt-0.5" />
                <p className="leading-relaxed">{pq.explanation}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
