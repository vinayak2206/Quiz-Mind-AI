import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { toast } from "sonner";
import { TID } from "@/lib/testIds";
import { UploadSimple, FileText, TextT, Sparkle, Trash, ArrowRight, BookOpen } from "@phosphor-icons/react";

const QTYPES = [
  { value: "mcq", label: "Multiple Choice" },
  { value: "true_false", label: "True / False" },
  { value: "fill_blank", label: "Fill in the Blank" },
  { value: "short_answer", label: "Short Answer" },
  { value: "mixed", label: "Mixed" },
];

export default function CreateQuiz() {
  const nav = useNavigate();
  const [tab, setTab] = useState("material"); // 'material' | 'topic'
  const [materials, setMaterials] = useState([]);
  const [materialId, setMaterialId] = useState("");
  const [topic, setTopic] = useState("");
  const [numQ, setNumQ] = useState(5);
  const [difficulty, setDifficulty] = useState("medium");
  const [qType, setQType] = useState("mcq");
  const [timePerQ, setTimePerQ] = useState(30);
  const [busy, setBusy] = useState(false);

  const [pasteName, setPasteName] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [uploading, setUploading] = useState(false);

  const loadMaterials = async () => {
    const { data } = await api.get("/materials");
    setMaterials(data);
    if (data[0] && !materialId) setMaterialId(data[0].id);
  };
  useEffect(() => { loadMaterials(); }, []);

  const onUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await api.post("/materials/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("File uploaded & parsed");
      await loadMaterials();
      setMaterialId(data.id);
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setUploading(false);
    }
  };

  const onAddPaste = async () => {
    if (!pasteName.trim() || pasteText.length < 20) {
      toast.error("Give it a name and at least 20 characters of text.");
      return;
    }
    setUploading(true);
    try {
      const { data } = await api.post("/materials/text", { name: pasteName, text: pasteText });
      toast.success("Notes saved");
      setPasteName(""); setPasteText("");
      await loadMaterials();
      setMaterialId(data.id);
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setUploading(false);
    }
  };

  const onDeleteMaterial = async (id) => {
    try {
      await api.delete(`/materials/${id}`);
      toast.success("Removed");
      await loadMaterials();
      if (materialId === id) setMaterialId("");
    } catch (e) { toast.error(formatApiError(e)); }
  };

  const generate = async () => {
    if (tab === "material" && !materialId) {
      toast.error("Pick or upload study material first."); return;
    }
    if (tab === "topic" && !topic.trim()) {
      toast.error("Enter a topic prompt."); return;
    }
    setBusy(true);
    try {
      const payload = {
        num_questions: Number(numQ),
        difficulty,
        question_type: qType,
        time_per_question: Number(timePerQ),
        ...(tab === "material" ? { material_id: materialId } : { topic: topic.trim() }),
      };
      const { data } = await api.post("/quizzes/generate", payload);
      toast.success(`Quiz ready — ${data.questions.length} questions`);
      nav(`/quiz/${data.id}`);
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-testid={TID.createQuiz} className="space-y-6">
      <div>
        <span className="label-caps text-muted-foreground">Design your quiz</span>
        <h1 className="mt-1 font-heading font-black text-4xl sm:text-5xl tracking-tighter uppercase">Create Quiz</h1>
        <p className="mt-2 text-muted-foreground">Two ways to start — upload study material, or just tell AI a topic.</p>
      </div>

      <div className="flex gap-2">
        <button
          data-testid={TID.tabMaterial}
          onClick={() => setTab("material")}
          className={`px-4 py-2 rounded-md neo-border text-sm font-bold ${tab === "material" ? "bg-primary text-primary-foreground neo-shadow-sm" : "bg-card"}`}
        >
          From material
        </button>
        <button
          data-testid={TID.tabTopic}
          onClick={() => setTab("topic")}
          className={`px-4 py-2 rounded-md neo-border text-sm font-bold ${tab === "topic" ? "bg-primary text-primary-foreground neo-shadow-sm" : "bg-card"}`}
        >
          From topic
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {tab === "material" ? (
            <>
              <div className="neo-card rounded-xl bg-card p-5">
                <div className="flex items-center gap-2">
                  <UploadSimple size={20} weight="bold" />
                  <h2 className="font-heading font-extrabold text-xl">Upload file</h2>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">PDF, DOCX, PPTX or TXT — up to 10MB.</p>
                <label className="mt-4 block cursor-pointer">
                  <input
                    data-testid={TID.uploadFile}
                    type="file"
                    accept=".pdf,.docx,.pptx,.txt,.md"
                    className="hidden"
                    onChange={(e) => onUpload(e.target.files?.[0])}
                    disabled={uploading}
                  />
                  <div className="px-4 py-8 border-dashed border-2 border-foreground/40 rounded-md text-center hover:bg-muted transition-colors">
                    {uploading ? "Uploading…" : "Click to choose a file"}
                  </div>
                </label>
              </div>

              <div className="neo-card rounded-xl bg-card p-5">
                <div className="flex items-center gap-2">
                  <TextT size={20} weight="bold" />
                  <h2 className="font-heading font-extrabold text-xl">Or paste notes</h2>
                </div>
                <input
                  data-testid={TID.materialName}
                  value={pasteName}
                  onChange={(e) => setPasteName(e.target.value)}
                  placeholder="Name (e.g. Biology Ch 1)"
                  className="mt-3 w-full px-3 py-2 neo-border rounded-md bg-background text-sm font-medium focus:outline-none focus:border-primary"
                />
                <textarea
                  data-testid={TID.pasteText}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Paste your notes here (minimum 20 chars)…"
                  rows={7}
                  className="mt-3 w-full px-3 py-2 neo-border rounded-md bg-background text-sm font-medium focus:outline-none focus:border-primary resize-y"
                />
                <button
                  data-testid={TID.addMaterialBtn}
                  onClick={onAddPaste}
                  disabled={uploading}
                  className="mt-3 px-4 py-2 bg-secondary neo-border rounded-md neo-btn text-sm disabled:opacity-70"
                >
                  Save notes
                </button>
              </div>

              <div className="neo-card rounded-xl bg-card p-5">
                <h2 className="font-heading font-extrabold text-xl">Your library</h2>
                {materials.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">No materials yet. Upload or paste to get started.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {materials.map((m) => (
                      <li key={m.id} className={`px-3 py-2 rounded-md border-2 flex items-center justify-between ${materialId === m.id ? "border-primary bg-primary/10" : "border-foreground/20 bg-background"}`}>
                        <button
                          data-testid={`${TID.materialSelect}-${m.id}`}
                          onClick={() => setMaterialId(m.id)}
                          className="flex-1 text-left"
                        >
                          <div className="flex items-center gap-2">
                            {m.kind === "file" ? <FileText size={16} weight="bold" /> : <TextT size={16} weight="bold" />}
                            <span className="font-heading font-bold text-sm">{m.name}</span>
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">{m.char_count.toLocaleString()} chars · {new Date(m.created_at).toLocaleDateString()}</div>
                        </button>
                        <button onClick={() => onDeleteMaterial(m.id)} className="p-1 text-muted-foreground hover:text-destructive" aria-label="Delete">
                          <Trash size={16} weight="bold" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <div className="neo-card rounded-xl bg-card p-5">
              <div className="flex items-center gap-2">
                <BookOpen size={20} weight="bold" />
                <h2 className="font-heading font-extrabold text-xl">Topic prompt</h2>
              </div>
              <textarea
                data-testid={TID.topicInput}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                rows={5}
                placeholder='e.g. "Java OOP concepts", "Photosynthesis for Class 8", "DBMS Normalization"'
                className="mt-3 w-full px-3 py-2 neo-border rounded-md bg-background text-sm font-medium focus:outline-none focus:border-primary resize-y"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {["Python Loops", "Indian Constitution", "Photosynthesis", "React Hooks"].map((t) => (
                  <button key={t} onClick={() => setTopic(t)} className="px-3 py-1 bg-secondary neo-border rounded-full text-xs font-bold">{t}</button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar: config */}
        <div className="neo-card rounded-xl bg-card p-5 h-fit sticky top-24">
          <span className="label-caps">Configuration</span>
          <h2 className="mt-1 font-heading font-extrabold text-2xl">Quiz settings</h2>

          <div className="mt-4 space-y-4">
            <Field label="Number of questions">
              <input
                data-testid={TID.numQuestions}
                type="number"
                min={1} max={25}
                value={numQ}
                onChange={(e) => setNumQ(e.target.value)}
                className="w-full px-3 py-2 neo-border rounded-md bg-background text-sm font-bold focus:outline-none focus:border-primary"
              />
            </Field>

            <Field label="Difficulty">
              <div className="grid grid-cols-3 gap-2" data-testid={TID.difficultySelect}>
                {["easy", "medium", "hard"].map((d) => (
                  <button
                    key={d}
                    onClick={() => setDifficulty(d)}
                    className={`py-2 rounded-md neo-border text-xs font-bold uppercase ${difficulty === d ? "bg-primary text-primary-foreground" : "bg-background"}`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Question type">
              <select
                data-testid={TID.questionType}
                value={qType}
                onChange={(e) => setQType(e.target.value)}
                className="w-full px-3 py-2 neo-border rounded-md bg-background text-sm font-bold focus:outline-none focus:border-primary"
              >
                {QTYPES.map((q) => <option key={q.value} value={q.value}>{q.label}</option>)}
              </select>
            </Field>

            <Field label="Time per question (sec)">
              <input
                data-testid={TID.timePerQuestion}
                type="number"
                min={10} max={300}
                value={timePerQ}
                onChange={(e) => setTimePerQ(e.target.value)}
                className="w-full px-3 py-2 neo-border rounded-md bg-background text-sm font-bold focus:outline-none focus:border-primary"
              />
            </Field>
          </div>

          <button
            data-testid={TID.generateQuizBtn}
            onClick={generate}
            disabled={busy}
            className="mt-6 w-full py-3 bg-primary text-primary-foreground rounded-md neo-btn inline-flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {busy ? "Generating…" : "Generate quiz"}
            {!busy && <Sparkle size={16} weight="fill" />}
          </button>
          {busy && <p className="mt-2 text-xs text-muted-foreground text-center">AI is crafting your questions… (10–20s)</p>}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="label-caps text-muted-foreground mb-1 block">{label}</span>
      {children}
    </label>
  );
}
