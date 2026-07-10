import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { toast } from "sonner";
import { TID } from "@/lib/testIds";
import { Sparkle, Notebook, ArrowRight } from "@phosphor-icons/react";

const STYLES = [
  { value: "summary", label: "Chapter Summary" },
  { value: "key_points", label: "Key Points" },
  { value: "flashcards", label: "Flashcards" },
  { value: "definitions", label: "Definitions" },
];

export default function Notes() {
  const [materials, setMaterials] = useState([]);
  const [materialId, setMaterialId] = useState("");
  const [style, setStyle] = useState("summary");
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState(null);
  const [past, setPast] = useState([]);

  const load = async () => {
    const [{ data: mats }, { data: notes }] = await Promise.all([
      api.get("/materials"), api.get("/notes"),
    ]);
    setMaterials(mats);
    if (mats[0] && !materialId) setMaterialId(mats[0].id);
    setPast(notes);
  };
  useEffect(() => { load(); }, []);

  const generate = async () => {
    if (!materialId) { toast.error("Select material first."); return; }
    setBusy(true); setOutput(null);
    try {
      const { data } = await api.post("/notes/generate", { material_id: materialId, style });
      setOutput(data);
      toast.success("Notes ready!");
      await load();
    } catch (e) { toast.error(formatApiError(e)); }
    finally { setBusy(false); }
  };

  const hasMaterials = materials.length > 0;

  return (
    <div data-testid={TID.notesPage} className="space-y-6">
      <div>
        <span className="label-caps text-muted-foreground">Turn material into memory</span>
        <h1 className="mt-1 font-heading font-black text-4xl sm:text-5xl tracking-tighter uppercase">AI Notes</h1>
        <p className="mt-2 text-muted-foreground">Generate summaries, flashcards, and revision points from any uploaded material.</p>
      </div>

      {!hasMaterials ? (
        <div className="neo-card rounded-xl bg-card p-8 text-center">
          <Notebook size={36} weight="bold" className="mx-auto" />
          <p className="mt-2 font-heading font-bold text-lg">No study material yet</p>
          <p className="text-sm text-muted-foreground">Upload or paste notes first.</p>
          <Link to="/create" className="mt-4 inline-flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-md neo-btn text-sm">
            Add material <ArrowRight size={14} weight="bold" />
          </Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="neo-card rounded-xl bg-card p-5 h-fit">
            <label className="block">
              <span className="label-caps text-muted-foreground mb-1 block">Material</span>
              <select
                data-testid={TID.notesMaterial}
                value={materialId}
                onChange={(e) => setMaterialId(e.target.value)}
                className="w-full px-3 py-2 neo-border rounded-md bg-background text-sm font-bold focus:outline-none focus:border-primary"
              >
                {materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
            <label className="block mt-4">
              <span className="label-caps text-muted-foreground mb-1 block">Style</span>
              <select
                data-testid={TID.notesStyle}
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full px-3 py-2 neo-border rounded-md bg-background text-sm font-bold focus:outline-none focus:border-primary"
              >
                {STYLES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
            <button
              data-testid={TID.notesGenerateBtn}
              onClick={generate}
              disabled={busy}
              className="mt-5 w-full py-3 bg-primary text-primary-foreground rounded-md neo-btn inline-flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {busy ? "Generating…" : "Generate notes"} {!busy && <Sparkle size={16} weight="fill" />}
            </button>

            {past.length > 0 && (
              <div className="mt-6">
                <span className="label-caps text-muted-foreground">Recent</span>
                <ul className="mt-2 space-y-2">
                  {past.slice(0, 6).map((n) => (
                    <li key={n.id}>
                      <button onClick={() => setOutput(n)} className="text-left w-full px-3 py-2 rounded-md border border-foreground/20 hover:bg-muted text-sm">
                        <div className="font-heading font-bold">{n.material_name}</div>
                        <div className="text-xs text-muted-foreground">{STYLES.find(s => s.value === n.style)?.label} · {new Date(n.created_at).toLocaleDateString()}</div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="lg:col-span-2 neo-card rounded-xl bg-card p-6 min-h-[400px]">
            {output ? (
              <>
                <span className="label-caps text-muted-foreground">{output.material_name} — {STYLES.find(s => s.value === output.style)?.label}</span>
                <div data-testid={TID.notesOutput} className="mt-3 prose prose-sm max-w-none whitespace-pre-wrap font-body text-[15px] leading-relaxed">
                  {output.content}
                </div>
              </>
            ) : busy ? (
              <div className="h-full grid place-items-center text-center">
                <div>
                  <Sparkle size={32} weight="fill" className="mx-auto text-primary animate-pulse" />
                  <p className="mt-3 font-heading font-bold">AI is writing your notes…</p>
                </div>
              </div>
            ) : (
              <div className="h-full grid place-items-center text-center text-muted-foreground">
                <div>
                  <Notebook size={32} weight="bold" className="mx-auto" />
                  <p className="mt-2 text-sm">Pick a material and style, then hit generate.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
