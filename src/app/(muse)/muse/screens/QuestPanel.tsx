/** Quest panel: tiered daily, weekly, and monthly quest board with streak widget and reward claiming. */
"use client";
import { useState, useEffect, useCallback } from "react";
import { FiX, FiCheck, FiStar } from "@/components/icons/muse-icons";
import StreakWidget from "../components/StreakWidget";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { rotateQuests } from "@/lib/questEngine";
import type { Quest } from "../page-models";
import { EmojiIcon, Glyph } from "@/app/(muse)/muse/components/EmojiIcon";

import { FiChevronDown as GlChevronDown, FiChevronRight as GlChevronRight, FiChevronUp as GlChevronUp } from "@/components/icons/muse-icons";
// A quest board row. Mirrors the get-quests payload (page-models Quest) plus the
// reward/description fields the card renders. `reward_amount` is part of the
// real `select("*")` payload (the claim path reads it); the demo board omits it,
// so that literal is asserted below. `quest_tier` stays optional and the demo
// board's own `tier` is declared, so the demo literal still assigns without a
// runtime change.
type QuestRow = Omit<Quest, "quest_tier"> & {
  quest_tier?: string;
  tier?: string;
  reward_amount: number;
  reward_label?: string;
  description?: string;
};

interface QuestPanelProps {
  show: boolean;
  onClose: () => void;
  apiFetch: (url: string, opts?: RequestInit) => Promise<Response>;
  showToast: (msg: string | { msg: string; onTap?: () => void }) => void;
  onRewardGranted?: (rewardType: string, amount: number) => void;
  onClaimablesChange?: (count: number) => void;
  onQuestsChange?: () => void;
  loginStreak?: number;
  weeklyLogins?: boolean[];
}

const TIER_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  starter:   { label: "Starter",   color: "#98FB98", bg: "rgba(152,251,152,0.12)",  border: "rgba(152,251,152,0.3)" },
  daily:     { label: "Daily",     color: "#87CEEB", bg: "rgba(135,206,235,0.12)",  border: "rgba(135,206,235,0.3)" },
  weekly:    { label: "Weekly",    color: "#FFD700", bg: "rgba(255,215,0,0.12)",    border: "rgba(255,215,0,0.3)" },
  monthly:   { label: "Monthly",   color: "#D4A5FF", bg: "rgba(212,165,255,0.12)",  border: "rgba(212,165,255,0.3)" },
  season:    { label: "Season",    color: "#FF69B4", bg: "rgba(255,105,180,0.12)",  border: "rgba(255,105,180,0.3)" },
  legendary: { label: "Legendary", color: "#FF8A80", bg: "rgba(255,138,128,0.12)",  border: "rgba(255,138,128,0.3)" },
};

const FILTER_OPTIONS = [
  { key: "all", label: "All" },
  { key: "daily", label: "Daily" },
  { key: "monthly", label: "Monthly" },
  { key: "weekly", label: "Weekly" },
];
const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

// Fully-populated demo quest board. Owner requirement: demo mode must look
// published, so the panel shows a realistic mix (claimed / claimable / in
// progress) instead of an empty "No quests in this category" state. Shapes
// mirror the `get-quests` payload: id, icon, title, tier, completed, claimed,
// progress, target, description.
const DEMO_QUESTS = [
  { id: "d1", icon: "🔥", title: "Log in today", tier: "daily", completed: true, claimed: true, progress: 1, target: 1, description: "Open Musa by WYZ to keep your streak alive." },
  { id: "d2", icon: "⚡", title: "Like 3 creatives", tier: "daily", completed: true, claimed: false, progress: 3, target: 3, description: "Support three profiles on Discover." },
  { id: "d3", icon: "💬", title: "Reply to a comment", tier: "daily", completed: false, claimed: false, progress: 1, target: 2, description: "Keep the conversation going on your posts." },
  { id: "w1", icon: "📸", title: "Post to your feed", tier: "weekly", completed: true, claimed: false, progress: 1, target: 1, description: "Share a new piece of work with the community." },
  { id: "w2", icon: "✉️", title: "Send 5 messages", tier: "weekly", completed: false, claimed: false, progress: 2, target: 5, description: "Reach out to matches and collaborators." },
  { id: "w3", icon: "✨", title: "Update your profile", tier: "weekly", completed: true, claimed: true, progress: 1, target: 1, description: "Keep your bio, styles and portfolio fresh." },
  { id: "m1", icon: "🤝", title: "Complete 10 collaborations", tier: "monthly", completed: false, claimed: false, progress: 4, target: 10, description: "Work with other creatives on real projects." },
  { id: "m2", icon: "🌟", title: "Get 25 new likes", tier: "monthly", completed: true, claimed: false, progress: 25, target: 25, description: "Grow your reach across the community." },
  { id: "s1", icon: "🎬", title: "Behind-the-scenes streak: 6 of 14 days", tier: "season", completed: false, claimed: false, progress: 6, target: 14, description: "Post a BTS moment on 14 different days this season." },
  { id: "l1", icon: "👑", title: "Refer 3 friends", tier: "legendary", completed: false, claimed: false, progress: 1, target: 3, description: "Invite friends and unlock a free month of Pro." },
  { id: "st1", icon: "🚀", title: "Finish onboarding", tier: "starter", completed: true, claimed: true, progress: 1, target: 1, description: "Set up your profile and first portfolio pieces." },
] as QuestRow[];
const DEMO_XP = { total_xp: 1480, level: 5 };

// Concise one-line objective shown when a quest is expanded. Prefers the
// backend description; when that's empty, derives a short sentence from the
// quest title/type so the card never reads "No description available."
function deriveQuestDescription(q: QuestRow): string {
  const desc = typeof q?.description === "string" ? q.description.trim() : "";
  if (desc) return desc;
  const t = String(q?.title || "").toLowerCase();
  if (t.includes("login") || t.includes("log in") || t.includes("check in")) return "Log in to Musa today";
  if (t.includes("like")) return "Like a post to show support";
  if (t.includes("comment") || t.includes("reply")) return "Leave a comment on a post";
  if (t.includes("post") || t.includes("share") || t.includes("upload")) return "Share something with the community";
  if (t.includes("follow") || t.includes("connect") || t.includes("friend")) return "Connect with other creatives";
  if (t.includes("swipe") || t.includes("browse") || t.includes("discover")) return "Swipe through profiles on Discover";
  if (t.includes("profile")) return "Update your Musa profile";
  if (t.includes("message") || t.includes("chat") || t.includes("dm")) return "Send a message to a match";
  if (t.includes("book") || t.includes("session")) return "Book a session with a pro";
  if (t.includes("streak")) return "Keep your daily login streak going";
  if (t.includes("bts") || t.includes("moment")) return "Post a behind-the-scenes moment";
  return `Complete "${q?.title || "this quest"}" to earn your reward`;
}

export default function QuestPanel({ show, onClose, apiFetch, showToast, onRewardGranted, onClaimablesChange, onQuestsChange, loginStreak = 0, weeklyLogins = [false,false,false,false,false,false,false] }: QuestPanelProps) {
  const [allQuests, setAllQuests] = useState<QuestRow[]>([]);
  const [xp, setXp] = useState({ total_xp: 0, level: 1 });
  const [filter, setFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [streakOpen, setStreakOpen] = useState(true);

  const quests = rotateQuests(allQuests as (QuestRow & { quest_tier: string })[]);

  const fetchQuests = useCallback(async () => {
    if (DEMO_MODE) {
      // Populated demo board (see DEMO_QUESTS) rather than an empty panel.
      setAllQuests(DEMO_QUESTS);
      setXp(DEMO_XP);
      onClaimablesChange?.(DEMO_QUESTS.filter((q) => q.completed && !q.claimed).length);
      onQuestsChange?.();
      return;
    }
    try {
      const res = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "get-quests" }) });
      const data = await res.json();
      setAllQuests(data.quests || []);
      setXp(data.xp || { total_xp: 0, level: 1 });
      onClaimablesChange?.((data.quests || []).filter((q: QuestRow) => q.completed && !q.claimed).length);
      onQuestsChange?.();
    } catch (e) { console.warn("[Quests] fetch failed:", e); }
  }, [apiFetch, onClaimablesChange, onQuestsChange]);

  useEffect(() => { if (show) fetchQuests(); }, [show, fetchQuests]);

  const claimReward = async (questId: string) => {
    if (DEMO_MODE) { showToast("Quest rewards are unavailable in this demo."); return; }
    setClaimingId(questId);
    try {
      const res = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "claim-quest", quest_id: questId }) });
      const data = await res.json();
      if (data.success && data.reward) {
        if (data.grantedUntil) {
          showToast(`${data.reward.reward_label} — Pro until ${new Date(data.grantedUntil).toLocaleDateString()}`);
        } else {
          onRewardGranted?.(data.reward.reward_type || "like", data.reward.reward_amount || 1);
          showToast(`✓ Claimed: ${data.reward.reward_label || "Reward"}`);
        }
        fetchQuests();
      } else {
        showToast(data.error || "Could not claim reward");
      }
    } catch { showToast("Could not claim reward"); }
    setClaimingId(null);
  };

  const visible = quests.filter(q => filter === "all" || q.quest_tier === filter);
  const claimableCount = quests.filter(q => q.completed && !q.claimed).length;

  const xpIntoLevel = xp.total_xp - 50 * Math.pow(xp.level - 1, 2);
  const xpForLevel = 50 * (Math.pow(xp.level, 2) - Math.pow(xp.level - 1, 2));
  const xpPct = Math.max(0, Math.min(100, (xpIntoLevel / Math.max(xpForLevel, 1)) * 100));

  const panelRef = useFocusTrap(show, onClose);

  if (!show) return null;

  return (
      <div className="quest-overlay" role="dialog" aria-modal="true" aria-label="Quests" onClick={onClose}>
        <div ref={panelRef} className="quest-panel" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="quest-header">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, #FFD700, #FF8A80)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <FiStar size={18} color="var(--text)" />
            </div>
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, color: "var(--text)" }}>Quests</div>
              <div style={{ fontSize: 12, color: "var(--text2)" }}>Complete challenges, earn rewards</div>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close quests" style={{ background: "none", border: "none", color: "var(--text2)", cursor: "pointer", padding: 8 }}><FiX size={20} /></button>
        </div>

        {/* XP + Streak Row */}
        <div className="quest-hero-stats">
          <div className="quest-hero-xp">
            <div className="quest-hero-level">
              <span className="quest-hero-level-num">{xp.level}</span>
              <span className="quest-hero-level-label">Level</span>
            </div>
            <div className="quest-hero-xp-right">
              <div className="quest-xp-track" style={{ height: 8, borderRadius: 4 }}>
                <div className="quest-xp-fill" style={{ width: `${xpPct}%`, borderRadius: 4 }} />
              </div>
              <div className="quest-xp-meta">
                <span>{xp.total_xp} XP</span>
                <span>{Math.max(0, xpForLevel - xpIntoLevel)} XP to next</span>
              </div>
            </div>
          </div>
          {streakOpen ? (
            <button
              type="button"
              aria-expanded={streakOpen}
              onClick={() => setStreakOpen(false)}
              style={{ flexShrink: 0, textAlign: "center" }}
            >
              <StreakWidget weeklyLogins={weeklyLogins} loginStreak={loginStreak} />
              <div style={{ textAlign: "center", fontSize: 11, color: "var(--muted)", marginTop: 4 }}><GlChevronUp aria-hidden="true" /> Collapse</div>
            </button>
          ) : (
            <button
              type="button"
              aria-expanded={streakOpen}
              onClick={() => setStreakOpen(true)}
              style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 12, background: "var(--card-bg)", border: "1px solid var(--border-subtle)" }}
            >
              <span style={{ fontSize: 22 }}><EmojiIcon e="🔥" /></span>
              <span style={{ fontSize: 16, fontWeight: 700, color: "var(--gold)" }}>{loginStreak}</span>
              <span style={{ fontSize: 12, color: "var(--text2)" }}>day streak</span>
              <span style={{ marginLeft: "auto", color: "var(--muted)", fontSize: 13 }}><GlChevronDown aria-hidden="true" /></span>
            </button>
          )}
        </div>

        {/* Filter Tabs — color-fill when selected */}
        <div style={{ display: "flex", gap: 8, padding: "16px 20px 0", flexShrink: 0 }}>
          {FILTER_OPTIONS.map(f => {
            const isActive = filter === f.key;
            return (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                style={{
                  flex: 1,
                  padding: "10px 0",
                  borderRadius: 10,
                  border: "none",
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 700,
                  transition: "all .2s",
                  background: isActive ? "linear-gradient(135deg, #FFD700, #FFA500)" : "var(--card-bg)",
                  color: isActive ? "var(--text)" : "var(--text2)",
                  boxShadow: isActive ? "0 2px 12px rgba(255,215,0,0.25)" : "none",
                }}
              >
                {f.label}
                {f.key === "all" && claimableCount > 0 && (
                  <span style={{
                    marginLeft: 6,
                    fontSize: 10,
                    padding: "1px 6px",
                    borderRadius: 99,
                    background: isActive ? "rgba(0,0,0,0.15)" : "var(--border-subtle)",
                  color: isActive ? "var(--text)" : "var(--text2)",
                    fontWeight: 800,
                  }}>{claimableCount}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Claimable banner */}
        {claimableCount > 0 && (
          <div style={{
            margin: "14px 20px 0",
            padding: "10px 16px",
            borderRadius: 12,
            background: "linear-gradient(135deg, rgba(255,215,0,0.12), rgba(255,138,128,0.08))",
            border: "1px solid rgba(255,215,0,0.2)",
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 13,
            fontWeight: 700,
            color: "#FFD700",
            flexShrink: 0,
          }}>
            <span style={{ fontSize: 16, display: "none" }}><EmojiIcon e="🎁" /></span>
            {claimableCount} quest{claimableCount !== 1 ? "s" : ""} ready to claim!
          </div>
        )}

        {/* Quest List.
            display:block (not flex+flexDirection:column+gap) is deliberate: each
            quest row below grows on click (tap-to-expand shows a description
            div). When this list was a column flexbox, the rows are flex items
            whose height is resolved via flex-basis:auto content-sizing — and
            Chromium has a layout-caching quirk where a flex item's very FIRST
            content-driven height change (min-height:72 -> ~141px once the
            description mounts) doesn't reliably invalidate, so the row's
            chevron flips (React state is correct) but the row visually stays
            clamped at its 72px min-height with the description clipped by
            overflow:hidden — confirmed live via DOM inspection (scrollHeight
            141 vs actual rendered height stuck at 72). A second toggle (or
            forcing a fresh block layout) always resolved correctly, which is
            what pinned this down to flex-item sizing rather than the click
            handler or the conditional render, both of which were already
            correct. Plain block layout has no such caching path — auto height
            for an overflow:hidden block always includes in-flow children
            directly — so switching here sidesteps the bug outright. Spacing
            between rows moves from `gap` (flex/grid only) to marginBottom on
            each row below. */}
        <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: "14px 16px 52px", display: "block", WebkitOverflowScrolling: "touch" }}>
          {visible.length === 0 && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 48, textAlign: "center", gap: 12 }}>
              <div style={{ fontSize: 36 }}><EmojiIcon e="📋" /></div>
              <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text)" }}>No quests in this category</div>
              <div style={{ fontSize: 13, color: "var(--text2)", maxWidth: 280 }}>Switch to a different filter or check back later.</div>
            </div>
          )}
          {visible.map((q) => {
            const tier = TIER_CONFIG[q.quest_tier] || TIER_CONFIG.weekly;
            const pct = q.target > 0 ? Math.min(100, (q.progress / q.target) * 100) : 0;
            const isClaimable = q.completed && !q.claimed;
            const isExpanded = expandedId === q.id;

            return (
              <div
                key={q.id}
                onClick={() => setExpandedId(isExpanded ? null : q.id)}
                style={{
                  position: "relative",
                  width: "100%",
                  maxWidth: "100%",
                  minWidth: 0,
                  minHeight: 72,
                  marginBottom: 10, // replaces the list container's old `gap: 10`
                  boxSizing: "border-box",
                  borderRadius: 14,
                  overflow: "hidden",
                  cursor: "pointer",
                  background: isClaimable
                    ? "linear-gradient(135deg, rgba(255,215,0,0.06), rgba(255,138,128,0.04))"
                    : "rgba(255,255,255,0.03)",
                  border: `1px solid ${isClaimable ? "rgba(255,215,0,0.2)" : "rgba(255,255,255,0.06)"}`,
                  boxShadow: isClaimable ? "0 2px 8px rgba(255,215,0,0.08)" : "none",
                  transition: "all .2s",
                  opacity: q.completed && !isClaimable ? 0.6 : 1,
                }}
              >
                {/* Color-fill left strip */}
                <div style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: 5,
                  background: tier.color,
                  borderRadius: "14px 0 0 14px",
                }} />

                {/* Main row: emoji  Name  +reward  |  progress */}
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "18px 16px 16px 22px",
                  gap: 12,
                  minHeight: 72,
                  flexWrap: "wrap",
                }}>
                  {/* Emoji — no bubble, just raw character */}
                  <span style={{ fontSize: 20, lineHeight: 1, flexShrink: 0 }}><Glyph v={q.icon} /></span>

                  {/* Name + reward */}
                  <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: "var(--text)",
                      display: "block",
                      flex: "1 1 60%",
                      minWidth: 0,
                      whiteSpace: "normal",
                      overflowWrap: "anywhere",
                      lineHeight: 1.3,
                    }}>{q.title}</span>
                    <span style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: tier.color,
                      whiteSpace: "nowrap",
                      flexShrink: 0,
                    }}>+{q.reward_amount > 1 ? `${q.reward_amount}× ` : ""}{q.reward_label}</span>
                  </div>

                  {/* Claim button (if claimable) */}
                  {isClaimable && (
                    <button
                      onClick={(e) => { e.stopPropagation(); claimReward(q.id); }}
                      disabled={claimingId === q.id}
                      style={{
                        padding: "6px 14px",
                        borderRadius: 8,
                        border: "none",
                        background: `linear-gradient(135deg, ${tier.color}, ${tier.color}cc)`,
                        color: "var(--text)",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        flexShrink: 0,
                        opacity: claimingId === q.id ? 0.6 : 1,
                      }}
                    >
                      {claimingId === q.id ? "..." : "Claim"}
                    </button>
                  )}

                  {/* Claimed badge */}
                  {q.completed && q.claimed && !isClaimable && (
                    <span style={{ fontSize: 11, color: "var(--text2)", fontWeight: 600, flexShrink: 0, display: "flex", alignItems: "center", gap: 4 }}>
                      <FiCheck size={12} /> Claimed
                    </span>
                  )}

                  {/* Expand chevron */}
                  <span style={{
                    fontSize: 12,
                    color: "var(--text2)",
                    transition: "transform .2s",
                    transform: isExpanded ? "rotate(90deg)" : "rotate(0deg)",
                    flexShrink: 0,
                  }}><GlChevronRight aria-hidden="true" /></span>
                </div>

                {/* Thin progress bar at bottom of tab */}
                <div style={{ padding: "0 16px 10px 20px", display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{
                    flex: 1,
                    height: 4,
                    borderRadius: 2,
                    background: "rgba(255,255,255,0.06)",
                    overflow: "hidden",
                  }}>
                    <div style={{
                      height: "100%",
                      borderRadius: 2,
                      width: `${pct}%`,
                      background: "linear-gradient(90deg, #FFD700, #FF8A80)",
                      transition: "width .4s cubic-bezier(.4,0,.2,1)",
                    }} />
                  </div>
                  <span style={{
                    fontSize: 11,
                    color: "var(--text2)",
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}>{q.progress}/{q.target}</span>
                </div>

                {/* Expanded description area — accordion push */}
                {isExpanded && (
                  <div style={{
                    padding: "0 16px 14px 20px",
                    borderTop: "1px solid rgba(255,255,255,0.05)",
                  }}>
                    <div style={{
                      fontSize: 13,
                      color: "var(--text2)",
                      lineHeight: 1.5,
                      paddingTop: 10,
                    }}>
                      {deriveQuestDescription(q)}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Minimal scoped styles for quest-list scrollbar */}
      <style>{`
        .quest-panel div[style*="overflow-y: auto"]::-webkit-scrollbar { width: 4px; }
        .quest-panel div[style*="overflow-y: auto"]::-webkit-scrollbar-track { background: transparent; }
        .quest-panel div[style*="overflow-y: auto"]::-webkit-scrollbar-thumb { background: rgba(255,215,0,0.3); border-radius: 99px; }
      `}</style>
    </div>
  );
}
