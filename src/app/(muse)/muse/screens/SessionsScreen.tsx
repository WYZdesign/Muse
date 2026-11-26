/** Sessions screen: browse bookable listings and manage bookings and requests across three tabs. */
"use client";
// Bookable sessions browse and manage screen.


import React, { memo, useState, useEffect } from "react";
import Image from "next/image";
import { FiArrowLeft, FiBookmark, FiSearch, FiCompass, FiCalendar, FiInbox, FiEye, FiX } from "react-icons/fi";
import Nav from "../components/Nav";
import { analytics } from "../lib/analytics";
import { BADGE_COLORS } from "../components/badgeColors";
import { EmptyState } from "../components/EmptyState";
import { sessionTier } from "../components/sessionTiers";
import { matchesSessionSearch } from "../components/searchMatch";
import { BadgeInfoModal, type BadgeInfo } from "../components/badgeInfo";
import { useFocusTrap } from "../hooks/useFocusTrap";

import type { Screen, Match, SessionListing } from "../components/types";
import { SESSIONS } from "../components/types";
import HScroll from "../components/HScroll";
import { STRINGS } from "@/lib/strings";
import type { CurrentUser, AuthFetchFn, ViewProfile } from "../page-models";
import { EmojiIcon, Glyph } from "@/app/(muse)/muse/components/EmojiIcon";

export interface SessionsScreenProps {
  screen: Screen;
  showScreen: (s: Screen) => void;
  goBack?: () => void;
  sessTab: "sessions" | "bookings" | "requests";
  setSessTab: (t: "sessions" | "bookings" | "requests") => void;
  matches: Match[];
  setMatches: React.Dispatch<React.SetStateAction<Match[]>>;
  openChat: (m: Match) => void;
  setChatTarget: (m: Match) => void;
  apiFetch: AuthFetchFn;
  authFetch: AuthFetchFn;
  showToast: (msg: string | { msg: string; onTap?: () => void }) => void;
  handleImgError: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  uid: () => number;
  currentUser: CurrentUser;
  setShowAgeVerification: (v: boolean) => void;
  setShowReport?: (v: boolean) => void;
  setReportTarget?: (t: { id: number | string; type: string; name: string }) => void;
  openHamburger?: () => void;
  unreadNotificationCount?: number;
  demo?: boolean;
  liveSessions?: SessionListing[];
  setLiveSessions?: React.Dispatch<React.SetStateAction<SessionListing[] | null>>;
  myBookings?: { asBooker: SessionBooking[]; asHost: SessionBooking[] };
  setMyBookings?: React.Dispatch<React.SetStateAction<{ asBooker: SessionBooking[]; asHost: SessionBooking[] }>>;
  bookingReminders?: BookingReminder[];
  setDisclosureTarget?: (t: { id: string; name: string } | null) => void;
  setDisclosureBookingId?: (id: string) => void;
  setShowDisclosureModal?: (v: boolean) => void;
  setViewProfile?: (p: ViewProfile | null) => void;
  savedSessionIds?: (string | number)[];
  setSavedSessionIds?: React.Dispatch<React.SetStateAction<(string | number)[]>>;
}

// A session card / detail-modal row. SessionListing covers the browse-card
// fields; the detail modal and host-availability toggle also read a few
// columns that live DB rows carry (get.ts's "sessions" handler spreads the
// raw muse_sessions row, which has duration/date/host_id) but the static
// SESSIONS demo array never sets.
type SessionDetail = SessionListing & {
  duration?: string;
  date?: string;
  host_id?: string | number | null;
  isMine?: boolean;
};

// A muse_bookings row as the Bookings/Requests tabs and their action
// handlers see it (get.ts "bookings" handler: id + status + payment_status
// plus the embedded session/host/user join objects).
type BookingParty = { id?: string; name?: string; avatar?: string; verified?: boolean; type?: string };
type BookingSessionRef = { id?: string; title?: string; rate?: string; img?: string; type?: string; duration?: string };
type SessionBooking = {
  id: string;
  status?: string | null;
  payment_status?: string | null;
  host_id?: BookingParty | null;
  user_id?: BookingParty | null;
  session_id?: BookingSessionRef | null;
};

// One upcoming-shoot reminder row (useSessionData booking-reminders).
type BookingReminder = {
  bookingId?: string;
  isHost?: boolean;
  sessionTitle?: string;
  sessionDate?: string;
  sessionTime?: string;
  sessionLocation?: string;
};

// Booking/payment confirmation transparency (competitive-audit finding —
// Calendly+Stripe / Airbnb both show both sides a plain-language payment
// state, not just a booking state). muse_booking_payments.status is already
// fetched into b.payment_status (see get.ts's "bookings" handler) but was
// never shown anywhere — a booker had no visual confirmation their payment
// actually went through, and a host had no way to tell a booking was paid
// vs. still awaiting payment. Read-only display of data that already
// exists; does not touch the escrow/payment-capture logic itself.
// Status values confirmed via sql/MUSE_BOOKING_PAYMENT_HELD_STATUS_20260831.sql
// and the webhook/connect-route write sites: pending | held | succeeded | failed | refunded.
function paymentStatusPill(payment_status: string | null | undefined): { label: string; colors: typeof BADGE_COLORS[keyof typeof BADGE_COLORS] } | null {
  switch (payment_status) {
    case "held": return { label: "Payment held", colors: BADGE_COLORS.blue };
    case "succeeded": return { label: "Paid", colors: BADGE_COLORS.green };
    case "refunded": return { label: "Refunded", colors: BADGE_COLORS.muted };
    case "failed": return { label: "Payment failed", colors: BADGE_COLORS.red };
    default: return null; // "pending" / not yet attempted — nothing to confirm yet, don't imply otherwise
  }
}

// Tier threshold logic lives in components/sessionTiers.ts (plain module,
// no JSX) so it can be unit-tested without pulling React/next/image in.

export const SessionsScreen = memo(function SessionsScreen({
  screen,
  sessTab,
  setSessTab,
  matches,
  openChat,
  setChatTarget,
  showScreen,
  goBack,
  showToast,
  handleImgError,
  setShowAgeVerification,
  setShowReport = () => {},
  setReportTarget = () => {},
  uid,
  currentUser,
  apiFetch,
  authFetch,
  openHamburger,
  unreadNotificationCount,
  demo = false,
  setMatches = () => {},
  liveSessions = [],
  setLiveSessions = () => {},
  myBookings = { asBooker: [], asHost: [] },
  setMyBookings = () => {},
  bookingReminders = [],
  setDisclosureTarget = () => {},
  setDisclosureBookingId = () => {},
  setShowDisclosureModal = () => {},
  setViewProfile = () => {},
  savedSessionIds = [],
  setSavedSessionIds = () => {},
}: SessionsScreenProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [badgeInfo, setBadgeInfo] = useState<BadgeInfo | null>(null);
  // Torreé audit items 4-5: tapping a session card opens a full-detail modal
  // instead of doing nothing, and the book button opens a brief 3-field form
  // (sizing/prep + a note to the host) instead of booking instantly with no
  // context. Both are pure UI/request-payload additions — the actual booking
  // action (sessionBook, muse_bookings insert, host accept/decline, payment)
  // is untouched; the note is folded into the existing notification text
  // sent to the host rather than a new muse_bookings column, since that
  // column doesn't exist and this session's whole audit has been about the
  // cost of assuming one does.
  const [detailSession, setDetailSession] = useState<SessionDetail | null>(null);
  const [bookFormTarget, setBookFormTarget] = useState<SessionDetail | null>(null);
  const [bookForm, setBookForm] = useState({ sizing: "", requirements: "", message: "" });
  const [bookSubmitting, setBookSubmitting] = useState(false);
  const [newSession, setNewSession] = useState({ title: "", description: "", type: "Photoshoot", rate: "", duration: "60 min", date: "", location: "" });
  const [creating, setCreating] = useState(false);

  // Host availability toggle — optimistic local overrides keyed by session id
  // (the liveSessions array is owned by the parent hook, so we can't mutate it
  // directly here). Only shown on sessions the current user hosts.
  const [availability, setAvailability] = useState<Record<string, boolean>>({});
  const isHostOwned = (s: SessionDetail) => !!s && (String(s.host_id) === String(currentUser?.id) || !!s.isMine);
  const sessionAvailable = (s: SessionDetail) => availability[String(s.id)] ?? s.available;
  const toggleAvailability = async (s: SessionDetail) => {
    if (demo) { showToast("Session availability is read-only in this demo."); return; }
    const next = !sessionAvailable(s);
    setAvailability(p => ({ ...p, [String(s.id)]: next }));
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "toggle-session-availability", sessionId: s.id, available: next }) });
      if (!r.ok) throw new Error("failed");
      showToast(next ? "Marked available" : "Marked booked out");
    } catch {
      setAvailability(p => ({ ...p, [String(s.id)]: !next }));
      showToast("Couldn't update availability");
    }
  };

  // Host payout nudge — if the host has completed bookings but isn't connected
  // to Stripe yet, surface a "connect to get paid" CTA (3d, MUSE_GAPS).
  const [payout, setPayout] = useState<{ needsConnect: boolean; unpaidEarningsCents: number; chargesEnabled: boolean } | null>(null);
  useEffect(() => {
    let cancelled = false;
    authFetch("/api/muse?type=payout-readiness")
      .then(r => r.json())
      .then(d => { if (!cancelled && d && typeof d.needsConnect === "boolean") setPayout(d); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const connectStripe = async () => {
    if (demo) { showToast("Stripe onboarding is unavailable in this demo."); return; }
    try {
      const r = await authFetch("/api/muse/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create-account" }) });
      const j = await r.json();
      if (j.url) { window.location.href = j.url; }
      else { showToast(j.error || "Couldn't start Stripe onboarding"); }
    } catch { showToast("Couldn't start Stripe onboarding"); }
  };

  const requestRefund = async (bookingId: string) => {
    if (demo) { showToast("Refund requests are unavailable in this demo."); return; }
    try {
      const r = await authFetch("/api/muse/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request-refund", bookingId, reason: "Requested by client" }) });
      const j = await r.json();
      if (r.ok) { showToast("Refund request filed — we'll review it"); }
      else { showToast(j.error || "Couldn't file request"); }
    } catch { showToast("Couldn't file request"); }
  };
  const doBookSession = async (s: SessionDetail, note?: { sizing: string; requirements: string; message: string }) => {
    // A demo preview is a completed local interaction, not a failed booking.
    // Returning success lets the form dismiss after its explanatory toast;
    // returning false stranded visitors in the modal after "Send Request".
    if (demo) { showToast("Demo booking preview — no request, payment, or notification was created."); return true; }
    try {
      // Best-effort availability probe (fire-and-forget — never blocks or
      // gates the booking action below). Torreé audit (2026-09-16): this
      // used to fetch the host's active-booking count and then just
      // console.log it — never actually shown to the user. Now surfaces
      // it as a heads-up toast right before the booking request goes out,
      // so someone booking a busy host at least knows that going in. It's
      // deliberately informational only, not a blocker: the schema has no
      // real time-slot data (see hostAvailability's comment), so this is
      // a coarse signal, not a guarantee the specific date/time is free.
      try {
        apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "host-availability", sessionId: s.id }) })
          .then(r => r.json())
          .then(d => {
            const n = Number(d?.activeBookingCount || 0);
            if (n >= 3) showToast(`Heads up — ${s.name || "this host"} has ${n} active bookings right now, response may take a bit longer`);
          })
          .catch(() => {});
      } catch { /* booking-count peek is best-effort */ }
      const noteText = note ? [note.sizing && `Sizing/prefs: ${note.sizing}`, note.requirements && `Requirements: ${note.requirements}`, note.message && `Note: ${note.message}`].filter(Boolean).join(" · ") : "";
      // Round 45 fix: this used to call apiFetch, which throws on any
      // non-2xx response (see page.tsx's apiFetch — `if (!res.ok) throw`).
      // That meant a 403 VERIFICATION_REQUIRED response never reached the
      // `r.status === 403` branch below at all — apiFetch had already thrown
      // and execution was in the catch block by then, so every failed
      // booking (verification-gated or not) showed the same generic "Failed
      // to book session" toast instead of the specific, actionable one.
      // authFetch resolves instead of throwing on non-2xx, so the status/body
      // inspection below actually runs.
      const r = await authFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "book-session", sessionId: s.id, note: noteText }) });
      if (r.status === 403) {
        const d = await r.json().catch(() => ({}));
        if (d.code === "VERIFICATION_REQUIRED") {
          setShowAgeVerification(true);
          showToast("Verify your identity to book paid sessions");
          return false;
        }
      }
      if (!r.ok) throw new Error("failed");
      showToast("Session request sent to " + s.name + "!");
      return true;
    } catch {
      showToast("Failed to book session");
      return false;
    }
  };

  const submitSession = async () => {
    if (demo) { showToast("Session listings are unavailable in this demo."); return; }
    if (!newSession.title.trim()) { showToast("Title is required"); return; }
    setCreating(true);
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create-session", ...newSession }) });
      if (!r.ok) throw new Error("failed");
      // Round 45 fix: the Browse tab renders liveSessions verbatim (falling
      // back to the static demo array only when liveSessions is empty — see
      // the `base` computation below), but this handler never updated that
      // array after a successful create. A host who just listed a session
      // saw the create succeed (toast + modal close) yet the Browse list
      // kept showing the old/demo cards with their own listing nowhere in
      // it, until a full page reload re-fetched liveSessions from scratch.
      // Prepending the server's own row (not a locally-guessed one) here
      // makes a new listing show up immediately, same session as everyone
      // else will eventually fetch.
      const created = await r.json().catch(() => null);
      if (created?.session) setLiveSessions(prev => [created.session, ...(prev || [])]);
      showToast("Session listed — you're now bookable");
      setShowCreate(false);
      setNewSession({ title: "", description: "", type: "Photoshoot", rate: "", duration: "60 min", date: "", location: "" });
    } catch {
      showToast("Failed to list session");
    } finally {
      setCreating(false);
    }
  };

  // Save/bookmark toggle — same client+server pattern as Briefs' savedBriefs
  // (id kept in local state and mirrored to muse_profiles.preferences via
  // save-preferences, so it persists across devices/sessions).
  const toggleSaveSession = (sessionId: string | number) => {
    const isSaved = savedSessionIds.includes(sessionId);
    const next = isSaved ? savedSessionIds.filter(x => x !== sessionId) : [...savedSessionIds, sessionId];
    setSavedSessionIds(next);
    showToast(demo ? (isSaved ? "Removed from this demo session" : "Saved for this demo session") : (isSaved ? "Unsaved" : "Saved!"));
    if (demo) return;
    apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save-preferences", preferences: { savedSessionIds: next } }) }).catch(() => showToast(isSaved ? "Couldn't unsave — try again" : "Couldn't save — try again"));
  };

  const [reviewTarget, setReviewTarget] = useState<SessionBooking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewBody, setReviewBody] = useState("");
  const [reviewSending, setReviewSending] = useState(false);

  const refreshBookings = async () => {
    try {
      const r = await authFetch("/api/muse?type=bookings");
      const j = await r.json();
      if (j.asBooker) setMyBookings({ asBooker: j.asBooker || [], asHost: j.asHost || [] });
    } catch { /* non-fatal */ }
  };

  const respondBooking = async (bookingId: string, response: "accept" | "decline") => {
    if (demo) { showToast("Booking responses are unavailable in this demo."); return; }
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "respond-booking", bookingId, response }) });
      if (!r.ok) throw new Error("failed");
      analytics.bookingRespond(bookingId, response);
      showToast(response === "accept" ? "Booking accepted — pre-shoot check-in sent" : "Booking declined");
      refreshBookings();
    } catch { showToast("Failed to respond"); }
  };

  const completeBooking = async (bookingId: string) => {
    if (demo) { showToast("Booking completion is unavailable in this demo."); return; }
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "complete-booking", bookingId }) });
      if (!r.ok) throw new Error("failed");
      analytics.bookingComplete(bookingId);
      showToast("Shoot marked complete");
      refreshBookings();
    } catch { showToast("Failed to complete"); }
  };

  // Styled confirmation modal (replaces the one native confirm() in the app):
  // open it on cancel intent, run the request only after the user confirms.
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const doCancel = async (bookingId: string) => {
    if (demo) { setCancelTarget(null); showToast("Booking cancellation is unavailable in this demo."); return; }
    setCancelBusy(true);
    setCancelTarget(null);
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "cancel-booking", bookingId }) });
      if (!r.ok) throw new Error("failed");
      showToast("Booking cancelled");
      refreshBookings();
    } catch { showToast("Failed to cancel"); }
    setCancelBusy(false);
  };
  const createSessionTrap = useFocusTrap(showCreate, () => setShowCreate(false));
  const detailSessionTrap = useFocusTrap(detailSession !== null, () => setDetailSession(null));
  const bookFormTrap = useFocusTrap(bookFormTarget !== null, () => { if (!bookSubmitting) setBookFormTarget(null); });
  const cancelBookingTrap = useFocusTrap(cancelTarget !== null, () => setCancelTarget(null));
  const reviewTrap = useFocusTrap(reviewTarget !== null, () => setReviewTarget(null));

  const payBooking = async (booking: SessionBooking) => {
    if (demo) { showToast("Payment is unavailable in this demo."); return; }
    const host = booking.host_id;
    const session = booking.session_id;
    if (!host?.id) { showToast("Host unavailable"); return; }
    try {
      // Amount is derived server-side from the session's declared rate —
      // never send a client-computed amount.
      const r = await authFetch("/api/muse/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create-booking-checkout", bookingId: booking.id, description: `Booking: ${session?.title || "Musa session"}` }) });
      const j = await r.json();
      if (j.url) { window.location.href = j.url; }
      else { showToast(j.error || "Payment unavailable"); }
    } catch { showToast("Failed to start payment"); }
  };

  // Same convergent finding as Collab's brief search (Thumbtack/TaskRabbit
  // free-text project search) applied to session listings — client-side
  // filter over the already-fetched liveSessions array, no backend change.
  const [sessionSearchQuery, setSessionSearchQuery] = useState("");

  const submitReview = async () => {
    if (!reviewTarget) return;
    if (demo) { showToast("Reviews are unavailable in this demo."); return; }
    setReviewSending(true);
    try {
      const r = await apiFetch("/api/muse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "submit-review", bookingId: reviewTarget.id, rating: reviewRating, body: reviewBody }) });
      if (!r.ok) throw new Error("failed");
      showToast("Review submitted");
      setReviewTarget(null);
      setReviewBody("");
      setReviewRating(5);
      refreshBookings();
    } catch { showToast("Failed to submit review"); } finally { setReviewSending(false); }
  };
  return (
    <div className={"screen-el" + (screen === "sessions" ? " active" : "")} data-screen="sessions">
      <h1 className="sr-only">Sessions</h1>
      <div className="hdr" style={{ justifyContent: "space-between", alignItems: "center", padding: `calc(12px + env(safe-area-inset-top,0px)) 18px 12px` }}>
        <button className="chat-back" aria-label="Back" onClick={() => (goBack ? goBack() : showScreen("discover"))}><FiArrowLeft size={20} /></button>
        <div className="logo-link" style={{ fontSize: 37.5, backgroundImage: "linear-gradient(90deg,#F2CC8F,#E07A5F,#F4A261,#F2CC8F,#E07A5F,#F2CC8F)", backgroundSize: "300% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", color: "transparent", position: "relative", margin: 0, padding: 0, animation: "lavaFlow 7s ease-in-out infinite,logoShimmer 4s ease-in-out infinite" }}>Sessions</div>
        <div style={{ width: 42 }} />
      </div>
      <div role="tablist" aria-label="Session tabs">
      <HScroll className="conn-tabs" gap={0} style={{ padding: "0 16px", justifyContent: "center" }}>
        {/* Small leading icon per tab (audit finding tu-2) — same treatment as
            Collab's category row, for the same glance-ability reason. */}
        {([["sessions", "Browse", FiCompass], ["bookings", "My Bookings", FiCalendar], ["requests", "Requests", FiInbox]] as const).map(([t, label, Icon]) => (
          <div key={t} id={`sessions-tab-${t}`} className={"conn-tab" + (sessTab === t ? " active" : "")} role="tab" aria-selected={sessTab === t} aria-controls="sessions-panel" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSessTab(t); } }} onClick={() => setSessTab(t)} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <Icon size={11} />{label}
          </div>
        ))}
      </HScroll>
      </div>
      {sessTab === "sessions" && (
        <div style={{ margin: "0 16px 12px", display: "flex", alignItems: "center", gap: 8, background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: "6px 12px", animation: "fadeIn .2s ease" }}>
          <FiSearch size={14} color="var(--muted)" />
          <input className="inp search-input" aria-label="Search sessions" placeholder="Name, type, or skill..." value={sessionSearchQuery} onChange={e => setSessionSearchQuery(e.target.value)} autoFocus style={{ flex: 1, margin: 0, padding: "4px 0", border: "none", background: "transparent", fontSize: 13, color: "var(--text)" }} />
          {sessionSearchQuery && <button onClick={() => setSessionSearchQuery("")} aria-label="Clear search" style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: 12 }}>✕</button>}
        </div>
      )}
      {/* One shared scroll container (sessions/bookings/requests conditionally
          rendered inside it) — same pattern as Community/Network's panels. */}
<div id="sessions-panel" role="tabpanel" aria-labelledby={`sessions-tab-${sessTab}`} style={{ flex: 1, overflowY: "auto", padding: "0 16px 80px" }}>
            {sessTab === "sessions" && (
              <>
                <button className="btn btn-gold" style={{ width: "100%", padding: "14px 0", fontSize: 13, fontWeight: 700, borderRadius: 12, marginTop: 4, marginBottom: 12 }} onClick={() => setShowCreate(true)}>+ List a Session</button>
                <div style={{ margin: "0 0 10px", textAlign: "center" }}>
                  <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text)" }}>Available Sessions</div>
            </div>
            <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 12, textAlign: "center" }}>Find a session, book it, and pay securely.</div>
            {(() => {
              const base = (liveSessions?.length ? liveSessions : (demo ? SESSIONS as SessionListing[] : []));
              const q = sessionSearchQuery.trim().toLowerCase();
              const list = q ? base.filter(s => matchesSessionSearch(s, sessionSearchQuery)) : base;
              if (q && list.length === 0) {
                return (
                  <EmptyState icon={<FiSearch size={44} />} title="No matches" sub={`Nothing found for "${sessionSearchQuery.trim()}"`}>
                    <button className="btn btn-outline" style={{ padding: "10px 20px", fontSize: 13, fontWeight: 700, borderRadius: 12 }} onClick={() => setSessionSearchQuery("")}>Clear Search</button>
                  </EmptyState>
                );
              }
              return list.map(s => (
              <div key={s.id} className="conn-card" style={{ marginBottom: 10, padding: 0, overflow: "hidden", flexDirection: "row", alignItems: "stretch", position: "relative" }}>
                {/* Audit fix: this was the only "⋯" report button in the app hardcoded
                    to full-opacity white (border/text #fff on transparent), making it
                    read far more prominent than the card's other icon buttons (Eye,
                    Bookmark — both var(--text2)) below it. Matched to the same pattern
                    CommunityScreen's identical report button already uses. */}
                <button aria-label="Report session" title="Report" onClick={() => { setReportTarget({ id: s.id, type: "session", name: s.name || "session" }); setShowReport(true); }} style={{ position: "absolute", top: 4, right: 4, zIndex: 2, width: 28, height: 28, borderRadius: "50%", border: "1px solid var(--border-subtle)", background: "rgba(20,15,25,0.15)", color: "var(--muted)", fontSize: 13, lineHeight: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>⋯</button>
                {/* Torreé audit item 4: tapping the card (image + name/meta/skills
                    area) opens the full-detail modal. Deliberately excludes the
                    button row below — those buttons keep their own actions
                    (toggle/book/view profile/save) rather than also opening the
                    modal underneath the tap. */}
                <button type="button" aria-label={`View details for ${s.name}`} onClick={() => setDetailSession(s)} style={{ position: "relative", width: "25%", alignSelf: "stretch", minHeight: 120, flexShrink: 0, cursor: "pointer", border: 0, background: "transparent", padding: 0 }}>
                  {s.img && (
                    <Image src={s.img} alt={s.name} fill sizes="25vw" style={{ objectFit: "cover" }} onError={handleImgError} />
                  )}
                </button>
                <div className="conn-content" style={{ flex: 1, padding: 14, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                  <div className="conn-name" style={{ fontSize: 15, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", cursor: "pointer" }} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetailSession(s); } }} onClick={() => setDetailSession(s)}>
                    {s.name}
                    {s.hostVerified && <button className="card-verified-mark" style={{ fontSize: 13, cursor: "pointer" }} title="Identity verified" tabIndex={0} onClick={(e) => { e.stopPropagation(); setBadgeInfo({ name: "Verified Host", desc: "Identity verified by Musa by WYZ — we confirmed this host's government ID and credentials.", icon: "✓", color: "#FFD700" }); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); setBadgeInfo({ name: "Verified Host", desc: "Identity verified by Musa by WYZ — we confirmed this host's government ID and credentials.", icon: "✓", color: "#FFD700" }); } }}>✓</button>}
                    {(() => {
                      const tier = sessionTier(s);
                      if (!tier) return null;
                      return (
                        <button
                          tabIndex={0}
                          title={`${tier.minSessions}+ completed sessions and a ${tier.minRating}+ average rating`}
                          onClick={(e) => { e.stopPropagation(); setBadgeInfo({ name: tier.label, desc: tier.key === "elite" ? "Musa's top tier — 25+ completed sessions and a 4.8+ average rating, among the most trusted hosts on Musa." : tier.key === "top" ? "Top Rated — 10+ completed sessions and a 4.5+ average rating, a proven and reliable host." : "Rising Muses — 3+ completed sessions and a 4.0+ average rating, building a strong track record.", icon: tier.icon, color: tier.color }); }}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setBadgeInfo({ name: tier.label, desc: tier.key === "elite" ? "Musa's top tier — 25+ completed sessions and a 4.8+ average rating, among the most trusted hosts on Musa." : tier.key === "top" ? "Top Rated — 10+ completed sessions and a 4.5+ average rating, a proven and reliable host." : "Rising Muses — 3+ completed sessions and a 4.0+ average rating, building a strong track record.", icon: tier.icon, color: tier.color }); } }}
                          style={{ minHeight: 44, display: "inline-flex", alignItems: "center", fontSize: 9.5, fontWeight: 800, letterSpacing: 0.3, padding: "2px 7px", borderRadius: 20, background: tier.bg, border: `1px solid ${tier.border}`, color: tier.color, textTransform: "uppercase", cursor: "pointer" }}
                        ><Glyph v={tier.icon} /> {tier.label}</button>
                      );
                    })()}
                  </div>
                  <div className="conn-meta" style={{ fontSize: 12, cursor: "pointer" }} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetailSession(s); } }} onClick={() => setDetailSession(s)}>{s.type} · {s.rate} · ★ {s.rating}</div>
                  {!!s.hostCompletedSessions && (
                    <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{s.hostCompletedSessions} session{s.hostCompletedSessions === 1 ? "" : "s"} completed</div>
                  )}
<div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6 }}>
          {(s.skills || []).map((sk: string) => <button key={sk} className="conn-tag" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); e.currentTarget.click(); } }} onClick={(e) => { e.stopPropagation(); setBadgeInfo({ name: sk, desc: `A skill covered in this session — what you'll work on or learn.`, icon: "🛠", color: "#90caf9" }); }} style={{ fontSize: 10, padding: "3px 8px", cursor: "pointer" }}>{sk}</button>)}
        </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    {isHostOwned(s) && (
                      <button
                        className="btn btn-outline"
                        style={{ flex: "0 0 auto", padding: "12px 10px", fontSize: 11, fontWeight: 700, borderRadius: 12, whiteSpace: "nowrap", color: sessionAvailable(s) ? "var(--gold)" : "var(--muted)", borderColor: sessionAvailable(s) ? "rgba(255,215,0,0.35)" : undefined }}
                        onClick={() => toggleAvailability(s)}
                        title="Toggle whether this session is bookable"
                      >
                        {sessionAvailable(s) ? "Available" : "Booked out"}
                      </button>
                    )}
                    <button
                      className="btn btn-gold"
                      style={{ flex: 1, padding: "12px 0", fontSize: 12, fontWeight: 700, borderRadius: 12, whiteSpace: "nowrap" }}
                      title="Book now — a request is sent to the host to confirm"
                      onClick={() => { setBookForm({ sizing: "", requirements: "", message: "" }); setBookFormTarget(s); }}
                    >
                      {s.available ? "Book Session" : "Waitlist"}
                    </button>
                    <button style={{ flex: "0 0 44px", width: 44, height: 44, background: "transparent", border: "none", color: "var(--text2)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 12 }} aria-label="View Profile" title="View Profile" onClick={() => setViewProfile(s as unknown as ViewProfile)}><FiEye size={18} /></button>
                    <button
                      style={{ flex: "0 0 44px", width: 44, height: 44, background: "transparent", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: savedSessionIds.includes(s.id) ? "var(--gold)" : "var(--text2)" }}
                      onClick={() => toggleSaveSession(s.id)}
                      aria-label={savedSessionIds.includes(s.id) ? "Unsave session" : "Save session"}
                      title={savedSessionIds.includes(s.id) ? "Saved" : "Save"}
                    >
                      <FiBookmark size={18} fill={savedSessionIds.includes(s.id) ? "currentColor" : "none"} />
                    </button>
                  </div>
                </div>
              </div>
              ));
            })()}
            <div style={{ height: 1, margin: "20px 0 8px", background: "linear-gradient(90deg, transparent, var(--border-subtle), transparent)" }} />
            <div style={{ fontSize: 12, color: "var(--muted)", textAlign: "center", marginBottom: 8 }}>Browse local studios in the LA area</div>
            <button className="btn ls-gradient" style={{ width: "100%", padding: "14px 0", fontSize: 13, fontWeight: 800, borderRadius: 12 }} onClick={() => showScreen("studios")}>✦ Browse LA Studios</button>
          </>
        )}
        {sessTab === "bookings" && (
          <div style={{ padding: "0 0 20px" }}>
            {/* Audit fix (2026-09-08): this heading just repeated the "My
                Bookings" tab label verbatim, right under it — the other two
                tabs (Browse -> "Available Sessions", Requests -> "Incoming
                Requests") both use a distinct, more descriptive heading
                instead of echoing the tab name. */}

            {/* Audit fix (2026-09-08): bookingReminders mixes both asBooker and
                asHost upcoming bookings (that's correct for a general reminder
                feed), but this widget sits directly above a list that's
                explicitly asBooker-only ("Your Booked Sessions") — showing
                the user's own hosting jobs here too made the two adjacent
                widgets disagree about what "upcoming" means on this tab.
                Scoped to booker-side only so they stay consistent. */}
            {bookingReminders.filter(rem => !rem.isHost).length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text2)", marginBottom: 8 }}><EmojiIcon e="☀️" /> Upcoming shoots</div>
                {bookingReminders.filter(rem => !rem.isHost).map(rem => (
                  <div key={rem.bookingId} className="conn-card" style={{ marginBottom: 8, padding: 12, flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <div style={{ fontSize: 20 }}><EmojiIcon e="📅" /></div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text)" }}>{rem.sessionTitle || "Shoot"}</div>
                      <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 2 }}>
                        {rem.sessionDate || "Date TBD"}{rem.sessionTime ? ` · ${rem.sessionTime}` : ""}{rem.sessionLocation ? ` · ${rem.sessionLocation}` : ""}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {myBookings.asBooker.length === 0 && (
              <EmptyState icon="📅" title="No bookings yet" sub="Book a session from the Browse tab. Your bookings will show up here." style={{ padding: "24px 20px" }}>
                <button className="btn ls-gradient" style={{ padding: "10px 20px", fontSize: 13, fontWeight: 700, borderRadius: 12 }} onClick={() => setSessTab("sessions")}>Browse Sessions</button>
              </EmptyState>
            )}
            {myBookings.asBooker.map(b => {
              const host: BookingParty = b.host_id || {};
              const sess: BookingSessionRef = b.session_id || {};
              const hostImg = host.avatar || sess.img;
              const label = b.status === "pending" ? "Awaiting host" : b.status === "confirmed" ? "Confirmed" : b.status === "completed" ? "Completed" : "Cancelled";
              const statusColors: Record<string, { bg: string; bd: string; c: string }> = {
                completed: BADGE_COLORS.green,
                confirmed: BADGE_COLORS.gold,
                cancelled: BADGE_COLORS.red,
                pending: BADGE_COLORS.muted,
              };
              const sc = statusColors[String(b.status)] || BADGE_COLORS.muted;
              const pp = paymentStatusPill(b.payment_status);
              return (
                <div key={b.id} className="conn-card" style={{ marginBottom: 10, padding: 0, overflow: "hidden", flexDirection: "row", alignItems: "stretch" }}>
                <div style={{ position: "relative", width: "25%", alignSelf: "stretch", minHeight: 120, flexShrink: 0 }}>
                    {hostImg && (
                      <Image src={hostImg} alt={host.name || "Host"} fill sizes="25vw" style={{ objectFit: "cover" }} onError={handleImgError} />
                    )}
                  </div>
                  <div className="conn-content" style={{ flex: 1, padding: 14, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <div className="conn-name" style={{ fontSize: 15, display: "flex", alignItems: "center", gap: 6 }}>
                        {host.name || "Host"}
                        {host.verified && <button className="card-verified-mark" style={{ fontSize: 13, cursor: "pointer" }} title="Identity verified" tabIndex={0} onClick={() => setBadgeInfo({ name: "Verified Host", desc: "Identity verified by Musa by WYZ — we confirmed this host's government ID and credentials.", icon: "✓", color: "#FFD700" })} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.currentTarget.click(); } }}>✓</button>}
                      </div>
                      <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
                        {pp && <button tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.currentTarget.click(); } }} onClick={() => setBadgeInfo({ name: pp.label, desc: pp.label === "Payment held" ? "Your payment is held in escrow securely until the session is completed." : pp.label === "Paid" ? "Payment completed successfully through secure checkout." : pp.label === "Refunded" ? "This payment was refunded to the client." : pp.label === "Payment failed" ? "The payment attempt failed — no money was taken." : "Payment confirmation state.", icon: "💳", color: pp.colors.c })} style={{ fontSize: 10, fontWeight: 700, padding: "3px 9px", borderRadius: 99, background: pp.colors.bg, color: pp.colors.c, border: `1px solid ${pp.colors.bd}`, whiteSpace: "nowrap", cursor: "pointer" }}>{pp.label}</button>}
                        <button tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.currentTarget.click(); } }} onClick={() => setBadgeInfo({ name: label, desc: label === "Awaiting host" ? "Waiting for the host to confirm your request." : label === "Confirmed" ? "The host has confirmed this booking." : label === "Completed" ? "This session has been completed." : label === "Cancelled" ? "This booking was cancelled." : "Current status of this booking.", icon: "📋", color: sc.c })} style={{ fontSize: 10, fontWeight: 700, padding: "3px 9px", borderRadius: 99, background: sc.bg, color: sc.c, border: `1px solid ${sc.bd}`, whiteSpace: "nowrap", cursor: "pointer" }}>{label}</button>
                      </div>
                    </div>
                    <div className="conn-meta" style={{ fontSize: 12 }}>{sess.title || "Session"} · {sess.rate || "Rate TBD"}</div>
                    {/* Audit fix (2026-09-08): these action buttons had padding:"10px 0" —
                        zero horizontal padding — while sharing a flex:1 row with 1-3
                        siblings and labels like "Complete", "Leave Review", "Confirm
                        Cancel". With no side padding the button's own border/background
                        edge sat flush against the text, reading as cramped/broken rather
                        than a normal pill button. Added 6px of horizontal breathing room
                        (kept small so multi-button rows still fit on narrow screens). */}
                    <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                      {b.status === "confirmed" && b.payment_status !== "held" && b.payment_status !== "succeeded" && (
                        <button className="btn btn-gold" style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 700, borderRadius: 12 }} onClick={() => payBooking(b)}>Pay</button>
                      )}
                      {b.status === "confirmed" && (
                        <button className="btn btn-outline" style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 600, borderRadius: 12 }} onClick={() => completeBooking(b.id)}>Complete</button>
                      )}
                      {(b.status === "pending" || b.status === "confirmed") && (
                        <button className="btn btn-outline" style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 600, borderRadius: 12, borderColor: "var(--border-subtle)", color: "var(--coral)" }} onClick={() => setCancelTarget(b.id)}>{STRINGS.cancel}</button>
                      )}
                      {b.status === "completed" && (
                        <button className="btn btn-outline" style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 600, borderRadius: 12 }} onClick={() => setReviewTarget(b)}>Leave Review</button>
                      )}
                      {b.status === "completed" && b.payment_status === "succeeded" && (
                        <button className="btn btn-outline" style={{ flex: 1, padding: "10px 0", fontSize: 12, fontWeight: 600, borderRadius: 12, borderColor: "var(--border-subtle)", color: "var(--coral)" }} onClick={() => requestRefund(b.id)}>Request refund</button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {sessTab === "requests" && (
          <div style={{ padding: "0 0 20px" }}>
            {payout?.needsConnect && (
              <div style={{ padding: "12px 14px", marginBottom: 12, borderRadius: 12, background: "var(--card-bg)", border: "1px solid var(--border-subtle)" }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: "var(--gold)" }}><EmojiIcon e="💸" /> You have earnings pending</div>
                <div style={{ fontSize: 11.5, color: "var(--text2)", marginTop: 4 }}>Connect Stripe to receive payouts for your completed bookings ({(payout.unpaidEarningsCents / 100).toFixed(2)} pending).</div>
                <button className="btn btn-gold" style={{ width: "100%", marginTop: 10, padding: "10px 14px", fontSize: 12, fontWeight: 700, borderRadius: 12 }} onClick={connectStripe}>Connect to get paid</button>
              </div>
            )}
            {myBookings.asHost.length === 0 && (
              <EmptyState icon="🗓️" title="No requests yet" sub="When someone books one of your sessions, you'll see their request here to accept or decline." style={{ padding: "24px 20px" }} />
            )}
            {myBookings.asHost.map(b => {
              const booker: BookingParty = b.user_id || {};
              const sess: BookingSessionRef = b.session_id || {};
              const bookerImg = booker.avatar || sess.img;
              const label = b.status === "pending" ? "Pending" : b.status === "confirmed" ? "Confirmed" : b.status === "completed" ? "Completed" : "Cancelled";
              const statusColors: Record<string, { bg: string; bd: string; c: string }> = {
                completed: BADGE_COLORS.green,
                confirmed: BADGE_COLORS.gold,
                cancelled: BADGE_COLORS.red,
                pending: BADGE_COLORS.muted,
              };
              const sc = statusColors[String(b.status)] || BADGE_COLORS.muted;
              const pp = paymentStatusPill(b.payment_status);
              return (
                <div key={b.id} className="conn-card" style={{ marginBottom: 10, padding: 0, overflow: "hidden", flexDirection: "row", alignItems: "stretch" }}>
                  <div style={{ position: "relative", width: "25%", alignSelf: "stretch", minHeight: 110, flexShrink: 0 }}>
                    {bookerImg && (
                      <Image src={bookerImg} alt={booker.name || "Booker"} fill sizes="25vw" style={{ objectFit: "cover" }} onError={handleImgError} />
                    )}
                  </div>
                  <div className="conn-content" style={{ flex: 1, padding: 14, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <div className="conn-name" style={{ fontSize: 15, display: "flex", alignItems: "center", gap: 6 }}>
                        {booker.name || "Booker"}
                    {booker.verified && <button className="card-verified-mark" style={{ fontSize: 13, cursor: "pointer" }} title="Identity verified" tabIndex={0} onClick={() => setBadgeInfo({ name: "Verified Member", desc: "Identity verified by Musa by WYZ — we confirmed this member's government ID and credentials.", icon: "✓", color: "#FFD700" })} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.currentTarget.click(); } }}>✓</button>}
                      </div>
                      <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
                    {pp && <button tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.currentTarget.click(); } }} onClick={() => setBadgeInfo({ name: pp.label, desc: pp.label === "Payment held" ? "Payment is held in escrow securely until the session is completed." : pp.label === "Paid" ? "Payment completed successfully through secure checkout." : pp.label === "Refunded" ? "This payment was refunded to the client." : pp.label === "Payment failed" ? "The payment attempt failed — no money was taken." : "Payment confirmation state.", icon: "💳", color: pp.colors.c })} style={{ fontSize: 10, fontWeight: 700, padding: "3px 9px", borderRadius: 99, background: pp.colors.bg, color: pp.colors.c, border: `1px solid ${pp.colors.bd}`, whiteSpace: "nowrap", cursor: "pointer" }}>{pp.label}</button>}
                    <button tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.currentTarget.click(); } }} onClick={() => setBadgeInfo({ name: label, desc: label === "Pending" ? "Waiting for you to accept or decline this request." : label === "Confirmed" ? "You've confirmed this booking." : label === "Completed" ? "This session has been completed." : label === "Cancelled" ? "This booking was cancelled." : "Current status of this request.", icon: "📋", color: sc.c })} style={{ fontSize: 10, fontWeight: 700, padding: "3px 9px", borderRadius: 99, background: sc.bg, color: sc.c, border: `1px solid ${sc.bd}`, whiteSpace: "nowrap", cursor: "pointer" }}>{label}</button>
                      </div>
                    </div>
                    <div className="conn-meta" style={{ fontSize: 12 }}>{sess.title || "Session"} · {sess.rate || "Rate TBD"}</div>
                    <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                      {b.status === "pending" && (
                        <>
                          <button className="btn btn-gold" style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 700, borderRadius: 12 }} onClick={() => respondBooking(b.id, "accept")}>Accept</button>
                          <button className="btn btn-outline" style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 600, borderRadius: 12 }} onClick={() => respondBooking(b.id, "decline")}>Decline</button>
                        </>
                      )}
                      {b.status === "confirmed" && (
                        <button className="btn btn-outline" style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 600, borderRadius: 12 }} onClick={() => completeBooking(b.id)}>Complete Shoot</button>
                      )}
                      {b.status === "completed" && (
                        <button className="btn btn-outline" style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 600, borderRadius: 12 }} onClick={() => setReviewTarget(b)}>Leave Review</button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {showCreate && (
        <div ref={createSessionTrap} className="modal-overlay" role="dialog" aria-modal="true" aria-label="Create session" onClick={() => setShowCreate(false)}>
          <div className="modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 420, width: "90%", padding: 20 }}>
            <div className="modal-title" style={{ marginBottom: 4 }}>List a Session</div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 14 }}>Become bookable — set your rate and availability.</div>
            <input className="inp" aria-label="Session title" placeholder="Title (e.g. Portrait Photoshoot)" value={newSession.title} onChange={e => setNewSession(p => ({ ...p, title: e.target.value }))} style={{ marginBottom: 8 }} />
            <textarea className="inp" aria-label="Session description" placeholder="Description" rows={3} value={newSession.description} onChange={e => setNewSession(p => ({ ...p, description: e.target.value }))} style={{ marginBottom: 8, resize: "none" }} />
            <div style={{ display: "flex", gap: 8 }}>
              <input className="inp" aria-label="Session type" placeholder="Type" value={newSession.type} onChange={e => setNewSession(p => ({ ...p, type: e.target.value }))} style={{ flex: 1 }} />
              <input className="inp" aria-label="Session rate" placeholder="Rate (e.g. $200)" value={newSession.rate} onChange={e => setNewSession(p => ({ ...p, rate: e.target.value }))} style={{ flex: 1 }} />
            </div>
            <input className="inp" aria-label="Session duration" placeholder="Duration (e.g. 90 min)" value={newSession.duration} onChange={e => setNewSession(p => ({ ...p, duration: e.target.value }))} style={{ margin: "8px 0" }} />
            <div style={{ display: "flex", gap: 8 }}>
              <input className="inp" aria-label="Session date" placeholder="Date" value={newSession.date} onChange={e => setNewSession(p => ({ ...p, date: e.target.value }))} style={{ flex: 1 }} />
              <input className="inp" aria-label="Session location" placeholder="Location" value={newSession.location} onChange={e => setNewSession(p => ({ ...p, location: e.target.value }))} style={{ flex: 1 }} />
            </div>
            <button className="btn btn-gold" style={{ width: "100%", marginTop: 12, fontWeight: 700 }} onClick={submitSession} disabled={creating}>{creating ? "Listing..." : "List Session"}</button>
          </div>
        </div>
      )}
      {detailSession && (
        <div ref={detailSessionTrap} className="modal-overlay" role="dialog" aria-modal="true" aria-label="Session details" onClick={() => setDetailSession(null)}>
          <div className="modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 440, width: "90%", padding: 20, maxHeight: "80vh", overflowY: "auto" }}>
            {detailSession.img && (
              <div style={{ position: "relative", width: "100%", height: 160, borderRadius: 12, overflow: "hidden", marginBottom: 12 }}>
                <Image src={detailSession.img} alt={detailSession.name} fill sizes="90vw" style={{ objectFit: "cover" }} onError={handleImgError} />
              </div>
            )}
            <div className="modal-title" style={{ marginBottom: 4, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              {detailSession.name}
              {detailSession.hostVerified && <span style={{ fontSize: 13 }} title="Identity verified">✓</span>}
            </div>
            <div style={{ fontSize: 13, color: "var(--text2)", marginBottom: 10 }}>{detailSession.type} · {detailSession.rate} · ★ {detailSession.rating}{detailSession.duration ? ` · ${detailSession.duration}` : ""}</div>
            {detailSession.description ? (
              <div style={{ fontSize: 13, color: "var(--text)", lineHeight: 1.5, marginBottom: 12 }}>{detailSession.description}</div>
            ) : (
              <div style={{ fontSize: 12.5, color: "var(--muted)", fontStyle: "italic", marginBottom: 12 }}>No description provided by the host yet.</div>
            )}
            {!!(detailSession.skills || []).length && (
              <>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text2)", textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 6 }}>What this covers</div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 12 }}>
                  {(detailSession.skills || []).map((sk: string) => <span key={sk} className="conn-tag" style={{ fontSize: 10, padding: "3px 8px" }}>{sk}</span>)}
                </div>
              </>
            )}
            {detailSession.location && (
              <div style={{ fontSize: 12.5, color: "var(--text2)", marginBottom: 4 }}><EmojiIcon e="📍" /> {detailSession.location}</div>
            )}
            {detailSession.date && (
              <div style={{ fontSize: 12.5, color: "var(--text2)", marginBottom: 12 }}><EmojiIcon e="📅" /> {detailSession.date}</div>
            )}
            {isHostOwned(detailSession) ? (
              <div style={{ fontSize: 12, color: "var(--muted)", textAlign: "center", padding: "10px 0" }}>This is your own listing.</div>
            ) : (
              <button className="btn btn-gold" style={{ width: "100%", padding: "12px 0", fontSize: 13, fontWeight: 700, borderRadius: 12 }} onClick={() => { const s = detailSession; setDetailSession(null); setBookForm({ sizing: "", requirements: "", message: "" }); setBookFormTarget(s); }}>
                {detailSession.available ? "Book Session" : "Join Waitlist"}
              </button>
            )}
          </div>
        </div>
      )}
      {bookFormTarget && (
        <div ref={bookFormTrap} className="modal-overlay" role="dialog" aria-modal="true" aria-label="Book session" onClick={() => { if (!bookSubmitting) setBookFormTarget(null); }}>
          <div className="modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 400, width: "90%", padding: 20 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 4 }}>
              <div className="modal-title" style={{ flex: 1 }}>{bookFormTarget.available ? "Book" : "Join Waitlist for"} {bookFormTarget.name}</div>
              <button
                type="button"
                aria-label="Close booking form"
                title="Close"
                disabled={bookSubmitting}
                onClick={() => setBookFormTarget(null)}
                style={{ width: 44, height: 44, margin: "-10px -10px 0 0", border: "none", background: "transparent", color: "var(--text2)", cursor: bookSubmitting ? "not-allowed" : "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 10 }}
              ><FiX size={19} /></button>
            </div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 14 }}>A quick note for the host — sizing/prep and anything they should know before accepting.</div>
            <input className="inp" aria-label="Sizing and preferences" placeholder="Sizing / preferences (optional)" value={bookForm.sizing} onChange={e => setBookForm(p => ({ ...p, sizing: e.target.value.slice(0, 100) }))} style={{ marginBottom: 8 }} />
            <input className="inp" aria-label="Special requirements" placeholder="Prep / special requirements (optional)" value={bookForm.requirements} onChange={e => setBookForm(p => ({ ...p, requirements: e.target.value.slice(0, 100) }))} style={{ marginBottom: 8 }} />
            <textarea className="inp" aria-label="Message to host" placeholder="A short message to the host (optional)" rows={2} value={bookForm.message} onChange={e => setBookForm(p => ({ ...p, message: e.target.value.slice(0, 200) }))} style={{ resize: "none", marginBottom: 12 }} />
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 600, borderRadius: 12 }} onClick={() => setBookFormTarget(null)} disabled={bookSubmitting}>{STRINGS.cancel}</button>
              <button
                className="btn btn-gold"
                style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 700, borderRadius: 12 }}
                disabled={bookSubmitting}
                onClick={async () => {
                  if (bookSubmitting) return;
                  setBookSubmitting(true);
                  const ok = await doBookSession(bookFormTarget, bookForm);
                  setBookSubmitting(false);
                  if (ok) setBookFormTarget(null);
                }}
              >
                {bookSubmitting ? "Sending..." : (bookFormTarget.available ? "Send Request" : "Join Waitlist")}
              </button>
            </div>
          </div>
        </div>
      )}
      {cancelTarget && (
        <div ref={cancelBookingTrap} className="modal-overlay" role="dialog" aria-modal="true" aria-label="Cancel booking" onClick={() => setCancelTarget(null)}>
          <div className="modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 380, width: "90%", padding: 20 }}>
            <div className="modal-title" style={{ marginBottom: 6 }}>Cancel this booking?</div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 18 }}>Any held payment will be released back to the client.</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 600, borderRadius: 12 }} onClick={() => setCancelTarget(null)}>{STRINGS.cancel}</button>
              <button className="btn btn-gold" style={{ flex: 1, padding: "10px 6px", fontSize: 12, fontWeight: 700, borderRadius: 12, background: "linear-gradient(135deg,#ff6464,#ff8a5c)" }} onClick={() => doCancel(cancelTarget)} disabled={cancelBusy}>{cancelBusy ? "Cancelling..." : "Confirm Cancel"}</button>
            </div>
          </div>
        </div>
      )}
      {reviewTarget && (
        <div ref={reviewTrap} className="modal-overlay" role="dialog" aria-modal="true" aria-label="Leave review" onClick={() => setReviewTarget(null)}>
          <div className="modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 400, width: "90%", padding: 20 }}>
            <div className="modal-title" style={{ marginBottom: 4 }}>Leave a Review</div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 14 }}>How was your shoot with {reviewTarget.host_id?.name || reviewTarget.user_id?.name || "them"}?</div>
            <div style={{ display: "flex", gap: 6, marginBottom: 12, justifyContent: "center" }}>
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} onClick={() => setReviewRating(n)} style={{ background: "none", border: "none", fontSize: 30, cursor: "pointer", color: n <= reviewRating ? "var(--gold)" : "var(--border-subtle)", lineHeight: 1 }}>{n <= reviewRating ? "★" : "☆"}</button>
              ))}
            </div>
            <textarea className="inp" aria-label="Review" placeholder="Share your experience (optional)" rows={3} value={reviewBody} onChange={e => setReviewBody(e.target.value)} style={{ resize: "none" }} />
            <button className="btn btn-gold" style={{ width: "100%", marginTop: 12, fontWeight: 700 }} onClick={submitReview} disabled={reviewSending}>{reviewSending ? "Submitting..." : "Submit Review"}</button>
          </div>
        </div>
      )}
      <BadgeInfoModal info={badgeInfo} onClose={() => setBadgeInfo(null)} />
      <Nav active="sessions" onNavigate={showScreen} onHamburgerToggle={openHamburger} unreadCount={unreadNotificationCount} />
    </div>
  );
});

export default SessionsScreen;
