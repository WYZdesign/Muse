/** Menu hub screen: notifications bell, reports, bookings, streak widget, and quick links for the signed-in user. */
"use client";
// Slide-out menu / hub screen (notifications, reports, bookings).


import React, { memo, useEffect, useRef, useState } from "react";
import { FiArrowLeft, FiUsers, FiCalendar, FiShare2, FiUser, FiSettings, FiStar, FiX, FiBell } from "@/components/icons/muse-icons";
import type { Screen } from "../components/types";
import type { AuthFetchFn } from "../page-models";
import { ActivityPanel, type BookingsForHub } from "../components/ActivityPanel";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { MUSE_CLOSED_BETA_HIDE_SOCIAL } from "@/lib/config";
import { EmojiIcon, Glyph } from "@/app/(muse)/muse/components/EmojiIcon";

export interface MenuModalProps {
  showHamburger: boolean;
  setShowHamburger: (v: boolean) => void;
  hamburgerScreen: string;
  setHamburgerScreen: (v: string) => void;
  showScreen: (s: Screen) => void;
  appliedBriefs?: number[];
  savedBriefs?: number[];
  bookingsForHub?: BookingsForHub;
  setShowQuests?: (v: boolean) => void;
  questClaimables?: number;
  topQuests?: {id:string;title:string;icon:string;progress:number;target:number;color:string}[];
  loginStreak?: number;
  weeklyLogins?: boolean[];
  authFetch: AuthFetchFn;
  onOpenActivity?: () => void;
  onMarkAllRead?: () => void;
  briefTitleById?: Record<string, string>;
  unreadCount?: number;
  demo?: boolean;
}

export const MenuModal = memo(function MenuModal({ showHamburger, setShowHamburger, hamburgerScreen, setHamburgerScreen, showScreen, appliedBriefs = [], savedBriefs = [], bookingsForHub, setShowQuests, questClaimables = 0, topQuests = [], loginStreak = 0, weeklyLogins = [false, false, false, false, false, false, false], authFetch, onOpenActivity, onMarkAllRead, briefTitleById, unreadCount, demo = process.env.NEXT_PUBLIC_DEMO_MODE !== "false" }: MenuModalProps) {
  const [mounted, setMounted] = useState(showHamburger);
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Musa Pro banner sheen: used to be a plain CSS `infinite` loop sweeping
  // every 2.8s on a fixed metronome. Torreé asked for it ~30% less frequent
  // and irregular rather than a steady beat, so this drives it with a
  // randomized timer instead — each sweep is a one-shot animation
  // (triggered by adding a class), and the *next* one is scheduled only
  // after this one finishes, with a random wait. 2.8s was the old interval;
  // averaging ~4s here (2.8-5.2s, randomized) is ~30% less often, and never
  // lands on the same beat twice.
  const [proShineOn, setProShineOn] = useState(false);
  useEffect(() => {
    if (proShineOn) return;
    const delay = 3600 + Math.random() * 5200;
    const t = setTimeout(() => setProShineOn(true), delay);
    return () => clearTimeout(t);
  }, [proShineOn]);

  // Focus trap + Escape-to-close + focus restore while the sheet is open.
  // On a sub-screen Escape steps back to the menu root; otherwise it closes.
  const hamburgerRef = useFocusTrap<HTMLDivElement>(showHamburger, () => {
    if (hamburgerScreen) setHamburgerScreen(null as unknown as string);
    else setShowHamburger(false);
  });

  useEffect(() => {
    if (showHamburger) {
      if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null; }
      setMounted(true);
      setClosing(false);
    } else if (mounted) {
      setClosing(true);
      closeTimer.current = setTimeout(() => {
        setMounted(false);
        setClosing(false);
        closeTimer.current = null;
      }, 320);
    }
    return () => { if (closeTimer.current) clearTimeout(closeTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showHamburger]);

  if (!mounted) return null;

  return (
    <div className={"hamburger-overlay" + (closing ? " closing" : "")} role="dialog" aria-modal="true" aria-label="Menu">
      <div className="hamburger-backdrop" role="dialog" aria-modal="true" aria-label="Menu" onClick={() => setShowHamburger(false)} />
      <div className="hamburger-panel" ref={hamburgerRef}>
        <button
          type="button"
          className="hamburger-close"
          onClick={() => { if (hamburgerScreen) setHamburgerScreen(null as unknown as string); else setShowHamburger(false); }}
          aria-label={hamburgerScreen ? "Back to menu" : "Close menu"}
        >
          {hamburgerScreen ? <FiArrowLeft size={18} /> : <FiX size={18} />}
        </button>
        {!hamburgerScreen && (
          <button
            className="hamburger-bell"
            onClick={() => { if (!demo) onOpenActivity?.(); setHamburgerScreen("activity"); }}
            aria-label="Notifications"
          >
            <FiBell size={18} />
            {/* Numeric pill (was a bare dot) to match the bottom nav's Menu
                badge (Nav.tsx) — audit finding ig-2: the two unread-count
                indicators in the app used different shapes (dot vs. pill)
                for the same underlying unreadCount, which reads as an
                inconsistent visual language for "you have unread items". */}
            {/* M15: plain red dot only — no stroke, no unread count number. */}
            {unreadCount ? <span className="hamburger-bell-dot" aria-label={`${unreadCount > 99 ? "99+" : unreadCount} unread notifications`} /> : null}
          </button>
        )}
        {!hamburgerScreen && <div className="hamburger-menu-title" style={{ display: "none" }}>Menu</div>}
        {hamburgerScreen === "activity" && (
          <div className="hamburger-menu-title" style={{ display: "none" }}>Activity</div>
        )}
        {!hamburgerScreen ? (
          <>
            {[
              // Session 55 closed-beta scope: Community (channels/groups/events) is
              // hidden behind MUSE_CLOSED_BETA_HIDE_SOCIAL — built, tested, kept out
              // of the nav until the core discover/book loop has proven out with the
              // beta cohort. Network's "Professionals" search stays visible (real
              // discovery value even pre-beta); its Forum sub-tab is separately
              // suppressed below in NetworkScreen.
              ...(MUSE_CLOSED_BETA_HIDE_SOCIAL ? [] : [{ key: "community", icon: <FiUsers size={22} />, label: "Community", desc: "Channels, groups & events", grad: "linear-gradient(135deg,#FF8A80,#FF4757,#FFD700)" }]),
              { key: "sessions", icon: <FiCalendar size={22} />, label: "Sessions", desc: "Bookings & one-on-ones", grad: "linear-gradient(135deg,#E1BEE7,#9C27B0,#FF4081)" },
              { key: "network", icon: <FiShare2 size={22} />, label: "Network", desc: MUSE_CLOSED_BETA_HIDE_SOCIAL ? "Find professionals" : "Professionals & forum", grad: "linear-gradient(135deg,#B3E5FC,#64B5F6,#00BCD4)" },
              { key: "profile", icon: <FiUser size={22} />, label: "Profile", desc: "Edit profile & premium", grad: "linear-gradient(135deg,#FFD700,#FFB5C2,#B388FF)" },
              { key: "settings", icon: <FiSettings size={22} />, label: "Settings", desc: "Preferences, safety & help", grad: "linear-gradient(135deg,#CE93D8,#B388FF,#A5D6A7)" },
            ].map(item => {
              const activate = () => {
                // Audit fix (2026-09-08): "profile"/"settings" used to open older,
                // separate inline tabs here (setHamburgerScreen) instead of the
                // full-page ProfileScreen.tsx/SettingsScreen.tsx that every other
                // menu item already routes to. The full pages are a strict superset
                // of what the inline tabs had (SettingsScreen gained Discovery
                // Preferences + Show Distance/Online toggles in the prior audit
                // commit specifically to close that gap) and are already reachable
                // today via "Edit Profile"/other indirect taps — this just makes the
                // primary Menu entry point consistent with Sessions/Network/Community.
                setShowHamburger(false);
                showScreen(item.key as Screen);
              };
              return (
                <button
                  type="button"
                  key={item.key}
                  className="hamburger-item"
                  onClick={activate}
                  style={{ textAlign: "left", width: "100%" }}
                >
                  <div className="hamburger-item-icon" style={{ background: item.grad }}><Glyph v={item.icon} /></div>
                  <div><div className="hamburger-item-label">{item.label}</div><div className="hamburger-item-desc">{item.desc}</div></div>
                </button>
              );
            })}
            <div style={{ marginTop: 16, padding: 16, borderRadius: 16, background: "linear-gradient(135deg, rgba(212,165,255,0.10) 0%, rgba(255,105,180,0.10) 100%)", border: "1px solid rgba(212,165,255,0.18)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                {loginStreak > 0 && <div style={{ fontSize: 12, color: "var(--gold)", fontWeight: 700 }}><EmojiIcon e="🔥" /> {loginStreak} day streak</div>}
                {questClaimables > 0 && <div style={{ fontSize: 11, color: "#FF69B4", fontWeight: 600, padding: "3px 10px", borderRadius: 99, background: "rgba(255,105,180,0.1)", border: "1px solid rgba(255,105,180,0.2)" }}>{questClaimables} reward{questClaimables > 1 ? "s" : ""} ready</div>}
              </div>
              <div style={{ fontSize: 11, color: "var(--text2)", fontWeight: 600, textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 10 }}>Your Quests</div>
              {topQuests.length === 0 ? (
                <div style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.5 }}>Complete challenges to earn rewards — streaks, likes, bookings and more.</div>
              ) : topQuests.map(q => {
                const pct = Math.round((q.progress / q.target) * 100);
                return (
                  <div key={q.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderBottom: "1px solid var(--border-subtle)" }}>
                    <span style={{ fontSize: 16, flexShrink: 0 }}><Glyph v={q.icon} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{q.title}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                        <div style={{ flex: 1, height: 5, borderRadius: 3, background: "var(--border-subtle)", overflow: "hidden" }}>
                          <div style={{ height: "100%", borderRadius: 3, width: `${pct}%`, background: q.color, transition: "width .4s" }} />
                        </div>
                        <span style={{ fontSize: 10, fontWeight: 800, color: q.color, minWidth: 24, textAlign: "right" }}>{pct}%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div style={{ marginTop: 10, textAlign: "right" }}>
                <button style={{ fontSize: 11, color: "#D4A5FF", fontWeight: 600, cursor: "pointer", background: "none", border: "none", padding: 0 }} onClick={() => { setShowHamburger(false); setShowQuests?.(true); }}>View all →</button>
              </div>
            </div>
            <button className="muse-pro-banner" onClick={() => { setShowHamburger(false); showScreen("subscription"); }} tabIndex={0} aria-label="Musa Pro">
              <div className={"muse-pro-banner-shine" + (proShineOn ? " shine-play" : "")} onAnimationEnd={() => setProShineOn(false)} />
              <div className="muse-pro-banner-content">
                <div className="muse-pro-banner-icon"><FiStar size={16} /></div>
                <div className="muse-pro-banner-text">
                  <div className="muse-pro-banner-title">Musa Pro</div>
                  <div className="muse-pro-banner-sub">Unlimited likes · superlikes · boosts</div>
                </div>
                <div className="muse-pro-banner-cta">✦</div>
              </div>
            </button>
          </>
        ) : (
          <>
            {hamburgerScreen === "activity" && (
              <div className="conn-scroll">
                <ActivityPanel authFetch={authFetch} demo={demo} appliedBriefs={appliedBriefs} savedBriefs={savedBriefs} bookingsForHub={bookingsForHub} weeklyLogins={weeklyLogins} loginStreak={loginStreak} setShowHamburger={setShowHamburger} showScreen={showScreen} onStreakTap={() => { setShowHamburger(false); setShowQuests?.(true); }} onMarkAllRead={onMarkAllRead} briefTitleById={briefTitleById} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
});

export default MenuModal;

