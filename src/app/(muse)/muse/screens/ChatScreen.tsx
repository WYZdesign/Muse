/** Chat screen: direct message thread with image, voice, and video notes plus the LiveKit call history. */
"use client";
// Direct-message conversation screen.


import React, { memo, useState, useRef, useEffect } from "react";
import Image from "next/image";
import { FiArrowLeft, FiImage, FiSend, FiMoreVertical, FiFlag, FiUserX, FiSlash, FiMic, FiVideo, FiSquare, FiPhone, FiSearch, FiX } from "react-icons/fi";
import Nav from "../components/Nav";
import RecorderSheet from "../components/RecorderSheet";
import { authFetch } from "../lib/auth-client";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { isPaidTier } from "../components/subscriptionTiers";
import type { Screen, Match } from "../components/types";
import type { AuthUser, ViewProfile } from "../page-models";
import { EmojiIcon, Glyph } from "@/app/(muse)/muse/components/EmojiIcon";

// One message in the active conversation. Match["messages"] only declares
// from/text/time/img, but the live rows this screen renders also carry the
// voice/video-note columns (kind/mediaUrl/durationMs/transcript) that the
// recorder path writes.
type ChatMessage = {
  from: string;
  text: string;
  time: string;
  img?: string;
  kind?: "voice" | "video";
  mediaUrl?: string;
  durationMs?: number;
  transcript?: string;
  readAt?: string | null;
};

// The conversation target. Matches the Match rows page.tsx owns, widened only
// where this screen reads more than Match declares: id is string | number
// (live DB rows carry UUID string ids, demo rows are numeric) and messages
// carry the clip columns above.
type ChatTarget = Omit<Match, "messages" | "id"> & {
  id: string | number;
  messages: ChatMessage[];
};

// One row of the LiveKit call log (muse_calls) as fetchCallHistory returns it.
type CallLogEntry = {
  id?: string | number;
  caller_id?: string | number;
  kind?: string;
  status?: string;
  duration_ms?: number;
  started_at: string;
  voicemail_url?: string;
};

export interface ChatScreenProps {
  screen: Screen;
  chatTarget: ChatTarget | null;
  setChatTarget: React.Dispatch<React.SetStateAction<Match | null>>;
  showScreen: (s: Screen) => void;
  goBack?: () => void;
  messages: Match["messages"];
  setMessages: React.Dispatch<React.SetStateAction<Match["messages"]>>;
  chatText: string;
  setChatText: (t: string) => void;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  sendChat: () => void;
  sendChatImg?: (url: string) => void;
  handleImgError: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  setViewProfile: (p: ViewProfile | null) => void;
  setUnmatchTarget: (t: { id: string | number; name: string }) => void;
  setBlockTarget: (t: { id: string; name: string }) => void;
  setShowReport: (v: boolean) => void;
  setReportTarget: (t: { id: string | number; type: string; name: string }) => void;
  typingTarget: number | null;
  themTyping?: boolean;
  demo?: boolean;
  realtimeStatus: "connecting" | "connected" | "disconnected";
  sendTyping?: () => void;
  openHamburger?: () => void;
  unreadNotificationCount?: number;
  showToast?: (msg: string | { msg: string; onTap?: () => void }) => void;
  uploadImage?: (file: File, context: string) => Promise<string | null>;
  /** Uploads a recorded voice/video clip (WebM) — kind tells the server which. */
  uploadMedia?: (file: File, folder: string, kind: "voice" | "video") => Promise<string | null>;
  /** Sends an already-uploaded recorded clip as a message. */
  sendChatMedia?: (url: string, kind: "voice" | "video", durationMs: number, mediaType: string, transcript?: string) => void;
  /** Starts a LiveKit voice/video call with this conversation's other person. */
  startCall?: (peerId: string, peerName: string, kind: "voice" | "video") => void;
  /** Recent call log with this conversation's other person. */
  fetchCallHistory?: (peerId: string) => Promise<CallLogEntry[]>;
  authUser?: AuthUser;
  chatInput?: string;
  setChatInput?: (v: string) => void;
  sendTypingRef?: React.MutableRefObject<() => void>;
  setMatches?: React.Dispatch<React.SetStateAction<Match[]>>;
  persistMessage?: (opts: { myId: string; theirId: string; text: string; img?: string }) => Promise<void>;
  getIcebreaker?: (type: string, seed?: string) => string;
  sendMsg?: (text?: string) => void;
  userTier?: string;
}

export const ChatScreen = memo(function ChatScreen({
  screen,
  chatTarget,
  userTier = "free",
  setChatTarget,
  showScreen,
  goBack,
  messages,
  setMessages,
  chatText,
  setChatText,
  messagesEndRef,
  sendChat,
  sendChatImg,
  handleImgError,
  setViewProfile,
  setUnmatchTarget,
  setBlockTarget,
  setShowReport,
  setReportTarget,
  typingTarget,
  realtimeStatus,
  sendTyping,
  openHamburger,
  unreadNotificationCount,
  showToast,
  uploadImage,
  uploadMedia,
  sendChatMedia,
  startCall,
  fetchCallHistory,
  demo = false,
}: ChatScreenProps) {
  // Read receipts are a Musa Pro feature: a paying sender sees "✓✓" once the
  // other person has actually opened the thread (read_at set), a free sender
  // only ever sees "✓" for delivered. Nothing is faked.
  const isPro = isPaidTier(userTier);
  // Blur-then-reveal chat image messages (consistent with Discover/BTS/Portfolio):
  // chat media can be sensitive, so it's blurred until the viewer taps to reveal,
  // instead of rendering unblurred like a plain img.
  const [revealedChatImgs, setRevealedChatImgs] = useState<Set<string>>(() => new Set());
  const scrollSentinelRef = useRef<HTMLDivElement | null>(null);
  // Report/Unmatch/Block were fully wired end-to-end (setters passed as props,
  // modals built and rendered in page.tsx) but had no entry point anywhere in
  // the app to actually reach them from an active conversation — a real gap,
  // not a style choice. This menu is that entry point.
  const [showChatMenu, setShowChatMenu] = useState(false);
  const chatMenuTrap = useFocusTrap(showChatMenu, () => setShowChatMenu(false));
  // Call history for this conversation (missed / answered / voicemail).
  const [showCallLog, setShowCallLog] = useState(false);
  const callLogTrap = useFocusTrap(showCallLog, () => setShowCallLog(false));
  const [callLog, setCallLog] = useState<CallLogEntry[]>([]);
  // Media & clips shared in this conversation (photos, video notes, voice notes).
  const [showGallery, setShowGallery] = useState(false);
  const galleryTrap = useFocusTrap(showGallery, () => setShowGallery(false));
  // In-chat search across message text AND voice-note transcripts.
  const [chatQuery, setChatQuery] = useState("");
  const [showChatSearch, setShowChatSearch] = useState(false);

  const openCallLog = async () => {
    setShowChatMenu(false);
    setShowCallLog(true);
    if (fetchCallHistory && chatTarget?.id) {
      try { setCallLog(await fetchCallHistory(String(chatTarget.id))); } catch { setCallLog([]); }
    }
  };

  // ── Recorded voice / video notes ──
  // Recording itself now lives in <RecorderSheet> (live self-preview, then a
  // preview-before-send step). This block only gates it behind the one-time
  // consent notice.
  const [recKind, setRecKind] = useState<null | "voice" | "video">(null);
  const [showConsent, setShowConsent] = useState(false);
  const [consentKind, setConsentKind] = useState<"voice" | "video">("voice");
  const consentRef = useFocusTrap<HTMLDivElement>(showConsent, () => setShowConsent(false));

  const acceptConsent = () => {
    try { window.localStorage.setItem("muse_rec_consent", "1"); } catch { /* ignore */ }
    setShowConsent(false);
    setRecKind(consentKind);
  };

  const startRecording = (kind: "voice" | "video") => {
    if (recKind) return;
    if (!uploadMedia || !sendChatMedia) { showToast?.("Recording unavailable"); return; }
    // One-time consent notice before the very first clip.
    try {
      if (typeof window !== "undefined" && !window.localStorage.getItem("muse_rec_consent")) {
        setConsentKind(kind);
        setShowConsent(true);
        return;
      }
    } catch { /* localStorage unavailable — don't block recording */ }
    setRecKind(kind);
  };

  const fmtDur = (ms?: number) => {
    if (!ms || ms < 0) return "";
    const s = Math.round(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  return (
    <div className={"screen-el" + (screen === "chat" && chatTarget ? " active" : "")} data-screen="chat">
      <h1 className="sr-only">Chat{chatTarget?.name ? ` with ${chatTarget.name}` : ""}</h1>
      {showConsent && (
        <div ref={consentRef} role="dialog" aria-modal="true" aria-label="Recording consent" style={{ position: "fixed", inset: 0, zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.85)", padding: 20 }}>
          <div style={{ background: "var(--panel-bg-solid, #0f0a1a)", border: "1px solid var(--border-subtle)", borderRadius: 20, padding: 24, maxWidth: 380, width: "100%" }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: "var(--gold)", marginBottom: 10 }}>Before you record</div>
            <div style={{ fontSize: 13, color: "var(--text2)", lineHeight: 1.6, marginBottom: 16 }}>
              {consentKind === "voice" ? "Voice notes" : "Video notes"} are saved to your account and shared with{" "}
              <strong style={{ color: "var(--text)" }}>{chatTarget?.name || "this person"}</strong>. Only record people who
              have agreed to it — in some places recording someone without consent is illegal.
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowConsent(false)}>Cancel</button>
              <button className="btn btn-gold" style={{ flex: 1 }} onClick={acceptConsent}>I understand</button>
            </div>
          </div>
        </div>
      )}
      {recKind && uploadMedia && sendChatMedia && (
        <RecorderSheet
          kind={recKind}
          folder="chat"
          uploadMedia={uploadMedia}
          onCancel={() => setRecKind(null)}
          onSent={(url: string, kind: "voice" | "video", durationMs: number, mediaType: string, transcript?: string) => {
            setRecKind(null);
            sendChatMedia(url, kind, durationMs, mediaType, transcript);
          }}
        />
      )}
      {showGallery && (() => {        const msgs = chatTarget?.messages || [];
        const photos = msgs.filter((m) => m.img && !m.kind);
        const clips = msgs.filter((m) => m.mediaUrl && (m.kind === "voice" || m.kind === "video"));
        const none = photos.length === 0 && clips.length === 0;
        return (
          <div ref={galleryTrap} role="dialog" aria-modal="true" aria-label="Media and clips" onClick={() => setShowGallery(false)} style={{ position: "fixed", inset: 0, zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.88)", padding: 20 }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: "var(--panel-bg-solid, #0f0a1a)", border: "1px solid var(--border-subtle)", borderRadius: 20, padding: 20, maxWidth: 420, width: "100%", maxHeight: "78vh", overflowY: "auto" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: "var(--gold)" }}>Media &amp; clips</div>
                <button onClick={() => setShowGallery(false)} aria-label="Close media" style={{ width: 44, height: 44, background: "none", border: "none", color: "var(--text2)", fontSize: 18, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
              </div>
              {none ? (
                <div style={{ fontSize: 13, color: "var(--muted)" }}>Nothing shared with {chatTarget?.name} yet.</div>
              ) : (
                <>
                  {photos.length > 0 && (
                    <>
                      <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>Photos · {photos.length}</div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginBottom: 16 }}>
                        {photos.map((m, i) => (
                          <a key={i} href={m.img} target="_blank" rel="noreferrer" style={{ display: "block", aspectRatio: "1", borderRadius: 10, overflow: "hidden", background: "#141020" }}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={m.img} alt={`Photo shared with ${chatTarget?.name || "contact"}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          </a>
                        ))}
                      </div>
                    </>
                  )}
                  {clips.length > 0 && (
                    <>
                      <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>Clips · {clips.length}</div>
                      {clips.map((m, i) => (
                        <div key={i} style={{ marginBottom: 10 }}>
                          {m.kind === "video" ? (
                            <video controls preload="metadata" src={m.mediaUrl} style={{ width: "100%", borderRadius: 10, background: "#0f0a1a" }} />
                          ) : (
                            <audio controls preload="metadata" src={m.mediaUrl} style={{ width: "100%" }} />
                          )}
                          <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 3 }}>
                            {m.from === "me" ? "You" : chatTarget?.name} · {m.kind === "voice" ? "voice" : "video"}{m.durationMs ? ` · ${fmtDur(m.durationMs)}` : ""}
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        );
      })()}
      {showCallLog && (
        <div ref={callLogTrap} role="dialog" aria-modal="true" aria-label="Call history" onClick={() => setShowCallLog(false)} style={{ position: "fixed", inset: 0, zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.85)", padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "var(--panel-bg-solid, #0f0a1a)", border: "1px solid var(--border-subtle)", borderRadius: 20, padding: 22, maxWidth: 380, width: "100%", maxHeight: "70vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: "var(--gold)" }}>Call history</div>
              <button onClick={() => setShowCallLog(false)} aria-label="Close call history" style={{ width: 44, height: 44, background: "none", border: "none", color: "var(--text2)", fontSize: 18, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
            </div>
            {callLog.length === 0 ? (
              <div style={{ fontSize: 13, color: "var(--muted)" }}>No calls with {chatTarget?.name} yet.</div>
            ) : (
              callLog.map((c: CallLogEntry) => {
                const outgoing = String(c.caller_id) !== String(chatTarget?.id);
                const when = new Date(c.started_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
                const label =
                  c.status === "answered" ? (c.duration_ms ? `Answered · ${Math.round(c.duration_ms / 1000)}s` : "Answered")
                    : c.status === "missed" ? "Missed"
                      : c.status === "declined" ? "Declined"
                        : c.status === "voicemail" ? "Voicemail left"
                          : c.status === "ended" ? (c.duration_ms ? `Call · ${Math.round(c.duration_ms / 1000)}s` : "Call")
                            : String(c.status);
                return (
                  <div key={c.id} style={{ padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.06)", fontSize: 13 }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: outgoing ? "var(--text2)" : "var(--gold)", fontWeight: 600 }}>
                        {outgoing ? "↗ Outgoing" : "↙ Incoming"} · {c.kind === "voice" ? "voice" : "video"}
                      </span>
                      <span style={{ color: "var(--muted)", fontSize: 11 }}>{when}</span>
                    </div>
                    <div style={{ color: "var(--muted)", fontSize: 11, marginTop: 2 }}>{label}</div>
                    {c.voicemail_url && (
                      <audio controls preload="metadata" src={c.voicemail_url} style={{ width: "100%", marginTop: 6 }} />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
      {chatTarget && (
        <div className="chat-wrap">
          <div className="chat-header">
            <button className="chat-back" aria-label="Back" onClick={() => (goBack ? goBack() : showScreen("matches"))}><FiArrowLeft size={20} /></button>
            <Image loading="lazy" src={chatTarget.img} alt={chatTarget.name} width={40} height={40} className="chat-avatar" onError={handleImgError} style={{ cursor: "pointer" }} />
            {/* Audit fix (2026-09-08, wyzmind's Torreé batch item 4): only the
                40px avatar circle opened the full profile — the name/type text
                right beside it (the larger, more natural tap target most people
                would actually go for) did nothing. Wired the whole info block to
                the same setViewProfile call. */}
            <button className="chat-info" tabIndex={0} onClick={() => setViewProfile(chatTarget as unknown as ViewProfile)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setViewProfile(chatTarget as unknown as ViewProfile); } }} style={{ cursor: "pointer", padding: 0, border: "none", background: "none", display: "flex", flexDirection: "column" }}>
              <span className="chat-name">{chatTarget.name}</span>
              <span className="chat-type">{typingTarget === chatTarget.id ? <span style={{ color: "var(--gold)", fontStyle: "italic" }}>typing…</span> : chatTarget.type}</span>
            </button>
            {/* Voice / video call buttons (LiveKit). Hidden until the peer has a
                real profile id — the demo stubs have 1-2 char ids. */}
            {!demo && startCall && typeof chatTarget.id === "string" && chatTarget.id.length > 3 && (
              <>
                <button className="chat-back" aria-label={`Voice call ${chatTarget.name}`} onClick={() => startCall(String(chatTarget.id), String(chatTarget.name || "Musa user"), "voice")} style={{ marginRight: 2 }}><FiPhone size={19} /></button>
                <button className="chat-back" aria-label={`Video call ${chatTarget.name}`} onClick={() => startCall(String(chatTarget.id), String(chatTarget.name || "Musa user"), "video")} style={{ marginRight: 6 }}><FiVideo size={19} /></button>
              </>
            )}
            <div style={{ position: "relative" }}>
              <button
                className="chat-back"
                aria-label="Chat options"
                aria-haspopup="menu"
                aria-expanded={showChatMenu}
                onClick={() => setShowChatMenu(v => !v)}
              ><FiMoreVertical size={20} /></button>
              {showChatMenu && (
                <>
                  <div role="presentation" style={{ position: "fixed", inset: 0, zIndex: 998 }} onClick={() => setShowChatMenu(false)} />
                  <div ref={chatMenuTrap} role="menu" aria-label="Chat options" style={{ position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 999, minWidth: 168, background: "var(--panel-bg)", border: "1px solid var(--border-med)", borderRadius: 14, padding: 6, boxShadow: "0 12px 32px rgba(0,0,0,0.5)" }}>
                    <button role="menuitem" onClick={() => { setShowChatMenu(false); setShowGallery(true); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", borderRadius: 10, border: "none", background: "transparent", color: "var(--text)", fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "left" }}><FiImage size={14} /> Media &amp; clips</button>
                    <button role="menuitem" onClick={() => { setShowChatMenu(false); setShowChatSearch(true); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", borderRadius: 10, border: "none", background: "transparent", color: "var(--text)", fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "left" }}><FiSearch size={14} /> Search this chat</button>
                    <button role="menuitem" onClick={openCallLog} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", borderRadius: 10, border: "none", background: "transparent", color: "var(--text)", fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "left" }}><FiPhone size={14} /> Call history</button>
                    <button role="menuitem" onClick={() => { setShowChatMenu(false); setShowReport(true); setReportTarget({ id: chatTarget.id, type: "user", name: chatTarget.name }); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", borderRadius: 10, border: "none", background: "transparent", color: "var(--text)", fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "left" }}><FiFlag size={14} /> Report</button>
                    <button role="menuitem" onClick={() => { setShowChatMenu(false); setUnmatchTarget({ id: chatTarget.id, name: chatTarget.name }); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", borderRadius: 10, border: "none", background: "transparent", color: "var(--text)", fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "left" }}><FiUserX size={14} /> Unmatch</button>
                    <button role="menuitem" onClick={() => { setShowChatMenu(false); setBlockTarget({ id: chatTarget.id as string, name: chatTarget.name }); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", borderRadius: 10, border: "none", background: "transparent", color: "#ff6b6b", fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "left" }}><FiSlash size={14} /> Block</button>
                  </div>
                </>
              )}
            </div>
          </div>
          {realtimeStatus === "disconnected" && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600, color: "#ffb347", background: "rgba(255,140,0,0.12)", borderBottom: "1px solid rgba(255,140,0,0.25)" }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#ffb347", animation: "pulseDot 1.2s ease-in-out infinite" }} />
              Reconnecting… messages will resume automatically
            </div>
          )}
          {showChatSearch && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 14px", borderBottom: "1px solid var(--border-subtle)", background: "var(--glass)" }}>
              <FiSearch size={15} color="var(--muted)" />
              <input
                autoFocus
                value={chatQuery}
                onChange={(e) => setChatQuery(e.target.value)}
                placeholder="Search messages and voice transcripts…"
                aria-label="Search this chat"
                style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "var(--text)", fontSize: 13, fontFamily: "inherit" }}
              />
              <button onClick={() => { setShowChatSearch(false); setChatQuery(""); }} aria-label="Close search" style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer" }}><FiX size={15} /></button>
            </div>
          )}
          <div className="messages" ref={messagesEndRef}>
            {(chatTarget.messages || []).length === 0 && !(typingTarget === chatTarget.id) && (
              <div style={{ textAlign: "center", padding: "48px 24px 24px", color: "var(--muted)" }}>
                <div style={{ fontSize: 38, marginBottom: 12 }}><EmojiIcon e="🌊" /></div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text)", marginBottom: 6 }}>{`You matched with ${chatTarget.name}`}</div>
                <div style={{ fontSize: 12, color: "var(--text2)", lineHeight: 1.5 }}>Break the ice with a quick reply below, or send your own message to kick things off.</div>
              </div>
            )}
            {(chatTarget.messages || [])
              .filter((msg: ChatMessage) => {
                const q = chatQuery.trim().toLowerCase();
                if (!q) return true;
                // Searches message text AND the auto-transcript of voice notes.
                return String(msg.text || "").toLowerCase().includes(q)
                  || String(msg.transcript || "").toLowerCase().includes(q);
              })
              .map((msg: ChatMessage, i: number) => (
              <div key={i} className={"msg " + (msg.from === "me" ? "msg-me" : "msg-them")}>
{msg.img && (
                  <button style={{ position: "relative", display: "inline-block" }} onClick={() => setRevealedChatImgs(prev => { const n = new Set(prev); n.add(String(msg.img)); return n; })} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setRevealedChatImgs(prev => { const n = new Set(prev); n.add(String(msg.img)); return n; }); } }} tabIndex={0} aria-label="Reveal image">
                     <Image loading="lazy" src={msg.img} alt="Shared photo" width={200} height={200} style={{ width: "auto", height: "auto", maxWidth: 200, borderRadius: 12, marginBottom: 6, display: "block", filter: revealedChatImgs.has(String(msg.img)) ? "none" : "blur(24px)", transition: "filter .2s" }} />
                     {!revealedChatImgs.has(String(msg.img)) && (
                       <span style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", fontSize: 11, color: "#fff", background: "rgba(10,6,18,0.6)", padding: "4px 10px", borderRadius: 99, whiteSpace: "nowrap" }}>Tap to reveal</span>
                     )}
                   </button>
                )}
                {msg.kind === "voice" && msg.mediaUrl && (
                  <div style={{ marginBottom: 6 }}>
                    <audio controls preload="metadata" src={msg.mediaUrl} style={{ width: 220, maxWidth: "100%" }} />
                    <div style={{ fontSize: 10, opacity: 0.65, marginTop: 3 }}>
                      <EmojiIcon e="🎤" /> Voice note{msg.durationMs ? ` · ${fmtDur(msg.durationMs)}` : ""}
                    </div>
                    {msg.transcript && (
                      <details style={{ fontSize: 11, opacity: 0.8, marginTop: 4, maxWidth: 250 }}>
                        <summary style={{ cursor: "pointer" }}>Transcript</summary>
                        <div style={{ marginTop: 4, lineHeight: 1.5 }}>{msg.transcript}</div>
                      </details>
                    )}
                  </div>
                )}
{msg.kind === "video" && msg.mediaUrl && (
                  <button style={{ position: "relative", display: "inline-block", marginBottom: 6 }} onClick={() => setRevealedChatImgs(prev => { const n = new Set(prev); n.add(String(msg.mediaUrl)); return n; })} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setRevealedChatImgs(prev => { const n = new Set(prev); n.add(String(msg.mediaUrl)); return n; }); } }} tabIndex={0} aria-label="Reveal video">
                     {/* Video notes are blurred until revealed, same as chat photos. */}
                     <video controls preload="metadata" src={msg.mediaUrl} style={{ width: 220, maxWidth: "100%", borderRadius: 12, display: "block", filter: revealedChatImgs.has(String(msg.mediaUrl)) ? "none" : "blur(24px)", transition: "filter .2s" }} />
                     {!revealedChatImgs.has(String(msg.mediaUrl)) && (
                       <span style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", fontSize: 11, color: "#fff", background: "rgba(10,6,18,0.6)", padding: "4px 10px", borderRadius: 99, whiteSpace: "nowrap" }}>Tap to reveal</span>
                     )}
                     <div style={{ fontSize: 10, opacity: 0.65, marginTop: 3 }}>
                       <EmojiIcon e="🎥" /> Video note{msg.durationMs ? ` · ${fmtDur(msg.durationMs)}` : ""}
                     </div>
                   </button>
                )}
                {(msg.kind === "voice" || msg.kind === "video") && msg.mediaUrl && (
                  <div style={{ display: "flex", gap: 10, marginTop: 3 }}>
                    {/* Download / save the clip to the device */}
                    <a href={msg.mediaUrl} download target="_blank" rel="noreferrer"
                      style={{ color: "var(--muted)", fontSize: 10, textDecoration: "underline" }}>
                      ⤓ Save
                    </a>
                    {msg.from !== "me" && (
                      <button type="button"
                        onClick={() => { setReportTarget?.({ id: chatTarget.id, type: "user", name: chatTarget.name }); setShowReport(true); }}
                        style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 10, padding: 0, cursor: "pointer", textDecoration: "underline" }}>
                        ⚑ Report this clip
                      </button>
                    )}
                  </div>
                )}
                {msg.text && <div>{msg.text}</div>}
                <div className="msg-time" style={{ textAlign: msg.from === "me" ? "right" : "left", marginTop: 4, fontSize: 10, color: msg.from === "me" ? "rgba(10,6,18,0.4)" : "var(--muted)" }}>
                  {msg.time}{msg.from === "me" && <span style={{ marginLeft: 4 }} title={isPro && msg.readAt ? "Read " + new Date(msg.readAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Sent"}>{isPro && msg.readAt ? "✓✓" : "✓"}</span>}
                </div>
              </div>
            ))}
            {typingTarget === chatTarget.id && (
              <div className="msg msg-them" style={{ padding: "10px 16px" }}>
                <div style={{ display: "flex", gap: 4 }}>
                  <span style={{ width: 6, height: 6, borderRadius: 3, background: "var(--muted)", animation: "typingDot 1.4s infinite" }} />
                  <span style={{ width: 6, height: 6, borderRadius: 3, background: "var(--muted)", animation: "typingDot 1.4s infinite .2s" }} />
                  <span style={{ width: 6, height: 6, borderRadius: 3, background: "var(--muted)", animation: "typingDot 1.4s infinite .4s" }} />
                </div>
              </div>
            )}
            <div ref={scrollSentinelRef} />
          </div>
          <div className="quick-replies">
            {["Big fan of your work", "Let's collab", "What's your vision?", "Checked out your portfolio"].map(q => (
              <button key={q} className="quick-reply" onClick={() => setChatText(q)}>{q}</button>
            ))}
          </div>
          <div className="chat-input-wrap">
            <label style={{ cursor: demo ? "not-allowed" : "pointer", color: "var(--muted)", fontSize: 18, display: "flex", alignItems: "center", alignSelf: "center" }}>
              <FiImage size={22} />
              <input type="file" accept="image/*" aria-label="Upload image" disabled={demo} style={{ display: "none" }} onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                e.target.value = "";
                if (!uploadImage) { showToast?.("Image upload unavailable"); return; }
                showToast?.("Uploading image...");
                const url = await uploadImage(f, "chat");
                if (url) sendChatImg?.(url);
              }} />
            </label>
            <button type="button" onClick={() => demo ? showToast?.("Demo chat preview — media messages are disabled.") : startRecording("voice")} aria-label="Record voice note"
              style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 18, display: "flex", alignItems: "center", alignSelf: "center", cursor: "pointer", padding: 0 }}>
              <FiMic size={20} />
            </button>
            <button type="button" onClick={() => demo ? showToast?.("Demo chat preview — media messages are disabled.") : startRecording("video")} aria-label="Record video note"
              style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 18, display: "flex", alignItems: "center", alignSelf: "center", cursor: "pointer", padding: 0 }}>
              <FiVideo size={20} />
            </button>
            <input className="chat-inp" aria-label="Type a message" placeholder="Type a message..." value={chatText} onChange={e => { setChatText(e.target.value); if (sendTyping) sendTyping(); }} onKeyDown={e => { if (e.key === "Enter" && chatText.trim()) { sendChat(); } }} />
            <button className="send-btn" aria-label="Send message" onClick={() => sendChat()}><FiSend size={18} /></button>
          </div>
        </div>
      )}
      <Nav active="matches" onNavigate={showScreen} onHamburgerToggle={openHamburger} unreadCount={unreadNotificationCount} />
    </div>
  );
});

export default ChatScreen;
