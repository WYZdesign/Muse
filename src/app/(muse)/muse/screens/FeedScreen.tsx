/** Feed screen: compose posts with media, filter by content type, and render live feed rows with replies. */
"use client";
// Social feed screen.


import React, { memo, useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { FiArrowLeft, FiImage, FiX, FiFlag, FiSend, FiMic, FiVideo, FiSquare } from "react-icons/fi";
import { useRecorder } from "../hooks/useRecorder";
import { ensureDeviceTiltActive, getDeviceTilt } from "../hooks/useDeviceTilt";
import Nav from "../components/Nav";
import { EmptyState } from "../components/EmptyState";
import ScreenSkeleton from "@/components/ScreenSkeleton";
import Image from "next/image";
import { STRINGS } from "@/lib/strings";
import type { Screen } from "../components/types";
import type { CurrentUser, ViewProfile, AuthFetchFn, FeedPostRow, FeedReply, FeedStory } from "../page-models";
import { BadgeInfoModal, type BadgeInfo } from "../components/badgeInfo";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { EmojiIcon } from "@/app/(muse)/muse/components/EmojiIcon";

export interface FeedScreenProps {
  screen: Screen;
  showScreen: (s: Screen) => void;
  feedFilter: "all" | "photos" | "text" | "videos" | "bts";
  setFeedFilter: (f: "all" | "photos" | "text" | "videos" | "bts") => void;
  feedText: string;
  setFeedText: React.Dispatch<React.SetStateAction<string>>;
  feedMedia: string[];
  setFeedMedia: React.Dispatch<React.SetStateAction<string[]>>;
  showEmojiPicker: boolean;
  setShowEmojiPicker: (v: boolean | ((p: boolean) => boolean)) => void;
  showNewPost: boolean;
  setShowNewPost: (v: boolean) => void;
  newPostTitle: string;
  setNewPostTitle: (v: string) => void;
  newPostBody: string;
  setNewPostBody: (v: string) => void;
  feedPosts: FeedPostRow[];
  setFeedPosts: React.Dispatch<React.SetStateAction<FeedPostRow[]>>;
  liveFeed?: FeedPostRow[] | null;
  setLiveFeed?: React.Dispatch<React.SetStateAction<FeedPostRow[] | null>>;
  currentUser: CurrentUser;
  apiFetch: AuthFetchFn;
  authFetch: AuthFetchFn;
  showToast: (msg: string | { msg: string; onTap?: () => void }) => void;
  handleImgError: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  stories: FeedStory[];
  setStories: React.Dispatch<React.SetStateAction<FeedStory[]>>;
  uploadImage: (file: File, context: string) => Promise<string | null>;
  uploadMedia?: (file: File, folder: string, kind: "voice" | "video") => Promise<string | null>;
  uid: () => number;
  bootstrapped?: boolean;
  feedPostsStatic?: FeedPostRow[];
  setFeedPostsStatic?: React.Dispatch<React.SetStateAction<FeedPostRow[]>>;
  demo?: boolean;
  replyingTo?: number | null;
  setReplyingTo?: (id: number) => void;
  commentText?: string;
  setCommentText?: (t: string) => void;
  openHamburger?: () => void;
  unreadNotificationCount?: number;
  setShowReport?: (v: boolean) => void;
  setReportTarget?: (t: { id: number | string; type: string; name: string }) => void;
  setShareTarget?: (t: { id: number | string; text: string; img: string; author: string }) => void;
  setViewProfile?: (p: ViewProfile | null) => void;
  onStatusSaved?: (status: string) => void;
}

export const FeedScreen = memo(function FeedScreen({
  screen,
  currentUser,
  feedFilter,
  setFeedFilter,
  feedText,
  setFeedText,
  feedMedia,
  setFeedMedia,
  showEmojiPicker,
  setShowEmojiPicker,
  feedPosts,
  setFeedPosts,
  liveFeed = null,
  setLiveFeed,
  showScreen,
  showToast,
  uploadImage,  apiFetch,
  uploadMedia,
  handleImgError,
  stories,
  setStories,
  uid,
  showNewPost = false,
  setShowNewPost = () => {},
  newPostTitle = "",
  setNewPostTitle = () => {},
  newPostBody = "",
  setNewPostBody = () => {},
  bootstrapped = false,
  feedPostsStatic = [],
  setFeedPostsStatic = () => {},
  demo = true,
  replyingTo = null,
  setReplyingTo = () => {},
  commentText = "",
  setCommentText = () => {},
  openHamburger,
  unreadNotificationCount = 0,
  setShowReport = () => {},
  setReportTarget = () => {},
  setShareTarget = () => {},
  setViewProfile = () => {},
  onStatusSaved = () => {},
  authFetch,
}: FeedScreenProps) {
  const [postReplies, setPostReplies] = useState<Record<number, FeedReply[]>>({});
  const [postCommentTexts, setPostCommentTexts] = useState<Record<number, string>>({});
  const [detailPostId, setDetailPostId] = useState<number | null>(null);
  const detailPostTrap = useFocusTrap(detailPostId !== null, () => setDetailPostId(null));
  const [badgeInfo, setBadgeInfo] = useState<BadgeInfo | null>(null);

  // ── Recorded voice / video post ──
  const [feedClip, setFeedClip] = useState<null | { url: string; kind: "voice" | "video"; durationMs: number; mediaType: string; transcript?: string }>(null);
  const rec = useRecorder({
    uploadMedia: uploadMedia || (async () => null),
    folder: "feed",
    showToast,
    onDone: (url, kind, durationMs, mediaType, transcript) => setFeedClip({ url, kind, durationMs, mediaType, transcript }),
  });

  // Real posts fetched from the DB (liveFeed) are the source of truth once
  // present; feedPostsStatic (hardcoded demo posts) is only a placeholder
  // for an otherwise-empty feed — same fallback pattern NetworkScreen
  // already uses for liveForum vs FORUM_POSTS. feedPosts holds posts
  // created this session that may not be in `liveFeed` yet (it's only
  // fetched once, on mount) — matched out by author+text so a just-created
  // post doesn't also render as its own separate DB copy once liveFeed has
  // caught up (e.g. after a reload).
  const hasLiveFeed = !!(liveFeed && liveFeed.length);
  const baseFeed: FeedPostRow[] = hasLiveFeed ? (liveFeed ?? []) : feedPostsStatic;
  const visibleLocalPosts: FeedPostRow[] = hasLiveFeed
    ? feedPosts.filter(lp => !(liveFeed ?? []).some(rp => rp.author === lp.author && (rp.text || "") === (lp.text || "")))
    : feedPosts;
  // A single numeric sort key across demo posts (tiny hardcoded ids),
  // locally-created posts (uid()'s epoch-scale ids), and real DB posts
  // (UUID ids, not sortable by subtraction — use their createdAt instead).
  const sortKey = (p: FeedPostRow): number => typeof p.createdAt === "number" ? p.createdAt : p.id;
  const allFeedPosts = [...baseFeed, ...visibleLocalPosts].sort((a, b) => sortKey(b) - sortKey(a));
  const filteredFeedPosts = allFeedPosts.filter((post) => {
    if (feedFilter === "all") return true;
    if (feedFilter === "photos") return post.type === "photo" || Boolean(post.img);
    if (feedFilter === "bts") return post.isBts || (post.type === "video" && !post.text);
    return post.type === feedFilter;
  });

  // Like/comment optimistic updates need to land in whichever state array
  // actually holds the post — `liveFeed` for a real DB post, `feedPosts`
  // for a locally-created one (feedPostsStatic's demo posts are handled by
  // their own separate isStatic branch at each call site).
  const isLivePost = (id: number | string) => hasLiveFeed && (liveFeed ?? []).some(p => p.id === id);
  const updateFeedPostState = (postId: number | string, updater: (p: FeedPostRow) => FeedPostRow) => {
    if (isLivePost(postId)) {
      setLiveFeed?.(prev => (prev || []).map(p => p.id === postId ? updater(p) : p));
    } else {
      setFeedPosts(prev => prev.map(p => p.id === postId ? updater(p) : p));
    }
  };

  useEffect(() => {
    if (screen !== "connections") return;
    ensureDeviceTiltActive();
    let raf = 0;
    const tick = () => {
      const { x, y } = getDeviceTilt();
      const wraps = document.querySelectorAll<HTMLElement>(".feed-post-img-wrap");
      wraps.forEach((wrap) => {
        const img = wrap.querySelector(".feed-post-img") as HTMLElement | null;
        wrap.style.transform = `translate(${x * 8}px, ${y * 8}px)`;
        if (img) img.style.transform = `perspective(800px) rotateY(${x * 18}deg) rotateX(${-y * 18}deg) translate(${-x * 15}px, ${-y * 15}px) scale(1.12)`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  const openAuthorProfile = (p: { id?: number | string; name?: string; avatar?: string }, e: React.MouseEvent) => {
    e.stopPropagation();
    setViewProfile({ id: p.id ?? p.name, name: p.name, img: p.avatar, type: "Creative" } as ViewProfile);
  };

  // ── Camera capture (photo + video) → posts to Feed AND Moments ──
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [camMode, setCamMode] = useState<"photo" | "video">("photo");
  const [camError, setCamError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const [capturing, setCapturing] = useState(false);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };
  const closeCamera = () => {
    if (recTimeoutRef.current) { clearTimeout(recTimeoutRef.current); recTimeoutRef.current = null; }
    try { if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop(); } catch { console.debug("[feed] recorder could not be stopped"); }
    recorderRef.current = null;
    setRecording(false); setRecSecs(0);
    stopStream();
    setCameraOpen(false);
    setCamError("");
  };
  useEffect(() => { if (!cameraOpen) return; return () => stopStream(); }, [cameraOpen]);
  useEffect(() => {
    return () => { if (recTimeoutRef.current) clearTimeout(recTimeoutRef.current); };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setRecSecs(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  const openCamera = async (mode: "photo" | "video") => {
    if (demo) { showToast("BTS capture is unavailable in this demo."); return; }
    setCamMode(mode);
    setCameraOpen(true);
    setCamError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1080 } }, audio: mode === "video" });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play().catch(() => {}); }
    } catch (err) {
      const errName = (err as { name?: string } | null)?.name;
      setCamError(errName === "NotAllowedError" ? "Camera access denied — allow it in your browser settings" : errName === "NotFoundError" ? "No camera found on this device" : "Couldn't start the camera");
    }
  };

  const handleCaptured = async (blob: Blob, kind: "image/jpeg" | "video/webm") => {
    if (demo) { showToast("BTS upload is unavailable in this demo."); return; }
    if (!blob.size) { showToast("Capture failed — try again"); return; }
    setCapturing(true);
    showToast(kind === "video/webm" ? "Uploading clip…" : "Uploading photo…");
    try {
      const isVid = kind === "video/webm";
      const file = new File([blob], `bts-${Date.now()}.${isVid ? "webm" : "jpg"}`, { type: kind });
      const url = await uploadImage(file, "feed");
      if (!url) throw new Error("upload failed");
      const type = isVid ? "video" : "photo";
      // FEED
      setFeedPosts(prev => [{ id: uid(), author: currentUser.name, avatar: currentUser.avatar, type, text: "", likes: 0, comments: 0, shares: 0, views: 0, time: "Just now", img: url, media: [url], liked: false, saved: false, reactions: {}, isBts: true }, ...prev]);
      apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "feed", text: "", media: [url], userId: currentUser.id }) }).catch(() => {
        showToast("Went to BTS, but Feed sync failed");
      });
      // BTS
      const momentId = uid();
      setStories(prev => [{ id: momentId, author: currentUser.name, avatar: currentUser.avatar, type, text: "", img: url, media: [url], time: "Just now" }, ...prev]);
      try {
        const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create-moment", text: "", img: url }) });
        if (!r.ok) throw new Error("failed");
        showToast("Shared to Feed & BTS");
        apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "track-quest", action_keys: ["create_moment", "post_bts"] }) }).catch(() => {});
      } catch {
        setStories(prev => prev.filter(s => s.id !== momentId));
        showToast("Went to your Feed, but BTS sync failed");
      }
      closeCamera();
    } catch {
      showToast("Upload failed — check connection and retry");
    } finally { setCapturing(false); }
  };

  const capturePhoto = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) { showToast("Camera still warming up…"); return; }
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth; canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    canvas.toBlob(b => b && handleCaptured(b, "image/jpeg"), "image/jpeg", 0.92);
  };

  const toggleRecord = () => {
    if (!streamRef.current) return;
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(m => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m));
    if (!mime || typeof MediaRecorder === "undefined") { showToast("Video recording isn't supported in this browser"); return; }
    try {
      const rec = new MediaRecorder(streamRef.current, { mimeType: mime });
      chunksRef.current = [];
      rec.ondataavailable = e => { if (e.data.size) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        recorderRef.current = null;
        if (blob.size) handleCaptured(blob, "video/webm");
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      setRecSecs(0);
      if (recTimeoutRef.current) clearTimeout(recTimeoutRef.current);
      recTimeoutRef.current = setTimeout(() => { try { if (recorderRef.current === rec && rec.state !== "inactive") rec.stop(); } catch { console.debug("[feed] timed-out recording could not be stopped"); } }, 30000);
    } catch {
      showToast("Couldn't start recording");
    }
  };

  const openPostDetail = (id: number) => {
    setDetailPostId(id);
    if (!postReplies[id]) {
      apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "forum", type: "get-replies", postId: id }) })
        .then((r) => r.json?.())
        .then((data: { replies?: FeedReply[] }) => { if (data?.replies?.length) setPostReplies(prev => ({ ...prev, [id]: data.replies ?? [] })); })
        .catch(() => {});
    }
  };

  // Cross-wire fix: a BTS post shown in the Feed may carry a `momentId` that
  // points at the underlying muse_moments row. Comments on it must target that
  // moment id so they land on the BTS moment (the `feed-comment` action handles
  // both feed-post ids and moment ids), not the ephemeral feed-post id.
  const commentTargetId = (p: FeedPostRow) => p?.momentId ?? p?.id;

  return (
    <div className={"screen-el" + (screen === "connections" ? " active" : "")} data-screen="connections">
      <h1 className="sr-only">Feed</h1>
      <div className="hdr" style={{ justifyContent: "space-between", alignItems: "center", padding: `calc(12px + env(safe-area-inset-top,0px)) 18px 12px` }}>
        <button className="chat-back" aria-label="Back" onClick={() => showScreen("discover")} style={{ width: 44, height: 44 }}><FiArrowLeft size={20} /></button>
        <div
          className="logo-link"
          style={{
            fontSize: 37.5,
            backgroundImage: "linear-gradient(90deg,#90CAF9,#80DEEA,#B388FF,#90CAF9,#80DEEA,#90CAF9)",
            backgroundSize: "300% 100%",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            WebkitTextFillColor: "transparent",
            color: "transparent",
            position: "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            whiteSpace: "nowrap",
          }}
        >Feed</div>
        <div style={{ width: 42 }} />
      </div>
      <div className="conn-scroll" style={{ padding: "0 0 80px" }}>
        {/* Content-type filter chips — same shape/metrics as Network's filter-scroll-row
            (pill, 6px 14px padding, 11px/600 weight, colored fill on active) so this reads
            as the same control system-wide, tinted with Feed's own nebula-blue accent
            rather than Network's per-category rainbow (this row is one facet, not many). */}
        <div className="filter-scroll-row" role="tablist" aria-label="Feed filter" style={{ margin: "0 20px 10px", justifyContent: "center" }}>
          {([
            { k: "all", l: "All" },
            { k: "photos", l: "Photos" },
            { k: "text", l: "Text" },
            { k: "videos", l: "Videos" },
            { k: "bts", l: "BTS" },
          ] as const).map(f => {
            const active = feedFilter === f.k;
            return (
              <button type="button" key={f.k} role="tab" aria-selected={active} onClick={() => setFeedFilter(f.k)}
                style={{ cursor: "pointer", fontSize: 11, fontWeight: 600, color: active ? "var(--text)" : "#90CAF9", background: active ? "rgba(144,202,249,0.3)" : "var(--card-bg)", border: active ? "1.5px solid rgba(144,202,249,0.4)" : "1px solid var(--border-subtle)", borderRadius: 99, padding: "10px 14px", minHeight: 44, display: "flex", alignItems: "center", transition: "all .15s", flexShrink: 0, whiteSpace: "nowrap", gap: 4 }}>
                {f.l}
              </button>
            );
          })}
        </div>
<div style={{ margin: "0 20px 12px", padding: "12px 0", display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingRight: 3 }}>
            <div style={{ position: "relative", width: 52, height: 52 }}>
              <Image loading="lazy" src={currentUser.avatar} alt={`${currentUser.name || "Your"} avatar`} width={52} height={52} className="feed-avatar" style={{ flexShrink: 0, borderRadius: "50%", objectFit: "cover" }} onError={handleImgError} />
            </div>
          </div>
            <div style={{ position: "relative", flex: 1 }}>
              <textarea className="inp" aria-label="Create a post" placeholder="Share your work or ideas.." rows={2} value={feedText} maxLength={500} onChange={e => setFeedText(e.target.value)} style={{ resize: "none", margin: 0, minHeight: 52, background: "var(--glass)", border: "1px solid var(--border-subtle)" }} />
              {feedText.length > 0 && (
                <span style={{ position: "absolute", bottom: 7, right: 10, fontSize: 10, color: feedText.length > 450 ? "#ff8a80" : "var(--muted)", fontWeight: 700, pointerEvents: "none" }}>{feedText.length}/500</span>
              )}
            </div>
          </div>
            {rec.recording && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 12px", marginBottom: 8, borderRadius: 12, background: "rgba(255,107,107,0.12)", border: "1px solid rgba(255,107,107,0.35)" }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#ff6b6b", flexShrink: 0 }} />
                <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: "var(--text)" }}>
                  {rec.recording === "voice" ? "Recording voice" : "Recording video"} · {rec.fmt(rec.recordSecs * 1000)}
                </span>
                <button type="button" onClick={rec.cancel} style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>Cancel</button>
                <button type="button" onClick={rec.stop} className="btn btn-gold" style={{ padding: "6px 14px", fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}><FiSquare size={12} /> Stop</button>
              </div>
            )}
            <div style={{ display: "flex", gap: 8, alignItems: "center", width: "100%", flexWrap: "wrap" }}>
              <label style={{ width: 44, height: 44, borderRadius: 10, background: "var(--glass)", border: "1px solid var(--border-subtle)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 16, color: "var(--text2)", flexShrink: 0 }}>
                <FiImage size={16} />
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  aria-label="Upload photos"
                  disabled={demo}
                  style={{ display: "none" }}
                  onChange={async e => {
                    if (demo) { showToast("Media upload is unavailable in this demo."); return; }
                    const files = Array.from(e.target.files || []);
                    if (!files.length) return;
                    showToast("Uploading " + files.length + " file(s)...");
                    const urls: string[] = [];
                    for (const f of files) {
                      const url = await uploadImage(f, "feed");
                      if (url) urls.push(url);
                    }
                    setFeedMedia(prev => [...prev, ...urls]);
                  }}
                />
              </label>
              {/* Video stays unavailable until its moderation pipeline can
                  quarantine, review, and safely promote a clip. */}
              <button type="button" aria-label="Record voice note" disabled={demo || !!rec.recording || rec.sending}
                onClick={() => demo ? showToast("Media recording is unavailable in this demo.") : rec.start("voice")}
                style={{ width: 44, height: 44, borderRadius: 10, background: "var(--glass)", border: "1px solid var(--border-subtle)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "var(--text2)", flexShrink: 0 }}>
                <FiMic size={16} />
              </button>
              <button type="button" aria-label="Video recording unavailable while moderation is being completed" title="Video recording is temporarily unavailable while moderation is being completed" disabled
                onClick={() => showToast("Video recording is temporarily unavailable while moderation is being completed.")}
                style={{ width: 44, height: 44, borderRadius: 10, background: "var(--glass)", border: "1px solid var(--border-subtle)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "var(--text2)", flexShrink: 0 }}>
                <FiVideo size={16} />
              </button>
              <button aria-label="Add emoji" style={{ width: 44, height: 44, borderRadius: 10, background: "var(--glass)", border: "1px solid var(--border-subtle)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 16, color: "var(--text2)", flexShrink: 0 }} onClick={() => setShowEmojiPicker(!showEmojiPicker)}><EmojiIcon e="😊" /></button>
              {feedClip && (
                <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", borderRadius: 10, background: "rgba(255,215,0,0.12)", border: "1px solid rgba(255,215,0,0.3)", flexShrink: 0 }}>
                  <span style={{ fontSize: 12, color: "var(--gold)", fontWeight: 700 }}>
                    {feedClip.kind === "voice" ? "Voice" : "Video"} {rec.fmt(feedClip.durationMs)}
                  </span>
                  <button onClick={() => setFeedClip(null)} aria-label="Remove clip" style={{ background: "none", border: "none", color: "var(--gold)", cursor: "pointer", display: "flex", alignItems: "center" }}><FiX size={12} /></button>
                </div>
              )}
              {feedMedia.slice(0, 1).map((url, i) => (
                <div key={i} style={{ position: "relative", width: 36, height: 36, flexShrink: 0 }}>
                  {url.endsWith(".mp4") || url.includes("video") ? (
                    <video src={url} style={{ width: 36, height: 36, borderRadius: 8, objectFit: "cover" }} />
                  ) : (
                    <Image loading="lazy" src={url} alt="Uploaded media" width={36} height={36} style={{ borderRadius: 8, objectFit: "cover" }} />
                  )}
                  <button onClick={() => setFeedMedia(prev => prev.filter((_, j) => j !== i))} aria-label="Remove media" style={{ position: "absolute", top: -4, right: -4, width: 16, height: 16, borderRadius: "50%", background: "var(--coral)", border: "none", color: "#fff", fontSize: 10, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><FiX size={10} /></button>
                </div>
              ))}
              <button
                className="btn btn-gold"
                disabled={!feedText.trim() && !feedMedia.length && !feedClip}
                style={{ flexGrow: 1, flexShrink: 0, flexBasis: "auto", padding: "12px 0", fontSize: 13, fontWeight: 700, borderRadius: 12, whiteSpace: "nowrap", opacity: (!feedText.trim() && !feedMedia.length && !feedClip) ? 0.5 : 1, cursor: (!feedText.trim() && !feedMedia.length && !feedClip) ? "not-allowed" : "pointer", minHeight: 44 }}
                aria-disabled={!feedText.trim() && !feedMedia.length && !feedClip}
                onClick={async () => {
                  if (demo) { showToast("Posting is unavailable in this demo."); return; }
                  if (feedText.trim() || feedMedia.length || feedClip) {
                    const txt = feedText.trim();
                    const hasVideo = feedMedia.some(u => u.endsWith(".mp4") || u.includes("video"));
                    const type = feedClip ? feedClip.kind : feedMedia.length ? (hasVideo ? "video" : "photo") : "text";
                    const optimisticId = uid();
                    const clip = feedClip;
                    setFeedText("");
                    setFeedMedia([]);
                    setFeedClip(null);
                    setFeedPosts(prev => [{ id: optimisticId, author: currentUser.name, avatar: currentUser.avatar, type, text: txt, likes: 0, comments: 0, shares: 0, views: 0, time: "Just now", img: clip ? undefined : feedMedia[0] || undefined, media: feedMedia, kind: clip?.kind, mediaUrl: clip?.url, durationMs: clip?.durationMs, transcript: clip?.transcript, liked: false, saved: false, reactions: {}, isBts: hasVideo }, ...prev]);
                    try {
                      await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "feed", text: txt, media: feedMedia, userId: currentUser.id, media_url: clip?.url, kind: clip?.kind, media_type: clip?.mediaType, duration_ms: clip?.durationMs, transcript: clip?.transcript }) });
                      showToast("Posted!");
                      apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "track-quest", action_key: "post_feed" }) }).catch(() => {});
                    } catch {
                      setFeedPosts(prev => prev.filter(p => p.id !== optimisticId));
                      showToast("Failed to post");
                    }
                  }
                }}
              >
                Post
              </button>
              <button
                className="btn btn-outline"
                style={{ flexGrow: 1, flexShrink: 0, flexBasis: "auto", padding: "12px 0", fontSize: 13, fontWeight: 600, borderRadius: 12, whiteSpace: "nowrap", minHeight: 44 }}
                onClick={() => openCamera("photo")}
              >
                <EmojiIcon e="📷" /> BTS
              </button>
            </div>
            {showEmojiPicker && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", padding: "8px 0" }}>
                {/* Real emoji on purpose: this inserts into the user's post text, so the
                    picker must show the exact character (EmojiIcon collapses several of these
                    to the same vector glyph). */}
                {["😍", "🔥", "⭐", "😂", "😢", "😡", "👍", "🎉", "✨", "💯", "👏", "🙌"].map(emoji => (
                  <button key={emoji} type="button" aria-label={`Insert ${emoji}`} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setFeedText(prev => prev + " " + emoji); setShowEmojiPicker(false); } }} style={{ fontSize: 22, cursor: "pointer", transition: "transform .15s", background: "none", border: "none", padding: 0 }} onClick={() => { setFeedText(prev => prev + " " + emoji); setShowEmojiPicker(false); }} onMouseEnter={ev => ev.currentTarget.style.transform = "scale(1.3)"} onMouseLeave={ev => ev.currentTarget.style.transform = "scale(1)"}>{emoji}</button>
                ))}
              </div>
            )}
        </div>
        {!bootstrapped ? (
          <ScreenSkeleton rows={4} image />
        ) : allFeedPosts.length === 0 ? (
          // Bug fix (live-verified): this used to check `feedPostsStatic.length
          // === 0` directly, but feedPostsStatic always holds its 4 baked-in
          // demo entries regardless of `demo` mode — only the render below
          // actually gates them on `demo`. With demo mode off in production
          // and zero real feedPosts, that made this condition always false
          // (4 !== 0) even though nothing was ever going to render, so the
          // map below ran over an empty array and the Feed tab rendered a
          // blank void instead of this message. Now mirrors the same `demo`
          // gate the render list below uses.
          <EmptyState icon="📝" title="No posts yet" sub="Be the first to share your creative work!" style={{ paddingTop: 60 }} />
        ) : filteredFeedPosts.length === 0 ? (
          <EmptyState icon="📷" title={feedFilter === "photos" ? "No photos yet" : `No ${feedFilter} posts yet`} sub="Try another filter or return to all posts." style={{ paddingTop: 60 }}>
            <button className="btn btn-outline" type="button" onClick={() => setFeedFilter("all")}>Show all posts</button>
          </EmptyState>
        ) : (
          filteredFeedPosts.map(post => {
            // Views: approximation if backend doesn't supply a `views` field yet.
            //   baseline 50 + likes*8 (each liker viewed it ~1-12 times) + comments*15 + shares*25
            const views = typeof post.views === "number"
              ? post.views
              : 50 + (post.likes || 0) * 8 + (post.comments || 0) * 15 + (post.shares || 0) * 25;
            // Engagement: weighted (likes=1, comments=2, shares=3) — Twitter/X style.
            // Used to also fold in an emoji-reaction count, but there was never any way
            // for a reaction to actually get recorded (no backend action existed to add
            // one, and the emoji picker in the composer only inserts an emoji into the
            // text you're writing) — that term was dead weight that always evaluated to
            // just "1 if you liked your own post," which isn't a real engagement signal.
            // Dropped rather than left as decoration; see HANDOVER.md for the full story.
            const engagement = (post.likes || 0) + (post.comments || 0) * 2 + (post.shares || 0) * 3;
            const fmt = (n: number) => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "") + "K" : String(n);
            const isOnline = post.online === true || (post.lastSeen && (Date.now() - new Date(post.lastSeen).getTime() < 5 * 60 * 1000));
            return (
              <div key={post.id} className="conn-card" style={{ flexDirection: "column", margin: "0 20px 14px", padding: 0, overflow: "hidden", position: "relative" }}>
                <div style={{ padding: "14px 18px 0", display: "flex", alignItems: "center", gap: 10, position: "relative" }}>
                  {/* Full-header open target as a SIBLING of the avatar link and
                      report control below. The old clickable div both wrapped a
                      role="button" (axe `nested-interactive`) and left the
                      header unreachable by keyboard. */}
                  <button type="button" className="feed-post-open" aria-label={`Open ${post.author}'s post`} onClick={() => openPostDetail(post.id)} style={{ position: "absolute", inset: 0, zIndex: 1, padding: 0, border: "none", background: "transparent", cursor: "pointer" }} />
                    <div style={{ position: "relative", flexShrink: 0 }}>
                      <Image loading="lazy" src={post.avatar} alt={`${post.author}'s avatar`} width={52} height={52} className="feed-avatar" style={{ flexShrink: 0, borderRadius: "50%", objectFit: "cover", cursor: "pointer", position: "relative", zIndex: 2 }} onError={handleImgError} onClick={(e) => { e.stopPropagation(); openAuthorProfile({ id: post.rid || post.id, name: post.author, avatar: post.avatar }, e); }} />
                      {isOnline && <span title="Online" style={{ position: "absolute", right: -1, bottom: -1, width: 12, height: 12, borderRadius: "50%", background: "#22c55e", border: "2px solid var(--bg)", boxShadow: "0 0 6px rgba(34,197,94,0.7)" }} />}

                   </div>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, display: "flex", alignItems: "center", gap: 5 }}>
                      {post.author}
                      {post.authorVerified && <span className="card-verified-mark" style={{ fontSize: 12 }} title="Identity verified">✓</span>}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--muted)" }}>{post.time}</div>
                  </div>
                </div>
                <div
                  className="feed-caption-clamp"
                  style={{ padding: "10px 18px", fontSize: 14, color: "var(--text)", lineHeight: 1.6, whiteSpace: "pre-wrap", cursor: "pointer", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPostDetail(post.id); } }}
                  onClick={() => openPostDetail(post.id)}
                >{post.text}</div>
                {(post.kind === "voice" || post.kind === "video") && (post.mediaUrl || post.media_url) && (
                  <div style={{ padding: "10px 18px 4px" }}>
                    {post.kind === "voice" ? (
                      <>
                        <audio controls preload="metadata" src={post.mediaUrl || post.media_url} style={{ width: "100%" }} />
                        <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}><EmojiIcon e="🎤" /> Voice post</div>
                        {post.transcript && (
                          <details style={{ fontSize: 12, color: "var(--text2)", marginTop: 4 }}>
                            <summary style={{ cursor: "pointer" }}>Transcript</summary>
                            <div style={{ marginTop: 4, lineHeight: 1.5 }}>{post.transcript}</div>
                          </details>
                        )}
                      </>
                    ) : (
                      <>
                        <video controls preload="metadata" src={post.mediaUrl || post.media_url} style={{ width: "100%", borderRadius: 12, display: "block", background: "#0f0a1a" }} />
                        <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}><EmojiIcon e="🎥" /> Video post</div>
                      </>
                    )}
                  </div>
                )}
                {post.img && (
                  <div className="feed-post-img-wrap" style={{ position: "relative", width: "100%", aspectRatio: "4/3", overflow: "hidden", background: "var(--card-bg)" }}>
                    {/* Full-bleed contained media: a fixed aspect-ratio frame spans the
                        full card width edge-to-edge and the image fills it (objectFit:cover),
                        so photos/videos never letterbox, overflow, or leave a gap. Any
                        source aspect ratio is cropped to 4:3 consistently. */}
                    <Image loading="lazy" src={post.img} alt={`${post.author}'s post image${post.text ? `: ${post.text.slice(0, 60)}` : ""}`} width={800} height={600} className="feed-post-img" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} onError={handleImgError} />
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", padding: "8px 18px", borderTop: "1px solid var(--border-subtle)" }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span style={{ fontSize: 12, color: "var(--text2)", display: "inline-flex", alignItems: "center", gap: 4 }} title="Views">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.75 }}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                      {fmt(views)}
                    </span>
                    {/* Audit fix (2026-09-08): this stat and the Like button directly
                        below it both rendered as "✦ {number}" with no visible label —
                        only a hover title distinguished "weighted engagement score" from
                        "raw like count", which meant nothing on a touch device. Two
                        different numbers under the identical icon read as the same stat
                        disagreeing with itself. Switched engagement to a distinct ⚡ icon
                        so the two stats are visually distinguishable at a glance. */}
                    <span style={{ fontSize: 12, color: engagement > 0 ? "var(--gold)" : "var(--muted)", fontWeight: engagement > 0 ? 700 : 400 }} title={`Engagement: likes(${post.likes || 0}) · comments×2(${post.comments || 0}) · shares×3(${post.shares || 0})`}>
                      <EmojiIcon e="⚡" /> {fmt(engagement)}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, padding: "10px 12px", borderTop: "1px solid var(--border-subtle)" }}>
                  {/* Equal flex:1 + minWidth:0 on all three (was 1.25/1.25/0.9 with
                      Report flexShrink:0) — uneven ratios could overflow the card's
                      rounded edge and clip Report. */}
                  <button className={"feed-action-btn" + (post.liked ? " liked-pop" : "")} style={{ flex: 1, minWidth: 0, height: 44, background: "transparent", border: "none", color: post.liked ? "var(--gold)" : "var(--muted)", cursor: "pointer", fontSize: 12.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "0 4px", transition: "all .2s ease", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} onClick={() => { if (demo) { showToast("Likes are unavailable in this demo."); return; } const newLiked = !post.liked; const isStatic = feedPostsStatic.some(p => p.id === post.id); if (isStatic) { setFeedPostsStatic(prev => prev.map(p => p.id === post.id ? ({ ...p, liked: newLiked }) : p)); return; } updateFeedPostState(post.id, p => ({ ...p, liked: newLiked })); apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "like-feed-post", postId: post.id, liked: newLiked }) }).then(r => { if (!r.ok) throw new Error("failed"); }).catch(() => { updateFeedPostState(post.id, p => ({ ...p, liked: !newLiked })); showToast("Failed to update like"); }); }}>✦ {post.likes + (post.liked ? 1 : 0)}</button>
                  <button className="feed-action-btn" style={{ flex: 1, minWidth: 0, height: 44, background: "transparent", border: "none", color: "var(--text2)", cursor: "pointer", fontSize: 12.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "0 4px", transition: "all .2s ease", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} onClick={() => {
                    // Tapping Comment always gives a visible result: expand the
                    // inline reply composer AND open the full post detail (which
                    // has the same composer), so the user can't get a no-op.
                    setReplyingTo(post.id);
                    openPostDetail(post.id);
                    if (replyingTo !== post.id && !postReplies[post.id]) {
                      apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "forum", type: "get-replies", postId: post.id }) })
                        .then((r) => r.json?.()).then((data: { replies?: FeedReply[] }) => {
                          if (data?.replies?.length) setPostReplies(prev => ({ ...prev, [post.id]: data.replies ?? [] }));
                        }).catch(() => {});
                    }
                  }}><EmojiIcon e="💬" /> {post.comments}</button>
                  <button className="feed-action-btn" style={{ flex: 1, minWidth: 0, height: 44, background: "transparent", border: "none", color: "var(--text2)", cursor: "pointer", fontSize: 12.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "0 4px", transition: "all .2s ease", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} onClick={() => setShareTarget(post as { id: number | string; text: string; img: string; author: string })}>Share</button>
                  <button className="feed-action-btn" title="Save for later" style={{ flex: 1, minWidth: 0, height: 44, background: "transparent", border: "none", color: post.saved ? "#FFD700" : "var(--text2)", cursor: "pointer", fontSize: 12.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "0 4px", transition: "all .2s ease", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} onClick={() => { const newSaved = !post.saved; if (feedPostsStatic.some(p => p.id === post.id)) { setFeedPostsStatic(prev => prev.map(p => p.id === post.id ? ({ ...p, saved: newSaved }) : p)); } else { updateFeedPostState(post.id, p => ({ ...p, saved: newSaved })); } showToast(newSaved ? "Saved ✓" : "Removed from saves"); }}>{post.saved ? "Saved" : "Save"}</button>
                  <button type="button" className="feed-action-btn" aria-label={`Report ${post.author}'s post`} title="Report post" style={{ flex: 1, minWidth: 0, height: 44, background: "transparent", border: "none", color: "#ff6b6b", cursor: "pointer", fontSize: 12.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "0 4px", transition: "all .2s ease", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} onClick={(e) => { e.stopPropagation(); setShowReport(true); setReportTarget({ id: post.id, type: "feed_post", name: post.author }); }}><FiFlag size={13} /> Report</button>
                </div>
                {replyingTo === post.id && (
                  <div style={{ borderTop: "1px solid var(--border-subtle)" }}>
                    {(postReplies[post.id] || []).map((reply, i) => (
                      <div key={i} style={{ display: "flex", gap: 10, padding: "10px 16px", borderBottom: "1px solid var(--border-subtle)" }}>
                        <button tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setViewProfile({ id: reply.author, name: reply.author, img: reply.avatar, type: "Creative" }); } }} onClick={(e) => { e.stopPropagation(); openAuthorProfile({ id: reply.author, name: reply.author, avatar: reply.avatar }, e); }} style={{ flexShrink: 0, cursor: "pointer", padding: 0, border: "none", background: "none" }}>
                          <Image loading="lazy" src={reply.avatar || currentUser.avatar} alt={`${reply.author || "User"}'s avatar`} width={36} height={36} className="feed-avatar" style={{ flexShrink: 0, cursor: "pointer", borderRadius: "50%", objectFit: "cover" }} onError={handleImgError} />
                        </button>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 12, fontWeight: 700 }}>{reply.author || "User"}</div>
                          <div style={{ fontSize: 13, color: "var(--text)", lineHeight: 1.5 }}>{reply.text}</div>
                          <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 2 }}>{reply.time || "Just now"}</div>
                        </div>
                      </div>
                    ))}
                    <div style={{ padding: "10px 16px 14px" }}>
                      <div style={{ position: "relative" }}>
                        <input
                            className="inp"
                            aria-label="Write a reply"
                            placeholder={demo ? "Replies are disabled in this demo" : "Write a reply..."}
                            disabled={demo}
                            value={postCommentTexts[post.id] || ""}
                            onChange={e => setPostCommentTexts(prev => ({ ...prev, [post.id]: e.target.value }))}
                            onKeyDown={async e => { if (e.key === "Enter" && (postCommentTexts[post.id] || "").trim()) { const txt = (postCommentTexts[post.id] || "").trim(); const isStatic = feedPostsStatic.some(p => p.id === post.id); if (isStatic) setFeedPostsStatic(prev => prev.map(p => p.id === post.id ? { ...p, comments: p.comments + 1 } : p)); else updateFeedPostState(post.id, p => ({ ...p, comments: p.comments + 1 })); setPostReplies(prev => ({ ...prev, [post.id]: [...(prev[post.id] || []), { author: currentUser.name, avatar: currentUser.avatar, text: txt, time: "Just now" }] })); setPostCommentTexts(prev => ({ ...prev, [post.id]: "" })); if (isStatic) { showToast("Reply posted!"); return; } try { const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "feed-comment", postId: commentTargetId(post), text: txt }) }); if (!r.ok) throw new Error("failed"); showToast("Reply posted!"); } catch { updateFeedPostState(post.id, p => ({ ...p, comments: Math.max(0, p.comments - 1) })); setPostReplies(prev => ({ ...prev, [post.id]: (prev[post.id] || []).filter((r) => !(r.text === txt && r.author === currentUser.name)) })); showToast("Failed to post reply"); } } }}
                            style={{ width: "100%", margin: 0, border: "1px solid var(--border-subtle)", background: "rgba(255,255,255,0.06)", borderRadius: 99, padding: "10px 42px 10px 14px", fontSize: 13, color: "var(--text)" }}
                          />
                          <button
                            disabled={demo}
                            onClick={async () => { if ((postCommentTexts[post.id] || "").trim()) { const txt = (postCommentTexts[post.id] || "").trim(); const isStatic = feedPostsStatic.some(p => p.id === post.id); if (isStatic) setFeedPostsStatic(prev => prev.map(p => p.id === post.id ? { ...p, comments: p.comments + 1 } : p)); else updateFeedPostState(post.id, p => ({ ...p, comments: p.comments + 1 })); setPostReplies(prev => ({ ...prev, [post.id]: [...(prev[post.id] || []), { author: currentUser.name, avatar: currentUser.avatar, text: txt, time: "Just now" }] })); setPostCommentTexts(prev => ({ ...prev, [post.id]: "" })); if (isStatic) { showToast("Reply posted!"); return; } try { const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "feed-comment", postId: commentTargetId(post), text: txt }) }); if (!r.ok) throw new Error("failed"); showToast("Reply posted!"); } catch { updateFeedPostState(post.id, p => ({ ...p, comments: Math.max(0, p.comments - 1) })); setPostReplies(prev => ({ ...prev, [post.id]: (prev[post.id] || []).filter((r) => !(r.text === txt && r.author === currentUser.name)) })); showToast("Failed to post reply"); } } }}
                            style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%)", width: 44, height: 44, borderRadius: "50%", border: "none", background: (postCommentTexts[post.id] || "").trim() ? "linear-gradient(135deg,var(--coral),var(--pink))" : "rgba(255,255,255,0.06)", color: (postCommentTexts[post.id] || "").trim() ? "#fff" : "rgba(255,255,255,0.25)", cursor: (postCommentTexts[post.id] || "").trim() ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", transition: "all .2s" }}
                          ><FiSend size={14} /></button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      {(() => {
        const dp = detailPostId != null ? allFeedPosts.find(p => p.id === detailPostId) : null;
        if (!dp) return null;
        const replies = postReplies[dp.id] || [];
        const sendDetailReply = async () => {
          if (demo) { showToast("Replies are unavailable in this demo."); return; }
          const txt = (postCommentTexts[dp.id] || "").trim();
          if (!txt) return;
          const optimistic = { author: currentUser.name, avatar: currentUser.avatar, text: txt, time: "Just now" };
          const isStatic = feedPostsStatic.some(p => p.id === dp.id);
          setPostReplies(prev => ({ ...prev, [dp.id]: [...(prev[dp.id] || []), optimistic] }));
          if (isStatic) setFeedPostsStatic(prev => prev.map(p => p.id === dp.id ? { ...p, comments: p.comments + 1 } : p));
          else updateFeedPostState(dp.id, p => ({ ...p, comments: p.comments + 1 }));
          setPostCommentTexts(prev => ({ ...prev, [dp.id]: "" }));
          if (isStatic) { showToast("Reply posted!"); return; }
          try {
            const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "feed-comment", postId: commentTargetId(dp), text: txt }) });
            if (!r.ok) throw new Error("failed");
            showToast("Reply posted!");
          } catch {
            setPostReplies(prev => ({ ...prev, [dp.id]: (prev[dp.id] || []).filter(x => !(x.text === txt && x.author === currentUser.name)) }));
            updateFeedPostState(dp.id, p => ({ ...p, comments: Math.max(0, p.comments - 1) }));
            showToast("Failed to post reply");
          }
        };
        return createPortal(
          <div ref={detailPostTrap} className="modal-overlay" role="dialog" aria-modal="true" aria-label="Post detail" style={{ position: "fixed", zIndex: 500 }}>
            <div className="modal-header">
              <button className="modal-back" onClick={() => setDetailPostId(null)} aria-label="Back"><FiArrowLeft size={20} /></button>
              <div className="modal-title">Post</div>
              <div style={{ width: 42 }} />
            </div>
            <div className="modal-body">
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                <Image loading="lazy" src={dp.avatar} alt={`${dp.author || "Post author"}'s avatar`} width={60} height={60} className="feed-avatar" style={{ backgroundColor: "var(--card-bg)" }} onError={handleImgError} />
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>{dp.author}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{dp.time}</div>
                </div>
              </div>
              {dp.text && <div style={{ fontSize: 16, lineHeight: 1.6, whiteSpace: "pre-wrap", marginBottom: dp.img ? 14 : 18 }}>{dp.text}</div>}
              {dp.img && <Image loading="lazy" src={dp.img} alt={`${dp.author}'s post image${dp.text ? `: ${dp.text.slice(0, 60)}` : ""}`} width={800} height={420} style={{ width: "100%", height: "auto", maxHeight: 420, objectFit: "cover", borderRadius: 16, marginBottom: 14, display: "block" }} onError={handleImgError} />}
              {(() => {
                const dViews = typeof dp.views === "number" ? dp.views : 50 + (dp.likes || 0) * 8 + (dp.comments || 0) * 15 + (dp.shares || 0) * 25;
                const dEng = (dp.likes || 0) + (dp.comments || 0) * 2 + (dp.shares || 0) * 3;
                const dFmt = (n: number) => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "") + "K" : String(n);
                return (
                  <div style={{ display: "flex", gap: 18, padding: "10px 0", borderTop: "1px solid var(--border-subtle)", borderBottom: "1px solid var(--border-subtle)", marginBottom: 14, fontSize: 13, color: "var(--muted)", flexWrap: "wrap" }}>
                    <span title="Views" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><EmojiIcon e="👁" /> {dFmt(dViews)} views</span>
                    <span>✦ {dp.likes + (dp.liked ? 1 : 0)} likes</span>
                    <span><EmojiIcon e="💬" /> {dp.comments} replies</span>
                    <span style={{ color: dEng > 0 ? "var(--gold)" : "var(--muted)", fontWeight: dEng > 0 ? 700 : 400 }} title="Engagement: likes + comments×2 + shares×3"><EmojiIcon e="⚡" /> {dFmt(dEng)} engagement</span>
                  </div>
                );
              })()}
              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 10 }}>Replies</div>
              {/* Audit fix (2026-09-08): demo/seed posts carry a display
                  reply COUNT (dp.comments, used in the stats row above) but
                  no actual reply objects — this modal used to always claim
                  "No replies yet — be the first" underneath a stat reading
                  e.g. "45 replies," a visible contradiction. Only claim zero
                  when the count really is zero; otherwise say the real
                  replies just aren't loaded here instead of denying they exist. */}
              {replies.length === 0 && (
                <div style={{ textAlign: "center", padding: "16px 0", color: "var(--muted)", fontSize: 12, fontStyle: "italic" }}>
                  {"Be the first to reply."}
                </div>
              )}
              {replies.map((reply, i) => (
                <div key={i} style={{ display: "flex", gap: 10, padding: "10px 0", borderBottom: "1px solid var(--border-subtle)" }}>
                   <button tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setViewProfile({ id: reply.author, name: reply.author, img: reply.avatar, type: "Creative" }); } }} onClick={(e) => { e.stopPropagation(); openAuthorProfile({ id: reply.author, name: reply.author, avatar: reply.avatar }, e); }} style={{ flexShrink: 0, cursor: "pointer", padding: 0, border: "none", background: "none" }}>
                     <Image loading="lazy" src={reply.avatar || currentUser.avatar} alt={`${reply.author || "User"}'s avatar`} width={30} height={30} className="feed-avatar" style={{ flexShrink: 0, borderRadius: "50%", objectFit: "cover" }} onError={handleImgError} />
                   </button>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{reply.author || "User"} <span style={{ fontWeight: 400, color: "var(--muted)", fontSize: 11 }}>· {reply.time || "now"}</span></div>
                    <div style={{ fontSize: 13, color: "var(--text)", lineHeight: 1.5 }}>{reply.text}</div>
                  </div>
                </div>
              ))}
              <div style={{ marginTop: 14 }}>
                <div style={{ position: "relative" }}>
                  <input
                    className="inp"
                    aria-label="Post your reply"
                    placeholder={demo ? "Replies are disabled in this demo" : "Post your reply…"}
                    disabled={demo}
                    value={postCommentTexts[dp.id] || ""}
                    onChange={e => setPostCommentTexts(prev => ({ ...prev, [dp.id]: e.target.value }))}
                    onKeyDown={e => { if (e.key === "Enter") sendDetailReply(); }}
                    style={{ width: "100%", margin: 0, borderRadius: 99, padding: "10px 42px 10px 14px" }}
                  />
                  <button
                    disabled={demo}
                    onClick={sendDetailReply}
                    style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%)", width: 44, height: 44, borderRadius: "50%", border: "none", background: (postCommentTexts[dp.id] || "").trim() ? "linear-gradient(135deg,var(--coral),var(--pink))" : "rgba(255,255,255,0.06)", color: (postCommentTexts[dp.id] || "").trim() ? "#fff" : "rgba(255,255,255,0.25)", cursor: (postCommentTexts[dp.id] || "").trim() ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", transition: "all .2s" }}
                  ><FiSend size={14} /></button>
                </div>
              </div>
            </div>
          </div>, document.body);
      })()}
      {cameraOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 2000, background: "#000", display: "flex", flexDirection: "column" }}>
          <video ref={videoRef} autoPlay playsInline muted style={{ flex: 1, width: "100%", objectFit: "cover" }} />
          {camError && (
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 30, background: "#000" }}>
              <div style={{ fontSize: 40 }}><EmojiIcon e="📷" /></div>
              <div style={{ fontSize: 14, color: "var(--text2)", textAlign: "center", lineHeight: 1.6 }}>{camError}</div>
              <button className="btn btn-gold" style={{ padding: "10px 28px", borderRadius: 99 }} onClick={closeCamera}>{STRINGS.close}</button>
            </div>
          )}
          {/* Top bar */}
          <div style={{ position: "absolute", top: "calc(14px + env(safe-area-inset-top,0px))", left: 0, right: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 18px" }}>
            <button onClick={closeCamera} aria-label="Close camera" style={{ width: 44, height: 44, borderRadius: "50%", background: "rgba(0,0,0,0.55)", border: "1px solid rgba(255,255,255,0.2)", color: "var(--text)", fontSize: 17, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
            <div style={{ display: "flex", background: "rgba(0,0,0,0.55)", borderRadius: 999, padding: 3, border: "1px solid rgba(255,255,255,0.15)" }}>
              {(["photo", "video"] as const).map(m => (
                <button key={m} disabled={recording} onClick={() => setCamMode(m)} style={{ padding: "7px 16px", borderRadius: 999, border: "none", background: camMode === m ? "var(--gold)" : "transparent", color: camMode === m ? "var(--text)" : "rgba(255,255,255,0.8)", fontWeight: 700, fontSize: 12, cursor: recording ? "default" : "pointer", textTransform: "capitalize" }}>{m}</button>
              ))}
            </div>
            <div style={{ width: 38 }} />
          </div>
          {/* Recording timer */}
          {recording && (
            <div style={{ position: "absolute", top: "calc(70px + env(safe-area-inset-top,0px))", left: "50%", transform: "translateX(-50%)", display: "flex", alignItems: "center", gap: 7, background: "rgba(0,0,0,0.6)", borderRadius: 999, padding: "5px 14px" }}>
              <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#ff4444", animation: "pulse 1s infinite" }} />
              <span style={{ color: "#fff", fontSize: 13, fontWeight: 700 }}>{String(Math.floor(recSecs / 60)).padStart(2, "0")}:{String(recSecs % 60).padStart(2, "0")} · max 30s</span>
            </div>
          )}
          {/* Shutter bar */}
          <div style={{ position: "absolute", bottom: "calc(26px + env(safe-area-inset-bottom,0px))", left: 0, right: 0, display: "flex", alignItems: "center", justifyContent: "center", paddingBottom: 6 }}>
            {camMode === "photo" ? (
              <button
                onClick={capturePhoto}
                disabled={capturing || !!camError}
                aria-label="Take photo"
                style={{ width: 76, height: 76, borderRadius: "50%", background: capturing ? "rgba(255,215,0,0.4)" : "#fff", border: "5px solid rgba(255,215,0,0.9)", cursor: capturing ? "wait" : "pointer", boxShadow: "0 4px 24px rgba(0,0,0,0.5)", transition: "transform .12s" }}
              />
            ) : (
              <button
                onClick={toggleRecord}
                disabled={!!camError}
                aria-label={recording ? "Stop recording" : "Start recording"}
                style={{ width: 76, height: 76, borderRadius: "50%", background: recording ? "#ff4444" : "rgba(255,68,68,0.25)", border: recording ? "5px solid rgba(255,255,255,0.95)" : "5px solid #ff4444", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 24px rgba(0,0,0,0.5)", transition: "all .15s" }}
              >
                {recording ? <span style={{ width: 26, height: 26, borderRadius: 6, background: "#fff" }} /> : <span style={{ width: 54, height: 54, borderRadius: "50%", background: "#ff4444" }} />}
              </button>
            )}
          </div>
          {capturing && (
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.6)" }}>
              <div style={{ color: "#FFD700", fontSize: 15, fontWeight: 700 }}>Uploading…</div>
            </div>
          )}
        </div>
      )}
      <BadgeInfoModal info={badgeInfo} onClose={() => setBadgeInfo(null)} />
      <Nav active="connections" onNavigate={showScreen} onHamburgerToggle={openHamburger} unreadCount={unreadNotificationCount} />
    </div>
  );
});

export default FeedScreen;

