/** Discover screen: the swipe deck of ranked profiles with filters, map, lightbox, and match overlay. */
"use client";
// Swipe discovery deck screen.


import React, { memo, useState, useEffect, useRef, useMemo } from "react";
import Image from "next/image";
import { FiSearch, FiSettings, FiCompass, FiZap, FiCamera, FiX, FiChevronRight, FiFilter, FiInfo } from "@/components/icons/muse-icons";
import Nav from "../components/Nav";
import MuseMap from "../components/MuseMap";
import { EmptyState } from "../components/EmptyState";
import type { Screen, LikeAnchor, Match } from "../components/types";
import { CITY_GEO } from "../components/types";
import type { DiscoveryProfile } from "../lib/discover-deck";
import type { CardAlbum } from "../hooks/useCardAlbumPhotos";
import type { CurrentUser, ViewProfile } from "../page-models";
import { distanceMiles, type GeoResult } from "@/app/muse-realtime";
import { PORTRAIT_IMG } from "../components/photoOrientation";
import { createSpatialScene } from "../hooks/useDeviceTilt";
import { attachSpatialDepth } from "../hooks/useSpatialDepth";
import { ZODIAC_GLYPH, MbtiIcon, LifePathIcon, ChineseZodiacIcon } from "../components/traitIcons";
import Lightbox from "../components/Lightbox";
import { useFocusTrap } from "../hooks/useFocusTrap";
// Tag description maps + the tap-to-detail popover, shared across every
// screen that shows these badges (extracted from here — Discover was the
// original home of this pattern — into badgeInfo.tsx so Musa/Profile can
// reuse the exact same maps and modal instead of drifting copies).
import { BadgeInfoModal } from "../components/badgeInfo";
import { EmojiIcon, Glyph } from "@/app/(muse)/muse/components/EmojiIcon";

import { FiArrowRight as GlArrowRight, FiCheck as GlCheck, FiChevronLeft as GlChevronLeft, FiChevronRight as GlChevronRight, FiSpark as GlSpark, FiStar as GlStar, FiX as GlX } from "@/components/icons/muse-icons";
// Discover deck cards: the shared DiscoveryProfile shape (demo + live-ranked
// rows) plus the fields only the live "discover-ranked" response carries
// (boosted / showOnline) and the creative side/skills shown by the card
// badges. `side` stays a plain string to keep the existing comparison below
// valid (normalizeProfile derives it via viewerSide), and `long` mirrors the
// GeoResult/CITY_GEO key even though the deck enrichment writes `lng`.
type DiscoverCard = DiscoveryProfile & {
  boosted?: boolean;
  showOnline?: boolean;
  skills?: string[];
  side?: string;
  long?: number;
};

/** The modal gallery state owned by page.tsx (matches its useState shape). */
type GalleryView = { profileId: string | number; name: string; photos: string[]; idx: number };

/** The discovery-preferences object owned by page.tsx. */
type DiscoveryPrefs = { ageMin: number; ageMax: number; distance: number; gender: string };

/** One result row from the global message/voice-note search. */
type MessageSearchResult = {
  id: string | number;
  peer?: { id?: string; name?: string; avatar?: string };
  kind?: string;
  text?: string;
  transcript?: string;
};

// The search rows build a partial chat target; page.tsx's openChat is typed
// for a full Match but only stores the value, so the props read it through
// this narrower shape.
type ChatLaunchTarget = {
  id?: string | number;
  name?: string;
  avatar?: string;
  messages?: Match["messages"];
};

export interface DiscoverScreenProps {
  screen: Screen;
  showScreen: (s: Screen) => void;
  showNsfw: boolean;
  openHamburger: () => void;
  unreadNotificationCount: number;
  setDiscoveryPrefs: React.Dispatch<React.SetStateAction<DiscoveryPrefs>>;
  showDiscoveryPrefs: boolean;
  setShowDiscoveryPrefs: (v: boolean) => void;
  showFilterModal: boolean;
  mapView: boolean;
  setMapView: (v: boolean | ((p: boolean) => boolean)) => void;
  filteredProfiles: DiscoverCard[];
  isLoading?: boolean;
  currentIdx: number;
  setCurrentIdx: (v: number | ((p: number) => number)) => void;
  boostActive: boolean;
  setBoostActive: (v: boolean) => void;
  setBoostEnd: (v: number) => void;
  discoverSearchOpen: boolean;
  setDiscoverSearchOpen: (v: boolean) => void;
  discoverSearch: string;
  setDiscoverSearch: (v: string) => void;
  myGeo: GeoResult;
  apiFetch: (url: string, opts?: RequestInit) => Promise<Response>;
  demo?: boolean;
  showToast: (msg: string | { msg: string; onTap?: () => void }) => void;
  doSwipe: (dir: "left" | "right" | "super") => void;
  setViewProfile: (p: ViewProfile | null) => void;
  viewProfile: ViewProfile | null;
  handleImgError: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  matches: Match[];
  setMatches: React.Dispatch<React.SetStateAction<Match[]>>;
  openChat(m: ChatLaunchTarget): void;
  setChatTarget: React.Dispatch<React.SetStateAction<Match | null>>;
  stories: unknown[];
  currentUser: CurrentUser;
  uid: () => number;
  safeSetItem?: (k: string, v: string) => void;
  safeRemoveItem?: (k: string) => void;
  onPointerDown?: (e: React.PointerEvent) => void;
  onPointerMove?: (e: React.PointerEvent) => void;
  onPointerUp?: (e: React.PointerEvent) => void;
  onPointerCancel?: (e: React.PointerEvent) => void;
  currentPhotoIdx?: number;
  setCurrentPhotoIdx?: (v: number | ((p: number) => number)) => void;
  cardScrolled?: boolean;
  setCardScrolled?: (v: boolean) => void;
  showNoteTooltip?: boolean;
  setShowNoteTooltip?: (v: boolean) => void;
  promptIdx?: number;
  setPromptIdx?: (v: number | ((p: number) => number)) => void;
  cardAlbumIdx?: number;
  setCardAlbumIdx?: (v: number) => void;
  cardAlbumPhotos?: string[];
  cardAlbums?: CardAlbum[];
  portfolioPhotoIdx?: number;
  setPortfolioPhotoIdx?: (v: number | ((p: number) => number)) => void;
  setLightboxPhotos?: (p: string[]) => void;
  setLightboxIdx?: (i: number | ((p: number) => number)) => void;
  showMatchMenu?: boolean;
  setShowMatchMenu?: (v: boolean | ((p: boolean) => boolean)) => void;
  doRewind?: () => void;
  canRewind?: boolean;
  doLikeWithNote?: (anchor?: LikeAnchor) => void;
  onAnchorLike?: (anchor: LikeAnchor) => void;
  isUnlimited?: boolean;
  dailyLikes?: number;
  superLikes?: number;
  galleryView?: GalleryView | null;
  setGalleryView?: React.Dispatch<React.SetStateAction<GalleryView | null>>;
  lightboxPhotos?: string[];
  lightboxIdx?: number;
  heroRef?: React.RefObject<HTMLDivElement | null>;
  likeLabelRef?: React.RefObject<HTMLDivElement | null>;
  nopeLabelRef?: React.RefObject<HTMLDivElement | null>;
  superLabelRef?: React.RefObject<HTMLDivElement | null>;
  cardScrollRef?: React.RefObject<HTMLDivElement | null>;
}

export const DiscoverScreen = memo(function DiscoverScreen({ screen, discoverSearchOpen, setDiscoverSearchOpen, discoverSearch, setDiscoverSearch, setShowDiscoveryPrefs, mapView, setMapView, boostActive, setBoostActive, setBoostEnd, apiFetch, demo = process.env.NEXT_PUBLIC_DEMO_MODE !== "false", showToast, safeSetItem = () => {}, safeRemoveItem = () => {}, filteredProfiles, openChat, isLoading = false, myGeo, currentIdx, setCurrentIdx, onPointerDown = () => {}, onPointerMove = () => {}, onPointerUp = () => {}, onPointerCancel = () => {}, currentPhotoIdx = 0, setCurrentPhotoIdx = () => {}, cardScrolled = false, setCardScrolled = () => {}, showNoteTooltip = false, setShowNoteTooltip = () => {}, promptIdx = 0, setPromptIdx = () => {}, cardAlbumIdx = 0, setCardAlbumIdx = () => {}, cardAlbumPhotos = [], cardAlbums = [], portfolioPhotoIdx = 0, setPortfolioPhotoIdx = () => {}, setLightboxPhotos = () => {}, setLightboxIdx = () => {}, showMatchMenu = false, setShowMatchMenu = () => {}, doRewind = () => {}, canRewind = false, doSwipe, doLikeWithNote = () => {}, isUnlimited = false, dailyLikes = 0, superLikes = 0, galleryView = null, setGalleryView = () => {}, lightboxPhotos = [], lightboxIdx = 0, showScreen, openHamburger, unreadNotificationCount, handleImgError, heroRef, likeLabelRef, nopeLabelRef, superLabelRef, cardScrollRef }: DiscoverScreenProps) {
  const [badgeInfo, setBadgeInfo] = useState<{ name: string; desc: string; icon: React.ReactNode; color: string } | null>(null);
  const [whyInfo, setWhyInfo] = useState<{ score: number; reasons: string[] } | null>(null);
  // Focus trap for the "Why this match?" popover. It already declared
  // role="dialog" aria-modal but never moved/trapped/restored focus. The hook
  // handles Tab containment and Escape-to-close (backdrop click also closes).
  const whyTrap = useFocusTrap<HTMLDivElement>(!!whyInfo, () => setWhyInfo(null));
  const [revealedNsfw, setRevealedNsfw] = useState<Set<string>>(new Set());
  // ═══ PHOTO LIKES (like the image, not the match) ═══
  const [photoLike, setPhotoLike] = useState<{ [url: string]: { liked: boolean; count: number } }>({});
  // Current hero photo URL for the top card (kept in sync so the spark counter
  // reflects exactly the photo being viewed).
  const topCard = filteredProfiles[currentIdx];
  // Memoised per-profile photo list. This used to be derived inside an inline
  // IIFE on every render of every card (dedupe → portrait/landscape split →
  // top-up to 4), recomputing identical work for all 3 mounted cards on every
  // state change (swipe index, NSFW reveal, hover, search…). The list only
  // depends on the profile, so it is computed once per deck change.
  const cardPhotos = useMemo(() => {
    const m = new Map<string, { photos: string[]; all: string[] }>();
    for (const profile of filteredProfiles) {
      const base: string[] = profile.photos?.length ? profile.photos : [profile.img];
      // Dedupe so no image repeats on a card; each slot is a distinct photo.
      const deduped: string[] = base.filter((p: string, i: number, a: string[]) => p && a.indexOf(p) === i);
      const portraitPics = deduped.filter((p: string) => !!PORTRAIT_IMG[p]);
      const landscapePics = deduped.filter((p: string) => !PORTRAIT_IMG[p]);
      const photos: string[] = [...portraitPics, ...landscapePics].slice(0, 4);
      if (photos.length < 4) {
        const used = new Set(photos);
        const extra = deduped.filter((p: string) => !used.has(p));
        photos.push(...extra.slice(0, Math.max(0, 4 - photos.length)));
      }
      m.set(String(profile.id), { photos, all: deduped });
    }
    return m;
  }, [filteredProfiles]);
  const topHeroSrc = (() => {
    const base: (string | undefined)[] = topCard?.photos?.length ? topCard.photos : [topCard?.img];
    return (base[currentPhotoIdx ?? 0]) || topCard?.img || "";
  })();

  // Warm the remaining photos for the top card so the first arrow tap does
  // not wait on a cold network fetch (the bucket sets no-cache).
  useEffect(() => {
    if (!topCard) return;
    const list = topCard.photos?.length ? topCard.photos : [topCard.img];
    const warmed: HTMLImageElement[] = [];
    for (const src of list.slice(0, 4)) {
      if (!src) continue;
      const im = document.createElement("img");
      im.src = src;
      warmed.push(im);
    }
    return () => { for (const im of warmed) im.src = ""; };
  }, [topCard]);

  const hdrRef = useRef<HTMLDivElement | null>(null);
  // Tap-outside-to-close for the expanded search bar (M9): the header
  // content fading back in is handled purely by CSS (.discover-hdr-title's
  // transition), this just flips the same state a second tap on the search
  // icon would.
  useEffect(() => {
    if (!discoverSearchOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (hdrRef.current && !hdrRef.current.contains(e.target as Node)) {
        setDiscoverSearchOpen(false);
        setDiscoverSearch("");
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDiscoverSearchOpen(false);
        setDiscoverSearch("");
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [discoverSearchOpen, setDiscoverSearchOpen, setDiscoverSearch]);

  // Global message search — matches message text AND voice-note transcripts
  // across all of the caller's conversations. Debounced, min 2 chars.
  const [msgResults, setMsgResults] = useState<MessageSearchResult[]>([]);
  useEffect(() => {
    const q = discoverSearch.trim();
    if (q.length < 2) { setMsgResults([]); return; }
    let cancelled = false;
    const t = window.setTimeout(() => {
      apiFetch("/api/muse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "search", type: "messages", query: q, limit: 8 }),
      })
        .then((r) => r.json())
        .then((d: { results?: { messages?: MessageSearchResult[] } }) => { if (!cancelled && d?.results) setMsgResults(d.results.messages || []); })
        .catch(() => { if (!cancelled) setMsgResults([]); });
    }, 300);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [discoverSearch, apiFetch]);

  useEffect(() => {
    if (!topHeroSrc || screen !== "discover") return;    let cancelled = false;
    apiFetch(`/api/muse?type=photo-likes&urls=${encodeURIComponent(topHeroSrc)}`).then(r => r.json()).then((d: { likedByMe?: Record<string, boolean>; counts?: Record<string, number> } | null) => {
      if (!cancelled && d) setPhotoLike(prev => ({ ...prev, [topHeroSrc]: { liked: !!d.likedByMe?.[topHeroSrc], count: d.counts?.[topHeroSrc] || 0 } }));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [topHeroSrc, screen, currentPhotoIdx]);

  const togglePhotoLike = async (url: string) => {
    if (!url) return;
    setPhotoLike(prev => ({ ...prev, [url]: { liked: !prev[url]?.liked, count: (prev[url]?.count || 0) + (prev[url]?.liked ? -1 : 1) } }));
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "toggle-photo-like", photoUrl: url }) });
      const d: { success?: boolean; liked: boolean; count: number } = await r.json();
      if (d.success) setPhotoLike(prev => ({ ...prev, [url]: { liked: d.liked, count: d.count } }));
    } catch { /* non-fatal */ }
  };

  const spatialCleanupRef = useRef<(() => void) | null>(null);

  // Flat tilt effect (runs immediately, cancelled when depth upgrade takes over)
  useEffect(() => {
    if (screen !== "discover") return;
    spatialCleanupRef.current = createSpatialScene(
      ".swipe-card.top-card",
      ".card-hero img",
      ".card-hero-info",
      { imgShift: 15, imgRotate: 18, infoShift: 15, containerShift: 8, scale: 1.12 }
    );
    return () => {
      spatialCleanupRef.current?.();
      spatialCleanupRef.current = null;
    };
  }, [screen]);

  // True depth-aware upgrade — cancels flat tilt when it takes over
  useEffect(() => {
    if (screen !== "discover") return;
    let detach: (() => void) | null = null;
    const t = setTimeout(() => {
      // Cancel flat tilt RAF before starting depth upgrade
      spatialCleanupRef.current?.();
      spatialCleanupRef.current = null;
      detach = attachSpatialDepth(".swipe-card.top-card", ".card-hero img");
    }, 50);
    return () => {
      clearTimeout(t);
      detach?.();
    };
  }, [screen, currentIdx]);

  return (
    <div className={"screen-el" + (screen === "discover" ? " active" : "")} data-screen="discover">
      <h1 className="sr-only">Discover</h1>
      <div className="discover-wrap">
        <div className="hdr" ref={hdrRef}>
          {/* Audit fix: opening search used to leave the title + spacer in
              place, so the input was squeezed into whatever width was left
              next to "Discover" instead of taking the full header. The
              title/spacer now live in their own element that smoothly
              collapses (opacity + max-width transition, not an abrupt
              mount/unmount) whenever search is open, letting the search row
              expand to fill the header; it fades/slides back in the same way
              on close. */}
          <div className={"discover-hdr-title" + (discoverSearchOpen ? " collapsed" : "")} aria-hidden={discoverSearchOpen}>
            <div className="logo-link" style={{ fontSize: "clamp(22px, 7vw, 37.5px)", flexShrink: 1, minWidth: 0, backgroundImage: "linear-gradient(90deg,#FFD700,#FF8C69,#FFB6C1,#FFD700,#FFA07A,#FFD700)", backgroundSize: "300% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", color: "var(--gold)", position: "static", left: "auto", top: "auto", transform: "none", animation: "lavaFlow 7s ease-in-out infinite,logoShimmer 4s ease-in-out infinite" }}>Discover</div>
          </div>
          <div className={"discover-hdr-actions" + (discoverSearchOpen ? " search-open" : "")} style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <button
              className="hdr-btn"
              style={{ width: 44, height: 44, flexShrink: 0 }}
              onClick={() => { if (discoverSearchOpen) { setDiscoverSearchOpen(false); setDiscoverSearch(""); } else { setDiscoverSearchOpen(true); } }}
              aria-label="Search"
            ><FiSearch size={16} /></button>
            {discoverSearchOpen && (
              <div style={{ display: "flex", alignItems: "center", gap: 6, flex: 1, minWidth: 0, animation: "fadeIn .25s ease" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 2, background: "rgba(255,255,255,0.1)", border: "1.5px solid rgba(255,255,255,0.12)", borderRadius: 14, padding: "3px 5px 3px 14px", flex: 1, minWidth: 0 }}>
                  <input className="inp search-input" aria-label="Search profiles" placeholder="Name, style, type, or city..." value={discoverSearch} onChange={e => setDiscoverSearch(e.target.value)} autoFocus style={{ margin: 0, padding: "8px 0", fontSize: 14, flex: 1, minWidth: 0, border: "none", background: "transparent", boxShadow: "none" }} />
                  {/* M7: this used to render a second, purely decorative search-icon
                      button here (it only blurred the input, didn't search or close
                      anything) alongside the real toggle button above — two magnifying
                      glasses on screen at once. Removed; the header button above already
                      handles open/close. */}
                  {discoverSearch.trim() && (
                    <button className="hdr-btn" aria-label="Clear search" title="Clear" style={{ width: 44, height: 44, borderRadius: "50%", flexShrink: 0, fontSize: 12 }} onClick={() => setDiscoverSearch("")}>
                      <FiX size={14} />
                    </button>
                  )}
                </div>
                {discoverSearch.trim() && (
                  <span style={{ fontSize: 11, fontWeight: 700, color: filteredProfiles.length ? "var(--gold)" : "#ff8a80", padding: "3px 9px", borderRadius: 99, background: "rgba(255,255,255,0.06)", whiteSpace: "nowrap", flexShrink: 0 }}>{filteredProfiles.length} {filteredProfiles.length === 1 ? "match" : "matches"}</span>
                )}
              </div>
            )}
            {discoverSearch.trim().length >= 2 && msgResults.length > 0 && (
              <div style={{ position: "absolute", top: "calc(100% + 4px)", left: 12, right: 12, zIndex: 80, background: "var(--panel-bg-solid, #0f0a1a)", border: "1px solid var(--border-subtle)", borderRadius: 14, padding: 8, maxHeight: 300, overflowY: "auto", boxShadow: "0 14px 34px rgba(0,0,0,0.55)" }}>
                <div style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: 0.5, padding: "4px 6px" }}>Messages &amp; voice notes</div>
                {msgResults.map((m) => (
                  <button key={m.id}
                    onClick={() => { setDiscoverSearch(""); setDiscoverSearchOpen(false); openChat({ id: m.peer?.id, name: m.peer?.name || "Chat", avatar: m.peer?.avatar, messages: [] }); }}
                    style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 6px", borderRadius: 10, border: "none", background: "transparent", color: "var(--text)", cursor: "pointer" }}>
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{m.peer?.name || "Conversation"}</div>
                    <div style={{ fontSize: 11, color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {m.kind === "voice" ? <><EmojiIcon e="🎤" /> </> : null}{String(m.text || m.transcript || "").slice(0, 70)}
                    </div>
                  </button>
                ))}
              </div>
            )}
            {!discoverSearchOpen && (
              <>
                <button className="hdr-btn" onClick={() => setShowDiscoveryPrefs(true)} style={{ width: 44, height: 44 }} aria-label="Discovery Preferences"><FiSettings size={16} /></button>
                <button className={"hdr-btn" + (mapView ? " hdr-btn-glow" : "")} onClick={() => setMapView(v => !v)} title="Map View" style={{ width: 44, height: 44 }} aria-label="Map View"><FiCompass size={16} /></button>
                <button className={"hdr-btn" + (boostActive ? " hdr-btn-glow" : "")} onClick={() => { if (boostActive) { setBoostActive(false); setBoostEnd(0); try { safeRemoveItem?.("muse_boost"); } catch { /* storage may be unavailable */ } showToast("Boost off"); return; } const end = Date.now() + 1800000; if (demo) { setBoostActive(true); setBoostEnd(end); try { safeSetItem?.("muse_boost", "" + end); } catch { /* storage may be unavailable */ } showToast("Demo boost on for 30 min — no real promotion was purchased."); return; } apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "boost" }) }).then((r) => { if (r.ok) { setBoostActive(true); setBoostEnd(end); try { safeSetItem?.("muse_boost", "" + end); } catch { /* storage may be unavailable */ } showToast("Boost on for 30 min!"); } else { r.json?.().then((d: { error?: string } | null) => showToast((d && (d.error || "Boost unavailable")) || "Boost unavailable")).catch(() => showToast("Boost unavailable")); } }).catch(() => showToast("Boost unavailable")); }} style={{ width: 44, height: 44 }} aria-label="Boost"><FiZap size={16} /></button>
              </>
            )}
          </div>
        </div>
        {mapView && <MuseMap filteredProfiles={filteredProfiles} myGeo={myGeo ? { lat: myGeo.lat, lng: myGeo.long } : undefined} onClose={() => setMapView(false)} />}
        {!mapView && (
          <>
            <div className="card-stack" role="region" aria-label="Swipe cards to discover creatives" aria-roledescription="card carousel">
              {isLoading && filteredProfiles.length === 0 && (
                Array.from({ length: 3 }).map((_, idx) => (
                  <div key={"skel-" + idx} className="swipe-card" style={{ position: idx === 0 ? "relative" : "absolute", top: idx === 0 ? 0 : idx * 10, left: 0, right: 0, opacity: idx === 0 ? 1 : 0.6, zIndex: 3 - idx, height: "100%", borderRadius: 24, overflow: "hidden", background: "linear-gradient(135deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02))" }}>
                    <div style={{ height: "76%", background: "linear-gradient(110deg, rgba(255,255,255,0.08) 8%, rgba(255,255,255,0.03) 18%, rgba(255,255,255,0.08) 33%)", backgroundSize: "200% 100%", animation: "skeletonPulse 1.6s ease-in-out infinite" }} />
                    <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
                      <div style={{ width: "55%", height: 22, borderRadius: 8, background: "linear-gradient(110deg, rgba(255,255,255,0.1) 8%, rgba(255,255,255,0.04) 18%, rgba(255,255,255,0.1) 33%)", backgroundSize: "200% 100%", animation: "skeletonPulse 1.6s ease-in-out infinite" }} />
                      <div style={{ width: "35%", height: 14, borderRadius: 6, background: "linear-gradient(110deg, rgba(255,215,0,0.14) 8%, rgba(255,215,0,0.05) 18%, rgba(255,215,0,0.14) 33%)", backgroundSize: "200% 100%", animation: "skeletonPulse 1.8s ease-in-out infinite" }} />
                      <div style={{ width: "28%", height: 12, borderRadius: 6, background: "rgba(255,255,255,0.07)" }} />
                    </div>
                  </div>
                ))
              )}
              {!isLoading && filteredProfiles.slice(currentIdx, currentIdx + 3).map((profile, idx) => {
                const isTop = idx === 0;
                return (
                  <div
                    key={profile.id}
                    className={"swipe-card" + (isTop ? " top-card" : "")}
                    style={{ zIndex: 3 - idx, transform: "scale(" + (Math.max(0.92, 1 - idx * 0.04)) + ")", pointerEvents: isTop ? "auto" : "none" }}
                    // The next two cards are visual depth cues only. Without
                    // hiding/inerting them, screen readers announce three full
                    // profiles and keyboard focus can land on controls beneath
                    // the active card.
                    aria-hidden={isTop ? undefined : true}
                    inert={isTop ? undefined : true}
                    onPointerDown={isTop ? onPointerDown : undefined}
                    onPointerMove={isTop ? onPointerMove : undefined}
                    onPointerUp={isTop ? onPointerUp : undefined}
                    onPointerCancel={isTop ? onPointerCancel : undefined}
                  >
                    {(() => {
                      // Photo list is memoised per profile (see cardPhotos above);
                      // only the ACTIVE card's carousel index is render state.
                      const cardPhotoSet = cardPhotos.get(String(profile.id));
                      const photos: string[] = cardPhotoSet?.photos || [profile.img];
                      const allPhotos: string[] = cardPhotoSet?.all || [profile.img];
                      // Only the active card owns carousel state. Depth cards must
                      // always render their cover image; sharing the active card's
                      // index made the next profile briefly show its second photo
                      // while the current card was swiped away.
                      const photoIdxForCard = isTop ? (currentPhotoIdx ?? 0) : 0;
                      const heroSrc = photos[photoIdxForCard] || profile.img;
                      const heroPortrait = !!PORTRAIT_IMG[heroSrc];
                      return (
                        <>
                          <div
                            className="card-hero"
                            ref={heroRef}
                          >
                            <Image
                              src={heroSrc}
                              alt={`Profile photo of ${profile.name}`}
                              fill
                              sizes="(max-width: 600px) 100vw, 400px"
                              draggable={false}
                              onError={handleImgError}
                              // The catalog bucket sends "private, no-cache", so the
                              // browser re-fetched a ~120KB JPEG on every arrow tap.
                              // Letting next/image proxy it means Vercel re-encodes to a
                              // small WebP and serves it with long-lived caching.
                              unoptimized
                              loading={isTop ? "eager" : "lazy"}
                              style={{ objectFit: "cover", objectPosition: heroPortrait ? "center top" : "center", background: "linear-gradient(160deg,#1a0a2e,#0a0612)", transition: "transform 0.15s ease-out, filter 0.3s ease", transformStyle: "preserve-3d", filter: profile.nsfw && !revealedNsfw.has(String(profile.id)) ? "blur(26px) brightness(0.7)" : "none" }}
                            />
                                        {profile.nsfw && !revealedNsfw.has(String(profile.id)) && (
                                          <button
                                            onClick={(e) => { e.stopPropagation(); setRevealedNsfw(prev => { const n = new Set(prev); n.add(String(profile.id)); return n; }); }}
                                            style={{ position: "absolute", inset: 0, zIndex: 5, background: "rgba(10,6,18,0.45)", border: "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, cursor: "pointer" }}
                              >
                                <div style={{ fontSize: 30, fontWeight: 800, color: "#ff8a80" }}>18+</div>
                                <div style={{ fontSize: 13, fontWeight: 700, color: "#fff", letterSpacing: 0.03 }}>NSFW content</div>
                                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.7)" }}>Tap to reveal</div>
                              </button>
                            )}
                            {/* M6: moved here from inside .card-hero-info (was bottom-of-card,
                                now top-left per Torreé's request) — absolutely positioned over
                                the hero photo instead of stacked in the info flex column. */}
                            {(() => {
                              // Demo-deck profiles (PROFILES in components/types.ts) carry a
                              // static `.score` seed but no `.matchScore` — fall back to it so
                              // the pill still renders when live-scored candidates aren't
                              // available (see round-37 audit: /api/muse/match returning 0
                              // candidates falls back to the demo deck, which was silently
                              // hiding the pill entirely).
                              const ms = Number(profile.matchScore ?? profile.score ?? 0);
                              const reasons = profile.matchReasons || [];
                              // Round 46: match-percentage badge removed from card top-left
                              // per Torreé's decluttering ask — it was a tappable pill that
                              // opened the "why this match?" popover, but the same popover is
                              // now reachable from the profile details below, and the card
                              // front reads cleaner without it.
                              return null;
                            })()}
                            <div className="card-shine" />
                            <div className="card-gradient" />
                            <div className="card-border" />
                          </div>
                          <div className={"card-hero-info" + (cardScrolled ? " hidden" : "")}>
                            <div className="card-hero-name">
                              {profile.name}
                              {profile.verified && <span className="card-verified-mark"><GlCheck aria-hidden="true" /></span>}
                              {profile.online && profile.showOnline !== false && <span className="card-online-dot" />}
                            </div>
                            {!!profile.boosted && (
                              <div className="card-hero-badge" style={{ background: "linear-gradient(135deg, rgba(255,215,0,0.28), rgba(233,30,99,0.28))", border: "1px solid rgba(255,215,0,0.55)", color: "#fff", fontWeight: 800, letterSpacing: 0.04 }}><EmojiIcon e="⚡" /> BOOSTED</div>
                            )}
                            <div className="card-hero-type">{profile.type}</div>
                            <div className="card-hero-loc">
                              {profile.loc && profile.loc !== "Unknown" && <span>{profile.loc}</span>}
                              {(() => {
                                const pLat = profile.lat ?? CITY_GEO[profile.loc]?.lat;
                                const pLong = profile.long ?? CITY_GEO[profile.loc]?.long;
                                if (myGeo && typeof pLat === "number" && typeof pLong === "number") {
                                  const d = distanceMiles({ lat: myGeo.lat, long: myGeo.long }, { lat: pLat, long: pLong });
                                  if (Number.isFinite(d)) return <span>{d < 1 ? "<1 mi" : `${Math.round(d)} mi`}</span>;
                                }
                                return null;
                              })()}
                            </div>
                            {(() => {
                              // 2026-09-15: decluttering pass (Torreé: "discover page seems
                              // cluttered"). Up to 6 badges (2 skills + zodiac + MBTI + life
                              // path + Chinese zodiac) used to render in one row on the card
                              // front — every profile front-loaded with a wall of small pills.
                              // Skills are the most professionally relevant to a creative-
                              // collab platform, so they lead; the rest fill up to a hard cap
                              // of 3 visible badges, with a "+N" pill for the remainder
                              // (tapping it, like everything else on the card front, just
                              // scrolls into the full profile details where all of this
                              // already lives in full).
                              const all: React.ReactNode[] = [];
                              profile.skills?.slice(0, 2).forEach((s: string) => all.push(<span key={"sk-" + s} className="card-hero-badge">{s}</span>));
                              if (profile.zodiac) all.push(<span key="zo" className="card-hero-badge">{ZODIAC_GLYPH[profile.zodiac] || <><GlSpark aria-hidden="true" /></>} {profile.zodiac}</span>);
                              if (profile.mbti) all.push(<span key="mb" className="card-hero-badge" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><MbtiIcon code={profile.mbti} size={11} /> {profile.mbti}</span>);
                              if (profile.lifePath) all.push(<span key="lp" className="card-hero-badge" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><LifePathIcon n={Number(profile.lifePath)} size={11} /> LP {profile.lifePath}</span>);
                              if (profile.chinese) all.push(<span key="cn" className="card-hero-badge" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><ChineseZodiacIcon animal={profile.chinese} size={11} /> {profile.chinese}</span>);
                              const shown = all.slice(0, 3);
                              const overflow = all.length - shown.length;
                              return (
                                <div className="card-hero-badges">
                                  {shown}
                                  {overflow > 0 && <span className="card-hero-badge" style={{ opacity: 0.7 }}>+{overflow}</span>}
                                </div>
                              );
                            })()}
                          </div>
                          {isTop && photos.length > 1 && (
                            <>
                              <button
                                className={"card-photo-zone card-photo-zone-left" + (cardScrolled ? " hidden" : "")}
                                tabIndex={0}
                                aria-label="Previous photo"
                                onPointerDown={(e) => e.stopPropagation()}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setCurrentPhotoIdx?.((p) => ((p ?? 0) > 0 ? (p as number) - 1 : photos.length - 1));
                                  }
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCurrentPhotoIdx?.((p) => ((p ?? 0) > 0 ? (p as number) - 1 : photos.length - 1));
                                }}
                              ><span className="card-photo-nav" aria-hidden="true"><GlChevronLeft aria-hidden="true" /></span></button>
                              <button
                                className={"card-photo-zone card-photo-zone-right" + (cardScrolled ? " hidden" : "")}
                                tabIndex={0}
                                aria-label="Next photo"
                                onPointerDown={(e) => e.stopPropagation()}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setCurrentPhotoIdx?.((p) => ((p ?? 0) + 1) % photos.length);
                                  }
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCurrentPhotoIdx?.((p) => ((p ?? 0) + 1) % photos.length);
                                }}
                              ><span className="card-photo-nav" aria-hidden="true"><GlChevronRight aria-hidden="true" /></span></button>
                            </>
                          )}
                          <div className={"card-photo-dots" + (cardScrolled || !isTop ? " hidden" : "")} aria-hidden={cardScrolled || undefined} inert={cardScrolled || undefined}>
                            {photos.map((_: string, i: number) => <button key={i} className={"card-photo-dot" + (i === currentPhotoIdx ? " active" : "")} aria-label={`Show photo ${i + 1}`} onClick={(e) => { e.stopPropagation(); setCurrentPhotoIdx?.(i); }} style={{ width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", padding: 0, cursor: "pointer" }}><span style={{ width: i === currentPhotoIdx ? 16 : 7, height: 7, borderRadius: i === currentPhotoIdx ? 4 : "50%", background: i === currentPhotoIdx ? "#FFD700" : "rgba(255,255,255,0.4)", transition: "all .25s", display: "block" }} /></button>)}
                          </div>
                          {isTop && (!profile.nsfw || revealedNsfw.has(String(profile.id))) && (
                            <button
                              className={"card-anchor-like-btn" + (cardScrolled ? " hidden" : "")}
                              style={{ top: 12, right: 12, display: "flex", alignItems: "center", gap: 5 }}
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => { e.stopPropagation(); togglePhotoLike(heroSrc); }}
                              aria-label={`Like photo ${(currentPhotoIdx ?? 0) + 1}`}
                            ><svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/></svg><span style={{ fontSize: 11, fontWeight: 700 }}>{photoLike[heroSrc]?.count || 0}</span></button>
                          )}
                          {showNoteTooltip && (
                            <div style={{ textAlign: "center", padding: "4px 16px 0", animation: "tooltipIn .4s ease" }}>
                              <div style={{ display: "inline-block", background: "rgba(255,215,0,0.12)", border: "1px solid rgba(255,215,0,0.25)", borderRadius: 10, padding: "8px 14px", fontSize: 12, color: "var(--text2)", maxWidth: 280 }}>
                                <EmojiIcon e="💬" /> <b>Send a note</b> with your like to stand out. Introduce yourself or mention why you want to connect.
                                <button aria-label="Dismiss note tip" onClick={() => { setShowNoteTooltip?.(false); safeSetItem?.("muse_note_seen", "1"); }} style={{ display: "block", width: "100%", minHeight: 44, marginTop: 6, background: "none", border: "none", color: "var(--gold)", fontSize: 11, cursor: "pointer", fontWeight: 600 }}>Got it</button>
                              </div>
                            </div>
                          )}
                          {isTop && (
                            <>
                              <div ref={likeLabelRef} className="label label-like" aria-hidden="true">YES</div>
                              <div ref={nopeLabelRef} className="label label-nope" aria-hidden="true" style={{ left: "auto", right: 20 }}>NOPE</div>
                              <div ref={superLabelRef} className="label label-super" aria-hidden="true">SUPER</div>
                            </>
                          )}
                          <div className="card-info-scroll" ref={cardScrollRef} onScroll={(e) => { if (isTop) { const scrollY = (e.target as HTMLElement)?.scrollTop || 0; setCardScrolled?.(scrollY > 10); } }}>
                            <div className="card-details">
                              {profile.prompts?.length > 0 && (
                                <div className="card-section">
                                  <div className="card-section-title">Prompts</div>
                                  <div className="card-prompts" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
                                    <button className="card-prompt-arrow" aria-label="Previous prompt" onClick={(e) => { e.stopPropagation(); setPromptIdx?.(prev => Math.max(0, (prev ?? 0) - 1)); }} style={{ opacity: (promptIdx ?? 0) > 0 ? 1 : 0.3 }}><GlChevronLeft aria-hidden="true" /></button>
                                    <div className="card-prompt-text">
                                      <div className="card-prompt-q">{profile.prompts[promptIdx ?? 0]?.q || ""}</div>
                                      <div className="card-prompt-a">{profile.prompts[promptIdx ?? 0]?.a || ""}</div>
                                    </div>
                                    <button className="card-prompt-arrow" aria-label="Next prompt" onClick={(e) => { e.stopPropagation(); setPromptIdx?.(prev => Math.min((profile.prompts.length - 1), (prev ?? 0) + 1)); }} style={{ opacity: (promptIdx ?? 0) < (profile.prompts.length - 1) ? 1 : 0.3 }}><GlChevronRight aria-hidden="true" /></button>
                                  </div>
                                </div>
                              )}
                              {profile.bio && <div className="card-section"><div className="card-section-title">About</div><div className="card-section-text">{profile.bio}</div></div>}
                              {profile.side === "industry" && <div className="card-section"><div className="card-section-title">Hiring</div><div className="card-section-tags"><span className="tag" style={{ borderColor: "rgba(100,181,246,0.4)", color: "#90caf9" }}>Industry — can book &amp; pay you</span></div></div>}
                              {profile.looking.length > 0 && <div className="card-section"><div className="card-section-title">Looking for</div><div className="card-section-text">{profile.looking.join(", ")}</div></div>}
                              <div className="card-section"><div className="card-section-title">Creative Style</div>
                                <div className="card-section-tags">{profile.styles.map(s => <span key={s} className="tag">{s}</span>)}</div>
                              </div>
                              <div className="card-section">
                                <div className="card-section-title">Personality</div>
                                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                  {profile.zodiac && <span className="tag" style={{ background: "rgba(212,165,255,0.12)", border: "1px solid rgba(212,165,255,0.25)", color: "var(--lavender)" }}>{({ Aries: "♈ Aries", Taurus: "♉ Taurus", Gemini: "♊ Gemini", Cancer: "♋ Cancer", Leo: "♌ Leo", Virgo: "♍ Virgo", Libra: "♎ Libra", Scorpio: "♏ Scorpio", Sagittarius: "♐ Sagittarius", Capricorn: "♑ Capricorn", Aquarius: "♒ Aquarius", Pisces: "♓ Pisces" } as Record<string, string>)[profile.zodiac] || profile.zodiac}</span>}
                                  {profile.mbti && <span className="tag" style={{ background: "rgba(255,215,0,0.1)", border: "1px solid rgba(255,215,0,0.2)", color: "var(--gold)", display: "inline-flex", alignItems: "center", gap: 5 }}><MbtiIcon code={profile.mbti} size={12} />{({ INTJ: "Architect", INTP: "Logician", ENTJ: "Commander", ENTP: "Debater", INFJ: "Advocate", INFP: "Mediator", ENFJ: "Protagonist", ENFP: "Campaigner", ISTJ: "Logistician", ISFJ: "Defender", ESTJ: "Executive", ESFJ: "Consul", ISTP: "Virtuoso", ISFP: "Adventurer", ESTP: "Entrepreneur", ESFP: "Entertainer" } as Record<string, string>)[profile.mbti] || profile.mbti} · {profile.mbti}</span>}
                                  {profile.chinese && <span className="tag" style={{ background: "rgba(255,138,128,0.1)", border: "1px solid rgba(255,138,128,0.2)", color: "var(--coral)", display: "inline-flex", alignItems: "center", gap: 5 }}><ChineseZodiacIcon animal={profile.chinese} size={12} /> {profile.chinese}</span>}
                                  {!!profile.lifePath && <span className="tag" style={{ background: "rgba(152,251,152,0.1)", border: "1px solid rgba(152,251,152,0.2)", color: "var(--mint)", display: "inline-flex", alignItems: "center", gap: 5 }}><LifePathIcon n={Number(profile.lifePath)} size={12} /> Life Path {profile.lifePath}</span>}
                                  {profile.connection && <span className="tag" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "var(--text2)" }}>{({ collab: "Collab", partner: "Partner", friend: "Friend", mentor: "Mentor" } as Record<string, string>)[profile.connection] || profile.connection}</span>}
                                </div>
                              </div>
                              {profile.zodiac && (
                                <div className="card-section">
                                  <div className="card-section-title">Astrology</div>
                                  <div className="card-section-text" style={{ lineHeight: 1.6 }}>
                                    <div style={{ marginBottom: 6 }}><strong style={{ color: "var(--lavender)" }}>{({ Aries: "♈ Aries, The Pioneer", Taurus: "♉ Taurus, The Builder", Gemini: "♊ Gemini, The Communicator", Cancer: "♋ Cancer, The Nurturer", Leo: "♌ Leo, The Performer", Virgo: "♍ Virgo, The Analyst", Libra: "♎ Libra, The Diplomat", Scorpio: "♏ Scorpio, The Strategist", Sagittarius: "♐ Sagittarius, The Explorer", Capricorn: "♑ Capricorn, The Achiever", Aquarius: "♒ Aquarius, The Visionary", Pisces: "♓ Pisces, The Dreamer" } as Record<string, string>)[profile.zodiac] || profile.zodiac}</strong></div>
                                    <div style={{ fontSize: 12, color: "var(--text2)" }}>{({ Aries: "Bold, ambitious, and always first to try something new. Natural leader energy.", Taurus: "Reliable, patient, and deeply creative. Values quality over quantity.", Gemini: "Versatile, expressive, and quick-witted. Thrives on variety.", Cancer: "Intuitive, emotional, and protective. Creates safe spaces for others.", Leo: "Creative, passionate, and generous. Natural performer and collaborator.", Virgo: "Analytical, practical, and detail-oriented. Brings precision to every project.", Libra: "Balanced, social, and artistic. Sees beauty in everything.", Scorpio: "Resourceful, brave, and passionate. Deep focus and intensity.", Sagittarius: "Generous, idealistic, and adventurous. Always exploring new horizons.", Capricorn: "Responsible, disciplined, and ambitious. Builds lasting things.", Aquarius: "Progressive, original, and independent. Thinks outside the box.", Pisces: "Compassionate, artistic, and intuitive. Feels deeply and creates freely." } as Record<string, string>)[profile.zodiac] || ""}</div>
                                  </div>
                                </div>
                              )}
                              <div className="card-section">
                                <div className="card-section-title">Portfolio</div>
                                {(() => {
                                  const albumPhotos = cardAlbumIdx > 0 ? cardAlbumPhotos : allPhotos;
                                  if (!albumPhotos.length) return <div style={{ fontSize: 12, color: "var(--muted)" }}>No portfolio photos</div>;
                                  const portIdx = Math.min(portfolioPhotoIdx, albumPhotos.length - 1);
                                  return (
                                    <div>
                                      {cardAlbums.length > 0 && (
                                        <div style={{ display: "flex", gap: 4, overflowX: "auto", paddingBottom: 6, paddingTop: 2, marginBottom: 8, scrollbarWidth: "none" }}>
                                          <button onClick={(e) => { e.stopPropagation(); setCardAlbumIdx(0); setPortfolioPhotoIdx(0); }} style={{ flexShrink: 0, padding: "5px 12px", borderRadius: 99, border: "1px solid", borderColor: cardAlbumIdx === 0 ? "var(--gold)" : "rgba(255,255,255,0.08)", background: cardAlbumIdx === 0 ? "rgba(255,215,0,0.12)" : "transparent", color: cardAlbumIdx === 0 ? "var(--gold)" : "var(--text2)", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>All</button>
                                          {cardAlbums.map((a, i) => <button key={a.id} onClick={(e) => { e.stopPropagation(); setCardAlbumIdx(i + 1); setPortfolioPhotoIdx(0); }} style={{ flexShrink: 0, padding: "5px 12px", borderRadius: 99, border: "1px solid", borderColor: cardAlbumIdx === i + 1 ? "var(--gold)" : "rgba(255,255,255,0.08)", background: cardAlbumIdx === i + 1 ? "rgba(255,215,0,0.12)" : "transparent", color: cardAlbumIdx === i + 1 ? "var(--gold)" : "var(--text2)", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>{a.title}</button>)}
                                        </div>
                                      )}
                                      <div
                                        style={{ position: "relative", borderRadius: 14, overflow: "hidden", aspectRatio: "3/4", background: "rgba(255,255,255,0.03)", cursor: "pointer" }}
                                        role="button" tabIndex={0} aria-label={`Open ${profile.name}'s portfolio photo ${portIdx + 1}`}
                                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setLightboxPhotos(albumPhotos); setLightboxIdx(portIdx); } }}
                                        onClick={() => { setLightboxPhotos(albumPhotos); setLightboxIdx(portIdx); }}
                                      >
                                         <Image loading="lazy" src={albumPhotos[portIdx]} alt={`${profile.name}'s portfolio photo ${portIdx + 1}`} fill sizes="(max-width: 600px) 50vw, 300px" style={{ objectFit: "cover", filter: profile.nsfw && !revealedNsfw.has(String(profile.id)) ? "blur(26px) brightness(0.7)" : "none", transition: "filter .3s" }} onError={handleImgError} />
{profile.nsfw && !revealedNsfw.has(String(profile.id)) && (
                                           <button tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setRevealedNsfw(prev => { const n = new Set(prev); n.add(String(profile.id)); return n; }); } }} onClick={(e) => { e.stopPropagation(); setRevealedNsfw(prev => { const n = new Set(prev); n.add(String(profile.id)); return n; }); }} style={{ position: "absolute", inset: 0, zIndex: 4, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, background: "rgba(10,6,18,0.45)", cursor: "pointer" }}>
                                             <div style={{ fontSize: 24, fontWeight: 800, color: "#ff8a80" }}>18+</div>
                                             <div style={{ fontSize: 12, fontWeight: 700, color: "#fff", letterSpacing: 0.03 }}>NSFW content</div>
                                             <div style={{ fontSize: 10, color: "rgba(255,255,255,0.7)" }}>Tap to reveal</div>
                                           </button>
                                         )}
                                        {/* Tap zones */}
                                        {albumPhotos.length > 1 && (
                                          <>
                                          </>
                                        )}
                                        {/* Left/Right arrows */}
                                        {albumPhotos.length > 1 && (
                                          <>
                                            <button aria-label="Previous portfolio photo" onClick={(e) => { e.stopPropagation(); setPortfolioPhotoIdx(p => Math.max(0, p - 1)); }} style={{ position: "absolute", left: 6, top: "50%", transform: "translateY(-50%)", background: "rgba(0,0,0,0.5)", border: "none", borderRadius: "50%", width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 800, cursor: "pointer", zIndex: 3, backgroundImage: "linear-gradient(120deg,#FFD700,#FF8A80,#D4A5FF,#FFD700)", backgroundSize: "300% 300%", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", lineHeight: "44px", filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.8))" }}><GlChevronLeft aria-hidden="true" /></button>
                                            <button aria-label="Next portfolio photo" onClick={(e) => { e.stopPropagation(); setPortfolioPhotoIdx(p => Math.min(albumPhotos.length - 1, p + 1)); }} style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", background: "rgba(0,0,0,0.5)", border: "none", borderRadius: "50%", width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 800, cursor: "pointer", zIndex: 3, backgroundImage: "linear-gradient(120deg,#FFD700,#FF8A80,#D4A5FF,#FFD700)", backgroundSize: "300% 300%", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", lineHeight: "44px", filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.8))" }}><GlChevronRight aria-hidden="true" /></button>
                                          </>
                                        )}
                                      </div>
                                      {/* Dot indicators */}
                                      {albumPhotos.length > 1 && (
                                        <div style={{ display: "flex", justifyContent: "center", gap: 5, marginTop: 8 }}>
                                          {albumPhotos.map((_: string, i: number) => (
                                             <span key={i} aria-hidden="true" style={{ width: 6, height: 6, borderRadius: "50%", background: i === portIdx ? "var(--gold)" : "rgba(255,255,255,0.15)", transition: "all .2s" }} />
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}
                              </div>
                              <div className="match-score" style={{ marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}><div className="score-bar" style={{ flex: 1 }}><div className="score-fill" style={{ width: profile.score + "%" }} /></div><span className="score-text">{profile.score}%</span>{(profile.matchReasons?.length ?? 0) > 0 && <button onClick={(e) => { e.stopPropagation(); setWhyInfo({ score: profile.score, reasons: profile.matchReasons as string[] }); }} aria-label="Why this match?" aria-haspopup="dialog" aria-expanded={!!whyInfo} aria-controls="why-match-dialog" style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, flexShrink: 0, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.05)", color: "var(--muted)", cursor: "pointer", padding: 0 }}><FiInfo size={14} /></button>}</div>
                              {profile.badges?.length > 0 && <div className="card-section"><div className="card-section-title">Badges</div><div className="card-section-tags">{profile.badges.map((b, i) => <button key={i} className="tag" onClick={(e) => { e.stopPropagation(); setBadgeInfo(b); }} style={{ minWidth: 44, minHeight: 44, display: "inline-flex", alignItems: "center", justifyContent: "center", background: `${b.color}20`, border: `1px solid ${b.color}40`, color: b.color, cursor: "pointer" }}><Glyph v={b.icon} /> {b.name}</button>)}</div></div>}
                              {profile.loc && profile.loc !== "Unknown" && <div className="card-section" style={{ fontSize: 12, color: "var(--muted)" }}><EmojiIcon e="📍" /> {profile.loc}</div>}
                            </div>
                          </div>
                          {isTop && <div className={"match-fab-blur" + (showMatchMenu ? " open" : "")} aria-hidden="true" />}
                          {isTop && (
                            <>
                              {/* Audit fix (Torreé batch Part B item 2): blur only the card
                                  content behind the "M" expand button's radial menu while
                                  it's open (not the whole screen), fading back out fast on
                                  collapse — see .match-fab-scrim in muse.css. Also doubles
                                  as a tap-outside-to-close target for the radial menu. */}
                              <div className={"match-fab-scrim" + (showMatchMenu ? " open" : "")} onClick={() => setShowMatchMenu(false)} aria-hidden="true" />
                              <div className={"match-fab" + (cardScrolled ? " hidden" : "")}>
                              <button className={"match-fab-btn" + (showMatchMenu ? " open" : "")} onClick={() => setShowMatchMenu(v => !v)} aria-label="Match actions" aria-haspopup="true" aria-expanded={showMatchMenu} aria-controls="match-radial-menu" style={{ fontFamily: "'Playfair Display',serif", fontStyle: "italic", lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>{showMatchMenu ? <FiCamera size={28} /> : "M"}</button>
                              <div id="match-radial-menu" className={"match-radial" + (showMatchMenu ? " open" : "")}>
                                <button className={"match-radial-btn btn-rewind" + (canRewind ? "" : " is-disabled")} style={{ left: -110, top: 7, width: 44, height: 44 }} onClick={canRewind ? doRewind : undefined} disabled={!canRewind} aria-disabled={!canRewind} aria-label="Rewind"><span aria-hidden="true">↺</span></button>
                                <button className="match-radial-btn btn-nope" style={{ left: -106, top: -40, width: 44, height: 44 }} onClick={() => doSwipe("left")} aria-label="Pass"><span aria-hidden="true"><GlX aria-hidden="true" /></span></button>
                                <button className="match-radial-btn btn-super" style={{ left: -77, top: -77, width: 44, height: 44, fontSize: 24 }} onClick={() => doSwipe("super")} aria-label="Super Like"><span aria-hidden="true"><GlStar aria-hidden="true" /></span></button>
                                <button className="match-radial-btn btn-like" style={{ left: -40, top: -106, width: 44, height: 44, flexDirection: "column", fontSize: 24, lineHeight: 1 }} onClick={() => doSwipe("right")} aria-label="Like this match"><span aria-hidden="true" style={{ fontSize: 24 }}><GlSpark aria-hidden="true" /></span></button>
                                <button className="match-radial-btn btn-note" style={{ left: 7, top: -110, width: 44, height: 44 }} onClick={() => doLikeWithNote()} aria-label="Like + Note"><span aria-hidden="true">✎</span></button>
                              </div>
                              </div>
                            </>
                          )}
                        </>
                      );
                    })()}
                  </div>
                );
              })}
              {!isLoading && currentIdx >= filteredProfiles.length && (
                <EmptyState icon={<FiFilter size={44} />} title="No matches here" sub="Try widening your filters or resetting the deck">
                  <button className="btn btn-gold" onClick={() => { setCurrentIdx(0); }}>Reset</button>
                </EmptyState>
              )}
              {/* Audit fix: this used to be a sibling of .card-stack (i.e. inside
                  .discover-wrap, which also contains .hdr above the card). Its
                  position:absolute top:8/left:12 was meant to read as "top-left
                  of the card deck" but actually anchored to .discover-wrap's box,
                  which starts at the header — so the badge rendered on top of the
                  "Discover" logo text, not the card. Moved inside .card-stack
                  (which already has position:relative) so top:8/left:12 anchors
                  to the card itself, matching what it always looked like it was
                  supposed to do. */}
              {/* 2026-09-15: dropped the dismissible "∞ Unlimited" pill per
                  Torreé's ask — unlimited likes just works (isUnlimited is
                  unconditionally true), no need to announce it on every card. */}
            </div>
{!isUnlimited && (dailyLikes < 10 || superLikes < 3) && <div className="limit-bars">{dailyLikes < 10 && <div className="limit-bar"><div className="limit-dots">{Array.from({ length: 10 }, (_, i) => <div key={i} className={"limit-dot" + (i < dailyLikes ? " filled" : "")} />)}</div><div className="limit-text">{dailyLikes} likes left</div></div>}{superLikes < 3 && <div className="limit-bar"><div className="limit-dots">{Array.from({ length: 3 }, (_, i) => <div key={i} className={"limit-dot" + (i < superLikes ? " super-filled" : "")} />)}</div><div className="limit-text">{superLikes} super likes left</div></div>}</div>}
          </>
        )}
      </div>
      <>
      {galleryView && (
        <div className="gallery-view" onClick={() => setGalleryView(null)}>
          <button className="gallery-view-close" onClick={(e) => { e.stopPropagation(); setGalleryView(null); }} aria-label="Close"><FiX size={22} /></button>
          {galleryView.photos.length > 1 && (
            <>
              <button className="gallery-view-nav gallery-view-prev" onClick={(e) => { e.stopPropagation(); setGalleryView((v) => v ? { ...v, idx: (v.idx - 1 + v.photos.length) % v.photos.length } : v); }} aria-label="Previous"><FiChevronRight size={26} style={{ transform: "rotate(180deg)" }} /></button>
              <button className="gallery-view-nav gallery-view-next" onClick={(e) => { e.stopPropagation(); setGalleryView((v) => v ? { ...v, idx: (v.idx + 1) % v.photos.length } : v); }} aria-label="Next"><FiChevronRight size={26} /></button>
            </>
          )}
          <div className="gallery-view-img-wrap" onClick={(e) => { e.stopPropagation(); }}>
            {/* .gallery-view-img-wrap is a definite-sized (100% x 78%), now
                position:relative box purely for centering/letterboxing a photo
                whose own aspect ratio varies -- a safe `fill` target unlike the
                other variable-ratio photos in this file. object-fit/border-radius/
                box-shadow keep coming from the existing `.gallery-view-img-wrap img`
                CSS rule. */}
            <Image loading="lazy" src={galleryView.photos[galleryView.idx]} alt={galleryView.name} fill sizes="100vw" onError={handleImgError} />
          </div>
          <div className="gallery-view-meta">
            <div className="gallery-view-name">{galleryView.name}</div>
            <div className="gallery-view-count">{galleryView.idx + 1} / {galleryView.photos.length}</div>
          </div>
        </div>
      )}
      {/* Lightbox */}
      {lightboxPhotos.length > 0 && (
        <Lightbox
          photos={lightboxPhotos}
          idx={lightboxIdx}
          onClose={() => { setLightboxPhotos([]); setLightboxIdx(0); }}
          onNavigate={(i) => setLightboxIdx(i)}
          onError={handleImgError}
        />
      )}
      {/* Badge info popover */}
      <BadgeInfoModal info={badgeInfo} onClose={() => setBadgeInfo(null)} />
      {/* Why this match? popover — traces the score back to the real calcMatch factors */}
      {whyInfo && (
        <div id="why-match-dialog" role="dialog" aria-modal="true" aria-label="Why this match" style={{ position: "fixed", inset: 0, zIndex: 9998, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }} onClick={() => setWhyInfo(null)}>
          <div ref={whyTrap} style={{ background: "#1a0a2e", border: "1px solid rgba(255,215,0,0.25)", borderRadius: 20, padding: 24, maxWidth: 340, width: "100%", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div style={{ width: 52, height: 52, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 800, background: "rgba(255,215,0,0.12)", border: "1px solid rgba(255,215,0,0.3)", color: "var(--gold)", flexShrink: 0 }}>{whyInfo.score}%</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#fff" }}>Why this match?</div>
            </div>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10 }}>
              {whyInfo.reasons.map((r, i) => (
                <li key={i} style={{ fontSize: 13, color: "var(--text2)", lineHeight: 1.5, display: "flex", gap: 8 }}>
                  <span style={{ color: "var(--gold)", flexShrink: 0 }}><GlSpark aria-hidden="true" /></span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            <button onClick={() => setWhyInfo(null)} style={{ marginTop: 18, width: "100%", padding: "12px 0", borderRadius: 12, border: "none", background: "linear-gradient(135deg,rgba(255,69,0,0.25),rgba(255,215,0,0.15))", color: "var(--gold)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Got it</button>
            <button onClick={() => { setWhyInfo(null); showScreen("matchGuide"); }} style={{ marginTop: 8, width: "100%", padding: "10px 0", borderRadius: 12, border: "1px solid rgba(255,255,255,0.1)", background: "none", color: "var(--text2)", fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>See the full matching breakdown <GlArrowRight aria-hidden="true" /></button>
          </div>
        </div>
      )}
      <Nav active="discover" onNavigate={showScreen} onHamburgerToggle={openHamburger} unreadCount={unreadNotificationCount} />
      </>
    </div>
  );
});

export default DiscoverScreen;
