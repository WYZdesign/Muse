/** Own/public profile screen: view and edit, portfolio, and match shortcuts. */
import React, { memo, useState, useEffect } from "react";
import Image from "next/image";
import { FiArrowLeft, FiEdit2, FiSettings, FiUsers, FiShoppingBag, FiDollarSign, FiClock, FiExternalLink, FiTrendingUp, FiFileText, FiBriefcase, FiZap } from "react-icons/fi";
import { getReferralUrl } from "@/lib/urls";
import Nav from "../components/Nav";
import StreakWidget from "../components/StreakWidget";
import type { Screen, Match } from "../components/types";
import { isPaidTier, isStudioTier } from "../components/subscriptionTiers";
import { ZODIAC_GLYPH, MbtiIcon, LifePathIcon, ChineseZodiacIcon } from "../components/traitIcons";
import Lightbox from "../components/Lightbox";
import { ZODIAC_FULL, MBTI_FULL, CHINESE_FULL, LIFE_PATH_FULL, STYLE_FULL, BadgeInfoModal, type BadgeInfo } from "../components/badgeInfo";
import type { CurrentUser, AuthFetchFn, TestScreen } from "../page-models";
import type { OnboardingData } from "../hooks/useAuthOnboardingState";
import type { Prompt, Response as PromptResponse } from "../components/PromptBankModal";
import type { ProfileBadge } from "../page-helpers";
import { EmojiIcon, Glyph } from "@/app/(muse)/muse/components/EmojiIcon";

const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

// Referral "status" action response (same shape ReferralPanel reads). The
// referral-rewards table only tracks free_month/credit grants, so there is
// no paid-vs-pending status server-side.
type ReferralRewardRow = { reward_type?: string; amount_cents?: number };
type ReferralStatusData = {
  code?: string;
  referralUrl?: string;
  totalReferrals?: number;
  signedUp?: number;
  subscribed?: number;
  freeMonthsEarned?: number;
  referrals?: number;
  rewards?: ReferralRewardRow[];
};

export interface ProfileScreenProps {
  screen: Screen;
  showScreen: (s: Screen) => void;
  goBack?: () => void;
  currentUser: CurrentUser;
  obData: OnboardingData;
  setObData: React.Dispatch<React.SetStateAction<OnboardingData>>;
  isUnlimited: boolean;
  showUnlimitedBadge: boolean;
  setShowUnlimitedBadge: (v: boolean) => void;
  openHamburger: () => void;
  handleImgError: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  setShowEditProfile: (v: boolean) => void;
  setEditName: (v: string) => void;
  setEditBio: (v: string) => void;
  setEditLoc: (v: string) => void;
  setEditAvatar: (v: string) => void;
  setEditType: (v: string) => void;
  setEditLooking: (v: string[]) => void;
  setEditNsfw: (v: boolean) => void;
  setEditMediaKit?: (v: string) => void;
  showToast: (msg: string | { msg: string; onTap?: () => void }) => void;
  promptResponses: PromptResponse[];
  promptBankData: Prompt[];
  setShowPromptBank: (v: boolean) => void;
  matches: Match[];
  obSelects?: string[];
  testLevels?: Record<string, number>;
  showNsfw?: boolean;
  setShowNsfw?: (v: boolean) => void;
  setShowAgeVerification?: (v: boolean) => void;
  matchStreak?: number;
  userTier?: string;
  portfolioTab?: "all" | "portrait" | "landscape" | "sets";
  setPortfolioTab?: (t: "all" | "portrait" | "landscape" | "sets") => void;
  setSelectedPortfolio?: (p: unknown) => void;
  // Portfolio grid photos were wired to setSelectedPortfolio, but that state
  // was never read anywhere — tapping a photo silently did nothing. Reusing
  // the same lifted lightbox state DiscoverScreen already uses (page.tsx)
  // instead of inventing a second photo-viewer.
  lightboxPhotos?: string[];
  lightboxIdx?: number;
  setLightboxPhotos?: (p: string[]) => void;
  setLightboxIdx?: (i: number | ((p: number) => number)) => void;
  activityFeed?: { id: number; type: string; from: string; avatar: string; text: string; time: string; read: boolean }[];
  setShowShareProfile?: (v: boolean) => void;
  setScreen?: (s: Screen) => void;
  setObTestKey?: (k: string) => void;
  setTestScreen?: (s: TestScreen) => void;
  setObStep?: (s: number) => void;
  setObTestStep?: (s: number) => void;
  setChatTarget?: (m: Match) => void;
  unreadNotificationCount?: number;
  checkProfileBadges?: (stats: CurrentUser["stats"], createdAt: number) => ProfileBadge[];
  getReferralTier?: (count: number) => { tier: string; perks: string; discount?: number; nextThreshold?: number | null };
  apiFetch?: AuthFetchFn;
  doLogout?: () => void;
  setShowQuests?: (v: boolean) => void;
  loginStreak?: number;
  weeklyLogins?: boolean[];
  questClaimables?: number;
}

export const ProfileScreen = memo(function ProfileScreen({
  screen,
  currentUser,
  obData,
  setObData,
  isUnlimited,
  showUnlimitedBadge,
  setShowUnlimitedBadge,
  openHamburger,
  handleImgError,
  setShowEditProfile,
  setEditName,
  setEditBio,
  setEditLoc,
  setEditAvatar,
  setEditType,
  setEditLooking,
  setEditNsfw,
  setEditMediaKit = () => {},
  showToast,
  promptResponses,
  promptBankData,
  setShowPromptBank,
  matches,
  showScreen,
  goBack,
  unreadNotificationCount,
  obSelects = [],
  testLevels = {},
  showNsfw = false,
  setShowNsfw = () => {},
  setShowAgeVerification = () => {},
  matchStreak = 0,
  userTier = "free",
  portfolioTab = "all",
  setPortfolioTab = () => {},
  setSelectedPortfolio = () => {},
  lightboxPhotos = [],
  lightboxIdx = 0,
  setLightboxPhotos = () => {},
  setLightboxIdx = () => {},
  activityFeed = [],
  setShowShareProfile = () => {},
  setScreen = () => {},
  setObTestKey = () => {},
  setTestScreen = () => {},
  setObStep = () => {},
  setObTestStep = () => {},
  setChatTarget = () => {},
  checkProfileBadges = () => [],
  getReferralTier = () => ({ tier: "", perks: "" }),
  apiFetch = async () => ({} as unknown as Response),
  doLogout = () => {},
  setShowQuests = () => {},
  loginStreak = 0,
  weeklyLogins = [false,false,false,false,false,false,false],
  questClaimables = 0,
}: ProfileScreenProps) {
  const [referralData, setReferralData] = useState<ReferralStatusData | null>(null);
  const [referralStats, setReferralStats] = useState<{totalEarned: number; paid: number; pending: number; purchases: number; signups: number} | null>(null);
  const [loadingReferral, setLoadingReferral] = useState(true);
  // Audit fix (Torreé batch Part B item 1): the Creative Type / Looking For /
  // Aesthetic / Personality pills on your own profile were plain, dead
  // <span>s — every other screen that shows these same trait badges
  // (Discover's swipe cards) already made them tappable for a detail
  // popover. Reusing that exact pattern here.
  const [badgeInfo, setBadgeInfo] = useState<BadgeInfo | null>(null);

  useEffect(() => {
    if (DEMO_MODE) {
      setLoadingReferral(false);
      return;
    }
    const fetchReferralData = async () => {
      try {
        // Was posting action:"get" (not a real action on this route — only
        // generate/apply/redeem-reward/status exist) and checking
        // data.success, which the real "status" response never sets — this
        // fetch could never succeed. Fixed to match the same action
        // ReferralPanel.tsx already uses correctly, and to read the real
        // response shape (code/referralUrl/totalReferrals/signedUp/
        // subscribed/freeMonthsEarned/referrals/rewards — no `success`,
        // `stats`, or dollar paid/pending fields exist server-side; the
        // referral-rewards table only tracks free_month/credit grants with
        // no paid-vs-pending status, so those two stay at their previous 0
        // default rather than inventing numbers).
        const res = await apiFetch("/api/muse/referral", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "status" }) });
        const data: ReferralStatusData = await res.json();
        if (data.code) {
          setReferralData(data);
          const totalEarnedCents = (data.rewards || [])
            .filter((r) => r.reward_type === "credit")
            .reduce((sum, r) => sum + (r.amount_cents || 0), 0);
          setReferralStats({
            totalEarned: totalEarnedCents / 100,
            paid: 0,
            pending: 0,
            purchases: data.subscribed || 0,
            signups: data.signedUp ?? data.totalReferrals ?? 0,
          });
        }
      } catch (e) {
        console.error("Failed to fetch referral data:", e);
      } finally {
        setLoadingReferral(false);
      }
    };
    fetchReferralData();
  }, [apiFetch]);

  // Portfolio section below previously read currentUser.portfolios, a field
  // that's initialized to [] on mount and never written to anywhere in the
  // app — it just round-trips through localStorage empty, forever. The real
  // portfolio data (create/upload/manage) lives in the separate Portfolio/
  // Albums screen (MyAlbumsManager.tsx), which fetches the same
  // "type=albums" endpoint used here. Fetching it here too, instead of the
  // dead array, so this preview grid actually shows real work.
  const [portfolioAlbums, setPortfolioAlbums] = useState<{ id: string; title: string; cover_url: string; tags: string[] }[]>([]);
  const [showMemberSinceEditor, setShowMemberSinceEditor] = useState(false);
  const [memberSinceEditorValue, setMemberSinceEditorValue] = useState("");
  const [memberSinceNote, setMemberSinceNote] = useState("");
  const [isMuseProfile] = useState(true);
  const [showSelfDiscovery, setShowSelfDiscovery] = useState(false);
  const userRole = currentUser.type || "muse";
  const roleBadgeText = (role: string) => role === "muse" ? "Musa" : role === "industry" ? "Industry" : "Creative";
  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/muse?type=albums&profile_id=me")
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setPortfolioAlbums(Array.isArray(d.albums) ? d.albums : []); })
      .catch(() => { if (!cancelled) setPortfolioAlbums([]); });
    return () => { cancelled = true; };
  }, [apiFetch]);

  // Tapping a tile opens the real lightbox with that album's actual photos
  // (same lifted lightboxPhotos/lightboxIdx state Discover already uses),
  // falling back to just the cover if the album turns out to be empty.
  const openAlbumLightbox = async (albumId: string, coverUrl: string) => {
    setLightboxPhotos([coverUrl]);
    setLightboxIdx(0);
    try {
      const res = await apiFetch(`/api/muse?type=album-photos&album_id=${albumId}`);
      const d: { photos?: { img_url?: string }[] } = await res.json();
      const urls = (Array.isArray(d.photos) ? d.photos : []).map((p) => p.img_url).filter(Boolean) as string[];
      if (urls.length) { setLightboxPhotos(urls); setLightboxIdx(0); }
    } catch { /* keep the cover-only fallback already set */ }
  };

  return (
    <div className={"screen-el" + (screen === "profile" ? " active" : "")} data-screen="profile">
      <h1 className="sr-only">Profile</h1>
      <div className="hdr" style={{ justifyContent: "space-between", alignItems: "center", padding: `calc(12px + env(safe-area-inset-top,0px)) 18px 12px` }}>
        <button className="hdr-btn" onClick={() => (goBack ? goBack() : showScreen("discover"))} aria-label="Back"><FiArrowLeft size={18} /></button>
        <div className="logo-link" style={{ position: "relative", margin: 0, padding: 0, fontFamily: "'Playfair Display',serif", fontStyle: "italic", fontSize: 37.5, fontWeight: 800, backgroundImage: "linear-gradient(135deg,var(--gold),var(--lavender),var(--pink),var(--gold))", backgroundSize: "400% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", color: "transparent", animation: "gradientShift 6s ease-in-out infinite", lineHeight: "38px", whiteSpace: "nowrap", width: "max-content", textAlign: "center" }}>Profile</div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="hdr-btn" onClick={() => { setEditName(currentUser.name); setEditBio(obData.bio || ""); setEditLoc(obData.loc || ""); setEditAvatar(currentUser.avatar || ""); setEditType(currentUser.type || obData.type || ""); setEditLooking(obData.looking || []); setEditNsfw(!!currentUser.nsfw); setEditMediaKit(obData.mediaKitUrl || ""); setShowEditProfile(true); }} aria-label="Edit Profile"><FiEdit2 size={18} /></button>
        </div>
      </div>
      <div className="profile-scroll">
        {/* 2026-09-15: Torreé asked to drop the "Unlimited Likes" bubble/popup
            entirely — unlimited likes should just work silently (isUnlimited
            is already unconditionally true in page.tsx), not be announced
            with a dismissible pill. */}
        <div className="profile-top">
          <div className="profile-avatar-wrap">
            <Image loading="lazy" src={currentUser.avatar} alt={currentUser.name} width={128} height={128} className="profile-avatar" onError={handleImgError} />
            {/* Hoolah-hoop: halo (.profile-ring) is the CSS-default 115px (Session 85:
                a "decrease the halo" ask turned out to mean the ring's line thickness,
                not diameter — see the .profile-ring comment in muse.css; diameter here
                reverted back to 115px/125px, then the gap tightened ~10% to 124px — a
                ~4.5px gap past the halo's edge on every side, close enough to read as
                circling/hovering just above it, still never touching. orbit-full added
                (Session 85 final correction): without it this rendered as a partial
                comet-arc, not a full ring — see the .avatar-orbit comment in muse.css. */}
            <div className="avatar-orbit orbit-full swirl-ring-1" style={{ "--orbit-size": "156px" } as React.CSSProperties} />
            <div className="profile-ring profile-ring-large swirl-ring-1" />
          </div>
          <div className="profile-name">{currentUser.name}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "center" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 9, fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: isMuseProfile ? "rgba(255,215,0,0.12)" : "rgba(138,43,226,0.12)", border: `1px solid ${isMuseProfile ? "rgba(255,215,0,0.25)" : "rgba(138,43,226,0.25)"}`, color: isMuseProfile ? "var(--gold)" : "#b388ff" }}>
              {isMuseProfile ? <FiBriefcase size={9} /> : <FiZap size={9} />}
              {roleBadgeText(userRole)}
            </span>
            <div className="profile-type">{obData.type || (isMuseProfile ? "Musa" : "Creative")}</div>
          </div>
          <div className="profile-loc">{obData.loc || "Set your location"}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "center", marginTop: 6, fontSize: 12, color: "var(--muted)" }}>
            <span onClick={()=>{setShowMemberSinceEditor(true);setMemberSinceEditorValue(memberSinceNote || "");}} style={{cursor:"pointer",whiteSpace:"nowrap"}}>
              Member since {new Date(currentUser.createdAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })}
              {memberSinceNote && <span style={{color:"var(--gold)",marginLeft:4}}>{memberSinceNote}</span>}
            </span>
          </div>
          {showMemberSinceEditor && (
            <div style={{display:"flex",flexDirection:"column",gap:6,marginTop:4,padding:"8px 0",borderTop:"1px solid rgba(255,255,255,0.06)",cursor:"pointer"}} onClick={()=>setShowMemberSinceEditor(false)}>
              <input aria-label="Member since note" value={memberSinceEditorValue} onChange={e=>{setMemberSinceEditorValue(e.target.value.slice(0,50));}} onKeyDown={e=>{if(e.key==="Escape"){setShowMemberSinceEditor(false);setMemberSinceEditorValue("");}}} onClick={e=>e.stopPropagation()} style={{flex:1,background:"var(--card-bg)",border:"1px solid rgba(255,255,255,0.06)",borderRadius:8,padding:"6px 10px",color:"var(--text)",fontSize:12,width:"100%",outline:"none"}} placeholder="Add note with emoji..." maxLength={50} />
              <span style={{fontSize:10,color:"var(--muted)",textAlign:"center"}}>Tip: Use emoji to express your vibe! {50-memberSinceEditorValue.length} chars left</span>
              <button onClick={(e)=>{e.stopPropagation();setMemberSinceNote(memberSinceEditorValue || "");setShowMemberSinceEditor(false);}} style={{alignSelf:"center",padding:"4px 12px",background:"var(--gold)",color:"var(--text-dark)",border:"none",borderRadius:99,fontSize:11,fontWeight:600,cursor:"pointer"}}>Save</button>
            </div>
          )}
          {currentUser.status ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", marginTop: 8, fontSize: 12, fontWeight: 600, color: "#FFD700", background: "rgba(255,215,0,0.08)", border: "1px solid rgba(255,215,0,0.15)", borderRadius: 99, padding: "4px 12px", width: "fit-content", marginLeft: "auto", marginRight: "auto" }}>
              {currentUser.status}
            </div>
          ) : null}
        </div>
        <div className="stats-row">
          {isMuseProfile ? (
            // Musa stats: briefs, team, hired, response rate
            <>
              <div className="stat"><div className="stat-num">{matches.length}</div><div className="stat-label">Briefs</div></div>
              <div className="stat"><div className="stat-num">{matchStreak}</div><div className="stat-label">Team</div></div>
              <div className="stat"><div className="stat-num">{currentUser.stats?.likes ?? 0}</div><div className="stat-label">Hired</div></div>
              <div className="stat"><div className="stat-num">{currentUser.stats?.superLikes ?? 0}</div><div className="stat-label">Response</div></div>
            </>
          ) : (
            // Creative stats: matches, streak, likes, superlikes, passes
            <>
              <div className="stat"><div className="stat-num">{matches.length}</div><div className="stat-label">Musa</div></div>
              <div className="stat"><div className="stat-num">{matchStreak}</div><div className="stat-label">Streak</div></div>
              <div className="stat"><div className="stat-num">{currentUser.stats?.likes ?? 0}</div><div className="stat-label">Likes</div></div>
              <div className="stat"><div className="stat-num">{currentUser.stats?.superLikes ?? 0}</div><div className="stat-label">Superlikes</div></div>
              <div className="stat"><div className="stat-num">{currentUser.stats?.passes ?? 0}</div><div className="stat-label">Passes</div></div>
            </>
          )}
        </div>
        <div className="section">
          <div className="completeness" style={{ marginTop: 0 }}>
            <div className="completeness-text">
              <span>Profile Completeness</span>
              <span>{Math.min(100, (currentUser.name !== "You" ? 15 : 0) + (obData.bio ? 15 : 0) + (obData.type ? 15 : 0) + ((obData.looking || []).length ? 10 : 0) + ((obData.styles || []).length ? 10 : 0) + (obData.zodiac ? 8 : 0) + (obData.mbti ? 7 : 0) + (obData.lifePath ? 5 : 0) + (obData.chinese ? 5 : 0) + (obData.loc ? 10 : 0))}%</span>
            </div>
            <div className="completeness-bar"><div className="completeness-fill" style={{ width: Math.min(100, (currentUser.name !== "You" ? 15 : 0) + (obData.bio ? 15 : 0) + (obData.type ? 15 : 0) + ((obData.looking || []).length ? 10 : 0) + ((obData.styles || []).length ? 10 : 0) + (obData.zodiac ? 8 : 0) + (obData.mbti ? 7 : 0) + (obData.lifePath ? 5 : 0) + (obData.chinese ? 5 : 0) + (obData.loc ? 10 : 0)) + "%" }} /></div>
          </div>
        </div>
        <div className="section">
          <div className="section-title">About</div>
          <div className="section-text">{obData.bio || "No bio yet"}</div>
        </div>
        <div className="section">
          <div className="section-title">Creative Type</div>
          <div className="tag-row">{obData.type ? <button className="tag-pill" onClick={() => setBadgeInfo({ name: obData.type as string, desc: "Your creative role/type on Musa — what you do and how others find you.", icon: "🎯", color: "#FFD700" })} style={{ cursor: "pointer" }}>{obData.type}</button> : <button className="tag-pill" onClick={() => setBadgeInfo({ name: "Set your type", desc: "Add your creative type to help people understand what you do and find you.", icon: "✏️", color: "#FFD700" })} style={{ cursor: "pointer" }}>Set your type</button>}</div>
        </div>
        <div className="section">
          <div className="section-title">Looking For</div>
          <div className="tag-row">{(obData.looking || ["Collaborators", "Friends"]).map((s: string) => <button key={s} className="tag-pill" onClick={() => setBadgeInfo({ name: s, desc: `Who you're looking to collaborate with — ${s.toLowerCase() === "friends" ? "genuine creative friendship and community" : s + "s"} to work with.`, icon: "🤝", color: "#FF69B4" })} style={{ cursor: "pointer" }}>{s}</button>)}</div>
        </div>
        <div className="section">
          <div className="section-title">Aesthetic</div>
          <div className="tag-row">{(obData.styles || ["Minimalist", "Dark"]).map((s: string) => <button key={s} className="tag-pill" onClick={() => setBadgeInfo({ name: s, desc: STYLE_FULL[s] || "A creative style this member works in.", icon: "🎨", color: "#FFD700" })} style={{ cursor: "pointer" }}>{s}</button>)}</div>
        </div>
        <div className="section">
          <div className="section-title">Personality</div>
          <div className="tag-row">
            {obData.zodiac && <button className="tag-pill" onClick={() => setBadgeInfo({ name: `${obData.zodiac} — ${ZODIAC_FULL[obData.zodiac as string]?.tag || ""}`, desc: ZODIAC_FULL[obData.zodiac as string]?.desc || "", icon: ZODIAC_GLYPH[obData.zodiac as string] || "✦", color: "#FF69B4" })} style={{ cursor: "pointer" }}>{ZODIAC_GLYPH[obData.zodiac] || "✦"} {obData.zodiac}</button>}
            {obData.chinese && <button className="tag-pill" onClick={() => setBadgeInfo({ name: obData.chinese as string, desc: CHINESE_FULL[obData.chinese as string] || "", icon: <ChineseZodiacIcon animal={obData.chinese as string} size={20} />, color: "#FFA500" })} style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}><ChineseZodiacIcon animal={obData.chinese} size={12} /> {obData.chinese}</button>}
            {obData.mbti && <button className="tag-pill" onClick={() => setBadgeInfo({ name: `${obData.mbti} — ${MBTI_FULL[obData.mbti as string]?.tag || ""}`, desc: MBTI_FULL[obData.mbti as string]?.desc || "", icon: <MbtiIcon code={obData.mbti as string} size={20} />, color: "#7B68EE" })} style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}><MbtiIcon code={obData.mbti} size={12} /> {obData.mbti}</button>}
            {obData.lifePath && <button className="tag-pill" onClick={() => setBadgeInfo({ name: `Life Path ${obData.lifePath}`, desc: LIFE_PATH_FULL[String(obData.lifePath)] || "", icon: <LifePathIcon n={Number(obData.lifePath)} size={20} />, color: "#20B2AA" })} style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}><LifePathIcon n={Number(obData.lifePath)} size={12} /> Path {obData.lifePath}</button>}
            {!obData.zodiac && !obData.chinese && !obData.mbti && !obData.lifePath && <span className="tag-pill" style={{ opacity: 0.5 }}>Add personality traits</span>}
          </div>
        </div>
        <div className="section">
          <div className="avail-row">
            <div><div className="section-title">Show NSFW</div><div className="avail-sub">Fine art, figure, body art</div></div>
            {/* NSFW must go through age verification before being enabled — mirrors
                SettingsScreen's "NSFW Content" toggle. Previously this toggle flipped
                showNsfw directly, bypassing the age gate entirely (C4). */}
            <div role="switch" aria-checked={showNsfw} aria-label="Show NSFW" tabIndex={0} className={"toggle" + (showNsfw ? " on" : "")} onClick={() => { if (!showNsfw) { setShowAgeVerification(true); } else { setShowNsfw(false); } }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!showNsfw) { setShowAgeVerification(true); } else { setShowNsfw(false); } } }}><div className="toggle-dot" /></div>
          </div>
        </div>
        <div className="section">
          <div className="section-title">Media Kit</div>
          {obData.mediaKitUrl ? (
            <a href={obData.mediaKitUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, textDecoration: "none", padding: "14px 0" }}>
              <FiFileText size={16} /> View Media Kit
            </a>
          ) : (
            <div className="section-text">No media kit yet — add a link in Edit Profile.</div>
          )}
        </div>
        <div className="section">
          <div className="section-title">Subscription</div>
          {currentUser.foundingTier && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <button type="button" onClick={() => setBadgeInfo({ name: currentUser.foundingTier === "founding" ? "Founding Member" : "Early Member", desc: currentUser.foundingTier === "founding" ? "You backed Musa from the very start, unlocking the earliest perks and recognition." : "You joined Musa during its early growth, with a special early-adopter badge.", icon: currentUser.foundingTier === "founding" ? "🏆" : "⭐", color: currentUser.foundingTier === "founding" ? "var(--gold)" : "var(--lavender)" })} style={{ display: "inline-flex", alignItems: "center", gap: 4, minHeight: 44, fontSize: 12, fontWeight: 700, padding: "6px 12px", borderRadius: 99, background: currentUser.foundingTier === "founding" ? "rgba(255,215,0,0.12)" : "rgba(212,165,255,0.12)", border: `1px solid ${currentUser.foundingTier === "founding" ? "rgba(255,215,0,0.35)" : "rgba(212,165,255,0.35)"}`, color: currentUser.foundingTier === "founding" ? "var(--gold)" : "var(--lavender)", cursor: "pointer" }}>
                {currentUser.foundingTier === "founding" ? "FOUNDING MEMBER" : "EARLY MEMBER"}
              </button>
              {/* Audit fix (2026-09-08): this whole Subscription block used a
                  strict `tier === "muse_pro"` check, so a muse_studio
                  subscriber (a higher paid tier added in the boost/discovery
                  backend round) read as "Free" here — wrong plan label,
                  wrong expiry copy, and an "Upgrade" CTA instead of
                  Manage/View Plan despite already paying more than Pro. */}
              {currentUser.proExpiresAt && isPaidTier(currentUser.tier) && (
                <span style={{ fontSize: 11, color: "var(--muted)" }}>Active until {new Date(currentUser.proExpiresAt).toLocaleDateString()}</span>
              )}
            </div>
          )}
          <div style={{ fontSize: 13, color: "var(--text2)", marginBottom: 10 }}>Plan: <span style={{ color: "var(--gold)", fontWeight: 600 }}>{isStudioTier(currentUser.tier) ? "Musa Studio" : isPaidTier(userTier) || isPaidTier(currentUser.tier) ? "Musa Pro" : "Free"}</span></div>
          {isPaidTier(currentUser.tier) && !currentUser.foundingTier ? (
            <button className="btn btn-outline" style={{ fontSize: 14, padding: "14px 0" }} onClick={() => setScreen("subscription")}>Manage Plan</button>
          ) : isPaidTier(currentUser.tier) && currentUser.foundingTier ? (
            <button className="btn btn-outline" style={{ fontSize: 14, padding: "14px 0" }} onClick={() => setScreen("subscription")}>View Plan</button>
          ) : (
            <button className="btn btn-gold" style={{ fontSize: 14, padding: "14px 0" }} onClick={() => setScreen("subscription")}>Upgrade</button>
          )}
        </div>
        <div className="section">
          <div className="section-title">Badges</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {[...checkProfileBadges(currentUser.stats, currentUser.createdAt)].length === 0 && <span style={{ fontSize: 13, color: "var(--muted)" }}>Complete bookings and matches to earn badges</span>}
            {checkProfileBadges(currentUser.stats, currentUser.createdAt).map(b => <button type="button" key={b.name} onClick={() => setBadgeInfo({ name: b.name, desc: b.desc || "A badge earned for activity on Musa.", icon: b.icon, color: b.color })} style={{ display: "inline-flex", alignItems: "center", gap: 4, minHeight: 44, fontSize: 12, fontWeight: 600, padding: "6px 12px", borderRadius: 99, background: `${b.color}20`, border: `1px solid ${b.color}40`, color: b.color, cursor: "pointer" }}><Glyph v={b.icon} /> {b.name}</button>)}
          </div>
        </div>
        <div className="section">
          <div className="section-title">Referral & Quests</div>
          
          {loadingReferral ? (
            <div style={{ textAlign: "center", padding: "20px", color: "var(--muted)" }}>Loading...</div>
          ) : referralData ? (
            <>
              {/* Referral Code Section */}
              <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 16, marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text2)" }}>Your Referral Code</div>
                  <FiExternalLink size={16} style={{ color: "var(--muted)" }} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ 
                    width: "100%", 
                    fontSize: 20, 
                    fontWeight: 800, 
                    letterSpacing: 2, 
                    color: "var(--gold)",
                    fontFamily: "monospace",
                    background: "var(--card-bg)",
                    padding: "12px 16px",
                    borderRadius: 8,
                    border: "1px solid var(--border-subtle)",
                    textAlign: "center"
                  }}>
                    {referralData.code || "—"}
                  </div>
                  <button 
                    className="btn btn-gold" 
                    style={{ width: "100%" }}
                    onClick={async () => { 
                      try { 
                        const res = await apiFetch("/api/muse/referral", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "generate" }) }); 
                        const j: { code?: string } = await res.json(); 
                        if (j.code) { 
                          const link = getReferralUrl(j.code); 
                          try { 
                            navigator.clipboard?.writeText(link); 
                            showToast("Link copied: " + link); 
                          } catch { 
                            showToast("Your code: " + j.code); 
                          } 
                        } 
                      } catch { 
                        showToast("Try again later"); 
                      } 
                    }}>
                    <FiExternalLink size={14} style={{ marginRight: 4 }} /> Copy Link
                  </button>
                </div>
                <div style={{ marginTop: 8, fontSize: 11, color: "var(--muted)" }}>
                  Share this link. When they join, you both earn rewards.
                </div>
              </div>

              {/* Stats Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12, marginBottom: 16 }}>
                <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, padding: 16, textAlign: "center" }}>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "var(--gold)", fontFamily: "monospace" }}>{referralStats?.signups || currentUser.referrals || 0}</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 4 }}>Signups</div>
                </div>
                <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 16, textAlign: "center" }}>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "#90caf9", fontFamily: "monospace" }}>{referralStats?.purchases || 0}</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 4 }}>Purchases</div>
                </div>
                <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 16, textAlign: "center" }}>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "var(--gold)", fontFamily: "monospace" }}>${(referralStats?.totalEarned || 0).toFixed(2)}</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 4 }}>Total Earned</div>
                </div>
                <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 16, textAlign: "center" }}>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "#90caf9", fontFamily: "monospace" }}>${(referralStats?.paid || 0).toFixed(2)}</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 4 }}>Paid Out</div>
                </div>
                <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 16, textAlign: "center", gridColumn: "span 2" }}>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "var(--pink)", fontFamily: "monospace" }}>${(referralStats?.pending || 0).toFixed(2)}</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 4 }}>Pending</div>
                </div>
              </div>

              {/* Tier Progress */}
              <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text2)" }}>Current Tier</div>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "var(--gold)", background: "rgba(255,215,0,0.12)", border: "1px solid rgba(255,215,0,0.35)", padding: "4px 12px", borderRadius: 99 }}>
                    {getReferralTier(currentUser.referrals || 0).tier}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 8 }}>
                  {(currentUser.referrals || 0)} / {getReferralTier(currentUser.referrals || 0).nextThreshold || "Max"} referrals to next tier
                </div>
                <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{ 
                    height: "100%", 
                    background: "linear-gradient(90deg,var(--gold),#FF8A80)", 
                    width: `${Math.min(100, ((currentUser.referrals || 0) / (getReferralTier(currentUser.referrals || 0).nextThreshold || 1)) * 100)}%`,
                    borderRadius: 3,
                    transition: "width 0.4s ease"
                  }} />
                </div>
              </div>

              {/* Tier Perks */}
              <div style={{ marginTop: 16, fontSize: 11, color: "var(--muted)", lineHeight: 1.8 }}>
                <div style={{ fontWeight: 600, color: "var(--text2)", marginBottom: 8 }}>Tier Perks</div>
                <div>Bronze (1+): Exclusive badge</div>
                <div>Silver (5+): 10% off</div>
                <div>Gold (20+): 20% off</div>
                <div>Platinum (50+): 20% off + priority support</div>
              </div>
            </>
          ) : DEMO_MODE ? (
            <div style={{ textAlign: "center", padding: "20px", color: "var(--muted)", lineHeight: 1.5 }}>Referral links, rewards, and history are unavailable in this demo.</div>
          ) : (
            <div style={{ textAlign: "center", padding: "20px", color: "var(--muted)" }}>Failed to load referral data</div>
          )}
        </div>
        <div className="section">
          <div className="section-title">Self Discovery</div>
          <div className="section-text" style={{ marginBottom: 10}}>Know yourself to find your creative match</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {/* Audit fix (2026-09-08): the empty-state label interpolated the
                raw object key into copy — "Take mbti test", "Take lifePath
                test" — instead of a proper display name. */}
            {(["zodiac", "mbti", "chinese", "lifePath"] as const).map(key => {
              const result = obData[key];
              const testLabel = key === "mbti" ? "MBTI" : key === "lifePath" ? "Life Path" : key === "chinese" ? "Chinese Zodiac" : "Zodiac";
              return (
                <button key={key} className="btn btn-outline" style={{ textAlign: "left", padding: "14px 16px", display: "flex", alignItems: "center", gap: 10, fontSize: 14 }} onClick={() => setShowSelfDiscovery(true)}>
                  <span style={{ flex: 1 }}>{result ? String(result) + " (Lv." + (testLevels[key] || 1) + ")" : "Take " + testLabel + " test"}</span>
                  <span style={{ fontSize: 12, color: "var(--gold)" }}>{result ? "Retake" : "Start"}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="section">
          <div className="section-title">Portfolio</div>
          <div className="section-text" style={{ marginBottom: 10 }}>Your albums &amp; showcased work</div>
          <div role="tablist" aria-label="Portfolio filter" style={{ display: "flex", gap: 8, marginBottom: 12, overflowX: "auto", scrollbarWidth: "none", paddingTop: 8 }}>
            {(["all", "portrait", "landscape", "sets"] as const).map(tab => (
              <span key={tab} className={"conn-tab" + (portfolioTab === tab ? " active" : "")} role="tab" tabIndex={0} aria-selected={portfolioTab === tab} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPortfolioTab(tab); } }} onClick={() => setPortfolioTab(tab)} style={{ flexShrink: 0, fontSize: 12, padding: "6px 14px" }}>{tab === "all" ? "All" : tab === "portrait" ? "Portrait" : tab === "landscape" ? "Landscape" : "Sets"}</span>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
            {(() => {
              const filtered = portfolioAlbums.filter((a) => {
                if (portfolioTab === "all") return true;
                return Array.isArray(a.tags) && a.tags.includes(portfolioTab);
              });
              if (filtered.length > 0) return filtered.slice(0, 9).map((a) => {
                const openLightbox = () => openAlbumLightbox(a.id, a.cover_url);
                return (
                <button key={a.id} type="button" aria-label={`Open ${a.title}`} onClick={openLightbox} style={{ aspectRatio: "3/4", borderRadius: 12, overflow: "hidden", background: "var(--card-bg)", position: "relative", cursor: "pointer", display: "block", width: "100%", border: 0, padding: 0 }}>
                  {a.cover_url ? (
                    <Image loading="lazy" src={a.cover_url} alt={a.title} fill sizes="(max-width: 600px) 33vw, 200px" style={{ objectFit: "cover" }} onError={handleImgError} />
                  ) : (
                    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,215,0,0.6)", fontSize: "1.6em", fontWeight: 700 }}>{(a.title || "").trim().charAt(0).toUpperCase()}</div>
                  )}
                  <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "8px", background: "linear-gradient(to top,rgba(10,6,18,0.9),transparent)" }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.title}</span>
                  </div>
                </button>
                );
              });
              return [1, 2, 3, 4, 5, 6].map(i => (
                <button key={i} type="button" aria-label={`Add work to portfolio slot ${i} of 6`} style={{ aspectRatio: "3/4", borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "2px dashed rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted)", fontSize: 11, cursor: "pointer", fontFamily: "inherit", padding: 0 }} onClick={() => setScreen("portfolio")}>Add</button>
              ));
            })()}
          </div>
          <button className="btn btn-outline" style={{ width: "100%", marginTop: 12, fontSize: 13, padding: "10px 0" }} onClick={() => setScreen("portfolio")}>Manage Albums</button>
        </div>
        <div className="section">
          <div className="section-title">Recent Musa</div>
          <div className="section-text" style={{ marginBottom: 10 }}>Your latest connections</div>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 8, scrollbarWidth: "none", paddingTop: 8 }}>
            {matches.length > 0 ? matches.slice(0, 5).map(m => (
              <button key={m.id} type="button" aria-label={`Chat with ${m.name}`} onClick={() => { setChatTarget(m); showScreen("chat"); }} style={{ flexShrink: 0, position: "relative", width: 60, height: 60, borderRadius: "50%", overflow: "hidden", background: "#1a0a2e", border: "2px solid rgba(255,215,0,0.2)", padding: 0, cursor: "pointer" }}>
                <Image loading="lazy" src={m.img} alt={m.name} fill sizes="60px" style={{ objectFit: "cover" }} onError={handleImgError} />
              </button>
            )) : (
              <div style={{ flexShrink: 0, width: 60, height: 60, borderRadius: "50%", background: "rgba(255,255,255,0.03)", border: "2px dashed rgba(255,255,255,0.1)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "var(--muted)", fontSize: 10, textAlign: "center", gap: 2 }}>
                <span>No matches yet</span>
                <span style={{ fontSize: 9, color: "var(--gold)" }}>Swipe in Discover →</span>
              </div>
            )}
          </div>
        </div>
        <div className="section">
          <StreakWidget weeklyLogins={weeklyLogins} loginStreak={loginStreak} onTap={() => setShowQuests?.(true)} />
          <div className="section-title">Activity</div>
          <div className="section-text" style={{ marginBottom: 10 }}>Recent interactions</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {activityFeed.length > 0 ? activityFeed.slice(0, 4).map(a => {
              const avatar = a.avatar || "";
              const from = (a.from && String(a.from).trim()) || "Someone";
              const text = a.text || "interacted with your profile";
              const time = a.time || "";
              const typeIcon: Record<string, string> = { like: "✦", match: "✦", message: "💬", profile_view: "👁", booking: "📅", quest: "⚡", brief: "📋", community: "👥" };
              const icon = typeIcon[a.type] || "•";
              return (
                <div key={a.id} style={{ display: "flex", gap: 10, padding: "10px", background: "rgba(255,255,255,0.02)", borderRadius: 12, border: "1px solid rgba(255,255,255,0.04)", alignItems: "center" }}>
                  <div style={{ position: "relative", flexShrink: 0 }}>
                    {avatar ? (
                      <Image loading="lazy" src={avatar} alt={from} width={36} height={36} style={{ borderRadius: "50%", objectFit: "cover", background: "linear-gradient(135deg,var(--gold),var(--pink),var(--lavender))", flexShrink: 0, display: "block" }} onError={handleImgError} />
                    ) : (
                      <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg,var(--gold),var(--pink),var(--lavender))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800, color: "#fff", flexShrink: 0 }}>{from.charAt(0).toUpperCase()}</div>
                    )}
                    <span style={{ position: "absolute", bottom: -2, right: -2, width: 16, height: 16, borderRadius: "50%", background: "var(--panel-bg-solid)", border: "1px solid var(--border-med)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, lineHeight: 1 }}><Glyph v={icon} /></span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}><strong>{from}</strong> {text}</div>
                    {time && <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{time}</div>}
                  </div>
                </div>
              );
            }) : (
              <div style={{ padding: "16px", textAlign: "center", color: "var(--muted)", fontSize: 13 }}>No recent activity. Start swiping to see your interactions here!</div>
            )}
          </div>
        </div>
        <div className="profile-btn"><button className="btn btn-outline" onClick={() => setScreen("analytics")}><FiTrendingUp size={16} style={{ marginRight: 6 }} /> Insights</button></div>
        <div className="profile-btn"><button className="btn btn-outline" onClick={() => setScreen("settings")}><FiSettings size={16} style={{ marginRight: 6 }} /> Account Settings</button></div>
        <div className="profile-btn"><button className="btn btn-outline" onClick={() => setShowShareProfile(true)}>Share Profile</button></div>
        {/* Log Out intentionally lives only in Settings now — the full Profile screen
            previously duplicated SettingsScreen's Log Out. doLogout prop kept (optional,
            default no-op) so callers don't need touching. */}
      </div>
      {/* Portfolio photo lightbox */}
      {lightboxPhotos.length > 0 && (
        <Lightbox
          photos={lightboxPhotos}
          idx={lightboxIdx}
          onClose={() => { setLightboxPhotos([]); setLightboxIdx(0); }}
          onNavigate={(i) => setLightboxIdx(i)}
          onError={handleImgError}
        />
      )}
      <BadgeInfoModal info={badgeInfo} onClose={() => setBadgeInfo(null)} />
      <Nav active="profile" onNavigate={showScreen} onHamburgerToggle={openHamburger} unreadCount={unreadNotificationCount} />
    </div>
  );
});

export default ProfileScreen;
