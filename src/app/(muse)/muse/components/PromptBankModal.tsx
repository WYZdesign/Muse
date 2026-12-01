/** Profile prompt bank: category-filtered prompt picker that saves text or choice answers, opened from MuseModals on the Profile screen. */
"use client";
// Prompt-bank picker for profile prompts.


import { useState } from "react";
import { EmojiIcon } from "@/app/(muse)/muse/components/EmojiIcon";

import { FiArrowLeft as GlArrowLeft, FiArrowRight as GlArrowRight, FiX as GlX } from "@/components/icons/muse-icons";
export type Prompt = {
  id: string;
  category: string;
  prompt_text: string;
  prompt_type: string;
  choices: string[];
  display_order: number;
};

export type Response = {
  id: string;
  prompt_id: string;
  response_text: string;
  response_choices: string[];
  prompt_id_data?: { id: string; prompt_text: string; category: string };
};

type Props = {
  prompts: Prompt[];
  responses: Response[];
  onSaveResponse: (promptId: string, text: string, choices: string[]) => Promise<void>;
  onClose: () => void;
};

export default function PromptBankModal({ prompts, responses, onSaveResponse, onClose }: Props) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [textInput, setTextInput] = useState("");
  const [selectedChoices, setSelectedChoices] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>("all");

  const responseMap = new Map(responses.map(r => [r.prompt_id, r]));
  const filtered = filterCategory === "all" ? prompts : prompts.filter(p => p.category === filterCategory);
  const categories = [...new Set(prompts.map(p => p.category))];
  const current = filtered[currentIdx];
  const existingResponse = current ? responseMap.get(current.id) : null;

  const handleSave = async () => {
    if (!current) return;
    setLoading(true);
    try {
      const text = current.prompt_type === "text" ? textInput : "";
      const choices = current.prompt_type !== "text" ? selectedChoices : [];
      await onSaveResponse(current.id, text, choices);
      setTextInput("");
      setSelectedChoices([]);
      if (currentIdx < filtered.length - 1) setCurrentIdx(i => i + 1);
    } finally { setLoading(false); }
  };

  const answered = filtered.filter(p => responseMap.has(p.id)).length;
  const pct = filtered.length > 0 ? Math.round((answered / filtered.length) * 100) : 0;

  const choiceStyle = (selected: boolean): React.CSSProperties => ({
    padding: "10px 14px", borderRadius: 10, cursor: "pointer",
    background: selected ? "rgba(255,215,0,0.12)" : "var(--surface)",
    border: `1px solid ${selected ? "var(--gold)" : "var(--border-subtle)"}`,
    color: selected ? "var(--gold)" : "var(--text)", fontSize: 13, transition: "all 0.2s",
  });

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.85)" }}>
      <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 20, padding: 28, maxWidth: 520, width: "90%", maxHeight: "85vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: "var(--gold)" }}><EmojiIcon e="✨" /> Profile Prompts</h2>
          <button onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 20, cursor: "pointer" }}><GlX aria-hidden="true" /></button>
        </div>

        {/* Progress bar */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>
            <span>{answered} of {filtered.length} answered</span>
            <span>{pct}% complete</span>
          </div>
          <div style={{ height: 4, borderRadius: 2, background: "var(--border-med)" }}>
            <div style={{ height: "100%", width: `${pct}%`, borderRadius: 2, background: "linear-gradient(90deg, var(--gold), var(--amber))", transition: "width 0.3s" }} />
          </div>
        </div>

        {/* Category filter */}
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 16 }}>
          <button onClick={() => { setFilterCategory("all"); setCurrentIdx(0); }} style={{ padding: "5px 12px", borderRadius: 6, background: filterCategory === "all" ? "rgba(255,215,0,0.15)" : "var(--surface)", border: "none", color: filterCategory === "all" ? "var(--gold)" : "var(--muted)", fontSize: 11, cursor: "pointer" }}>All</button>
          {categories.map(cat => (
            <button key={cat} onClick={() => { setFilterCategory(cat); setCurrentIdx(0); }} style={{ padding: "5px 12px", borderRadius: 6, background: filterCategory === cat ? "rgba(255,215,0,0.15)" : "var(--surface)", border: "none", color: filterCategory === cat ? "var(--gold)" : "var(--muted)", fontSize: 11, cursor: "pointer", textTransform: "capitalize" }}>{cat}</button>
          ))}
        </div>

        {current ? (
          <div>
            {/* Prompt */}
            <div style={{ padding: 16, background: "var(--surface)", borderRadius: 12, marginBottom: 16, borderLeft: "3px solid var(--gold)" }}>
              <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 6, textTransform: "capitalize" }}>{current.category}</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text)", lineHeight: 1.5 }}>{current.prompt_text}</div>
            </div>

            {/* Existing response */}
            {existingResponse && (
              <div style={{ padding: 10, background: "rgba(78,205,196,0.08)", borderRadius: 8, marginBottom: 12, fontSize: 12, color: "var(--mint)" }}>
                Your answer: {existingResponse.response_text || existingResponse.response_choices?.join(", ") || "—"}
              </div>
            )}

            {/* Response input */}
            {current.prompt_type === "text" ? (
              <textarea aria-label="Response" value={textInput} onChange={e => setTextInput(e.target.value)} placeholder="Type your answer..." rows={4} style={{ width: "100%", padding: "12px 14px", borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--text)", fontSize: 14, resize: "vertical", lineHeight: 1.5 }} />
            ) : current.prompt_type === "single_choice" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {current.choices.map(choice => (
                  <button type="button" key={choice} aria-pressed={selectedChoices.includes(choice)} onClick={() => setSelectedChoices([choice])} style={{ ...choiceStyle(selectedChoices.includes(choice)), textAlign: "left" }}>{choice}</button>
                ))}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {current.choices.map(choice => (
                  <button type="button" key={choice} aria-pressed={selectedChoices.includes(choice)} onClick={() => setSelectedChoices(prev => prev.includes(choice) ? prev.filter(c => c !== choice) : [...prev, choice])} style={{ ...choiceStyle(selectedChoices.includes(choice)), textAlign: "left" }}>{choice}</button>
                ))}
              </div>
            )}

            {/* Navigation */}
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <button onClick={() => setCurrentIdx(i => Math.max(0, i - 1))} disabled={currentIdx === 0} style={{ padding: "10px 16px", borderRadius: 10, background: "var(--surface-hover)", border: "none", color: "var(--text)", fontSize: 13, cursor: currentIdx === 0 ? "default" : "pointer", opacity: currentIdx === 0 ? 0.4 : 1 }}><GlArrowLeft aria-hidden="true" /> Prev</button>
              <div style={{ flex: 1 }} />
              <button onClick={handleSave} disabled={loading} style={{ padding: "10px 24px", borderRadius: 10, background: "linear-gradient(135deg, var(--gold), var(--amber))", border: "none", color: "var(--bg)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                {loading ? "Saving..." : currentIdx < filtered.length - 1 ? <>{"Save & Next "}<GlArrowRight aria-hidden="true" /></> : "Save"}
              </button>
            </div>

            {/* Dots */}
            <div style={{ display: "flex", gap: 4, justifyContent: "center", marginTop: 16, flexWrap: "wrap" }}>
              {filtered.map((_, i) => (
                <button key={i} type="button" aria-label={`Question ${i + 1}`} onClick={() => setCurrentIdx(i)} style={{ width: 24, height: 24, display: "flex", alignItems: "center", justifyContent: "center", background: "transparent", border: 0, padding: 0, cursor: "pointer" }}><span style={{ width: 8, height: 8, borderRadius: 4, background: i === currentIdx ? "var(--gold)" : responseMap.has(filtered[i].id) ? "var(--mint)" : "var(--border-med)", transition: "all 0.2s" }} /></button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: 40, color: "var(--muted)" }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}><EmojiIcon e="✨" /></div>
            <div>No prompts available yet</div>
          </div>
        )}
      </div>
    </div>
  );
}
