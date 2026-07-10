import { useEffect, useState, useRef } from "react";
import { api, formatApiError } from "@/lib/api";
import { toast } from "sonner";
import { TID } from "@/lib/testIds";
import { PaperPlaneTilt, ChatCircleDots, User, Sparkle } from "@phosphor-icons/react";

export default function Chat() {
  const [materials, setMaterials] = useState([]);
  const [materialId, setMaterialId] = useState("");
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hi! Ask me anything about your study material — or just any topic you want to learn." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    (async () => {
      const { data } = await api.get("/materials");
      setMaterials(data);
    })();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async (e) => {
    e?.preventDefault();
    if (!input.trim() || busy) return;
    const userMsg = { role: "user", content: input.trim() };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setBusy(true);
    try {
      const { data } = await api.post("/chat", {
        material_id: materialId || null,
        message: userMsg.content,
        history: messages.slice(-6),
      });
      setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
    } catch (err) {
      toast.error(formatApiError(err));
      setMessages((m) => [...m, { role: "assistant", content: "Sorry, I hit an error. Try again?" }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-testid={TID.chatPage} className="max-w-4xl mx-auto flex flex-col gap-4 h-[calc(100vh-140px)]">
      <div className="flex justify-between items-end flex-wrap gap-3">
        <div>
          <span className="label-caps text-muted-foreground">Study companion</span>
          <h1 className="mt-1 font-heading font-black text-4xl sm:text-5xl tracking-tighter uppercase">Study Chat</h1>
        </div>
        <div>
          <label className="label-caps text-muted-foreground block mb-1">Ground in material</label>
          <select
            value={materialId}
            onChange={(e) => setMaterialId(e.target.value)}
            className="px-3 py-2 neo-border rounded-md bg-card text-sm font-bold focus:outline-none focus:border-primary min-w-[200px]"
          >
            <option value="">— None (general) —</option>
            {materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
      </div>

      <div className="flex-1 neo-card rounded-xl bg-card p-4 sm:p-5 overflow-y-auto">
        <div className="space-y-4">
          {messages.map((m, i) => (
            <div
              key={i}
              data-testid={m.role === "user" ? TID.chatMsgUser : TID.chatMsgAssistant}
              className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {m.role === "assistant" && (
                <span className="w-8 h-8 grid place-items-center bg-accent neo-border rounded-md shrink-0">
                  <Sparkle size={14} weight="fill" />
                </span>
              )}
              <div className={`max-w-[80%] px-4 py-2.5 rounded-lg text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === "user"
                  ? "bg-primary text-primary-foreground neo-border rounded-tr-none"
                  : "bg-background neo-border rounded-tl-none"
              }`}>
                {m.content}
              </div>
              {m.role === "user" && (
                <span className="w-8 h-8 grid place-items-center bg-secondary neo-border rounded-md shrink-0">
                  <User size={14} weight="bold" />
                </span>
              )}
            </div>
          ))}
          {busy && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <ChatCircleDots size={16} weight="fill" className="animate-pulse" /> Thinking…
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <form onSubmit={send} className="flex gap-2">
        <input
          data-testid={TID.chatInput}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Explain photosynthesis in simple words…"
          className="flex-1 px-4 py-3 neo-border rounded-md bg-card text-sm font-medium focus:outline-none focus:border-primary"
        />
        <button
          data-testid={TID.chatSendBtn}
          disabled={busy || !input.trim()}
          className="px-4 py-3 bg-primary text-primary-foreground rounded-md neo-btn inline-flex items-center gap-2 disabled:opacity-70"
        >
          <PaperPlaneTilt size={16} weight="fill" /> Send
        </button>
      </form>
    </div>
  );
}
