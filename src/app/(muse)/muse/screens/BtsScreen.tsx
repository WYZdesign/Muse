/** Behind the scenes screen: browse, record, and post voice, video, and photo moments with story viewing. */
"use client";
// Behind-the-scenes moments feed screen.


import React, { memo, useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import { FiArrowLeft, FiCamera, FiClock, FiMic, FiSquare } from "react-icons/fi";
import { useRecorder } from "../hooks/useRecorder";
import { ensureDeviceTiltActive, getDeviceTilt } from "../hooks/useDeviceTilt";
import Nav from "../components/Nav";
import type { Screen } from "../components/types";
import { getPostShareUrl } from "@/lib/urls";
import type { AuthFetchFn, FeedStory } from "../page-models";
import { EmojiIcon } from "@/app/(muse)/muse/components/EmojiIcon";

// One BTS "moment" row in the shared stories slot. The slot holds three
// sources: the static INITIAL_STORIES demo fallback (numeric 501-505 ids),
// the live rows useFeedData maps from /api/muse?type=moments, and the
// optimistic rows postVoiceMoment/Feed push this session. FeedStory carries
// the base card fields (id/author/avatar/type/text/time/img/media) that every
// source sets; the engagement, NSFW, voice and share-view fields below are
// read only on this screen, so they stay optional (some sources omit them and
// the render already falls back with `|| 0` / `|| "now"`).
type BtsStory = FeedStory & {
  likes?: number;
  comments?: number;
  liked?: boolean;
  video?: boolean;
  ts?: number;
  nsfw?: boolean;
  views?: number;
  caption?: string;
  transcript?: string;
  mediaUrl?: string;
  media_url?: string;
  durationMs?: number;
};

export interface BtsScreenProps {
  screen: Screen;
  stories: BtsStory[];
  setStories: React.Dispatch<React.SetStateAction<BtsStory[]>>;
  showScreen: (s: Screen) => void;
  goBack?: () => void;
  openHamburger: () => void;
  unreadNotificationCount: number;
  showToast: (msg: string | { msg: string; onTap?: () => void }) => void;
  setShowStory: (idx: number) => void;
  handleImgError: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  apiFetch: AuthFetchFn;
  currentUser?: { name: string; avatar: string } | null;
  uploadImage?: (file: File) => Promise<string>;
  /** Uploads a recorded voice/video clip (WebM) — kind tells the server which. */
  uploadMedia?: (file: File, folder: string, kind: "voice" | "video") => Promise<string | null>;
  uid?: string;
  setShowReport?: (v: boolean) => void;
  setReportTarget?: (t: { id: number | string; type: string; name: string }) => void;
}

type FilterTab = "All" | "Photos" | "Videos" | "Trending" | "New" | "Liked";

function formatCountdown(ms: number): { hours: number; minutes: number } {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return mins + "m ago";
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + "h ago";
  const days = Math.floor(hrs / 24);
  return days + "d ago";
}

const FILTER_TABS: FilterTab[] = ["All", "Photos", "Videos", "Trending", "New", "Liked"];
const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

export const BtsScreen = memo(function BtsScreen({
  screen,
  stories,
  setStories,
  showScreen,
  goBack,
  openHamburger,
  unreadNotificationCount,
  showToast,
  setShowStory,
  handleImgError,
  apiFetch,
  currentUser,
  uploadImage,
  uploadMedia,
  uid,
  setShowReport = () => {},
  setReportTarget = () => {},
}: BtsScreenProps) {
  const [revealedNsfw, setRevealedNsfw] = useState<Set<string>>(new Set());
  const [activeFilter, setActiveFilter] = useState<FilterTab>("All");
  const [windowEnd, setWindowEnd] = useState(() => Date.now() + 24 * 60 * 60 * 1000);
  // Cross-wire fix: commenting on a BTS card now opens an inline composer in
  // place (instead of navigating away to the Feed with a toast) and POSTs the
  // comment to that moment via the shared `feed-comment` action.
  const [commentingId, setCommentingId] = useState<string | number | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

  // ── Voice moment ──
  // Audio-only moments can't come from the camera, so they get their own
  // recorder. Shares useRecorder with Chat/Feed (consent gate, 60s cap,
  // Whisper transcript).
  const postVoiceMoment = useCallback(async (url: string, kind: "voice" | "video", durationMs: number, mediaType: string, transcript?: string) => {
    if (DEMO_MODE) { showToast("BTS media publishing is unavailable in this demo."); return; }
    const localId = uid || `m-${Date.now()}`;
    const optimistic = {
      id: localId, author: currentUser?.name || "You", avatar: currentUser?.avatar || "",
      type: kind, text: "", img: "", media: [url], mediaUrl: url, durationMs, transcript,
      time: "Just now", likes: 0, comments: 0,
    };
    setStories(prev => [optimistic, ...prev]);
    try {
      const r = await apiFetch("/api/muse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create-moment", text: "", media_url: url, kind, media_type: mediaType, duration_ms: durationMs, transcript }),
      });
      if (!r?.ok) throw new Error("failed");
      showToast(kind === "voice" ? "Voice moment shared" : "Video moment shared");
    } catch {
      setStories(prev => prev.filter(s => s.id !== localId));
      showToast("Couldn't share that moment");
    }
  }, [apiFetch, currentUser, setStories, showToast, uid]);

  const rec = useRecorder({
    uploadMedia: uploadMedia || (async () => null),
    folder: "bts",
    showToast: (m: string) => showToast(m),
    onDone: postVoiceMoment,
  });

  useEffect(() => {
    if (screen !== "bts") return;
    ensureDeviceTiltActive();
    let raf = 0;
    const tick = () => {
      const { x, y } = getDeviceTilt();
      document.querySelectorAll<HTMLElement>(".bts-photo-wrap").forEach((el) => {
        const img = el.querySelector(".bts-photo") as HTMLElement | null;
        el.style.transform = `translate(${x * 8}px, ${y * 8}px)`;
        if (img) img.style.transform = `perspective(800px) rotateY(${x * 18}deg) rotateX(${-y * 18}deg) translate(${-x * 15}px, ${-y * 15}px) scale(1.12)`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  useEffect(() => {
    const id = setInterval(() => {
      setWindowEnd((prev) => {
        if (Date.now() >= prev) return Date.now() + 24 * 60 * 60 * 1000;
        return prev;
      });
    }, 60000);
    return () => clearInterval(id);
  }, []);

  const remaining = formatCountdown(Math.max(0, windowEnd - Date.now()));

  const toggleNsfw = useCallback((id: string) => {
    setRevealedNsfw((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleLike = useCallback(
    (s: BtsStory) => {
      if (DEMO_MODE) { showToast("BTS likes are unavailable in this demo."); return; }
      const newLiked = !s.liked;
      setStories((prev) =>
        prev.map((item) =>
          item.id === s.id
            ? { ...item, liked: newLiked, likes: (item.likes || 0) + (newLiked ? 1 : -1) }
            : item
        )
      );
      // The 5 hardcoded fallback moments (ids 501-505, shown whenever a user
      // has zero real moments) are numeric ids, never rows in muse_moments.
      // Same bug/fix as Feed's seed posts: server would 404 and revert.
      if (typeof s.id === "number") return;
      apiFetch("/api/muse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "like-moment", momentId: s.id, liked: newLiked }),
      }).then((r) => { if (!r.ok) throw new Error("failed"); }).catch(() => {
        setStories((prev) =>
          prev.map((item) =>
            item.id === s.id
              ? { ...item, liked: !newLiked, likes: (item.likes || 0) + (newLiked ? -1 : 1) }
              : item
          )
        );
        showToast("Failed to update like");
      });
    },
    [apiFetch, setStories, showToast]
  );

  const handleShare = useCallback(
    (s: BtsStory) => {
      const url = getPostShareUrl(s.id);
      if (navigator.share) {
        navigator.share({ title: "Musa BTS", text: "Check out this BTS moment on Musa", url }).catch(() => {});
      } else {
        navigator.clipboard?.writeText(url);
        showToast("Moment link copied!");
      }
    },
    [showToast]
  );

  const submitComment = useCallback(
    async (s: BtsStory) => {
      if (DEMO_MODE) { showToast("BTS comments are unavailable in this demo."); return; }
      const text = commentDraft.trim();
      if (!text || sendingComment) return;
      setSendingComment(true);
      try {
        const r = await apiFetch("/api/muse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "feed-comment", postId: s.id, text }),
        });
        if (!r.ok) throw new Error("failed");
        setStories((prev) => prev.map((item) => item.id === s.id ? { ...item, comments: (item.comments || 0) + 1 } : item));
        setCommentDraft("");
        setCommentingId(null);
        showToast("Comment posted!");
      } catch {
        showToast("Failed to post comment");
      } finally {
        setSendingComment(false);
      }
    },
    [apiFetch, commentDraft, sendingComment, setStories, showToast]
  );

  // Hold-to-report on the stories-row circles: the old "⋯" button sat directly
  // on top of the circle and overlapped the photo. Now reporting is a long-press
  // (works for touch AND mouse via Pointer Events) with no icon in the way; a
  // click that isn't a long-press still opens the story as before.
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef(false);
  const HOLD_MS = 550;

  const cancelHold = useCallback(() => {
    if (holdTimerRef.current) { clearTimeout(holdTimerRef.current); holdTimerRef.current = null; }
  }, []);

  const startHold = useCallback((s: BtsStory) => {
    longPressFiredRef.current = false;
    cancelHold();
    holdTimerRef.current = setTimeout(() => {
      longPressFiredRef.current = true;
      setReportTarget({ id: s.id, type: "moment", name: s.author || s.caption || "moment" });
      setShowReport(true);
    }, HOLD_MS);
  }, [cancelHold, setReportTarget, setShowReport]);

  const reportStory = useCallback((s: BtsStory) => {
    setReportTarget({ id: s.id, type: "moment", name: s.author || s.caption || "moment" });
    setShowReport(true);
  }, [setReportTarget, setShowReport]);

  const trendingCutoff = (() => {
    const scores = stories.map((s) => (s.likes || 0) + (s.comments || 0)).sort((a, b) => b - a);
    if (!scores.length) return Infinity;
    return scores[Math.floor(scores.length / 3)] ?? scores[scores.length - 1];
  })();

  const filteredStories = stories.filter((s) => {
    if (activeFilter === "Photos") return !s.video;
    if (activeFilter === "Videos") return !!s.video;
    if (activeFilter === "Trending") return (s.likes || 0) + (s.comments || 0) >= trendingCutoff;
    if (activeFilter === "New") return Date.now() - (s.ts || 0) < 24 * 60 * 60 * 1000;
    if (activeFilter === "Liked") return !!s.liked;
    return true;
  });

  const handleSnap = useCallback(() => {
    showScreen("connections");
    showToast("Share your moment from the Feed composer!");
  }, [showScreen, showToast]);

  const pinkGradient = "linear-gradient(135deg, #FF1493 0%, #FF69B4 40%, #FFD700 100%)";
  const activePill = "linear-gradient(135deg, #FF1493, #FF69B4)";

  const gridCardStyle: React.CSSProperties = { width: "100%", maxWidth: "100%", minWidth: 0, overflow: "hidden" };

  return (
    <div className={"screen-el" + (screen === "bts" ? " active" : "")} data-screen="bts">
      <h1 className="sr-only">Behind the Scenes</h1>
      {/* Header — normalized to the same treatment every other main screen
          uses for its title (Discover, Musa, Feed, etc): plain .hdr bar,
          no standalone decorative gradient-bar background, and the title
          itself rendered with the shared .logo-link animated gradient-text
          fill (Playfair Display italic, lavaFlow + logoShimmer) instead of
          a flat white/pink bar behind plain white letters. */}
      <div className="hdr" style={{ justifyContent: "space-between", alignItems: "center", padding: "calc(12px + env(safe-area-inset-top,0px)) 18px 12px" }}>
        <button
          className="chat-back"
          onClick={() => (goBack ? goBack() : showScreen("discover"))}
          aria-label="Back"
        >
          <FiArrowLeft size={20} />
        </button>

        <div
          className="logo-link"
          style={{
            fontSize: 37.5,
            backgroundImage: "linear-gradient(90deg,#FFD700,#FF8C69,#FFB6C1,#FFD700,#FFA07A,#FFD700)",
            backgroundSize: "300% 100%",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            WebkitTextFillColor: "transparent",
            color: "transparent",
            position: "static",
            left: "auto",
            top: "auto",
            transform: "none",
            animation: "lavaFlow 7s ease-in-out infinite,logoShimmer 4s ease-in-out infinite",
          }}
        >
          BTS
        </div>

        <div style={{ width: 34, height: 34 }} />
      </div>

      {/* Scrollable content */}
      <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", paddingBottom: 80 }}>
        {/* BeReal dual-capture prompt */}
        <div
          style={{
            margin: "14px 14px 0",
            background: pinkGradient,
            borderRadius: 16,
            padding: "18px 16px",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div style={{ textAlign: "center", marginBottom: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: "#fff", letterSpacing: 0.02 }}>Behind the Scenes</div>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.85)", marginTop: 4, lineHeight: 1.5 }}>
              Post a quick, real-time shot of your creative process. An honest, unpolished look at the journey, not just the finished piece.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              marginBottom: 12,
              background: "rgba(0,0,0,0.15)",
              borderRadius: 10,
              padding: "8px 12px",
            }}
          >
            <FiClock size={14} color="rgba(255,255,255,0.8)" />
            <strong>Window closes in {remaining.hours}h {remaining.minutes}m</strong>
          </div>

          <button
            onClick={handleSnap}
            style={{
              width: "100%",
              padding: "12px 0",
              borderRadius: 12,
              border: "none",
              background: "#fff",
              color: "#C2185B",
              fontSize: 14,
              fontWeight: 800,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <FiCamera size={16} />
                Snap Moment
          </button>
        </div>

        {/* Stories row */}
        {stories.length > 0 && (
          <div
            style={{
              display: "flex",
              gap: 12,
              padding: "18px 14px 8px",
              overflowX: "auto",
              scrollbarWidth: "none",
            }}
          >
            {stories.slice(0, 10).map((s, i) => (
              <div key={s.id} className="bts-story-item" style={{ position: "relative", flexShrink: 0 }}>
              <button
                type="button"
                title="Hold to report"
                aria-label={`View ${s.author || "story"}'s behind-the-scenes story`}
                onClick={() => { if (longPressFiredRef.current) { longPressFiredRef.current = false; return; } setShowStory(i); }}
                onPointerDown={() => startHold(s)}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 6,
                  cursor: "pointer",
                  border: 0,
                  background: "transparent",
                  padding: 0,
                  font: "inherit",
                  color: "inherit",
                }}
              >
                <div
                  className="bts-story-circle"
                  style={{
                    position: "relative",
                    width: 64,
                    height: 64,
                    borderRadius: "50%",
                    padding: 3,
                    background: s.liked
                      ? "linear-gradient(135deg, #FF1493, #FFD700, #FF69B4)"
                      : "linear-gradient(135deg, rgba(255,255,255,0.15), rgba(255,255,255,0.05))",
                  }}
                >
                  <Image
                    src={s.img || s.avatar}
                    alt="Behind the scenes photo"
                    fill
                    sizes="64px"
                    onError={handleImgError}
                    style={{
                      borderRadius: "50%",
                      objectFit: "cover",
                      border: "2px solid var(--bg, #0a0612)",
                    }}
                  />
                </div>
                <span
                  style={{
                    fontSize: 10,
                    color: "var(--muted, #999)",
                    maxWidth: 64,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    textAlign: "center",
                  }}
                >
                  {s.author?.split(" ")[0] || "..."}
                </span>
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Filter tabs — same pill shape/metrics (99px radius, 6px 14px padding, 11px/600
            weight) as Feed's and Network's content-filter chips, so it reads as the same
            control across the app; keeps BTS's own established pink/gold gradient fill
            for the active state rather than borrowing another page's accent color. */}
        <div className="filter-scroll-row" role="tablist" aria-label="BTS content filter" style={{ padding: "22px 14px 4px" }}>
          {FILTER_TABS.map((t) => (
            <button
              type="button"
              key={t}
              role="tab"
              aria-selected={activeFilter === t}
              onClick={() => setActiveFilter(t)}
              style={{
              padding: "6px 14px",
              minHeight: 44,
                borderRadius: 99,
                border: activeFilter === t ? "1.5px solid rgba(255,20,147,0.4)" : "1px solid rgba(255,255,255,0.08)",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
                flexShrink: 0,
                transition: "all .15s",
                background: activeFilter === t ? activePill : "rgba(255,255,255,0.06)",
                color: activeFilter === t ? "#fff" : "var(--text)",
              }}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Feed */}
        <div
          className="moments-feed"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            padding: "12px 14px",
          }}
        >
          {filteredStories.map((s) => {
            const isRevealed = revealedNsfw.has(String(s.id));
            const isNsfw = s.nsfw && !isRevealed;

            return (
              <div
                key={s.id}
                style={{
                  ...gridCardStyle,
                  background: "var(--card, rgba(255,255,255,0.05))",
                  borderRadius: 16,
                  overflow: "hidden",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                {/* User header */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "12px 12px 0",
                  }}
                >
                  <Image
                    src={s.avatar}
                    alt={`${s.author || "Creator"}'s avatar`}
                    width={32}
                    height={32}
                    onError={handleImgError}
                    style={{
                      borderRadius: "50%",
                      objectFit: "cover",
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: "var(--text, #fff)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {s.author}
                    </div>
                    <div style={{ fontSize: 10, color: "var(--muted, #999)" }}>
                      {typeof s.ts === "number" ? timeAgo(s.ts) : s.time || "now"}
                    </div>
                  </div>
                </div>

                {/* Image area */}
                {(s.type === "voice" && (s.mediaUrl || s.media_url)) && (
                  <div style={{ marginTop: 8, padding: 12, borderRadius: 14, background: "rgba(255,215,0,0.08)", border: "1px solid rgba(255,215,0,0.2)" }}>
                    <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 6 }}><EmojiIcon e="🎤" /> Voice moment</div>
                    <audio controls preload="metadata" src={s.mediaUrl || s.media_url} style={{ width: "100%" }} />
                    {s.transcript && (
                      <details style={{ fontSize: 11, color: "var(--text2)", marginTop: 6 }}>
                        <summary style={{ cursor: "pointer" }}>Transcript</summary>
                        <div style={{ marginTop: 4, lineHeight: 1.5 }}>{s.transcript}</div>
                      </details>
                    )}
                  </div>
                )}
                <div
                  className="bts-photo-wrap"
                  style={{ position: "relative", marginTop: 8, width: "100%", maxWidth: "100%", aspectRatio: "1", overflow: "hidden" }}
                >
                  <Image
                    src={s.img || s.avatar}
                    alt="Behind the scenes photo"
                    fill
                    sizes="(max-width: 600px) 50vw, 300px"
                    className="bts-photo"
                    onError={handleImgError}
                    style={{
                      objectFit: "cover",
                      filter: isNsfw ? "blur(26px) brightness(0.7)" : "none",
                      transition: "filter 0.3s",
                    }}
                  />

                  {/* Audit fix (2026-09-08): this card already shows the
                      same timestamp in the header, right under the author's
                      name (line ~501) — this floating badge on the photo
                      duplicated it verbatim (same s.ts/s.time value), so
                      every BTS card showed "12m ago" twice at once. Removed
                      the redundant copy; the header's is the single source. */}

                  {/* NSFW blur overlay */}
                  {isNsfw && (
                    <button
                      onClick={() => toggleNsfw(String(s.id))}
                      onPointerDown={(e) => e.stopPropagation()}
                      style={{
                        position: "absolute",
                        inset: 0,
                        zIndex: 5,
                        background: "rgba(10,6,18,0.45)",
                        border: "none",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ fontSize: 24, fontWeight: 800, color: "#FF8A80" }}>18+</div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#fff", letterSpacing: 0.03 }}>
                        NSFW content
                      </div>
                      <div style={{ fontSize: 10, color: "rgba(255,255,255,0.7)" }}>Tap to reveal</div>
                    </button>
                  )}
                </div>

                {/* Caption */}
                <div style={{ padding: "10px 12px 0" }}>
                  <div
                    style={{
                      fontSize: 12,
                      color: "var(--text, #eee)",
                      lineHeight: 1.4,
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {s.text || "A creative moment captured."}
                  </div>
                </div>

                {/* Action bar — one evenly-distributed row of like/comment/share/
                    views so every card reads clean at the bottom (no duplicate rows). */}
                {(() => {
                  const views = typeof s.views === "number"
                    ? s.views
                    : 50 + (s.likes || 0) * 8 + (s.comments || 0) * 15;
                  const fmt = (n: number) => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "") + "K" : String(n);
                  const itemStyle: React.CSSProperties = {
                    flex: 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 5,
                    padding: "11px 0",
                    borderRadius: 10,
                    border: "none",
                    background: "transparent",
                    color: "var(--muted, #999)",
                    fontSize: 16,
                    fontWeight: 700,
                    cursor: "pointer",
                    transition: "background 0.2s, color 0.2s",
                    whiteSpace: "nowrap",
                  };
                  return (
                    <div style={{ display: "flex", alignItems: "stretch", gap: 2, padding: "2px 8px 10px", borderTop: "1px solid rgba(255,255,255,0.05)", marginTop: 8 }}>
                      <button onClick={() => handleLike(s)} aria-label="Like" style={{ ...itemStyle, background: s.liked ? "rgba(255,215,0,0.15)" : "transparent", color: s.liked ? "var(--gold)" : "var(--muted, #999)" }}>
                        <span aria-hidden="true" style={{ fontSize: 17 }}>{s.liked ? "✦" : "✧"}</span>{fmt(s.likes || 0)}
                      </button>
                      <button
                        onClick={() => { setCommentingId(commentingId === s.id ? null : s.id); setCommentDraft(""); }}
                        aria-label="Comment"
                        style={{ ...itemStyle }}
                      >
                        <span aria-hidden="true" style={{ fontSize: 17 }}>✎</span>{fmt(s.comments || 0)}
                      </button>
                      <button onClick={() => handleShare(s)} aria-label="Share" style={{ ...itemStyle }}>
                        <span aria-hidden="true" style={{ fontSize: 17 }}>↗</span>Share
                      </button>
                      <div style={{ ...itemStyle, cursor: "default" }} title="Views" aria-label="Views">
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.75 }}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                        {fmt(views)}
                      </div>
                    </div>
                  );
                })()}

                {commentingId === s.id && (
                  <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "0 12px 12px" }}>
                    <input
                      className="inp"
                      aria-label={`Write a comment on ${s.author?.split(" ")[0] || "this"}'s moment`}
                      placeholder="Write a comment…"
                      value={commentDraft}
                      autoFocus
                      onChange={(e) => setCommentDraft(e.target.value)}
                      onKeyDown={(e) => {
                      if (e.key === "Enter") submitComment(s);
                      // Escape cancels the inline comment box (it previously had
                      // no dismissal path at all).
                      else if (e.key === "Escape") { e.preventDefault(); setCommentingId(null); setCommentDraft(""); }
                    }}
                      style={{ flex: 1, margin: 0, borderRadius: 99, padding: "10px 14px", fontSize: 13 }}
                    />
                    <button
                      onClick={() => submitComment(s)}
                      disabled={!commentDraft.trim() || sendingComment}
                      aria-label="Send comment"
                      style={{ width: 44, height: 44, flexShrink: 0, borderRadius: "50%", border: "none", background: commentDraft.trim() ? pinkGradient : "rgba(255,255,255,0.06)", color: commentDraft.trim() ? "#fff" : "rgba(255,255,255,0.25)", cursor: commentDraft.trim() ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", opacity: sendingComment ? 0.6 : 1 }}
                    >
                      <FiArrowLeft size={16} style={{ transform: "rotate(180deg)" }} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {/* Empty state */}
          {filteredStories.length === 0 && (
            <div
              style={{
                width: "100%",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "60px 20px",
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: "50%",
                  background: "rgba(255,20,147,0.1)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <FiCamera size={32} color="rgba(255,20,147,0.4)" />
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text, #fff)" }}>
                No moments yet
              </div>
              <div style={{ fontSize: 12, color: "var(--muted, #999)", textAlign: "center", maxWidth: 240 }}>
                Snap a behind-the-scenes moment to light up this feed
              </div>
              <button
                onClick={handleSnap}
                style={{
                  marginTop: 8,
                  padding: "10px 24px",
                  borderRadius: 12,
                  border: "none",
                  background: pinkGradient,
                  backgroundSize: "400% 400%",
                  animation: "lavaFlow 8s ease-in-out infinite",
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <FiCamera size={14} />
            Snap Moment
              </button>
              <button
                onClick={() => DEMO_MODE ? showToast("BTS recording is unavailable in this demo.") : (rec.recording ? rec.stop() : rec.start("voice"))}
                disabled={DEMO_MODE || rec.sending}
                style={{
                  marginTop: 8,
                  marginLeft: 8,
                  padding: "10px 20px",
                  borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.18)",
                  background: rec.recording ? "#ff3b30" : "rgba(255,255,255,0.06)",
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: rec.sending ? "default" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                {rec.recording ? <FiSquare size={14} /> : <FiMic size={14} />}
                {rec.recording ? `Stop ${rec.fmt(rec.recordSecs * 1000)}` : "Voice Moment"}
              </button>
            </div>
          )}
        </div>
      </div>

      <Nav active="bts" onNavigate={showScreen} onHamburgerToggle={openHamburger} unreadCount={unreadNotificationCount} />
    </div>
  );
});

export default BtsScreen;
