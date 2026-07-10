import { useEffect, useMemo, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { toast } from "sonner";
import { TID } from "@/lib/testIds";
import { motion, AnimatePresence } from "framer-motion";
import { Clock, CaretLeft, CaretRight, CheckCircle } from "@phosphor-icons/react";

export default function TakeQuiz() {
  const { id } = useParams();
  const nav = useNavigate();
  const [quiz, setQuiz] = useState(null);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [totalTime, setTotalTime] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const questionStart = useRef(Date.now());
  const startTs = useRef(Date.now());

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/quizzes/${id}`);
        setQuiz(data);
        setTimeLeft(data.time_per_question);
      } catch (e) {
        toast.error(formatApiError(e));
        nav("/create");
      }
    })();
  }, [id]);

  // Timer effect
  useEffect(() => {
    if (!quiz) return;
    setTimeLeft(quiz.time_per_question);
    questionStart.current = Date.now();
    const t = setInterval(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [idx, quiz]);

  useEffect(() => {
    if (timeLeft < 0 && quiz) {
      // auto-advance
      if (idx < quiz.questions.length - 1) {
        recordTimeForCurrent();
        setIdx((i) => i + 1);
      } else {
        submit();
      }
    }
  }, [timeLeft]);

  const q = quiz?.questions[idx];

  const setAnswer = (val) => {
    setAnswers((a) => ({ ...a, [q.id]: { ...(a[q.id] || {}), answer: val } }));
  };

  const recordTimeForCurrent = () => {
    const spent = (Date.now() - questionStart.current) / 1000;
    setAnswers((a) => ({ ...a, [q.id]: { ...(a[q.id] || { answer: "" }), time_taken: (a[q.id]?.time_taken || 0) + spent } }));
    questionStart.current = Date.now();
  };

  const next = () => {
    recordTimeForCurrent();
    setIdx((i) => Math.min(quiz.questions.length - 1, i + 1));
  };
  const prev = () => {
    recordTimeForCurrent();
    setIdx((i) => Math.max(0, i - 1));
  };
  const jumpTo = (i) => {
    recordTimeForCurrent();
    setIdx(i);
  };

  const submit = async () => {
    if (submitting || !quiz) return;
    setSubmitting(true);
    recordTimeForCurrent();
    const total = (Date.now() - startTs.current) / 1000;
    setTotalTime(total);
    try {
      const payload = {
        quiz_id: quiz.id,
        total_time: total,
        answers: quiz.questions.map((qq) => ({
          question_id: qq.id,
          answer: answers[qq.id]?.answer || "",
          time_taken: answers[qq.id]?.time_taken || 0,
        })),
      };
      const { data } = await api.post("/quizzes/submit", payload);
      toast.success(`Score: ${data.score}/${data.total}`);
      nav(`/result/${data.id}`);
    } catch (e) {
      toast.error(formatApiError(e));
      setSubmitting(false);
    }
  };

  const progressPct = useMemo(() => {
    if (!quiz) return 0;
    return ((idx + 1) / quiz.questions.length) * 100;
  }, [idx, quiz]);

  if (!quiz) return <div className="label-caps text-muted-foreground">Loading quiz…</div>;

  const total = quiz.questions.length;

  return (
    <div data-testid={TID.quizPage} className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <span className="label-caps text-muted-foreground">{quiz.topic}</span>
          <h1 data-testid={TID.quizTitle} className="mt-1 font-heading font-black text-3xl sm:text-4xl tracking-tight">{quiz.title}</h1>
        </div>
        <div data-testid={TID.timer} className={`px-4 py-2 neo-border rounded-md font-heading font-black text-xl ${timeLeft <= 5 ? "bg-primary text-primary-foreground animate-pulse" : "bg-secondary"}`}>
          <Clock size={16} weight="bold" className="inline mr-1" /> {Math.max(0, timeLeft)}s
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex-1 h-3 bg-card neo-border rounded-full overflow-hidden">
          <div className="h-full bg-accent transition-all" style={{ width: `${progressPct}%` }} />
        </div>
        <span className="label-caps whitespace-nowrap">{idx + 1} / {total}</span>
      </div>

      {/* Question palette */}
      <div className="flex flex-wrap gap-2">
        {quiz.questions.map((qq, i) => {
          const hasAns = !!answers[qq.id]?.answer;
          const active = i === idx;
          return (
            <button
              key={qq.id}
              data-testid={`${TID.paletteBtn}-${i}`}
              onClick={() => jumpTo(i)}
              className={`w-8 h-8 text-xs font-bold neo-border rounded-md ${active ? "bg-primary text-primary-foreground" : hasAns ? "bg-accent" : "bg-card"}`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={idx}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.25 }}
          className="neo-card rounded-xl bg-card p-6 sm:p-8"
        >
          <span className="label-caps text-muted-foreground">Question {idx + 1}</span>
          <h2 data-testid={TID.questionText} className="mt-2 font-heading font-extrabold text-2xl sm:text-3xl leading-snug">
            {q.question}
          </h2>

          <div className="mt-6">
            {(q.type === "mcq" || q.type === "true_false") && (
              <div className="grid gap-3">
                {(q.type === "true_false" && (!q.options || q.options.length === 0) ? ["True", "False"] : q.options).map((opt, i) => {
                  const chosen = answers[q.id]?.answer === opt;
                  return (
                    <button
                      key={i}
                      data-testid={`${TID.optionBtn}-${i}`}
                      onClick={() => setAnswer(opt)}
                      className={`px-4 py-3 text-left rounded-md neo-border font-semibold flex items-center gap-3 transition-transform ${
                        chosen ? "bg-primary text-primary-foreground" : "bg-background hover:-translate-y-0.5"
                      }`}
                    >
                      <span className={`w-8 h-8 grid place-items-center rounded-md neo-border ${chosen ? "bg-primary-foreground text-primary" : "bg-secondary"}`}>
                        <span className="font-heading font-black">{String.fromCharCode(65 + i)}</span>
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {(q.type === "fill_blank" || q.type === "short_answer") && (
              <textarea
                data-testid={TID.answerInput}
                value={answers[q.id]?.answer || ""}
                onChange={(e) => setAnswer(e.target.value)}
                rows={q.type === "fill_blank" ? 2 : 4}
                placeholder={q.type === "fill_blank" ? "Type your answer…" : "Write your answer in 1-2 sentences…"}
                className="w-full px-3 py-2 neo-border rounded-md bg-background text-base font-medium focus:outline-none focus:border-primary resize-y"
              />
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          data-testid={TID.prevBtn}
          onClick={prev}
          disabled={idx === 0}
          className="px-4 py-2 bg-card neo-border rounded-md neo-btn text-sm inline-flex items-center gap-2 disabled:opacity-50"
        >
          <CaretLeft size={16} weight="bold" /> Previous
        </button>
        {idx < total - 1 ? (
          <button
            data-testid={TID.nextBtn}
            onClick={next}
            className="px-5 py-2.5 bg-primary text-primary-foreground rounded-md neo-btn text-sm inline-flex items-center gap-2"
          >
            Next <CaretRight size={16} weight="bold" />
          </button>
        ) : (
          <button
            data-testid={TID.submitQuizBtn}
            onClick={submit}
            disabled={submitting}
            className="px-5 py-2.5 bg-accent neo-border neo-shadow-sm rounded-md text-sm inline-flex items-center gap-2 font-bold disabled:opacity-70"
          >
            {submitting ? "Submitting…" : "Submit quiz"} <CheckCircle size={16} weight="fill" />
          </button>
        )}
      </div>
    </div>
  );
}
