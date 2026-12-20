/** Activity hub panel for the menu: notifications (swipe to dismiss), applied/saved briefs, bookings and reports tabs. */
"use client";
import Image from "next/image";
import StreakWidget from "./StreakWidget";
import React, { useEffect, useRef, useState, useCallback } from "react";
import { FiTrash2 } from "@/components/icons/muse-icons";
import type { Screen } from "./types";
import type { AuthFetchFn } from "../page-models";
import { EmptyState } from "./EmptyState";
import { Glyph } from "@/app/(muse)/muse/components/EmojiIcon";

// Fully-populated demo activity feed. Owner requirement: demo mode must look
// published, so the bell never shows "No notifications yet". Shapes mirror
// get-notifications rows: id, from, text, type, read, created_at.
export const DEMO_NOTIFICATIONS = [
  { id: "n1", from: "Maya Chen", text: "liked your photo", type: "like", read: false, created_at: new Date(Date.now() - 12 * 60000).toISOString() },
  { id: "n2", from: "Andre Silva", text: "sent you a message", type: "message", read: false, created_at: new Date(Date.now() - 47 * 60000).toISOString() },
  { id: "n3", from: "Priya Nair", text: "it's a match — you both swiped right", type: "match", read: false, created_at: new Date(Date.now() - 3 * 3600000).toISOString() },
  { id: "n4", from: "Jordan Blake", text: "booked your Golden Hour Portrait session", type: "booking", read: true, created_at: new Date(Date.now() - 9 * 3600000).toISOString() },
  { id: "n5", from: "Musa by WYZ", text: "your profile is now verified ✓", type: "system", read: true, created_at: new Date(Date.now() - 26 * 3600000).toISOString() },
  { id: "n6", from: "Lena Ortiz", text: "started following you", type: "follow", read: true, created_at: new Date(Date.now() - 2 * 86400000).toISOString() },
  { id: "n7", from: "Dev Patel", text: "commented: “This lighting is unreal ”", type: "comment", read: true, created_at: new Date(Date.now() - 3 * 86400000).toISOString() },
];

// Local shapes for the activity panel. Notification rows come back from the
// panel's own GET (from/avatar/text/read/created_at); report rows from
// `type=my-reports`; booking rows are page.tsx's myBookings (id/status/
// created_at plus the embedded session title). Optional where a row may omit
// a field; `created_at` stays required because it always reaches `new Date`.
export type NotificationItem = {
  id: string | number;
  from?: string;
  avatar?: string;
  _systemAvatar?: string;
  text?: string;
  type?: string;
  read?: boolean;
  created_at: string;
};

export type MyReport = {
  id: string | number;
  status?: string;
  target_type?: string;
  reason?: string;
  resolution_note?: string;
  created_at: string;
};

export type BookingRow = {
  id: string | number;
  status?: string;
  created_at: string;
  session_id?: { title?: string } | null;
};

export type BookingsForHub = { asBooker: BookingRow[]; asHost: BookingRow[] };

export type HubTab = "notif" | "applied" | "saved" | "bookings" | "reports";

// Page-level discovery preferences (page.tsx / SettingsScreen own the same shape).
export type DiscoveryPrefs = { ageMin: number; ageMax: number; distance: number; gender: string };

// The forum-post row useFeedData owns; page passes its setter straight through.
export type ForumPostRow = {
  id: number;
  title: string;
  body: string;
  author: string;
  avatar: string;
  votes: number;
  comments: { author: string; text: string }[];
  cat: string;
  time: string;
  pinned: boolean;
};

export interface ActivityPanelProps {
  authFetch: AuthFetchFn;
  demo?: boolean;
  appliedBriefs: (string | number)[];
  savedBriefs: (string | number)[];
  bookingsForHub?: BookingsForHub;
  weeklyLogins: boolean[];
  loginStreak: number;
  setShowHamburger: (v: boolean) => void;
  showScreen: (s: Screen) => void;
  onStreakTap?: () => void;
  onMarkAllRead?: () => void;
  briefTitleById?: Record<string, string>;
}

export function NotificationAvatar({ name, src, letter }: { name?: string; src?: string; letter?: string }) {
  const [failed, setFailed] = useState(false);
  const initial = letter || (name || "A").charAt(0).toUpperCase();
  if (!src || failed) {
    return <div style={{ width: 40, height: 40, borderRadius: "50%", background: "linear-gradient(135deg,var(--gold),var(--pink),var(--lavender))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 800, color: "#fff", flexShrink: 0 }}><Glyph v={initial} /></div>;
  }
  return <Image loading="lazy" src={src} alt={`${name || "Notification sender"}'s avatar`} width={40} height={40} onError={() => setFailed(true)} style={{ borderRadius: "50%", objectFit: "cover", backgroundColor: "var(--card-bg)", flexShrink: 0 }} />;
}

// Swipe-to-dismiss notification row. Horizontal swipe (touch OR mouse) translates
// the row with the finger, reveals a red delete tint behind it, and on release
// past the 90px threshold slides the row fully off-screen, collapses its height,
// then removes it (and fires the backend delete). Only one row is draggable at a
// time (governed by activeDragId from the parent); while one is active, all other
// rows' handlers short-circuit and stay inert.
export function SwipeableNotification({ a, activeDragId, setActiveDragId, onRemove, disabled = false }: {
  a: NotificationItem;
  activeDragId: string | null;
  setActiveDragId: (id: string | null) => void;
  onRemove: (id: string) => void;
  disabled?: boolean;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const horizDragRef = useRef(false);
  const dxRef = useRef(0);
  const doneRef = useRef(false);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [collapsing, setCollapsing] = useState(false);
  const [gone, setGone] = useState(false);
  const idStr = String(a.id);

  // Native touchmove handler (React attaches touch listeners as passive, so
  // e.preventDefault() there won't work) — blocks the conn-scroll parent from
  // scrolling while a horizontal swipe is in progress.
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const onTouchMove = (e: TouchEvent) => {
      if (horizDragRef.current && e.cancelable) e.preventDefault();
    };
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => el.removeEventListener("touchmove", onTouchMove);
  }, []);

  const begin = (clientX: number, clientY: number) => {
    if (disabled || doneRef.current || gone) return;
    if (startRef.current) return; // already actively tracking this gesture
    if (activeDragId != null && activeDragId !== idStr) return; // another row is dragging — stay inert
    startRef.current = { x: clientX, y: clientY };
    horizDragRef.current = false;
    dxRef.current = 0;
    setDx(0);
    setDragging(true);
    setActiveDragId(idStr);
  };

  const moveTo = (clientX: number, clientY: number) => {
    if (!startRef.current) return;
    const x = clientX - startRef.current.x;
    const y = clientY - startRef.current.y;
    if (!horizDragRef.current) {
      if (Math.abs(x) > 12 && Math.abs(x) > Math.abs(y)) {
        horizDragRef.current = true;
      } else if (Math.abs(y) > Math.abs(x)) {
        // Vertical intent — hand back to the scroll container and abort.
        startRef.current = null;
        horizDragRef.current = false;
        dxRef.current = 0;
        setDx(0);
        setDragging(false);
        setActiveDragId(null);
        return;
      }
    }
    if (horizDragRef.current) {
      dxRef.current = Math.max(-280, Math.min(280, x));
      setDx(dxRef.current);
    }
  };

  const end = () => {
    if (!startRef.current) { setDragging(false); return; }
    startRef.current = null;
    setDragging(false);
    setActiveDragId(null);
    horizDragRef.current = false;
    if (Math.abs(dxRef.current) > 90) {
      setRemoving(true);
      setTimeout(() => {
        if (doneRef.current) return;
        doneRef.current = true;
        setCollapsing(true);
        setTimeout(() => { onRemove(idStr); setGone(true); }, 250);
      }, 250);
    } else {
      dxRef.current = 0;
      setDx(0);
    }
  };

  const cancel = () => {
    startRef.current = null;
    horizDragRef.current = false;
    dxRef.current = 0;
    setDx(0);
    setDragging(false);
    setActiveDragId(null);
  };

  if (gone) return null;

  const offPct = dx > 0 ? "120%" : "-120%";

  return (
    <div data-swipe-row={idStr} style={{ position: "relative", overflow: "hidden", borderRadius: 8, marginBottom: 4, maxHeight: collapsing ? 0 : 400, opacity: collapsing ? 0 : 1, transition: dragging || removing ? "none" : "max-height 220ms ease, opacity 220ms ease" }}>
      {/* Red delete reveal behind the sliding row */}
      <div style={{ position: "absolute", inset: 0, zIndex: 0, pointerEvents: "none", background: "linear-gradient(90deg, rgba(255,55,55,0.45) 0%, rgba(255,55,55,0.05) 30%, rgba(120,20,20,0.10) 70%, rgba(255,55,55,0.45) 100%)", opacity: dragging || removing ? (removing ? 1 : 0.2 + Math.min(1, Math.abs(dx) / 90) * 0.8) : 0, transition: "opacity 160ms ease", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ color: "#ff8a80", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", gap: 5, opacity: dragging || removing ? 1 : 0, background: "rgba(0,0,0,0.35)", padding: "3px 8px", borderRadius: 99, transition: "opacity 160ms ease" }}><FiTrash2 size={14} /> Swipe to remove</span>
      </div>
      <div
        ref={rowRef}
        onPointerDown={(e) => { if (e.pointerType === "mouse" && e.button !== 0) return; begin(e.clientX, e.clientY); if (startRef.current) { try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* capture may fail */ } } }}
        onPointerMove={(e) => moveTo(e.clientX, e.clientY)}
        onPointerUp={end}
        onPointerCancel={cancel}
        onTouchStart={(e) => begin(e.touches[0]?.clientX ?? 0, e.touches[0]?.clientY ?? 0)}
        onTouchMove={(e) => moveTo(e.touches[0]?.clientX ?? 0, e.touches[0]?.clientY ?? 0)}
        onTouchEnd={end}
        onTouchCancel={cancel}
        style={{ display: "flex", gap: 12, padding: "12px 0", borderBottom: "1px solid var(--border-subtle)", opacity: a.read ? 0.55 : 1, background: a.read ? "transparent" : "rgba(255,215,0,0.03)", position: "relative", zIndex: 1, touchAction: "pan-y", userSelect: dragging ? "none" : undefined, transform: removing ? `translateX(${offPct})` : `translateX(${dx}px)`, transition: dragging ? "none" : "transform 220ms ease", willChange: "transform" }}
      >
        <NotificationAvatar name={a.from} src={a.avatar} letter={a._systemAvatar} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, color: "var(--text)", display: "flex", alignItems: "flex-start", gap: 6 }}>
            <span><strong>{a.from}</strong> {a.text}</span>
          </div>
          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>{new Date(a.created_at).toLocaleString()}</div>
        </div>
        {/* Accessible dismiss. Rows were swipe-only, so this action was
            unreachable without a touch gesture (and invisible to keyboard and
            screen-reader users). It stays in the tab order at opacity 0 and is
            revealed on hover / focus-within / focus-visible via muse.css. */}
        <button
          type="button"
          className="notif-dismiss-btn"
          aria-label={`Dismiss notification from ${a.from || "Musa by WYZ"}`}
          onClick={(e) => { e.stopPropagation(); onRemove(idStr); }}
          style={{ flexShrink: 0, alignSelf: "center", width: 44, height: 44, borderRadius: 8, border: "1px solid var(--border-subtle)", background: "rgba(255,255,255,0.04)", color: "var(--muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
        >
          <FiTrash2 size={15} />
        </button>
      </div>
    </div>
  );
}

export function ActivityPanel({ authFetch, demo = false, appliedBriefs, savedBriefs, bookingsForHub, weeklyLogins, loginStreak, setShowHamburger, showScreen, onStreakTap, onMarkAllRead, briefTitleById }: ActivityPanelProps) {
  const [hubTab, setHubTab] = useState<"notif" | "applied" | "saved" | "bookings" | "reports">("notif");
  const [myReports, setMyReports] = useState<MyReport[] | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  // Bumped on every loadNotifications call, and stamped onto that call's own
  // closure as reqId — see the comment below for why.
  const notifReqIdRef = useRef(0);
  // Swipe-to-dismiss: only one row is draggable at a time. activeDragId carries
  // the id of the row currently being dragged so every other SwipeableNotification
  // short-circuits its handlers. pendingDeletionRef guards the backend call so a
  // notification is deleted exactly once (it also stays deleted on reload).
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const pendingDeletionRef = useRef<Set<string>>(new Set());
  const removeNotification = useCallback((id: string) => {
    if (demo) return;
    if (pendingDeletionRef.current.has(id)) return;
    pendingDeletionRef.current.add(id);
    setNotifications(prev => prev.filter(n => String(n.id) !== String(id)));
    if (authFetch) {
      authFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete-notification", id }) }).catch(() => {});
    }
  }, [authFetch, demo]);
  const [notifFilter, setNotifFilter] = useState<"all" | "unread" | "match" | "message" | "booking" | "quest" | "brief" | "community">("all");
  const [notifOffset, setNotifOffset] = useState(0);
  const [notifHasMore, setNotifHasMore] = useState(true);
  // Robust brief lookup for the Applied/Saved tabs: fetch the real briefs once
  // so titles resolve from live data instead of showing a bare "Quest #<id>"
  // when briefTitleById (a precomputed map) doesn't happen to cover the id.
  const [briefTitleMap, setBriefTitleMap] = useState<Record<string, string>>(briefTitleById || {});
  useEffect(() => {
    let cancelled = false;
    authFetch("/api/muse?type=briefs").then((r) => r.json()).then((d: { briefs?: Array<{ id?: string | number; title?: string; name?: string }> }) => {
      if (cancelled) return;
      const map: Record<string, string> = { ...(briefTitleById || {}) };
      for (const b of (d.briefs || [])) { if (b?.id != null && (b.title || b.name)) map[String(b.id)] = (b.title || b.name) as string; }
      setBriefTitleMap(map);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [authFetch, briefTitleById]);

  useEffect(() => {
    if (hubTab === "reports" && myReports === null && authFetch) {
      authFetch("/api/muse?type=my-reports").then((r) => r.json()).then((d: { reports?: MyReport[] }) => setMyReports(d.reports || [])).catch(() => setMyReports([]));
    }
  }, [hubTab, myReports, authFetch]);

  const loadNotifications = useCallback(async (append = false) => {
    if (!authFetch) return;
    if (demo) {
      // Populated demo activity feed (see DEMO_NOTIFICATIONS) instead of the
      // "No notifications yet" empty state.
      setNotifications(DEMO_NOTIFICATIONS);
      setNotifHasMore(false);
      setNotifOffset(DEMO_NOTIFICATIONS.length);
      return;
    }
    // Ghost-notification bug: switching tabs fast (e.g. All -> Unread before
    // All's request finished) used to let the OLD, slower request's response
    // land AFTER the new one and unconditionally overwrite `notifications`
    // with the wrong tab's data — so "0 unread" could still show whatever
    // items "All" had just fetched, instead of the empty state. A loading-
    // flag guard here previously made it worse: it silently dropped the
    // NEW request while the old one was still in flight, so nothing ever
    // re-fetched for the tab actually being viewed. Stamping each call with
    // an incrementing id and only applying the result if it's still the
    // most recent one fixes both: stale responses are discarded, and every
    // tab switch always gets its own fetch.
    const reqId = ++notifReqIdRef.current;
    try {
      // "unread" is a read-state meta-filter, not a notification `type` — sending it as
      // type: "unread" (as this used to) filtered the query down to rows whose real
      // `type` column literally equals the string "unread" (none), which is why the
      // Unread tab silently returned an empty/different list from every other tab.
      // Only forward `type` for actual category filters (match/message/booking/etc).
      const isCategoryFilter = notifFilter !== "all" && notifFilter !== "unread";
      const res = await authFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "get-notifications", limit: 30, offset: append ? notifOffset : 0, unreadOnly: notifFilter === "unread", type: isCategoryFilter ? notifFilter : undefined }) });
      const data: { success?: boolean; notifications?: NotificationItem[] } = await res.json();
      if (reqId !== notifReqIdRef.current) return; // superseded by a newer request — discard
      if (data.success) {
        const newNotifs = data.notifications || [];
        setNotifications(prev => append ? [...prev, ...newNotifs] : newNotifs);
        setNotifHasMore(newNotifs.length >= 30);
        if (!append) setNotifOffset(newNotifs.length);
        else setNotifOffset(prev => prev + newNotifs.length);
      } else {
        // Root cause of the "Load more" under an empty state bug: this
        // branch (API responded but data.success was false) used to leave
        // notifHasMore at its initial `true` forever. The render guard
        // above (notifications.length > 0) now masks it either way, but
        // fixing it here too keeps the state itself honest.
        setNotifHasMore(false);
      }
    } catch (e) {
      console.error("[ActivityPanel] loadNotifications failed:", e);
      setNotifHasMore(false);
    }
  }, [authFetch, notifOffset, notifFilter]);

  useEffect(() => {
    if (hubTab === "notif") {
      setNotifications([]);
      setNotifOffset(0);
    }
  }, [hubTab, notifFilter]);

  useEffect(() => {
    if (hubTab === "notif") loadNotifications();
  }, [hubTab, notifFilter, loadNotifications]);

  const markAllRead = async () => {
    if (demo) return;
    if (!authFetch) return;
    try {
      await authFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "mark-all-notifications-read" }) });
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      // Audit fix (2026-09-08): this only cleared THIS panel's own,
      // separately-fetched `notifications` list — the bottom-nav bell badge
      // is driven by a different state (page.tsx's activityFeed, via
      // unreadCount/onOpenActivity), so tapping "Mark all read" here used to
      // leave the bell showing a stale nonzero count. Same underlying fact
      // ("do I have unread notifications"), two disconnected sources of
      // truth — the same class of bug already fixed for the bell's shape
      // (dot vs. pill) elsewhere in this app.
onMarkAllRead?.();
    } catch { /* mark-read is best-effort */ }
  };

  const clearAll = async () => {
    if (demo) return;
    if (!authFetch) return;
    try {
      await authFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "clear-all-notifications" }) });
      setNotifications([]);
      onMarkAllRead?.();
    } catch { /* clear is best-effort */ }
  };

  const tabBtn = (key: HubTab, label: string) => (
    <button type="button" key={key} aria-pressed={hubTab === key} className={"conn-tab-sub" + (hubTab === key ? " active" : "")} onClick={() => setHubTab(key)} style={{ fontSize: 11, padding: "5px 10px", flexShrink: 0 }}>{label}</button>
  );

  return (
    <>
      {/* Own header removed — "Your Activity" now renders in the hamburger panel's
          single top bar (centered next to its one back arrow) instead of duplicating
          a second header+back-button combo here, further down the scrolling body. */}
      <StreakWidget weeklyLogins={weeklyLogins} loginStreak={loginStreak} onTap={onStreakTap} />
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 8, paddingTop: 10, marginBottom: 10, scrollbarWidth: "none" }}>
        {tabBtn("notif", "Notifications")}
        {tabBtn("applied", `Applied (${appliedBriefs.length})`)}
        {tabBtn("saved", `Saved (${savedBriefs.length})`)}
        {tabBtn("bookings", `Bookings (${(bookingsForHub?.asBooker || []).length + (bookingsForHub?.asHost || []).length})`)}
        {tabBtn("reports", "Reports")}
      </div>

      {hubTab === "notif" && (
        <>
          <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 8, paddingTop: 10, marginBottom: 10, scrollbarWidth: "none" }}>
            {(["all", "unread", "match", "message", "booking", "quest", "brief", "community"] as const).map(f => (
              <button type="button" key={f} aria-pressed={notifFilter === f} className={"conn-tab-sub" + (notifFilter === f ? " active" : "")} onClick={() => setNotifFilter(f)} style={{ fontSize: 10, padding: "4px 10px", flexShrink: 0, textTransform: "capitalize" }}>{f}</button>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <div style={{ fontSize: 12, color: "var(--text2)" }}>{notifications.filter(n => !n.read).length} unread</div>
            <div style={{ display: "flex", gap: 12 }}>
              {notifications.some(n => !n.read) && <button onClick={markAllRead} disabled={demo} title={demo ? "Notifications are read-only in this demo" : undefined} style={{ fontSize: 11, color: "var(--gold)", fontWeight: 600, background: "none", border: "none", cursor: demo ? "not-allowed" : "pointer", opacity: demo ? 0.55 : 1 }}>Mark all read</button>}
              {notifications.length > 0 && <button onClick={clearAll} disabled={demo} title={demo ? "Notifications are read-only in this demo" : undefined} style={{ fontSize: 11, color: "#ff8a80", fontWeight: 600, background: "none", border: "none", cursor: demo ? "not-allowed" : "pointer", opacity: demo ? 0.55 : 1 }}>Clear all</button>}
            </div>
          </div>
          {notifications.length === 0
            ? <EmptyState icon="🔔" title="No notifications yet" sub="Likes, matches, bookings and activity will appear here." />
          : notifications.map(a => (
              <SwipeableNotification key={a.id} a={a} activeDragId={activeDragId} setActiveDragId={setActiveDragId} onRemove={removeNotification} disabled={demo} />
          ))}
          {/* Audit fix (2026-09-08): notifHasMore starts true and is only
              flipped to false once a fetch actually resolves — if that
              fetch errors (network hiccup, auth not ready yet) the catch
              block below leaves it true forever, so "Load more" could sit
              directly under the "No notifications yet" empty state,
              offering to load more of a list that's empty. Gating on an
              actual loaded item removes the contradiction regardless of
              why the fetch didn't complete. */}
          {notifHasMore && notifications.length > 0 && (
            <button onClick={() => loadNotifications(true)} style={{ width: "100%", padding: 10, marginTop: 12, fontSize: 12, color: "var(--gold)", fontWeight: 600, background: "rgba(255,215,0,0.06)", border: "1px solid rgba(255,215,0,0.15)", borderRadius: 8, cursor: "pointer" }}>Load more</button>
          )}
        </>
      )}

      {(hubTab === "applied" || hubTab === "saved") && (() => {
        const ids = hubTab === "applied" ? appliedBriefs : savedBriefs;
        if (!ids.length) return <div style={{ textAlign: "center", padding: 40, color: "var(--muted)", fontSize: 13 }}>{hubTab === "applied" ? "You haven't applied to any quests yet." : "No saved quests yet."}</div>;
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {ids.map((id, i) => (
              <div key={`${id}-${i}`} style={{ padding: "12px 14px", background: "var(--card-bg)", borderRadius: 12, border: "1px solid var(--border-subtle)", display: "flex", flexDirection: "column", gap: 10 }}>
                {/* Audit fix (2026-09-08): appliedBriefs/savedBriefs are
                    just id arrays, so this used to always fall back to a
                    generic "Quest #<id>" — never the brief's real title
                    shown everywhere else in the app (Collab card, etc.).
                    Look the real title up by id first; keep the old
                    heuristic only as a last-resort fallback for an id this
                    session's brief lists don't happen to cover. */}
                <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", textAlign: "center" }}>{briefTitleMap?.[String(id)] || (typeof id === "string" && /\s/.test(id) ? id : "Quest #" + id)}</span>
                <button className="btn btn-outline" style={{ width: "100%", fontSize: 11, padding: "5px 12px", borderRadius: 99 }} onClick={() => { setShowHamburger(false); showScreen("briefs"); }}>View in Collab</button>
              </div>
            ))}
          </div>
        );
      })()}
      {hubTab === "bookings" && (() => {
        const b = bookingsForHub || { asBooker: [], asHost: [] };
        if (!b.asBooker.length && !b.asHost.length) return <div style={{ textAlign: "center", padding: 40, color: "var(--muted)", fontSize: 13 }}>No bookings yet.</div>;
        const row = (x: BookingRow, role: string) => (
          <div key={x.id} style={{ padding: "10px 12px", background: "var(--card-bg)", borderRadius: 12, marginBottom: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text)" }}>{x.session_id?.title || "Session"}</span>
              <span style={{ fontSize: 11, fontWeight: 700, textTransform: "capitalize", color: x.status === "completed" ? "#98fb98" : x.status === "confirmed" ? "var(--gold)" : x.status === "cancelled" ? "#ff6464" : "var(--muted)" }}>{x.status}</span>
            </div>
            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 3 }}>{role} · {new Date(x.created_at).toLocaleDateString()}</div>
          </div>
        );
        return (<>
          {b.asBooker.map((x) => row(x, "Booked by you"))}
          {b.asHost.map((x) => row(x, "You're hosting"))}
        </>);
      })()}
      {hubTab === "reports" && (myReports === null
        ? <div style={{ textAlign: "center", padding: 30, color: "var(--muted)", fontSize: 13 }}>Loading…</div>
        : myReports.length === 0
          ? <div style={{ textAlign: "center", padding: 40, color: "var(--muted)", fontSize: 13 }}>You haven't reported anything.</div>
          : myReports.map((r) => {
            const status = r.status || "open";
            const statusMeta: Record<string, { label: string; color: string }> = {
              open: { label: "Under review", color: "#ffd166" },
              actioned: { label: "Action taken", color: "#7ee2a0" },
              dismissed: { label: "Reviewed — no action needed", color: "var(--muted)" },
            };
            const meta = statusMeta[status] || statusMeta.open;
            return (
              <div key={r.id} style={{ padding: "10px 12px", background: "var(--card-bg)", borderRadius: 12, border: "1px solid var(--border-subtle)", marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <span style={{ fontWeight: 700, textTransform: "capitalize", color: "#ff8a80" }}>{String(r.target_type).replace("_", " ")}</span>
                  <span style={{ color: "var(--muted)", fontSize: 11 }}>{new Date(r.created_at).toLocaleDateString()}</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 3 }}>{r.reason}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 6 }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: meta.color, flexShrink: 0 }} />
                  <span style={{ fontSize: 11, fontWeight: 600, color: meta.color }}>{meta.label}</span>
                </div>
                {r.resolution_note && <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 3 }}>{r.resolution_note}</div>}
              </div>
            );
          }))}
    </>
  );
}

