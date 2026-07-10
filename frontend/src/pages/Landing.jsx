import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Brain, Sparkle, ChartLineUp, Notebook, Fire, Trophy, ArrowRight, Lightning, GraduationCap } from "@phosphor-icons/react";
import { TID } from "@/lib/testIds";

const features = [
  { icon: Sparkle, title: "Instant AI Quizzes", desc: "Upload notes or type a topic. QuizMind builds custom exams in seconds." },
  { icon: ChartLineUp, title: "Deep Feedback", desc: "See weak & strong topics, accuracy trend, and personalised study tips." },
  { icon: Notebook, title: "AI Study Notes", desc: "Turn any PDF into summaries, flashcards, and revision points instantly." },
  { icon: Fire, title: "Streaks & XP", desc: "Stay consistent with daily streaks, XP levels, and progress that sticks." },
];

export default function Landing() {
  return (
    <div data-testid={TID.landing} className="min-h-screen bg-background text-foreground grid-bg">
      <header className="border-b-2 border-foreground bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 grid place-items-center bg-primary neo-border neo-shadow-sm rounded-md">
              <Brain weight="fill" className="text-primary-foreground" size={20} />
            </span>
            <span className="font-heading font-black text-lg">QUIZMIND<span className="text-primary">.AI</span></span>
          </div>
          <div className="flex gap-2">
            <Link to="/login" data-testid={TID.ctaLogin} className="px-4 py-2 neo-border bg-card rounded-md neo-btn text-sm">Log in</Link>
            <Link to="/register" data-testid={TID.ctaGetStarted} className="px-4 py-2 bg-primary text-primary-foreground rounded-md neo-btn text-sm inline-flex items-center gap-2">
              Get Started <ArrowRight size={14} weight="bold" />
            </Link>
          </div>
        </div>
      </header>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 label-caps neo-border bg-secondary px-3 py-1 rounded-full">
              <Lightning size={12} weight="fill" /> AI-powered exam prep
            </span>
            <h1 className="mt-6 text-4xl sm:text-5xl lg:text-7xl font-black font-heading tracking-tighter uppercase leading-[0.95]">
              Learn smarter.<br />
              <span className="text-primary">Quiz</span> sharper.
            </h1>
            <p className="mt-6 max-w-xl text-base sm:text-lg text-muted-foreground leading-relaxed">
              Upload a PDF, paste your notes, or just type a topic — QuizMind generates personalised quizzes,
              grades every answer, and tells you exactly what to study next.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="px-6 py-3 bg-primary text-primary-foreground rounded-md neo-btn inline-flex items-center gap-2">
                Start free <ArrowRight size={16} weight="bold" />
              </Link>
              <Link to="/login" className="px-6 py-3 bg-card neo-border rounded-md neo-btn">
                I already have an account
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2"><GraduationCap size={16} weight="bold" /> Students & self-learners</span>
              <span className="inline-flex items-center gap-2"><Trophy size={16} weight="bold" /> Track XP & streaks</span>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }} className="lg:col-span-5">
            <div className="relative">
              <div className="neo-card rounded-xl p-6 bg-card">
                <div className="flex items-center justify-between">
                  <span className="label-caps">Question 3 / 10</span>
                  <span className="px-2 py-0.5 bg-secondary neo-border rounded text-xs font-bold">00:23</span>
                </div>
                <h3 className="mt-4 font-heading font-extrabold text-xl leading-snug">
                  Which process converts light energy into chemical energy in plants?
                </h3>
                <div className="mt-5 space-y-2">
                  {["Photosynthesis", "Respiration", "Transpiration", "Fermentation"].map((o, i) => (
                    <div key={i} className={`px-4 py-3 rounded-md neo-border text-sm font-semibold ${i === 0 ? "bg-primary text-primary-foreground" : "bg-card"}`}>
                      <span className="font-heading font-black mr-2">{String.fromCharCode(65 + i)}.</span> {o}
                    </div>
                  ))}
                </div>
                <div className="mt-5 h-2 bg-muted neo-border rounded-full overflow-hidden">
                  <div className="h-full bg-accent" style={{ width: "40%" }} />
                </div>
              </div>
              <div className="absolute -bottom-4 -right-4 neo-card rounded-lg px-4 py-3 bg-secondary hidden sm:block">
                <div className="label-caps">XP earned</div>
                <div className="font-heading font-black text-2xl">+ 120</div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
                className="neo-card p-5 rounded-xl bg-card"
              >
                <span className="w-10 h-10 grid place-items-center bg-accent neo-border rounded-md">
                  <Icon weight="bold" size={20} />
                </span>
                <h3 className="mt-3 font-heading font-extrabold text-lg">{f.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      <footer className="border-t-2 border-foreground py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-sm text-muted-foreground flex justify-between flex-wrap gap-3">
          <span>© {new Date().getFullYear()} QuizMind AI</span>
          <span>Built for learners who don&apos;t settle.</span>
        </div>
      </footer>
    </div>
  );
}
