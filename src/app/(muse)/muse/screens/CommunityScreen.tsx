/** Communities screen: browse groups and events, then open details with members, rules, RSVPs, and moderation. */
"use client";
// Communities and events browse/detail screen.


import React, { memo, useState, useEffect } from "react";
import Image from "next/image";
import { STRINGS } from "@/lib/strings";
import { FiArrowLeft, FiShare2, FiMapPin, FiCalendar, FiUsers, FiX, FiMoreHorizontal, FiMic } from "@/components/icons/muse-icons";
import Nav from "../components/Nav";
import { EmptyState } from "../components/EmptyState";
import { BADGE_COLORS } from "../components/badgeColors";
import { BadgeInfoModal, type BadgeInfo } from "../components/badgeInfo";
import type { Screen, CommunityRule, CommunityMember } from "../components/types";
import { COMMUNITIES, EVENTS, PROFILES } from "../components/types";
import type { CurrentUser, AuthFetchFn } from "../page-models";
import { getCommunityShareUrl, getEventShareUrl } from "@/lib/urls";
import { ensureDeviceTiltActive, getDeviceTilt } from "../hooks/useDeviceTilt";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { CommunityBansMutes } from "../components/CommunityBansMutes";
import { CommunityRulesEditor } from "../components/CommunityRulesEditor";

// Real (DB-backed) communities have a UUID id; the demo/fallback COMMUNITIES
// dataset uses small numeric ids. Only real groups have a real member roster
// to fetch — the member-list section is skipped (not faked) for demo groups.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Community (CommunityScreen) view models. Live DB rows (normalizeCommunity /
// normalizeEvent), the static COMMUNITIES/EVENTS demo fallback, and the detail
// modal all read through these shapes. Like FeedPostRow, id is typed number to
// match rsvpdEvents (number[]) and the static datasets; live rows carry UUID
// strings at runtime but are only ever keyed, compared, stringified, or passed
// opaquely. members stays number | string because the demo dataset stores
// display strings ("12.4k") while live rows carry numeric counts.
export type CommunityGroupRow = {
  id: number;
  name: string;
  img: string;
  members: number | string;
  desc: string;
  cat: string;
  nsfw: boolean;
  created_by?: string;
  created_at?: string;
  rules?: CommunityRule[];
};

export type CommunityEventRow = {
  id: number;
  title: string;
  img: string;
  date: string;
  loc: string;
  desc: string;
  nsfw: boolean;
};

// The detail modal's single state slot holds a group or an event, so every
// field it reads is optional; the modal branches on detailType to pick.
export type CommunityDetail = {
  id: number;
  name?: string;
  title?: string;
  img?: string;
  members?: number | string;
  cat?: string;
  nsfw?: boolean;
  desc?: string;
  date?: string;
  loc?: string;
  created_by?: string;
  created_at?: string;
  rules?: CommunityRule[];
};

// A pending join request row from the get-community-join-requests action.
export type CommunityJoinRequest = {
  id: string | number;
  user_id: string;
  user_name: string;
  user_avatar?: string;
  status: string;
  created_at?: string;
};

export interface CommunityScreenProps {
  screen: Screen;
  showScreen: (s: Screen) => void;
  goBack?: () => void;
  commTab: "groups" | "events";
  setCommTab: (t: "groups" | "events") => void;
  liveCommunities: CommunityGroupRow[] | null;
  liveEvents: CommunityEventRow[] | null;
  showNsfw: boolean;
  rsvpdEvents: number[];
  setRsvpdEvents: React.Dispatch<React.SetStateAction<number[]>>;
  apiFetch: AuthFetchFn;
  showToast: (msg: string | { msg: string; onTap?: () => void }) => void;
  handleImgError: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  openHamburger?: () => void;
  unreadNotificationCount?: number;
  /** Join this community's shared LiveKit voice room (group call). */
  onJoinVoiceRoom?: (communityId: string, communityName: string) => void;
  setShowReport?: (v: boolean) => void;
  setReportTarget?: (t: { id: number | string; type: string; name: string }) => void;
  currentUser?: CurrentUser;
  demo?: boolean;
}

async function shareItem(title: string | undefined, url: string, showToast: (m: string) => void) {
  if (navigator.share) {
    try { await navigator.share({ title, url }); } catch { /* user dismissed */ }
  } else {
    try { await navigator.clipboard.writeText(url); showToast("Link copied!"); } catch { showToast("Couldn't copy link"); }
  }
}

export const CommunityScreen = memo(function CommunityScreen({
  screen,
  commTab,
  setCommTab,
  showNsfw,
  liveCommunities,
  liveEvents,
  rsvpdEvents,
  setRsvpdEvents,
  showScreen,
  goBack,
  openHamburger,
  unreadNotificationCount,
  onJoinVoiceRoom,
  setShowReport = () => {},
  setReportTarget = () => {},
  showToast,
  handleImgError,
  apiFetch,
  currentUser,
  demo = false,
}: CommunityScreenProps) {
  const [showCreate, setShowCreate] = useState(false);
  // Category filter for Groups — the one dimension Network/Feed/BTS already
  // let you filter by (via the shared .filter-scroll-row/.filter-chip pill
  // pattern) that Community never got. Events aren't included: unlike groups,
  // the event dataset has no reliable `cat` field to filter on.
  const [groupCatFilter, setGroupCatFilter] = useState<string>("all");
  const [form, setForm] = useState({ name: "", title: "", description: "", date: "", location: "", category: "", isNsfw: false });
  const [joinedIds, setJoinedIds] = useState<Set<number | string>>(new Set());
  const [detailItem, setDetailItem] = useState<CommunityDetail | null>(null);
  const [detailType, setDetailType] = useState<"group" | "event" | null>(null);
  const detailTrap = useFocusTrap(detailItem !== null, () => setDetailItem(null));
  const createCommTrap = useFocusTrap(showCreate, () => setShowCreate(false));
  const [rsvpLoading, setRsvpLoading] = useState<number | null>(null);
  const [joinLoading, setJoinLoading] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<CommunityMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [badgeInfo, setBadgeInfo] = useState<BadgeInfo | null>(null);
  // Moderation state — join-request queue and per-member action menu.
  const [joinRequests, setJoinRequests] = useState<CommunityJoinRequest[]>([]);
  const [memberMenuFor, setMemberMenuFor] = useState<string | null>(null);
  const [memberActionId, setMemberActionId] = useState<string | null>(null);

  useEffect(() => {
    if (screen !== "community") return;
    ensureDeviceTiltActive();
    let raf = 0;
    const tick = () => {
      const { x, y } = getDeviceTilt();
      document.querySelectorAll<HTMLElement>(".comm-banner").forEach((el) => {
        const img = el.querySelector("img") as HTMLElement | null;
        el.style.transform = `translate(${x * 8}px, ${y * 8}px)`;
        if (img) img.style.transform = `perspective(800px) rotateY(${x * 18}deg) rotateX(${-y * 18}deg) translate(${-x * 15}px, ${-y * 15}px) scale(1.12)`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  const toggleJoin = async (c: CommunityDetail) => {
    if (demo) { showToast("Community membership is unavailable in this demo."); return; }
    const isJoined = joinedIds.has(c.id);
    setJoinLoading(String(c.id));
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: isJoined ? "leave-community" : "join-community", communityId: c.id }) });
      if (!r.ok) throw new Error("failed");
      setJoinedIds(prev => { const n = new Set(prev); if (isJoined) n.delete(c.id); else n.add(c.id); return n; });
      showToast(isJoined ? "Left " + c.name : "Joined " + c.name + "!");
      if (!isJoined) {
        apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "track-quest", action_keys: ["join_community"] }) }).catch(() => {});
      }
    } catch { showToast("Couldn't update — try again"); }
    setJoinLoading(null);
  };

  const handleRsvp = async (ev: CommunityDetail) => {
    if (demo) { showToast("Event RSVPs are unavailable in this demo."); return; }
    const isRsvpd = rsvpdEvents.includes(ev.id);
    setRsvpLoading(ev.id);
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: isRsvpd ? "cancel-rsvp" : "rsvp", eventId: ev.id }) });
      if (!r.ok) throw new Error("failed");
      setRsvpdEvents(prev => isRsvpd ? prev.filter((x: number) => x !== ev.id) : [...prev, ev.id]);
      showToast(isRsvpd ? "RSVP cancelled" : "RSVP confirmed!");
      if (!isRsvpd) {
        apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "track-quest", action_keys: ["rsvp_event"] }) }).catch(() => {});
      }
    } catch { showToast("Failed to update RSVP"); }
    setRsvpLoading(null);
  };

  const submitCreate = async () => {
    if (demo) { showToast("Creating groups and events is unavailable in this demo."); return; }
    try {
      if (commTab === "groups") {
        if (!form.name.trim()) { showToast("Name required"); return; }
        const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create-community", name: form.name, description: form.description, category: form.category, isNsfw: form.isNsfw }) });
        if (!r.ok) throw new Error("failed");
        showToast("Group created!");
      } else {
        if (!form.title.trim()) { showToast("Title required"); return; }
        const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create-event", title: form.title, description: form.description, date: form.date, location: form.location, category: form.category }) });
        if (!r.ok) throw new Error("failed");
        showToast("Event created!");
      }
      setShowCreate(false);
      setForm({ name: "", title: "", description: "", date: "", location: "", category: "", isNsfw: false });
    } catch { showToast("Failed to create"); }
  };

  const openGroupDetail = (c: CommunityGroupRow) => {
    setDetailItem(c);
    setDetailType("group");
    if (!demo) apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "track-quest", action_keys: ["view_community"] }) }).catch(() => {});
    // Real member roster (with role) only exists for real, DB-backed groups —
    // the demo/fallback dataset has no real members to fetch. Owner requirement:
    // demo mode must look published, so seed a realistic roster + pending join
    // requests instead of the empty "no members" state.
    if (demo) {
      setGroupMembers(PROFILES.slice(0, 8).map((p, i) => ({
        id: `demo-mem-${i}`,
        user_id: { id: p.id, name: p.name, avatar: p.img },
        role: i === 0 ? "owner" : i <= 2 ? "moderator" : "member",
        joined_at: new Date(Date.now() - (i + 3) * 86400000).toISOString(),
      })) as unknown as CommunityMember[]);
      setJoinRequests([
        { id: "demo-jr-1", user_id: { id: PROFILES[8]?.id, name: PROFILES[8]?.name, avatar: PROFILES[8]?.img }, status: "pending", created_at: new Date(Date.now() - 2 * 86400000).toISOString() },
        { id: "demo-jr-2", user_id: { id: PROFILES[9]?.id, name: PROFILES[9]?.name, avatar: PROFILES[9]?.img }, status: "pending", created_at: new Date(Date.now() - 5 * 86400000).toISOString() },
      ] as unknown as typeof joinRequests);
    } else {
      setGroupMembers([]);
      setJoinRequests([]);
    }
    setMemberMenuFor(null);
    if (UUID_RE.test(String(c.id))) {
      setMembersLoading(true);
      apiFetch("/api/muse?type=community-members&communityId=" + c.id)
        .then(r => r.ok ? r.json() : { members: [] })
        .then((d: { members?: CommunityMember[] }) => setGroupMembers(Array.isArray(d.members) ? d.members : []))
        .catch(() => setGroupMembers([]))
        .finally(() => setMembersLoading(false));
      // Server enforces admin/mod access and returns [] for everyone else.
      apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "get-community-join-requests", communityId: c.id }) })
        .then(r => r.ok ? r.json() : { requests: [] })
        .then((d: { requests?: CommunityJoinRequest[] }) => setJoinRequests(Array.isArray(d.requests) ? d.requests.filter((q) => q.status === "pending") : []))
        .catch(() => setJoinRequests([]));
    }
  };
  const openEventDetail = (ev: CommunityEventRow) => { setDetailItem(ev); setDetailType("event"); if (!demo) apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "track-quest", action_keys: ["view_event"] }) }).catch(() => {}); };

  // ─── MODERATION ───
  // Owner is the community creator (muse_communities.created_by === profile id);
  // role comes from the real member roster. Both are optional fields, so the
  // checks are defensive.
  const myMembership = detailType === "group" && detailItem
    ? groupMembers.find((m) => String(m.user_id) === String(currentUser?.id))
    : undefined;
  const isOwner = !!detailItem && !!currentUser && String(detailItem.created_by || "") === String(currentUser.id);
  const myRole = myMembership?.role || (isOwner ? "admin" : null);
  const canManage = myRole === "admin" || myRole === "moderator";

  const memberAction = async (kind: "kick" | "ban" | "mute" | "make-mod" | "remove-mod", target: CommunityMember) => {
    if (demo) { showToast("Community moderation is unavailable in this demo."); return; }
    if (!detailItem) return;
    const communityId = detailItem.id;
    const targetUserId = target.user_id;
    const prevMembers = groupMembers;
    setMemberMenuFor(null);
    setMemberActionId(targetUserId);
    // Optimistic local update (mute changes no roster field, so it's toast-only).
    if (kind === "kick" || kind === "ban") setGroupMembers((prev) => prev.filter((x) => x.user_id !== targetUserId));
    else if (kind === "make-mod") setGroupMembers((prev) => prev.map((x) => x.user_id === targetUserId ? { ...x, role: "moderator" as const } : x));
    else if (kind === "remove-mod") setGroupMembers((prev) => prev.map((x) => x.user_id === targetUserId ? { ...x, role: "member" as const } : x));
    const actionMap: Record<string, string> = {
      kick: "kick-community-member",
      ban: "ban-community-member",
      mute: "mute-community-member",
      "make-mod": "set-community-role",
      "remove-mod": "set-community-role",
    };
    const body: { action: string; communityId: number; targetUserId: string; reason?: string; duration?: number; role?: string } = { action: actionMap[kind], communityId, targetUserId };
    if (kind === "ban") body.reason = "Removed by moderator";
    if (kind === "mute") body.duration = 60 * 24;
    if (kind === "make-mod") body.role = "moderator";
    if (kind === "remove-mod") body.role = "member";
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error("failed");
      if (kind === "kick" || kind === "ban") setDetailItem((d) => d ? { ...d, members: Math.max(0, ((d.members as number) || 0) - 1) } : d);
      showToast(kind === "kick" ? "Member kicked" : kind === "ban" ? "Member banned" : kind === "mute" ? "Member muted for 24h" : kind === "make-mod" ? "Member is now a moderator" : "Moderator removed");
    } catch {
      setGroupMembers(prevMembers);
      if (kind === "kick" || kind === "ban") setDetailItem((d) => d ? { ...d, members: ((d.members as number) || 0) + 1 } : d);
      showToast("Couldn't update member — try again");
    } finally {
      setMemberActionId(null);
    }
  };

  const handleJoinRequest = async (req: CommunityJoinRequest, approve: boolean) => {
    if (demo) { showToast("Join-request decisions are unavailable in this demo."); return; }
    if (!detailItem) return;
    const prevRequests = joinRequests;
    setJoinRequests((prev) => prev.filter((q) => q.id !== req.id));
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: approve ? "approve-community-join-request" : "deny-community-join-request", communityId: detailItem.id, requestId: req.id }) });
      if (!r.ok) throw new Error("failed");
      if (approve) {
        setGroupMembers((prev) => prev.some((x) => x.user_id === req.user_id) ? prev : [...prev, { user_id: req.user_id, user_name: req.user_name, user_avatar: req.user_avatar, role: "member" as const }]);
        setDetailItem((d) => d ? { ...d, members: ((d.members as number) || 0) + 1 } : d);
      }
      showToast(approve ? "Request approved" : "Request declined");
    } catch {
      setJoinRequests(prevRequests);
      showToast("Couldn't process request — try again");
    }
  };

  const groups: CommunityGroupRow[] = (liveCommunities?.length ? liveCommunities : (demo ? COMMUNITIES : [])).filter((c) => showNsfw || !c.nsfw);
  const events: CommunityEventRow[] = (liveEvents?.length ? liveEvents : (demo ? EVENTS : [])).filter((e) => showNsfw || !e.nsfw);
  const groupCategories = Array.from(new Set(groups.map((c) => c.cat).filter(Boolean))) as string[];
  const filteredGroups = groupCatFilter === "all" ? groups : groups.filter((c) => c.cat === groupCatFilter);

  return (
    <div className={"screen-el" + (screen === "community" ? " active" : "")} data-screen="community">
      <h1 className="sr-only">Community</h1>
      <div className="hdr" style={{ justifyContent: "space-between", alignItems: "center", padding: `calc(12px + env(safe-area-inset-top,0px)) 18px 12px` }}>
        <button className="chat-back" aria-label="Back" onClick={() => (goBack ? goBack() : showScreen("discover"))}><FiArrowLeft size={20} /></button>
        <div className="logo-link" style={{ fontSize: 37.5, backgroundImage: "linear-gradient(90deg,#FF8A80,#FF4757,#FFD700,#FF8A80,#FF4757,#FF8A80)", backgroundSize: "300% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", color: "transparent", fontWeight: 800, animation: "shimmer 8s ease-in-out infinite" }}>Community</div>
        <button className="hdr-btn" onClick={() => setShowCreate(v => !v)} aria-label="Create" style={{ width: 44, height: 44 }}>+</button>
      </div>
      <div className="conn-tabs" role="tablist" aria-label="Community tabs" style={{ padding: "0 16px" }}>
        {(["groups", "events"] as const).map(t => (
          <button key={t} id={`community-tab-${t}`} role="tab" tabIndex={0} aria-selected={commTab === t} aria-controls="community-panel" className={"conn-tab" + (commTab === t ? " active" : "")} onClick={() => setCommTab(t)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setCommTab(t); } }}>{t === "groups" ? "Groups" : "Events"}</button>
        ))}
      </div>

      {/* Category filter for Groups — same pill shape/metrics as Feed's, Network's,
          and BTS's content-filter chips (.filter-scroll-row/.filter-chip), so
          Community reads as the same control instead of a screen with no filtering
          at all. */}
      {commTab === "groups" && groupCategories.length > 1 && (
        <div className="filter-scroll-row" role="tablist" aria-label="Group category filter" style={{ padding: "10px 16px 2px" }}>
          <button
            type="button"
            role="tab"
            aria-selected={groupCatFilter === "all"}
            className="filter-chip"
            style={{ cursor: "pointer", fontSize: 11, fontWeight: 600, color: groupCatFilter === "all" ? "var(--text)" : "var(--gold)", background: groupCatFilter === "all" ? "rgba(255,215,0,0.3)" : "var(--card-bg)", border: groupCatFilter === "all" ? "1.5px solid rgba(255,215,0,0.4)" : "1px solid var(--border-subtle)", borderRadius: 99, padding: "6px 14px", transition: "all .15s", flexShrink: 0, whiteSpace: "nowrap" }}
            onClick={() => setGroupCatFilter("all")}
          >All</button>
          {groupCategories.map((cat) => (
            <button
              type="button"
              role="tab"
              key={cat}
              aria-selected={groupCatFilter === cat}
              className="filter-chip"
              style={{ cursor: "pointer", fontSize: 11, fontWeight: 600, color: groupCatFilter === cat ? "var(--text)" : "var(--gold)", background: groupCatFilter === cat ? "rgba(255,215,0,0.3)" : "var(--card-bg)", border: groupCatFilter === cat ? "1.5px solid rgba(255,215,0,0.4)" : "1px solid var(--border-subtle)", borderRadius: 99, padding: "6px 14px", transition: "all .15s", flexShrink: 0, whiteSpace: "nowrap" }}
              onClick={() => setGroupCatFilter(cat)}
            >{cat.charAt(0).toUpperCase() + cat.slice(1)}</button>
          ))}
        </div>
      )}

      {/* DETAIL MODAL */}
      {detailItem && detailType && (
        <div ref={detailTrap} className="modal-overlay" role="dialog" aria-modal="true" aria-label="Group detail" style={{ position: "fixed", zIndex: 500 }}>
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.55)" }} onClick={() => setDetailItem(null)} />
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, maxHeight: "85vh", background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: "24px 24px 0 0", overflow: "hidden", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", padding: "20px 20px 0" }}>
              <div>
                <div style={{ fontSize: 20, fontWeight: 800, color: "#fff" }}>{detailType === "group" ? detailItem.name : detailItem.title}</div>
                {/* Vitality line: only real, tracked numbers — member count is
                    always known; a created date only exists for real (DB-backed)
                    groups, so it's omitted rather than faked for demo groups. */}
                {detailType === "group" && (
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 3 }}>
                    {detailItem.members} member{detailItem.members === 1 ? "" : "s"}
                    {(() => {
                      const created = detailItem.created_at ? new Date(detailItem.created_at) : null;
                      if (!created || Number.isNaN(created.getTime())) return null;
                      return <> · since {created.toLocaleDateString("en-US", { month: "short", year: "numeric" })}</>;
                    })()}
                  </div>
                )}
              </div>
              <button aria-label="Close" onClick={() => setDetailItem(null)} style={{ background: "var(--card-bg)", border: "none", borderRadius: "50%", width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "var(--text2)", flexShrink: 0 }}><FiX size={16} /></button>
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px 100px" }}>
              {/* Same img:'' seed-data gap as the card views — gradient-initial fallback */}
              {detailItem.img ? (
                <div style={{ position: "relative", width: "100%", height: 200, borderRadius: 16, marginBottom: 16, overflow: "hidden" }}>
                  <Image src={detailItem.img} alt="Community post image" fill sizes="(max-width: 600px) 100vw, 500px" style={{ objectFit: "cover" }} onError={handleImgError} />
                </div>
              ) : (
                <div style={{ width: "100%", height: 200, borderRadius: 16, marginBottom: 16, background: "linear-gradient(135deg, #2a1a3e 0%, #1a0a2e 100%)", display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,215,0,0.6)", fontSize: "2.5em", fontWeight: 700 }}>
                  {((detailType === "group" ? detailItem.name : detailItem.title) || "").trim().charAt(0).toUpperCase()}
                </div>
              )}
              {detailType === "group" ? (
                <>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: "var(--text2)" }}><FiUsers size={14} /> {detailItem.members} members</span>
                    {detailItem.cat && <button type="button" onClick={() => setBadgeInfo({ name: detailItem.cat as string, desc: "The category this community belongs to.", icon: "🏷", color: "#FFD700" })} style={{ fontSize: 12, padding: "4px 12px", borderRadius: 99, background: "rgba(255,215,0,0.12)", border: "1px solid rgba(255,215,0,0.2)", color: "var(--gold)", fontWeight: 600 }}>{detailItem.cat}</button>}
                    {detailItem.nsfw && <button type="button" onClick={() => setBadgeInfo({ name: "18+", desc: "Adult / NSFW community — only shown to verified adults.", icon: "🔞", color: "#ff6b6b" })} style={{ fontSize: 12, padding: "4px 12px", borderRadius: 99, background: "rgba(255,69,0,0.15)", border: "1px solid rgba(255,69,0,0.3)", color: "#ff6b6b", fontWeight: 600 }}>18+</button>}
                  </div>
                  <div style={{ fontSize: 14, color: "var(--text2)", lineHeight: 1.6, marginBottom: 20 }}>{detailItem.desc || "No description yet."}</div>

                  {/* Community voice room — a shared LiveKit room any member can
                      join (group call). Age verification is enforced server-side. */}
                  {onJoinVoiceRoom && (
                    <button
                      onClick={() => onJoinVoiceRoom(String(detailItem.id), detailItem.name || "Community room")}
                      style={{ width: "100%", padding: "12px 18px", marginBottom: 20, borderRadius: 14, border: "1px solid rgba(255,215,0,0.35)", background: "linear-gradient(135deg, rgba(255,215,0,0.16), rgba(212,165,255,0.16))", color: "var(--gold)", fontSize: 14, fontWeight: 800, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
                    >
                      <FiMic size={16} /> Join voice room
                    </button>
                  )}

                  {/* Rules — real, group-authored data (muse_communities.rules).
                      Read-only for members; community admins can edit inline. */}
                  <CommunityRulesEditor
                    communityId={String(detailItem.id)}
                    rules={Array.isArray(detailItem.rules) ? (detailItem.rules as CommunityRule[]) : []}
                    canEdit={myRole === "admin"}
                    apiFetch={apiFetch}
                    showToast={showToast}
                    onSaved={(nextRules) => setDetailItem((d) => d ? { ...d, rules: nextRules } : d)}
                  />

                  {/* Members — real roster fetched for DB-backed groups, with
                      admin/mod role badges sourced from the actual role column. */}
                  {UUID_RE.test(String(detailItem.id)) && (
                    <div style={{ marginBottom: 20 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#fff", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}><FiUsers size={13} /> Members</div>
                      {membersLoading ? (
                        <div style={{ fontSize: 12, color: "var(--muted)" }}>Loading members…</div>
                      ) : groupMembers.length === 0 ? (
                        <div style={{ fontSize: 12, color: "var(--muted)" }}>No members yet.</div>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          {groupMembers.slice(0, 20).map(m => {
                            const roleBadge = m.role === "admin" ? BADGE_COLORS.gold : m.role === "moderator" ? BADGE_COLORS.blue : null;
                            return (
                              <div key={m.user_id} style={{ display: "flex", alignItems: "center", gap: 10, position: "relative" }}>
                                {m.user_avatar ? (
                                  <div style={{ position: "relative", width: 28, height: 28, borderRadius: "50%", overflow: "hidden", flexShrink: 0 }}>
                                    <Image src={m.user_avatar} alt={m.user_name} fill sizes="28px" style={{ objectFit: "cover" }} onError={handleImgError} />
                                  </div>
                                ) : (
                                  <div style={{ width: 28, height: 28, borderRadius: "50%", background: "var(--badge-bg)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "var(--muted)", flexShrink: 0 }}>{(m.user_name || "?").trim().charAt(0).toUpperCase()}</div>
                                )}
                                <span style={{ fontSize: 13, color: "var(--text2)", flex: 1 }}>{m.user_name || "Member"}</span>
                                {roleBadge && <button type="button" onClick={(e) => { e.stopPropagation(); setBadgeInfo({ name: m.role, desc: m.role === "admin" ? "This member administers the community — they manage the group and its rules." : "This member is a moderator — they help keep the community welcoming and on-topic.", icon: m.role === "admin" ? "🛡" : "✋", color: roleBadge.c }); }} style={{ minHeight: 44, fontSize: 10, padding: "2px 9px", borderRadius: 99, background: roleBadge.bg, border: `1px solid ${roleBadge.bd}`, color: roleBadge.c, fontWeight: 700, textTransform: "capitalize", cursor: "pointer" }}>{m.role}</button>}
                                {canManage && String(m.user_id) !== String(currentUser?.id) && (
                                  <div style={{ position: "relative" }}>
                                    <button
                                      aria-label={`Actions for ${m.user_name}`}
                                      onClick={(e) => { e.stopPropagation(); setMemberMenuFor(memberMenuFor === String(m.user_id) ? null : String(m.user_id)); }}
                                      style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", padding: 4, display: "flex", alignItems: "center" }}
                                    >
                                      <FiMoreHorizontal size={15} />
                                    </button>
                                    {memberMenuFor === String(m.user_id) && (
                                      <div style={{ position: "absolute", right: 0, top: "100%", zIndex: 10, background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 6, minWidth: 150, boxShadow: "0 8px 24px rgba(0,0,0,0.5)" }}>
                                        {m.role !== "admin" && (
                                          <>
                                            <button onClick={() => memberAction("kick", m)} disabled={memberActionId === m.user_id} style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", color: "var(--text)", fontSize: 13, padding: "8px 12px", borderRadius: 8, cursor: "pointer" }} onMouseEnter={(e) => e.currentTarget.style.background = "var(--surface-hover)"} onMouseLeave={(e) => e.currentTarget.style.background = "none"}>Kick</button>
                                            <button onClick={() => memberAction("ban", m)} disabled={memberActionId === m.user_id} style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", color: "#ff6b6b", fontSize: 13, padding: "8px 12px", borderRadius: 8, cursor: "pointer" }} onMouseEnter={(e) => e.currentTarget.style.background = "var(--surface-hover)"} onMouseLeave={(e) => e.currentTarget.style.background = "none"}>Ban</button>
                                            <button onClick={() => memberAction("mute", m)} disabled={memberActionId === m.user_id} style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", color: "var(--text)", fontSize: 13, padding: "8px 12px", borderRadius: 8, cursor: "pointer" }} onMouseEnter={(e) => e.currentTarget.style.background = "var(--surface-hover)"} onMouseLeave={(e) => e.currentTarget.style.background = "none"}>Mute (24h)</button>
                                            <div style={{ height: 1, background: "var(--border-subtle)", margin: "4px 0" }} />
                                          </>
                                        )}
                                        {m.role === "moderator" && (
                                          <button onClick={() => memberAction("remove-mod", m)} disabled={memberActionId === m.user_id} style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", color: "var(--text)", fontSize: 13, padding: "8px 12px", borderRadius: 8, cursor: "pointer" }} onMouseEnter={(e) => e.currentTarget.style.background = "var(--surface-hover)"} onMouseLeave={(e) => e.currentTarget.style.background = "none"}>Remove Mod</button>
                                        )}
                                        {m.role !== "admin" && m.role !== "moderator" && (
                                          <button onClick={() => memberAction("make-mod", m)} disabled={memberActionId === m.user_id} style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", color: "var(--text)", fontSize: 13, padding: "8px 12px", borderRadius: 8, cursor: "pointer" }} onMouseEnter={(e) => e.currentTarget.style.background = "var(--surface-hover)"} onMouseLeave={(e) => e.currentTarget.style.background = "none"}>Make Mod</button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Per-community moderation: real ban/mute rows with undo.
                      Server returns [] for non-admin/mod members. */}
                  {UUID_RE.test(String(detailItem.id)) && canManage && (
                    <CommunityBansMutes
                      communityId={String(detailItem.id)}
                      canLift={myRole === "admin"}
                      apiFetch={apiFetch}
                      showToast={showToast}
                    />
                  )}

                  <div style={{ display: "flex", gap: 8 }}>
                    <button className={joinedIds.has(detailItem.id) ? "btn btn-outline" : "btn btn-gold"} style={{ flex: 1, padding: "14px 0", fontSize: 14, fontWeight: 700, borderRadius: 12, opacity: joinLoading === String(detailItem.id) ? 0.6 : 1 }} onClick={() => toggleJoin(detailItem)} disabled={joinLoading === String(detailItem.id)}>{joinedIds.has(detailItem.id) ? "✓ Joined" : "Join"}</button>
                    <button className="btn btn-outline" style={{ flex: 1, padding: "14px 0", fontSize: 14, fontWeight: 600, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }} onClick={() => shareItem(detailItem.name, getCommunityShareUrl(detailItem.id), showToast)}><FiShare2 size={14} /> Share</button>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: "var(--text2)" }}><FiCalendar size={14} /> {detailItem.date || "TBD"}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: "var(--text2)" }}><FiMapPin size={14} /> {detailItem.loc || "Online"}</span>
                  </div>
                  <div style={{ fontSize: 14, color: "var(--text2)", lineHeight: 1.6, marginBottom: 20 }}>{detailItem.desc || "No description yet."}</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className={"btn " + (rsvpdEvents.includes(detailItem.id) ? "btn-outline" : "btn-gold")} style={{ flex: 1, padding: "14px 0", fontSize: 14, fontWeight: 700, borderRadius: 12, opacity: rsvpLoading === detailItem.id ? 0.6 : 1 }} onClick={() => handleRsvp(detailItem)} disabled={rsvpLoading === detailItem.id}>{rsvpdEvents.includes(detailItem.id) ? "✓ Going" : "RSVP"}</button>
                    <button className="btn btn-outline" style={{ flex: 1, padding: "14px 0", fontSize: 14, fontWeight: 600, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }} onClick={() => shareItem(detailItem.title, getEventShareUrl(detailItem.id), showToast)}><FiShare2 size={14} /> Share</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div ref={createCommTrap} className="modal-overlay" role="dialog" aria-modal="true" aria-label={commTab === "groups" ? "Create group" : "Create event"} style={{ position: "fixed", zIndex: 400 }}>
          <div className="modal-header">
            <button className="modal-back" onClick={() => setShowCreate(false)} aria-label="Back"><FiArrowLeft size={20} /></button>
            <div className="modal-title">{commTab === "groups" ? "Create Group" : "Create Event"}</div>
            <div style={{ width: 42 }} />
          </div>
          <div className="modal-body" style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
            {commTab === "groups" ? (
              <>
                <input className="inp" aria-label="Group name" placeholder="Group name" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} style={{ marginBottom: 8 }} />
                <input className="inp" aria-label="Description" placeholder="Description" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} style={{ marginBottom: 8 }} />
                <input className="inp" aria-label="Category" placeholder="Category (e.g. Photography, Fashion)" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))} style={{ marginBottom: 10 }} />
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text2)", marginBottom: 12, cursor: "pointer" }}>
                  <input type="checkbox" aria-label="18+ / NSFW group" checked={form.isNsfw} onChange={e => setForm(p => ({ ...p, isNsfw: e.target.checked }))} style={{ accentColor: "#ffd700", width: 16, height: 16 }} /> 18+ / NSFW group
                </label>
              </>
            ) : (
              <>
                <input className="inp" aria-label="Event title" placeholder="Event title" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} style={{ marginBottom: 8 }} />
                <input className="inp" aria-label="Event description" placeholder="Description" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} style={{ marginBottom: 8 }} />
                <input className="inp" aria-label="Event date" placeholder="Date (e.g. Aug 28, 2026)" value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} style={{ marginBottom: 8 }} />
                <input className="inp" aria-label="Event location" placeholder="Location" value={form.location} onChange={e => setForm(p => ({ ...p, location: e.target.value }))} style={{ marginBottom: 10 }} />
              </>
            )}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-gold" style={{ flex: 1, padding: "14px 0", fontSize: 14, fontWeight: 700, borderRadius: 12 }} onClick={submitCreate}>Create</button>
              <button className="btn btn-outline" style={{ flex: 1, padding: "14px 0", fontSize: 14, fontWeight: 600, borderRadius: 12 }} onClick={() => setShowCreate(false)}>{STRINGS.cancel}</button>
            </div>
          </div>
        </div>
      )}

      {/* One shared scroll container, not two separate panels — groups/events
          content is conditionally rendered inside it, so the tab/tabpanel
          relationship is expressed by swapping id/aria-labelledby to whichever
          tab is active, with both tab buttons pointing aria-controls at this
          single panel id. */}
      <div id="community-panel" role="tabpanel" aria-labelledby={`community-tab-${commTab}`} style={{ flex: 1, overflowY: "auto", padding: "0 16px 80px" }}>
        {commTab === "groups" && filteredGroups.length === 0 && (
          <EmptyState icon={<FiUsers size={44} />} title="No communities yet" sub="Communities are starting soon — create one and gather your crew." />
        )}
        {commTab === "events" && events.length === 0 && (
          <EmptyState icon={<FiCalendar size={44} />} title="No events yet" sub="When events are posted they'll appear here." />
        )}
        {commTab === "groups" && filteredGroups.map((c) => (
          <div key={c.id} className="conn-card" style={{ marginBottom: 10, padding: 0, overflow: "hidden", flexDirection: "column", alignItems: "center", cursor: "pointer", position: "relative" }} onClick={() => openGroupDetail(c)}>
            {/* Top-banner layout (matches Events). Seeded communities have img:"" — a bare
                <img src=""> doesn't reliably fire onError, so guard explicitly and render an
                initials-gradient banner instead of a blank hole. */}
            {c.img ? (
              <div style={{ position: "relative", width: "100%", height: 140 }}>
                <Image loading="lazy" src={c.img} alt={c.name} fill sizes="(max-width: 600px) 100vw, 500px" className="comm-banner" style={{ objectFit: "cover" }} onError={handleImgError} />
              </div>
            ) : (
              <div style={{ width: "100%", height: 140, background: "linear-gradient(135deg, #2a1a3e 0%, #1a0a2e 100%)", display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,215,0,0.6)", fontSize: "2em", fontWeight: 700 }}>
                {(c.name || "").trim().charAt(0).toUpperCase()}
              </div>
            )}
            <button aria-label="Report community" title="Report" onClick={(e) => { e.stopPropagation(); setReportTarget({ id: c.id, type: "community", name: c.name || "community" }); setShowReport(true); }} style={{ position: "absolute", top: 8, right: 8, zIndex: 2, width: 28, height: 28, borderRadius: "50%", border: "1px solid var(--border-subtle)", background: "var(--card-bg)", color: "var(--muted)", fontSize: 13, lineHeight: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>⋯</button>
            {/* width:"100%" is required — .conn-card sets align-items:flex-start, so a
                column child without explicit width shrink-wraps and left-anchors, making
                the title and badges center against different reference boxes. */}
            <div className="conn-content" style={{ width: "100%", padding: 14, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center" }}>
              <div className="conn-meta" style={{ fontSize: 13, color: "var(--gold)", fontWeight: 700, marginBottom: 6 }}>{c.members} members</div>
              <div className="conn-name" style={{ fontSize: 19.5 }}>{c.name}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", marginTop: 8, marginBottom: 8 }}>
                {(() => {
                  const badges: { t: string; bg: string; bd: string; c: string }[] = [];
                  const cat = c.cat || "Community";
                  badges.push({ t: cat.charAt(0).toUpperCase() + cat.slice(1), ...BADGE_COLORS.gold });
                  if (((c.members as number) || 0) >= 500) badges.push({ t: "Large", ...BADGE_COLORS.blue });
                  else if (((c.members as number) || 0) >= 100) badges.push({ t: "Growing", ...BADGE_COLORS.blue });
                  else badges.push({ t: "Intimate", ...BADGE_COLORS.blue });
                  if (joinedIds.has(c.id)) badges.push({ t: "✓ Joined", ...BADGE_COLORS.green });
                  else badges.push({ t: "Open to Join", ...BADGE_COLORS.lavender });
                  if (c.nsfw) badges.push({ t: "18+", ...BADGE_COLORS.red });
                  return badges.map(b => <button type="button" key={b.t} onClick={(e) => { e.stopPropagation(); setBadgeInfo({ name: b.t, desc: b.t === "✓ Joined" ? "You've joined this community." : b.t === "Open to Join" ? "This community is open — anyone can join." : b.t === "18+" ? "Adult / NSFW community — only shown to verified adults." : b.t === "Large" ? "A large community with 500+ members." : b.t === "Growing" ? "A growing community with 100+ members." : b.t === "Small" ? "A small community with under 100 members." : "The category this community belongs to.", icon: b.t === "✓ Joined" ? "✅" : b.t === "Open to Join" ? "👋" : b.t === "18+" ? "🔞" : b.t === "Large" ? "👥" : b.t === "Growing" ? "🌱" : b.t === "Small" ? "🏷" : "🏷", color: b.c });}} style={{ minHeight: 44, fontSize: 11, padding: "3px 10px", borderRadius: 99, background: b.bg, border: `1px solid ${b.bd}`, color: b.c, fontWeight: 600, cursor: "pointer" }}>{b.t}</button>);
                })()}
              </div>
            </div>
            <div style={{ padding: "0 14px 14px", width: "100%", position: "relative", zIndex: 1 }}>
              <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                <button className={joinedIds.has(c.id) ? "btn btn-outline" : "btn btn-gold"} style={{ fontSize: 12, padding: "11px 24px", fontWeight: 700, borderRadius: 12, opacity: joinLoading === String(c.id) ? 0.6 : 1 }} onClick={(e) => { e.stopPropagation(); toggleJoin(c); }} disabled={joinLoading === String(c.id)}>{joinedIds.has(c.id) ? "✓ Joined" : "Join"}</button>
                <button className="btn btn-outline" style={{ fontSize: 12, padding: "11px 24px", fontWeight: 600, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }} onClick={(e) => { e.stopPropagation(); shareItem(c.name, getCommunityShareUrl(c.id), showToast); }}><FiShare2 size={12} /> Share</button>
              </div>
            </div>
          </div>
        ))}
        {commTab === "events" && events.map((ev) => (
          <div key={ev.id} className="conn-card" style={{ flexDirection: "column", alignItems: "center", marginBottom: 10, padding: 0, overflow: "hidden", borderRadius: 16, cursor: "pointer", position: "relative" }} onClick={() => openEventDetail(ev)}>
            {ev.img ? (
              <div style={{ position: "relative", width: "100%", height: 160 }}>
                <Image loading="lazy" src={ev.img} alt={ev.title} fill sizes="(max-width: 600px) 100vw, 500px" className="comm-banner" style={{ objectFit: "cover" }} onError={handleImgError} />
              </div>
            ) : (
              <div style={{ width: "100%", height: 160, background: "linear-gradient(135deg, #2a1a3e 0%, #1a0a2e 100%)", display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,215,0,0.6)", fontSize: "2em", fontWeight: 700 }}>
                {(ev.title || "").trim().charAt(0).toUpperCase()}
              </div>
            )}
            <button aria-label="Report event" title="Report" onClick={(e) => { e.stopPropagation(); setReportTarget({ id: ev.id, type: "community_event", name: ev.title || "event" }); setShowReport(true); }} style={{ position: "absolute", top: 8, right: 8, zIndex: 2, width: 28, height: 28, borderRadius: "50%", border: "1px solid var(--border-subtle)", background: "var(--card-bg)", color: "var(--muted)", fontSize: 13, lineHeight: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>⋯</button>
            {/* width:"100%" fixes shrink-wrap left-anchoring under .conn-card's
                align-items:flex-start — same root cause as the Groups cards above. */}
            <div style={{ width: "100%", padding: 16, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
              <div className="conn-name" style={{ fontSize: 15, width: "100%" }}>{ev.title}</div>
              <div style={{ display: "flex", gap: 10, marginTop: 6, justifyContent: "center", width: "100%" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--text2)" }}><FiCalendar size={12} /> {ev.date}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--text2)" }}><FiMapPin size={12} /> {ev.loc}</span>
              </div>
              <div style={{ fontSize: 13, color: "var(--text2)", lineHeight: 1.5, marginTop: 8, width: "100%" }}>{ev.desc?.slice(0, 80)}{ev.desc?.length > 80 ? "..." : ""}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", marginTop: 10, width: "100%" }}>
                {(() => {
                  const badges: { t: string; bg: string; bd: string; c: string }[] = [];
                  const d = String(ev.date || "").toLowerCase();
                  if (/today|tonight/.test(d)) badges.push({ t: "Today", ...BADGE_COLORS.gold });
                  else if (/this week|tomorrow|mon|tue|wed|thu|fri|sat|sun/.test(d)) badges.push({ t: "This week", ...BADGE_COLORS.gold });
                  else badges.push({ t: "Upcoming", ...BADGE_COLORS.muted });
                  if (/online|virtual|zoom/i.test(String(ev.loc))) badges.push({ t: "Online", ...BADGE_COLORS.blue });
                  else badges.push({ t: "In person", ...BADGE_COLORS.blue });
                  if (rsvpdEvents.includes(ev.id)) badges.push({ t: "✓ Going", ...BADGE_COLORS.green });
                  else badges.push({ t: "RSVP open", ...BADGE_COLORS.lavender });
                  if (ev.nsfw) badges.push({ t: "18+", ...BADGE_COLORS.red });
                  return badges.map(b => <button type="button" key={b.t} onClick={(e) => { e.stopPropagation(); setBadgeInfo({ name: b.t, desc: b.t === "Today" ? "This event is happening today." : b.t === "This week" ? "This event is happening this week." : b.t === "Upcoming" ? "This event is scheduled for a later date." : b.t === "Online" ? "This event takes place online / virtually." : b.t === "In person" ? "This event is held in person at a live location." : b.t === "✓ Going" ? "You've RSVP'd to this event." : b.t === "RSVP open" ? "This event is open for RSVPs right now." : b.t === "18+" ? "Adult / NSFW event — only shown to verified adults." : "This event's status.", icon: b.t === "Today" ? "📌" : b.t === "This week" ? "📅" : b.t === "Upcoming" ? "🗓" : b.t === "Online" ? "💻" : b.t === "In person" ? "📍" : b.t === "✓ Going" ? "✅" : b.t === "RSVP open" ? "🎟" : "🔞", color: b.c });}} style={{ minHeight: 44, fontSize: 11, padding: "3px 10px", borderRadius: 99, background: b.bg, border: `1px solid ${b.bd}`, color: b.c, fontWeight: 600, cursor: "pointer" }}>{b.t}</button>);
                })()}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, padding: "0 16px 16px", width: "100%", justifyContent: "center", position: "relative", zIndex: 1 }}>
              <button className={"btn " + (rsvpdEvents.includes(ev.id) ? "btn-outline" : "btn-gold")} style={{ padding: "12px 24px", fontSize: 13, fontWeight: 700, borderRadius: 12, opacity: rsvpLoading === ev.id ? 0.6 : 1 }} onClick={(e) => { e.stopPropagation(); handleRsvp(ev); }} disabled={rsvpLoading === ev.id}>{rsvpdEvents.includes(ev.id) ? "✓ Going" : "RSVP"}</button>
              <button className="btn btn-outline" style={{ padding: "12px 24px", fontSize: 13, fontWeight: 600, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }} onClick={(e) => { e.stopPropagation(); shareItem(ev.title, getEventShareUrl(ev.id), showToast); }}><FiShare2 size={12} /> Share</button>
            </div>
          </div>
        ))}
      </div>
      <BadgeInfoModal info={badgeInfo} onClose={() => setBadgeInfo(null)} />
      <Nav active="community" onNavigate={showScreen} onHamburgerToggle={openHamburger} unreadCount={unreadNotificationCount} />
    </div>
  );
});

export default CommunityScreen;
