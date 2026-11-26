/** Collab briefs board: browse, search, save, and post briefs across TFP, paid, open call, and concept categories. */
"use client";
// Collab briefs board screen.


import React, { memo, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { FiArrowLeft, FiPlus, FiSearch, FiGrid, FiRepeat, FiDollarSign, FiVolume2, FiZap, FiFlag, FiInfo, FiX, FiBookmark } from "react-icons/fi";
import { matchesBriefSearch } from "../components/searchMatch";
import Nav from "../components/Nav";
import { EmptyState } from "../components/EmptyState";
import type { Screen, Brief, Match } from "../components/types";
import { BRIEFS } from "../components/types";
import HScroll from "../components/HScroll";
import { viewerSide } from "@/lib/role";
import { ensureDeviceTiltActive, getDeviceTilt } from "../hooks/useDeviceTilt";
import { BadgeInfoModal, type BadgeInfo } from "../components/badgeInfo";
import { useFocusTrap } from "../hooks/useFocusTrap";
import type { CurrentUser, AuthFetchFn } from "../page-models";
import { EmojiIcon, Glyph } from "@/app/(muse)/muse/components/EmojiIcon";

// The Collab category chips (page.tsx's museCat state) and the categories a
// brief itself can carry (briefCat, without the "all" filter value).
type BriefCatAll = "all" | "tfp" | "paid" | "opencall" | "concept";
type BriefCat = "tfp" | "paid" | "opencall" | "concept";

// A brief as useBriefsState stores it: the optimistic rows posted this session
// (uid() numeric ids, persisted through useMusePersistence).
type UserBrief = {
  id: number;
  title: string;
  desc: string;
  budget: string;
  tags: string[];
  cat: string;
};

// Stored rows keep the author fields optional: a fresh UserBrief gains them in
// the merge below, and setUserBriefs must stay assignable from page.tsx's
// plain UserBrief state under strictFunctionTypes.
type StoredBrief = UserBrief & {
  author?: string;
  authorImg?: string;
  deadline?: string;
  urgent?: boolean;
  nsfw?: boolean;
};

// One row on the brief board after the merge stamps the local author fields
// onto each userBriefs row. liveBriefs rows arrive already shaped by
// normalizeBrief (author join flattened, applicantCount unpacked) and the
// demo fallback is BRIEFS. applicantCount/author_id exist only on live rows;
// author_id is how "is this my brief?" joins live rows to the current user.
// id is number to match the optimistic apply/save state and uid() - live DB
// rows carry UUID strings at runtime but are only ever keyed, compared, or
// passed opaquely (same call FeedPostRow makes in page-models).
type CollabBrief = StoredBrief & {
  author: string;
  authorImg: string;
  applicantCount?: number;
  author_id?: { id?: string } | null;
};

export interface CollabScreenProps {
  screen: Screen;
  showScreen: (s: Screen) => void;
  goBack?: () => void;
  museCat: BriefCatAll;
  setMuseCat: (c: BriefCatAll) => void;
  userBriefs: StoredBrief[];
  setUserBriefs: React.Dispatch<React.SetStateAction<StoredBrief[]>>;
  showPostBrief: boolean;
  setShowPostBrief: (v: boolean) => void;
  liveBriefs: CollabBrief[];
  showNsfw: boolean;
  currentUser: CurrentUser;
  apiFetch: AuthFetchFn;
  showToast: (msg: string | { msg: string; onTap?: () => void }) => void;
  setUpsell?: (v: { feature: string; reason: string; icon?: string } | null) => void;
  uid: () => number;
  openHamburger?: () => void;
  unreadNotificationCount?: number;
  appliedBriefs?: number[];
  setAppliedBriefs?: React.Dispatch<React.SetStateAction<number[]>>;
  savedBriefs?: number[];
  setSavedBriefs?: React.Dispatch<React.SetStateAction<number[]>>;
  setChatTarget?: (m: Match) => void;
  briefTitle?: string;
  setBriefTitle?: (v: string) => void;
  briefDesc?: string;
  setBriefDesc?: (v: string) => void;
  briefBudget?: string;
  setBriefBudget?: (v: string) => void;
  briefCat?: BriefCat;
  setBriefCat?: (c: BriefCat) => void;
  setShowReport?: (v: boolean) => void;
  setReportTarget?: (t: { id: number | string; type: string; name: string }) => void;
  demo?: boolean;
  /** Same shared onError fallback every other avatar <Image> in the app uses
   *  (sets a data-fallback flag + swaps src once). Optional for backward
   *  compatibility with any existing callers, but a brief-author avatar with
   *  no avatar set would otherwise render a broken image with no fallback. */
  handleImgError?: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
}

export const CollabScreen = memo(function CollabScreen({
  screen,
  showScreen,
  goBack,
  museCat,
  setMuseCat,
  userBriefs,
  setUserBriefs,
  showPostBrief,
  setShowPostBrief,
  liveBriefs,
  showNsfw,
  currentUser,
  apiFetch,
  showToast,
  setUpsell,
  uid,
  appliedBriefs = [],
  setAppliedBriefs = () => {},
  savedBriefs = [],
  setSavedBriefs = () => {},
  setChatTarget = () => {},
  briefTitle = "",
  setBriefTitle = () => {},
  briefDesc = "",
  setBriefDesc = () => {},
  briefBudget = "",
  setBriefBudget = () => {},
  briefCat = "concept",
  setBriefCat = () => {},
  openHamburger,
  unreadNotificationCount,
  setShowReport = () => {},
  setReportTarget = () => {},
  demo = false,
  handleImgError,
}: CollabScreenProps) {
  // Long brief descriptions used to always render in full, which could bloat
  // a card well past its neighbors in a scrolling list (LinkedIn's inline
  // "...more" pattern, audit finding li-1). Briefs have no detail screen to
  // click through to (unlike Feed posts, which already open a post-detail
  // view), so this needs its own expand toggle rather than just a CSS clamp.
  const [expandedBriefIds, setExpandedBriefIds] = useState<Set<number>>(new Set());

  // Two independent audit findings (Thumbtack's "Describe your project"
  // free-text search, TaskRabbit's near-identical placeholder) converged on
  // the same idea: a text search entry point alongside category filters.
  // Collab had category chips only, no way to search briefs by title/desc —
  // this is a client-side filter over the already-fetched brief list, same
  // shape as MusesScreen's existing search-toggle pattern, no backend change.
  const [briefSearchQuery, setBriefSearchQuery] = useState("");
  const [safetyInfoOpen, setSafetyInfoOpen] = useState(false);
  const [badgeInfo, setBadgeInfo] = useState<BadgeInfo | null>(null);

  // "Not interested" / dismiss (audit finding up-3, LinkedIn/Facebook-style
  // feed hide). Session-local only, same as savedBriefs/appliedBriefs
  // elsewhere in this hook family — there's no per-user "hidden briefs"
  // table on the backend, and adding one is a bigger change than this pass
  // is scoped for. A toast with Undo keeps the dismiss from being a trap.
  const [hiddenBriefIds, setHiddenBriefIds] = useState<Set<number>>(new Set());
  // Brief ids this session already reported as viewed, so a re-render cannot
  // spam the tracker (one row per viewer is enforced server-side anyway).
  const viewedBriefsRef = useRef<Set<string>>(new Set());
  // Audit fix (2026-09-08, wyzmind's Torreé batch item 3): the "meet in public
  // places" safety reminder used to sit inline in every tfp/paid/opencall card's
  // body, permanently taking up space. Torreé asked for it to become a small
  // top-left "ⓘ" icon that opens a popup with the full text instead. Tracks
  // which single brief's popup is open (or null for none).
  const [safetyInfoBriefId, setSafetyInfoBriefId] = useState<number | null>(null);
  const safetyInfoBriefTrap = useFocusTrap(safetyInfoBriefId !== null, () => setSafetyInfoBriefId(null));
  const postBriefTrap = useFocusTrap(showPostBrief, () => setShowPostBrief(false));
  const safetyGuidelinesTrap = useFocusTrap(safetyInfoOpen, () => setSafetyInfoOpen(false));
  const hideBrief = (id: number) => {
    setHiddenBriefIds(prev => new Set(prev).add(id));
    showToast({ msg: "Hidden from your feed", onTap: () => setHiddenBriefIds(prev => { const next = new Set(prev); next.delete(id); return next; }) });
  };

  const submitBrief = async () => {
    if (!briefTitle.trim()) { showToast("Title required"); return; }
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "brief", title: briefTitle.trim(), desc: briefDesc.trim(), budget: briefBudget.trim() || "Negotiable", cat: briefCat, tags: [], paid: briefCat === "paid" }) });
      if (!r.ok) throw new Error("failed");
      setUserBriefs((prev) => [{ id: uid(), title: briefTitle.trim(), desc: briefDesc.trim(), budget: briefBudget.trim() || "Negotiable", tags: [], cat: briefCat, author: currentUser.name, authorImg: currentUser.avatar, deadline: "Flexible", urgent: false, nsfw: false }, ...prev]);
      setShowPostBrief(false);
      setBriefTitle(""); setBriefDesc(""); setBriefBudget(""); setBriefCat("concept");
      showToast("Brief posted!");
    } catch { showToast("Failed to post brief"); }
  };

  // Collab had no tilt/parallax at all — every other primary screen (Discover's
  // swipe card, Network's pro cards, Musa' grid) gets this ambient motion, so
  // the page read as flat/dead next to the rest of the app. Brief cards don't
  // have a big hero photo (just a small round avatar), so this applies the
  // lighter container-level float used on Feed/BTS/Community rather than the
  // full 3D image-tilt treatment, which would look wrong on a circular avatar.
  useEffect(() => {
    if (screen !== "briefs") return;
    ensureDeviceTiltActive();
    let raf = 0;
    const tick = () => {
      const { x, y } = getDeviceTilt();
      document.querySelectorAll<HTMLElement>(".brief-card").forEach((card) => {
        card.style.transform = `translate(${x * 8}px, ${y * 8}px)`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  // "See who's interested before they apply" (Musa Pro): report that a
  // brief was opened, once per session, so the author sees interest before
  // an application ever lands. Client-only and fire-and-forget; the server
  // ignores the author viewing their own brief. Recomputes the same
  // currently-visible-briefs list the JSX below builds, but does so in an
  // effect — i.e. only after a render has actually committed to the
  // screen — rather than inline during render, which real content the user
  // never saw could otherwise have pinged.
  useEffect(() => {
    if (typeof window === "undefined" || demo) return;
    const allBriefs: CollabBrief[] = [
      ...userBriefs.map(b => ({ ...b, author: currentUser.name, authorImg: currentUser.avatar, deadline: "Flexible", urgent: false, nsfw: false, cat: b.cat || "concept" })),
      ...(liveBriefs?.length ? liveBriefs : (demo ? BRIEFS : [])),
    ];
    let filtered = (museCat === "all" ? allBriefs : allBriefs.filter(b => b.cat === museCat)).filter(b => !hiddenBriefIds.has(b.id));
    if (briefSearchQuery.trim()) filtered = filtered.filter(b => matchesBriefSearch(b, briefSearchQuery));
    const localOwnIds = new Set(userBriefs.map(b => b.id));
    const isOwnBrief = (b: CollabBrief) => localOwnIds.has(b.id) || b.author_id?.id === currentUser?.id;
    for (const b of filtered) {
      const bid = String(b.id);
      if (viewedBriefsRef.current.has(bid) || isOwnBrief(b)) continue;
      viewedBriefsRef.current.add(bid);
      apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "brief-view", briefId: bid }) }).catch(() => {});
    }
  }, [userBriefs, liveBriefs, demo, museCat, hiddenBriefIds, briefSearchQuery, currentUser, apiFetch]);

  return (
    <div className={"screen-el" + (screen === "briefs" ? " active" : "")} data-screen="briefs">
      <h1 className="sr-only">Collaborations</h1>
      <div className="hdr" style={{ display: "grid", gridTemplateColumns: "42px 1fr 42px", alignItems: "center", padding: `calc(12px + env(safe-area-inset-top,0px)) 18px 12px` }}>
        <button className="hdr-btn" onClick={() => (goBack ? goBack() : showScreen("discover"))} aria-label="Back"><FiArrowLeft size={18} /></button>
        <div
          className="logo-link"
          style={{
            fontSize: 37.5,
            backgroundImage: "linear-gradient(90deg,#FFB5C2,#FFD700,#D4A5FF,#FFB5C2,#FFD700,#FFB5C2)",
            backgroundSize: "300% 100%",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            WebkitTextFillColor: "transparent",
            color: "transparent",
            margin: 0,
            padding: 0,
            whiteSpace: "nowrap",
            width: "100%",
            justifySelf: "center",
            display: "block",
            textAlign: "center",
          }}
        >Collab</div>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button className="hdr-btn" onClick={() => setShowPostBrief(true)} aria-label="Create Brief"><FiPlus size={18} /></button>
        </div>
      </div>
      {/* Search moved out of the header (Torreé audit): a dedicated search bar
          below the category tabs, with the search button INSIDE the bar. */}
      <div style={{ margin: "0 12px 10px", display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, padding: "6px 12px" }}>
        <FiSearch size={14} color="var(--muted)" />
        <input className="inp search-input" aria-label="Search briefs" placeholder="Describe what you're looking for..." value={briefSearchQuery} onChange={e => setBriefSearchQuery(e.target.value)} style={{ flex: 1, margin: 0, padding: "4px 0", border: "none", background: "transparent", fontSize: 13, color: "var(--text)" }} />
        {briefSearchQuery && <button onClick={() => setBriefSearchQuery("")} aria-label="Clear search" style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: 12 }}>✕</button>}
      </div>
      {/* Audit fix (2026-09-08, wyzmind's Torreé batch item 3): .conn-tabs is a
          horizontally-scrolling row (overflow-x:auto). justifyContent:"center"
          on a scroll container whose content is wider than the viewport centers
          the flex content within its own (overflowing) box, so at the default
          scrollLeft:0 the first tab starts partway off-screen to the left —
          exactly the "leaks out the left edge" Torreé flagged. Left-aligning
          (dropping the center) puts the first tab flush at the page edge like
          every other scrollable tab/chip row in the app. */}
      <div className="conn-tabs" role="tablist" aria-label="Collaboration categories" style={{ padding: "0 12px" }}>
        {/* Small leading icon per tab (audit finding tu-2) — text-only tabs
            work fine at this row length, but a glance-able icon removes a
            beat of reading for a frequently-tapped row like this one. Kept
            to a plain 11px icon, no extra vertical space taken. */}
        {([["all", "All", FiGrid], ["tfp", "TFP", FiRepeat], ["paid", "Paid", FiDollarSign], ["opencall", "Open Call", FiVolume2], ["concept", "Concept", FiZap]] as const).map(([k, l, Icon]) => (
          <div key={k} className={"conn-tab" + (museCat === k ? " active" : "")} role="tab" aria-selected={museCat === k} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setMuseCat(k); } }} onClick={() => setMuseCat(k)} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <Icon size={11} />{l}
          </div>
        ))}
      </div>
      <div className="briefs-scroll">
        {(() => {
          const allBriefs: CollabBrief[] = [
            ...userBriefs.map(b => ({
              ...b,
              author: currentUser.name,
              authorImg: currentUser.avatar,
              deadline: "Flexible",
              urgent: false,
              nsfw: false,
              cat: b.cat || "concept",
            })),
            ...(liveBriefs?.length ? liveBriefs : (demo ? BRIEFS : [])),
          ];
          let filtered = (museCat === "all" ? allBriefs : allBriefs.filter(b => b.cat === museCat)).filter(b => !hiddenBriefIds.has(b.id));
          if (briefSearchQuery.trim()) {
            filtered = filtered.filter(b => matchesBriefSearch(b, briefSearchQuery));
          }
          // Duality P1 — industry (hiring) sees their own briefs first so
          // applicants stay front-of-mind; creatives browse others' work with
          // their own posts pushed to the end.
          const side = viewerSide(currentUser?.type);
          // userBriefs only covers briefs posted THIS session (local state);
          // a brief the current user posted in an earlier session arrives
          // through liveBriefs instead, identified by its author_id join —
          // both are checked so "is this my own brief?" is correct either way.
          const localOwnIds = new Set(userBriefs.map(b => b.id));
          const isOwnBrief = (b: CollabBrief) => localOwnIds.has(b.id) || b.author_id?.id === currentUser?.id;
          const ordered = side === "industry"
            ? [...filtered.filter(isOwnBrief), ...filtered.filter(b => !isOwnBrief(b))]
            : [...filtered.filter(b => !isOwnBrief(b)), ...filtered.filter(isOwnBrief)];
          // "See who's interested before they apply" view tracking used to
          // fire its network call right here, inline while this IIFE built
          // the JSX. That's a side effect running during render, which React
          // is explicitly allowed to call more than once without ever
          // committing the result (concurrent rendering can discard a
          // render; StrictMode double-invokes it in dev) — so it could ping
          // "viewed" for briefs the user never actually saw on screen. It's
          // been moved to the briefViewTrack useEffect below, which only
          // runs after a render actually commits.
          if (filtered.length === 0) {
            return briefSearchQuery.trim() ? (
              <EmptyState icon={<FiSearch size={44} />} title="No matches" sub={`Nothing found for "${briefSearchQuery.trim()}"`}>
                <button className="btn btn-outline" style={{ padding: "10px 20px", fontSize: 13, fontWeight: 700, borderRadius: 12 }} onClick={() => setBriefSearchQuery("")}>Clear Search</button>
              </EmptyState>
            ) : (
              <EmptyState icon={<FiPlus size={48} />} title="No posts yet" sub={museCat === "all" ? "Post a project, collab, or idea" : "No " + museCat + " posts yet, be the first!"}>
                <button className="btn btn-gold" style={{ padding: "10px 20px", fontSize: 13, fontWeight: 700, borderRadius: 12 }} onClick={() => setShowPostBrief(true)}>Post a Brief</button>
              </EmptyState>
            );
          }
          return ordered.map((brief, bi) => (
            <div key={brief.id} className="brief-card" style={{ position: "relative" }}>
              {!isOwnBrief(brief) && (
                <button
                  aria-label="Not interested"
                  title="Not interested"
                  onClick={() => hideBrief(brief.id)}
                  style={{ position: "absolute", top: 8, left: 8, zIndex: 2, width: 28, height: 28, borderRadius: "50%", border: "none", background: "transparent", color: "var(--text)", fontSize: 13, lineHeight: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                >✕</button>
              )}
              {/* Report flag + safety info (top-right cluster) */}
              <div style={{ position: "absolute", top: 14, right: 14, zIndex: 3, display: "flex", gap: 4, alignItems: "center" }}>
                {!isOwnBrief(brief) && (<button aria-label="Report brief" title="Report" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowReport(true); setReportTarget({ id: brief.id, type: "brief", name: brief.author }); }} style={{ width: 28, height: 28, color: "var(--text2)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><FiFlag size={14} /></button>)}
                {brief.cat !== "concept" && (
                  <button
                    aria-label="Safety info"
                    title="Safety info"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSafetyInfoBriefId(brief.id); }}
                     style={{ width: 28, height: 28, borderRadius: 8, border: "none", background: "transparent", color: "var(--text2)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                  ><FiInfo size={15} /></button>
                )}
              </div>
              <div className="brief-header" style={{ flexWrap: "wrap", gap: 6 }}>
                <Image loading="lazy" src={brief.authorImg} alt={brief.author} width={86} height={86} className={"brief-avatar brief-variant-" + (bi % 5)} onError={handleImgError} />
                <div className="brief-info" style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <div className="brief-author"><strong>{brief.author}</strong></div>
                  {/* "DEMO PREVIEW" chip removed: it appeared on every brief and
                      made the board read as unfinished. Demo provenance is
                      disclosed by the global demo-mode indicator. */}
                  <div className="brief-meta" style={{ flexDirection: "column", alignItems: "center", gap: 2 }}>
                    <span className="brief-meta-item"><strong>{brief.budget}</strong></span>
                    {brief.deadline && <span className="brief-meta-item"><EmojiIcon e="⏱" /> Timeline: {brief.deadline}</span>}
                    {!demo && isOwnBrief(brief) && brief.cat !== "concept" && (
                      <span className="brief-meta-item" style={{ color: "var(--gold)" }}>
                        <EmojiIcon e="👥" /> {brief.applicantCount || 0} applied
                      </span>
                    )}
                    {/* Competition signal for browsers, not just the poster (audit
                        finding upwork-p2-1) — same applicantCount data already
                        fetched for the owner's own view, just surfaced to everyone
                        so a creative can gauge their odds before applying. Only
                        shown once there's at least one applicant — "0 interested"
                        on a fresh post would read as a discouraging non-signal. */}
                    {!demo && !isOwnBrief(brief) && brief.cat !== "concept" && !!brief.applicantCount && (
                      <span className="brief-meta-item" style={{ color: "var(--muted)" }}>
                        <EmojiIcon e="👥" /> {brief.applicantCount} interested
                      </span>
                    )}
                                      {!demo && isOwnBrief(brief) && (() => {
                      const bv = brief as unknown as { viewCount?: number; viewers?: { name?: string }[] };
                      if (!bv.viewCount) return null;
                      const names = Array.isArray(bv.viewers) ? bv.viewers.map((v) => v.name).filter(Boolean) : [];
                      return (
                        <span className="brief-meta-item" style={{ color: "var(--gold)" }} title="People who opened your brief">
                          <EmojiIcon e="👁" /> {bv.viewCount} viewed{names.length ? ` · ${names.slice(0, 3).join(", ")}${names.length > 3 ? ` +${names.length - 3}` : ""}` : ""}
                        </span>
                      );
                    })()}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4, width: "100%", justifyContent: "center" }}>
                  {brief.cat === "tfp" && <button type="button" className="brief-tag" onClick={() => setBadgeInfo({ name: "TFP", desc: "Trade for print — this brief offers portfolio/collaboration credit instead of cash payment.", icon: "🔄", color: "var(--mint)" })} style={{ background: "rgba(152,251,152,0.15)", borderColor: "rgba(152,251,152,0.3)", color: "var(--mint)" }}>TFP</button>}
                  {brief.cat === "paid" && <button type="button" className="brief-tag" onClick={() => setBadgeInfo({ name: "Paid", desc: "This brief pays — there's a cash budget attached.", icon: "💵", color: "var(--gold)" })} style={{ background: "rgba(255,215,0,0.12)", borderColor: "rgba(255,215,0,0.2)", color: "var(--gold)" }}>Paid</button>}
                  {brief.cat === "opencall" && <button type="button" className="brief-tag" onClick={() => setBadgeInfo({ name: "Open Call", desc: "An open call — anyone can submit or audition for this opportunity.", icon: "📣", color: "#1E88E5" })} style={{ background: "rgba(30,136,229,0.2)", borderColor: "rgba(30,136,229,0.4)", color: "#1E88E5" }}>Open Call</button>}
                  {brief.cat === "concept" && <button type="button" className="brief-tag" onClick={() => setBadgeInfo({ name: "Ideas", desc: "A concept or idea looking for collaborators to bring it to life — no payment, just creative interest.", icon: "💡", color: "var(--lavender)" })} style={{ background: "rgba(212,165,255,0.12)", borderColor: "rgba(212,165,255,0.25)", color: "var(--lavender)" }}>Ideas</button>}
                  {brief.urgent && <button type="button" className="brief-tag" onClick={() => setBadgeInfo({ name: "Urgent", desc: "Time-sensitive — the poster needs someone fast.", icon: "⚡", color: "var(--coral)" })} style={{ background: "rgba(255,107,107,0.15)", borderColor: "rgba(255,107,107,0.3)", color: "var(--coral)" }}>Urgent</button>}
                  {brief.nsfw && <button type="button" className="brief-tag" onClick={() => setBadgeInfo({ name: "18+", desc: "Adult / NSFW content — only shown to verified adults.", icon: "🔞", color: "var(--sunset)" })} style={{ background: "rgba(255,107,107,0.15)", borderColor: "rgba(255,107,107,0.3)", color: "var(--sunset)" }}>18+</button>}
                </div>
              </div>
              <div className="brief-title">{brief.title}</div>
              {(() => {
                const isLong = (brief.desc || "").length > 160;
                const isExpanded = expandedBriefIds.has(brief.id);
                return (
                  <div
                    className="brief-desc"
                    style={!isLong || isExpanded ? undefined : { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}
                  >
                    {brief.desc}
                    {isLong && (
                      <button
                        type="button"
                        onClick={() => setExpandedBriefIds(prev => { const next = new Set(prev); if (isExpanded) { next.delete(brief.id); } else { next.add(brief.id); } return next; })}
                        style={{ display: "block", marginTop: 4, background: "none", border: "none", padding: 0, color: "var(--gold)", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                      >
                        {isExpanded ? "Show less" : "Show more"}
                      </button>
                    )}
                  </div>
                );
              })()}
              <div className="brief-tags">{brief.tags.map((t: string) => <span key={t} className="brief-tag">{t}</span>)}</div>
              <div className="brief-actions">
                {isOwnBrief(brief) ? (
                  // Own post: no Apply/Book/Respond to yourself — the
                  // applicant count above is the useful signal here instead.
                  <span className="brief-meta-item" style={{ fontStyle: "italic", opacity: 0.7 }}>Your post</span>
                ) : brief.cat === "concept" ? (
                  <button className="brief-btn-apply" style={{ padding: "8px 14px", fontSize: 12 }} onClick={() => { if (demo) { showToast("Demo response preview — no message was sent."); return; } setChatTarget({ id: brief.id, name: brief.author, type: "Creative", img: brief.authorImg, messages: [] }); showScreen("chat"); }}>Respond</button>
                ) : (
                  <button
                    className={"brief-btn-apply" + (appliedBriefs.includes(brief.id) ? " applied" : "")}
                    style={{ padding: "8px 14px", fontSize: 12 }}
                    onClick={async () => {
                      if (!appliedBriefs.includes(brief.id)) {
                        setAppliedBriefs([...appliedBriefs, brief.id]);
                        if (demo) {
                          showToast("Demo application preview — no creator was notified.");
                          return;
                        }
                        try {
                          const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "brief-apply", briefId: brief.id }) });
                          if (!r.ok) {
                            // Free plan allows 10 brief responses a day; open the
                            // upsell instead of a bare "Failed to apply".
                            const d = await r.json().catch(() => ({} as { code?: string; error?: string }));
                            if (d.code === "BRIEF_LIMIT") {
                              setUpsell?.({ feature: "Unlimited Brief Responses", reason: d.error || "You've used your free brief responses for today. Upgrade to Musa Pro to respond without limit.", icon: "📝" });
                              setAppliedBriefs(prev => prev.filter(x => x !== brief.id));
                              return;
                            }
                            throw new Error("failed");
                          }
                          showToast("Applied!");
                          apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "track-quest", action_keys: ["apply_brief"] }) }).catch(() => {});
                        } catch {
                          showToast("Failed to apply");
                          setAppliedBriefs(prev => prev.filter(x => x !== brief.id));
                        }
                      }
                    }}
                  >
                    {appliedBriefs.includes(brief.id) ? "Applied" : "Apply"}
                  </button>
                )}
                {brief.cat === "paid" && !isOwnBrief(brief) && (
                  <button className={"brief-btn-apply lavender"} style={{ padding: "8px 14px", fontSize: 12 }} onClick={() => { if (demo) { showToast("Demo booking preview — no message, booking, payment, or match was created."); return; } setChatTarget({ id: brief.id, name: brief.author, type: "Creative", img: brief.authorImg, messages: [] }); showScreen("chat"); showToast("Message " + brief.author + " to book this paid brief"); }}>Book</button>
                )}
                <button
                  type="button"
                  className={"brief-btn-save" + (savedBriefs.includes(brief.id) ? " saved" : "")}
                  aria-label={savedBriefs.includes(brief.id) ? "Unsave brief" : "Save brief"}
                  aria-pressed={savedBriefs.includes(brief.id)}
                  style={{ padding: 8, minWidth: 44, minHeight: 44, fontSize: 16, background: "transparent", border: "none", borderRadius: 0, color: savedBriefs.includes(brief.id) ? "var(--gold)" : "var(--text2)", flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: "center" }}
                  onClick={() => {
                    const isSaved = savedBriefs.includes(brief.id);
                    if (isSaved) {
                      setSavedBriefs(savedBriefs.filter(x => x !== brief.id));
                      showToast("Unsaved");
                    } else {
                      setSavedBriefs([...savedBriefs, brief.id]);
                      showToast("Saved!");
                    }
                    if (!demo) apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save-preferences", preferences: { savedBriefs: isSaved ? savedBriefs.filter(x => x !== brief.id) : [...savedBriefs, brief.id] } }) }).catch(() => showToast(isSaved ? "Couldn't unsave — try again" : "Couldn't save — try again"));
                  }}
                >
                  <FiBookmark size={16} fill={savedBriefs.includes(brief.id) ? "var(--gold)" : "none"} />
                </button>
              </div>
            </div>
          ));
        })()}
      </div>
      {safetyInfoBriefId !== null && (
        <div ref={safetyInfoBriefTrap} className="modal-overlay" role="dialog" aria-modal="true" aria-label="Safety info" onClick={() => setSafetyInfoBriefId(null)}>
          <div className="modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 340, width: "90%", padding: 20 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div className="modal-title" style={{ display: "flex", alignItems: "center", gap: 8 }}><FiInfo size={16} color="var(--muted)" /> Safety reminder</div>
               <button type="button" aria-label="Close safety reminder" title="Close" onClick={() => setSafetyInfoBriefId(null)} style={{ width: 44, height: 44, margin: "-10px -10px 0 0", background: "transparent", border: "none", borderRadius: 10, color: "var(--text2)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><FiX size={18} /></button>
            </div>
            <div style={{ fontSize: 13.5, color: "var(--text2)", lineHeight: 1.6 }}>
              Meet in public places and verify details before attending a session. Trust your instincts — you can back out of any shoot at any time, no explanation needed.
            </div>
          </div>
        </div>
      )}
      {showPostBrief && (
        <div ref={postBriefTrap} className="modal-overlay" role="dialog" aria-modal="true" aria-label="Post brief" onClick={() => setShowPostBrief(false)}>
          <div className="modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 420, width: "90%", padding: 20 }}>
            <div className="modal-title" style={{ marginBottom: 4 }}>{viewerSide(currentUser?.type) === "industry" ? "Post a Brief — find talent" : "Post a Brief"}</div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 14 }}>Share a project, collab, or open call.</div>
            <input className="inp" aria-label="Brief title" placeholder="Title" value={briefTitle} onChange={e => setBriefTitle(e.target.value)} style={{ marginBottom: 8 }} />
            <textarea className="inp" aria-label="Brief description" placeholder="Describe the project" rows={3} value={briefDesc} onChange={e => setBriefDesc(e.target.value)} style={{ marginBottom: 8, resize: "none" }} />
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input className="inp" aria-label="Budget" placeholder="Budget" value={briefBudget} onChange={e => setBriefBudget(e.target.value)} style={{ flex: 1 }} />
              <select className="inp" aria-label="Project category" value={briefCat} onChange={e => setBriefCat(e.target.value as BriefCat)} style={{ flex: 1 }}>
                <option value="concept">Concept</option>
                <option value="tfp">TFP</option>
                <option value="paid">Paid</option>
                <option value="opencall">Open Call</option>
              </select>
            </div>
            <button className="btn btn-gold" style={{ width: "100%", fontWeight: 700 }} onClick={submitBrief}>{viewerSide(currentUser?.type) === "industry" ? "Post Brief" : "Share It"}</button>
          </div>
        </div>
      )}
      {safetyInfoOpen && (
        <div ref={safetyGuidelinesTrap} className="modal-overlay" role="dialog" aria-modal="true" aria-label="Safety guidelines" onClick={() => setSafetyInfoOpen(false)}>
          <div className="modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 420, width: "90%", padding: 22, textAlign: "left" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: "var(--text)" }}>Safety at your shoot</div>
               <button type="button" onClick={() => setSafetyInfoOpen(false)} aria-label="Close safety guidelines" title="Close" style={{ width: 44, height: 44, margin: "-10px -10px 0 0", background: "transparent", border: "none", borderRadius: 10, color: "var(--muted)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><FiX size={19} /></button>
            </div>
            <div style={{ fontSize: 13, color: "var(--text2)", lineHeight: 1.6 }}>
              <p style={{ marginBottom: 10 }}>Your safety comes first on Musa. Before any session:</p>
              <ul style={{ paddingLeft: 18, marginBottom: 12 }}>
                <li>Meet in a public place for a first session.</li>
                <li>Verify the other person's identity and details before attending.</li>
                <li>Share your location and the shoot details with a trusted contact.</li>
                <li>Only agree to content and boundaries you're comfortable with.</li>
                <li>Report any concern — we review every report.</li>
              </ul>
              <p style={{ fontSize: 12, color: "var(--muted)" }}>Tap outside or ✕ to close.</p>
            </div>
          </div>
        </div>
      )}
      <BadgeInfoModal info={badgeInfo} onClose={() => setBadgeInfo(null)} />
      <Nav active="briefs" onNavigate={showScreen} onHamburgerToggle={openHamburger} unreadCount={unreadNotificationCount} />
    </div>
  );
});

export default CollabScreen;
