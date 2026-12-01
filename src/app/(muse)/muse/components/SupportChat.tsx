/** In-app support chat: bottom-sheet assistant with quick topics and a scrolling message log, opened from page.tsx. */
"use client";
// In-app support chat panel.


import { useState, useRef, useEffect } from "react";
import { fetchWithTimeout } from "../lib/api";
import { useFocusTrap } from "../hooks/useFocusTrap";

import { FiX as GlX } from "@/components/icons/muse-icons";
interface ChatMsg {
  role: "user" | "assistant";
  text: string;
  sources?: string[];
}

const PANEL = {
  position: "fixed",
  bottom: 0,
  left: 0,
  right: 0,
  height: "72vh",
  background: "rgba(15,10,28,0.98)",
  borderTop: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "24px 24px 0 0",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  zIndex: 9999,
  boxShadow: "0 -20px 60px rgba(0,0,0,0.6)",
} as const;

const QUICK_TOPICS = [
  "How does matching work?",
  "How do I verify my identity?",
  "How do bookings work?",
  "How do I stay safe?",
  "What is Musa Pro?",
];

const GREETING = "Hey, I'm Musa, your creative wingmate. Whether you're figuring out bookings, wondering how verification works, or just want tips on putting your best work forward, I've got you. What can I help you with?";

export default function SupportChat({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useFocusTrap(open, onClose);

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([{ role: "assistant", text: GREETING }]);
    }
  }, [open, messages.length]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading, open]);

  async function send(q?: string) {
    const question = (q || input).trim();
    if (!question || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text: question }]);
    setLoading(true);
    try {
      // Longer timeout than the default — this hits an LLM backend, which
      // can legitimately take longer than a normal API call. Was a bare
      // fetch() with no timeout at all; the finally block below already
      // clears loading on any rejection, so a timeout now resolves into
      // "Something went wrong" instead of a spinner stuck forever.
      const r = await fetchWithTimeout("/api/muse/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
        timeoutMs: 30000,
      });
      const d = await r.json();
      const text = d.answer || "I'm not sure about that one. Try rephrasing, or email info@wyzdesign.com and we'll sort you out.";
      setMessages((m) => [...m, { role: "assistant", text, sources: d.sources }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", text: "Something went wrong on my end. Try again in a moment, or email info@wyzdesign.com." }]);
    } finally {
      setLoading(false);
    }
  }

  function resetChat() {
    setMessages([{ role: "assistant", text: GREETING }]);
    setInput("");
  }

  if (!open) return null;

  return (
    <div ref={panelRef} style={PANEL} role="dialog" aria-modal="true" aria-label="Musa Assistant">
      <div style={{ padding: "16px 18px", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg, #ffd700, #ff8c00)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "#0a0612", fontSize: 16 }}>M</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color: "#f5f0ff" }}>Musa Assistant</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)" }}>Online · here to help</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button onClick={resetChat} aria-label="New conversation" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.6)", fontSize: 12, cursor: "pointer", padding: "4px 10px", borderRadius: 8 }} title="New conversation">New</button>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.6)", width: 44, height: 44, fontSize: 20, cursor: "pointer", padding: 0, display: "flex", alignItems: "center", justifyContent: "center" }} aria-label="Close support chat"><GlX aria-hidden="true" /></button>
        </div>
      </div>

      {/* AI disclosure + sensitive-data warning (safety copy, handover item). */}
      <div style={{ padding: "10px 16px 0", fontSize: 11.5, lineHeight: 1.5, color: "rgba(255,255,255,0.55)" }}>
        Automated assistant — not a human. Please don&apos;t share passwords, ID documents, or payment details. For urgent safety or account problems, use Report or the support email.
      </div>
      <div ref={scrollRef} role="log" aria-live="polite" aria-label="Support conversation" style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "85%" }}>
            <div style={{
              padding: "11px 14px",
              borderRadius: m.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
              background: m.role === "user" ? "linear-gradient(135deg, #ffd700, #ff8c00)" : "rgba(255,255,255,0.08)",
              color: m.role === "user" ? "#0a0612" : "#f5f0ff",
              fontSize: 13.5,
              lineHeight: 1.55,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}>
              {m.text}
            </div>
            {m.sources && m.sources.length > 0 && (
              <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.35)", marginTop: 4, paddingLeft: 4 }}>
                Sources: {m.sources.join(" · ")}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div style={{ alignSelf: "flex-start", color: "rgba(255,255,255,0.5)", fontSize: 13, padding: "8px 14px", background: "rgba(255,255,255,0.06)", borderRadius: "16px 16px 16px 4px" }}>
            Thinking...
          </div>
        )}
        {messages.length <= 1 && !loading && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
            {QUICK_TOPICS.map((t) => (
              <button key={t} onClick={() => send(t)} style={{ padding: "6px 12px", borderRadius: 99, background: "rgba(255,215,0,0.1)", border: "1px solid rgba(255,215,0,0.2)", color: "#FFD700", fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>{t}</button>
            ))}
          </div>
        )}
      </div>

      <div style={{ padding: 12, borderTop: "1px solid rgba(255,255,255,0.08)", display: "flex", gap: 8 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Ask me anything..."
          aria-label="Ask Musa Assistant a question"
          style={{ flex: 1, padding: "11px 14px", borderRadius: 14, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#f5f0ff", fontSize: 13.5, outline: "none" }}
        />
        <button onClick={() => send()} disabled={loading || !input.trim()} aria-label="Send message" style={{ padding: "11px 18px", borderRadius: 14, background: "linear-gradient(135deg, #ffd700, #ff8c00)", border: "none", color: "#0a0612", fontWeight: 700, fontSize: 13, cursor: "pointer", opacity: loading || !input.trim() ? 0.5 : 1 }}>
          Send
        </button>
      </div>
    </div>
  );
}
