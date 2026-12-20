/** Public profile screen: viewer-facing profile with photo gallery, badges, social links, and a role-aware call to action. */
"use client";
// Public viewer-facing profile screen.


import React, { memo, useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { FiChevronLeft, FiMoreVertical, FiMapPin, FiMessageCircle, FiExternalLink, FiInstagram, FiTwitter, FiYoutube, FiGlobe, FiStar, FiClock, FiShield, FiCheck, FiFlag, FiSlash, FiVolumeX, FiBriefcase, FiZap } from "@/components/icons/muse-icons";
import { ZODIAC_GLYPH, MbtiIcon, LifePathIcon, ChineseZodiacIcon } from "../components/traitIcons";
import { ZODIAC_FULL, MBTI_FULL, CHINESE_FULL, LIFE_PATH_FULL, STYLE_FULL, BadgeInfoModal, type BadgeInfo } from "../components/badgeInfo";
import Lightbox from "../components/Lightbox";
import { getMuseRole, roleBadgeText, ctaText, type MuseRole } from "@/lib/role";
import { EmojiIcon } from "@/app/(muse)/muse/components/EmojiIcon";

export interface PublicProfileUser {
  id: string;
  name?: string;
  age?: number;
  photo?: string;
  img?: string;
  photos?: string[];
  location?: string;
  distanceMi?: number;
  styles?: string[];
  bio?: string;
  zodiac?: string;
  mbti?: string;
  lifePath?: string;
  chineseZodiac?: string;
  chinese?: string;
  type?: string;
  lookingFor?: string[];
  collabs?: number;
  likes?: number;
  responseRate?: number;
  lastSeen?: string;
  isVerified?: boolean;
  verified?: boolean;
  isAgeVerified?: boolean;
  badges?: string[];
  socialLinks?: {
    instagram?: string;
    twitter?: string;
    tiktok?: string;
    youtube?: string;
    website?: string;
  };
  btsPhotos?: string[];
  videos?: string[];
  reviews?: PublicProfileReview[];
  feedPosts?: PublicProfileFeedPost[];
  online?: boolean;
  nsfw?: boolean;
  // Role/match/visibility fields read via the live API or the demo deck —
  // optional because a bare profile record (e.g. from a listing card) may
  // not carry them, but real ones do once fetched/joined server-side.
  audience?: string | null;
  matchScore?: number;
  score?: number;
  showMatchPercent?: boolean;
  showAge?: boolean;
  showOnline?: boolean;
  showZodiac?: boolean;
  showChinese?: boolean;
  showMbti?: boolean;
  showLifePath?: boolean;
  teamSize?: number | string;
  hiredCount?: number;
}

export interface PublicProfileReview {
  id: string;
  rating: number;
  body?: string;
  reviewer_id?: { name: string };
}

export interface PublicProfileFeedPost {
  id: string;
  text?: string;
  image?: string;
  likes?: number;
  comments?: number;
}

/** Shape of the `trust` object returned by `GET /api/muse?type=creative-trust`
 * (see `get.ts`) — the buyer-side "can I trust this person" card. */
export interface PublicProfileTrust {
  verified?: boolean;
  ageVerified?: boolean;
  rating?: number | null;
  reviewCount?: number;
  criteria?: Record<string, number | null>;
  completedAsHost?: number;
  profileCompletionPct?: number;
  isBoosted?: boolean;
  responseRate?: number | null;
  lastSeen?: string | null;
  lastSeenDaysAgo?: number | null;
}

export interface PublicProfileScreenProps {
  user: PublicProfileUser;
  onBack: () => void;
  onMessage?: (user: PublicProfileUser) => void;
  onReport?: (user: PublicProfileUser) => void;
  onBlock?: (user: PublicProfileUser) => void;
  onMute?: (user: PublicProfileUser) => void;
  handleImgError?: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  currentUser?: { audience?: string | null; type?: string | null } | null;
  apiFetch?: (url: string, opts?: RequestInit) => Promise<Response>;
  showToast?: (msg: string) => void;
  lightboxPhotos?: string[];
  lightboxIdx?: number;
  setLightboxPhotos?: (p: string[]) => void;
  setLightboxIdx?: (i: number | ((p: number) => number)) => void;
}

export const PublicProfileScreen = memo(function PublicProfileScreen({
  user,
  onBack,
  onMessage,
  onReport,
  onBlock,
  onMute,
  handleImgError,
  currentUser,
  apiFetch,
  showToast,
  lightboxPhotos = [],
  lightboxIdx = 0,
  setLightboxPhotos = () => {},
  setLightboxIdx = () => {},
}: PublicProfileScreenProps) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [showMenu, setShowMenu] = useState(false);
  const [badgeInfo, setBadgeInfo] = useState<BadgeInfo | null>(null);
  const [reviews, setReviews] = useState<PublicProfileReview[]>(user.reviews || []);
  const [feedPosts, setFeedPosts] = useState<PublicProfileFeedPost[]>(user.feedPosts || []);
  const [trust, setTrust] = useState<PublicProfileTrust | null>(null);

  // Role detection — determines which profile variant to render
  const viewedRole: MuseRole = getMuseRole({ audience: user.audience, type: user.type });
  const viewerRole: MuseRole = currentUser ? getMuseRole({ audience: currentUser.audience, type: currentUser.type }) : "creative";
  const isMuseProfile = viewedRole === "muse";
  const isCreativeProfile = viewedRole === "creative";

  const photos: string[] = (user.photos?.length ? user.photos : [user.photo, user.img].filter(Boolean) as string[]);
  const displayName = user.name || "Unknown";
  const allPhotos: string[] = [
    ...photos,
    ...(user.btsPhotos || []),
  ].filter(Boolean);

  useEffect(() => {
    if (!user.id || !apiFetch) return;
    // Populated demo reviews (owner: demo must look published) so the Reviews
    // section isn't silently hidden behind an empty live fetch.
    if (process.env.NEXT_PUBLIC_DEMO_MODE !== "false") {
      // Bug fix (2026-10-08, found via the XL-1 any-purge): these demo rows
      // used to carry `text`/`author` fields, but the render below (and the
      // real `reviews` type) reads `body`/`reviewer_id.name` — so every demo
      // review silently rendered as "Anonymous" with no body text. Typing
      // `reviews` properly (instead of `any[]`) surfaced the mismatch.
      setReviews([
        { id: "dr1", rating: 5, body: "Absolutely nailed the brief and delivered ahead of schedule. Would book again any time.", reviewer_id: { name: "Jordan Blake" } },
        { id: "dr2", rating: 5, body: "Professional, calm on set and great with direction. The final edits were gorgeous.", reviewer_id: { name: "Priya Nair" } },
        { id: "dr3", rating: 4, body: "Great communication and a really collaborative shoot. Highly recommend.", reviewer_id: { name: "Lena Ortiz" } },
      ]);
      return;
    }
    let cancelled = false;
    apiFetch(`/api/muse?type=reviews&profile_id=${encodeURIComponent(user.id)}`)
      .then((r) => r.json() as Promise<{ reviews?: PublicProfileReview[] }>)
      .then((d) => { if (!cancelled) setReviews(d.reviews || []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user.id, apiFetch]);

  useEffect(() => {
    if (!user.id || !apiFetch) return;
    if (process.env.NEXT_PUBLIC_DEMO_MODE !== "false") {
      // Populated demo posts for the profile's Feed section.
      setFeedPosts([
        { id: "dp1", text: "Behind the scenes from yesterday's editorial shoot — one light, one reflector, a lot of patience.", likes: 128, comments: 14 },
        { id: "dp2", text: "New portrait series is up in my portfolio. Shot entirely on golden hour light.", likes: 96, comments: 9 },
        { id: "dp3", text: "Looking for a stylist for a neon-noir concept next month. Brief is in Collab.", likes: 64, comments: 21 },
      ]);
      return;
    }
    let cancelled = false;
    apiFetch(`/api/muse?type=feed&profile_id=${encodeURIComponent(user.id)}`)
      .then((r) => r.json() as Promise<{ posts?: PublicProfileFeedPost[] }>)
      .then((d) => { if (!cancelled) setFeedPosts(d.posts || []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user.id, apiFetch]);

  // Buyer-side trust card (creative-trust): verification, review aggregate +
  // structured criteria, completed-as-host count, quick-response rate, boost +
  // last-seen. This is the "can I trust this person to show up and deliver"
  // surface — real data from the backend, shown to anyone viewing the profile.
  useEffect(() => {
    if (!user.id || !apiFetch) return;
    if (process.env.NEXT_PUBLIC_DEMO_MODE !== "false") {
      // Populated demo trust card (verification, review aggregate, completed
      // bookings, response rate) so the buyer-side trust surface renders.
      //
      // Bug fix (2026-10-08, found via the XL-1 any-purge): this literal used
      // to use `avgRating`/`responseRatePct`/`boosted` and omitted
      // `lastSeenDaysAgo`, but the render below reads `rating`/`responseRate`/
      // `isBoosted`/`lastSeenDaysAgo` (the real field names `get.ts`'s
      // creative-trust handler returns) — so in demo mode the rating tile,
      // response-rate tile, last-active tile, and "Boosted" badge all
      // silently never rendered (only the `completedAsHost` tile happened to
      // match). Typing `trust` as `any` is what let the names drift apart
      // undetected; `PublicProfileTrust` now mirrors the real API shape.
      setTrust({ verified: true, ageVerified: true, rating: 4.7, reviewCount: 3, criteria: { communication: 4.8, reliability: 4.9, creative_quality: 4.7, professionalism: 4.8, safety: 5 }, completedAsHost: 17, profileCompletionPct: 96, isBoosted: true, responseRate: 98, lastSeen: new Date(Date.now() - 8 * 60000).toISOString(), lastSeenDaysAgo: 0 });
      return;
    }
    let cancelled = false;
    apiFetch(`/api/muse?type=creative-trust&profile_id=${encodeURIComponent(user.id)}`)
      .then((r) => r.json() as Promise<{ trust?: PublicProfileTrust | null }>)
      .then((d) => { if (!cancelled) setTrust(d.trust || null); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user.id, apiFetch]);

  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length).toFixed(1)
    : null;

  const openLightbox = useCallback((idx: number) => {
    setLightboxPhotos(allPhotos);
    setLightboxIdx(idx);
  }, [allPhotos, setLightboxPhotos, setLightboxIdx]);

  const socialLinks = user.socialLinks || {};
  const hasSocialLinks = socialLinks.instagram || socialLinks.twitter || socialLinks.tiktok || socialLinks.youtube || socialLinks.website;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 10000, background: "linear-gradient(180deg,#0f081e 0%,#0a0612 100%)", overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
      <h1 className="sr-only">Profile</h1>
      {/* Header */}
      <div style={{ position: "sticky", top: 0, zIndex: 100, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "linear-gradient(180deg,rgba(15,8,30,0.98),rgba(15,8,30,0.85))", backdropFilter: "blur(16px)", borderBottom: "1px solid rgba(255,215,0,0.1)" }}>
        <button onClick={onBack} aria-label="Go back" style={{ width: 44, height: 44, borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text)", cursor: "pointer" }}>
          <FiChevronLeft size={20} />
        </button>
        <div style={{ fontFamily: "'Playfair Display',serif", fontStyle: "italic", fontSize: 20, fontWeight: 800, backgroundImage: "linear-gradient(135deg,var(--gold),var(--lavender),var(--pink),var(--gold))", backgroundSize: "400% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", color: "transparent", animation: "gradientShift 6s ease-in-out infinite", lineHeight: "28px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "60%" }}>
          {displayName}
        </div>
        <div style={{ position: "relative" }}>
          <button onClick={() => setShowMenu(!showMenu)} aria-label="More options" style={{ width: 34, height: 34, borderRadius: 10, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text)", cursor: "pointer" }}>
            <FiMoreVertical size={18} />
          </button>
          {showMenu && (
            <div style={{ position: "absolute", top: 48, right: 0, width: 200, background: "rgba(20,12,35,0.98)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16, padding: 8, boxShadow: "0 8px 32px rgba(0,0,0,0.6)", zIndex: 10 }}>
              {onReport && (
                <button onClick={() => { setShowMenu(false); onReport(user); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "12px 14px", background: "none", border: "none", color: "var(--text)", fontSize: 14, cursor: "pointer", borderRadius: 10, transition: "background .15s" }} onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")} onMouseLeave={e => (e.currentTarget.style.background = "none")}>
                  <FiFlag size={16} style={{ color: "#FF6B6B" }} /> Report
                </button>
              )}
              {onBlock && (
                <button onClick={() => { setShowMenu(false); onBlock(user); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "12px 14px", background: "none", border: "none", color: "var(--text)", fontSize: 14, cursor: "pointer", borderRadius: 10, transition: "background .15s" }} onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")} onMouseLeave={e => (e.currentTarget.style.background = "none")}>
                  <FiSlash size={16} style={{ color: "#FF6B6B" }} /> Block
                </button>
              )}
              {onMute && (
                <button onClick={() => { setShowMenu(false); onMute(user); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "12px 14px", background: "none", border: "none", color: "var(--text)", fontSize: 14, cursor: "pointer", borderRadius: 10, transition: "background .15s" }} onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")} onMouseLeave={e => (e.currentTarget.style.background = "none")}>
                  <FiVolumeX size={16} style={{ color: "var(--text2)" }} /> Mute
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Profile Hero */}
      <div style={{ position: "relative", width: "100%", aspectRatio: "3/4", overflow: "hidden" }}>
        {(() => {
          const curPhoto = photos[photoIdx] || photos[0] || user.photo || user.img;
          return (
            <>
              <Image loading="lazy" src={curPhoto || ""} alt={displayName} fill sizes="(max-width: 600px) 100vw, 400px" style={{ objectFit: "cover" }} onError={handleImgError} />
              {/* Match-percentage pill — same visual language and data fallback as
                  DiscoverScreen's card pill (.card-match-topleft): live-scored
                  candidates carry .matchScore, the static demo deck only has
                  .score, so fall back to whichever is present. Hidden below the
                  same 15% threshold and gated by the profile owner's
                  showMatchPercent visibility toggle (round-34 settings). */}
              {(() => {
                const ms = Number(user.matchScore ?? user.score ?? 0);
                const showMatchPercent = user.showMatchPercent !== false;
                return ms >= 15 && showMatchPercent ? (
                  <div
                    className="card-match-topleft"
                    style={{ background: "rgba(255,215,0,0.16)", border: "1px solid rgba(255,215,0,0.4)", color: "var(--gold)", fontWeight: 800 }}
                    aria-label={`${ms}% match`}
                  >{ms}%</div>
                ) : null;
              })()}
              {/* 2026-09-15: removed the decorative "halo ring" that used to sit here —
                  a slowly-spinning 156px gold circle absolutely centered on the ENTIRE
                  hero photo (not on an avatar or any specific element), so on a normal
                  portrait photo it landed squarely over the subject's face on every
                  single profile, unconditionally. Torreé flagged this as "the weird
                  circle that appears whenever you view a full profile" — it wasn't
                  gated behind verified/premium/boosted or anything else, so there was
                  no reading of it as an intentional badge; it just looked like a
                  rendering artifact. */}
              {/* Gradient overlay */}
              <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "60px 20px 20px", background: "linear-gradient(to top,rgba(10,6,18,0.97) 0%,rgba(10,6,18,0.7) 50%,transparent 100%)", pointerEvents: "none" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                  <span style={{ fontSize: 26, fontWeight: 800, fontFamily: "'Playfair Display',serif", fontStyle: "italic", color: "#fff" }}>{displayName}</span>
                  {user.age && user.showAge !== false && <span style={{ fontSize: 22, fontWeight: 600, color: "rgba(255,255,255,0.6)" }}>{user.age}</span>}
                  {(user.isVerified || user.verified) && <button type="button" aria-label="About identity verification" title="Identity verified" onClick={(e) => { e.stopPropagation(); setBadgeInfo({ name: "Identity Verified", desc: "Identity verified by Musa by WYZ — we confirmed this member's government ID and professional credentials.", icon: "✓", color: "#22c55e" }); }} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, margin: -11, padding: 0, borderRadius: "50%", background: "rgba(34,197,94,0.2)", border: "1.5px solid rgba(34,197,94,0.5)", fontSize: 12, fontWeight: 800, color: "#22c55e", pointerEvents: "auto", cursor: "pointer" }}>✓</button>}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "var(--gold)", fontWeight: 600, marginBottom: 6 }}>
                  {/* Role badge */}
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 99, background: isMuseProfile ? "rgba(255,215,0,0.15)" : "rgba(138,43,226,0.15)", border: `1px solid ${isMuseProfile ? "rgba(255,215,0,0.3)" : "rgba(138,43,226,0.3)"}`, color: isMuseProfile ? "var(--gold)" : "#b388ff" }}>
                    {isMuseProfile ? <FiBriefcase size={10} /> : <FiZap size={10} />}
                    {roleBadgeText(viewedRole)}
                  </span>
                  {user.type && <span>{user.type}</span>}
                  {user.location && (
                    <span style={{ display: "flex", alignItems: "center", gap: 3, color: "rgba(255,255,255,0.5)", fontWeight: 400, fontSize: 13 }}>
                      <FiMapPin size={13} /> {user.location}
                      {typeof user.distanceMi === "number" && <span> · {user.distanceMi} mi</span>}
                    </span>
                  )}
                </div>
                {user.online && user.showOnline !== false && (
                  <button type="button" aria-label="About online status" onClick={(e) => { e.stopPropagation(); setBadgeInfo({ name: "Online", desc: "This member is online right now — a good time to reach out.", icon: "🟢", color: "#4ade80" }); }} style={{ display: "inline-flex", alignItems: "center", gap: 5, minHeight: 44, fontSize: 12, fontWeight: 600, color: "#4ade80", background: "rgba(74,222,128,0.1)", border: "1px solid rgba(74,222,128,0.25)", borderRadius: 99, padding: "4px 10px", pointerEvents: "auto", cursor: "pointer" }}>
                    <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 6px rgba(74,222,128,0.5)" }} />
                    Online
                  </button>
                )}
              </div>
              {/* Photo carousel dots */}
              {photos.length > 1 && (
                <div style={{ position: "absolute", bottom: 16, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 6, zIndex: 4 }}>
                  {photos.map((_: string, i: number) => (
                    <span key={i} aria-hidden="true" style={{ width: 7, height: 7, borderRadius: "50%", background: i === photoIdx ? "#FFD700" : "rgba(255,255,255,0.4)", transition: "all .2s" }} />
                  ))}
                </div>
              )}
              {/* Left/right tap zones */}
              {photos.length > 1 && (
                <>
                  <button type="button" aria-label="Previous photo" onClick={() => setPhotoIdx(p => p > 0 ? p - 1 : photos.length - 1)} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "35%", zIndex: 3, cursor: "pointer", border: 0, background: "transparent", padding: 0 }} />
                  <button type="button" aria-label="Next photo" onClick={() => setPhotoIdx(p => p < photos.length - 1 ? p + 1 : 0)} style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: "35%", zIndex: 3, cursor: "pointer", border: 0, background: "transparent", padding: 0 }} />
                </>
              )}
            </>
          );
        })()}
      </div>

      <div style={{ padding: "0 16px 120px" }}>
        {/* Bio & Creative Identity */}
        {user.bio && (
          <div style={{ marginTop: 20, marginBottom: 20 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text)", marginBottom: 10, fontFamily: "'Playfair Display',serif" }}>About</div>
            <p style={{ color: "var(--text2)", lineHeight: 1.7, fontSize: 14, margin: 0 }}>{user.bio}</p>
          </div>
        )}

        {/* Creative Types / Styles */}
        {user.styles && user.styles.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.05 }}>Aesthetic</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {user.styles.map((s: string) => (
                <button key={s} className="tag-pill" onClick={() => setBadgeInfo({ name: s, desc: STYLE_FULL[s] || "A creative style this member works in.", icon: "🎨", color: "#FFD700" })} style={{ cursor: "pointer" }}>{s}</button>
              ))}
            </div>
          </div>
        )}

        {/* Personality Badges — each respects the profile owner's own
            Settings > Privacy & Safety visibility toggle for that field
            (free toggles: zodiac, MBTI, life path, Chinese zodiac). */}
        {(() => {
          const showZodiac = user.showZodiac !== false;
          const showChinese = user.showChinese !== false;
          const showMbti = user.showMbti !== false;
          const showLifePath = user.showLifePath !== false;
          const anyVisible = (user.zodiac && showZodiac) || (user.mbti && showMbti) || (user.lifePath && showLifePath) || ((user.chineseZodiac || user.chinese) && showChinese);
          if (!anyVisible) return null;
          return (
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.05 }}>Personality</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {user.zodiac && showZodiac && (
                  <button className="tag-pill" onClick={() => setBadgeInfo({ name: `${user.zodiac} — ${ZODIAC_FULL[user.zodiac!]?.tag || ""}`, desc: ZODIAC_FULL[user.zodiac!]?.desc || "", icon: ZODIAC_GLYPH[user.zodiac!] || "✦", color: "#FF69B4" })} style={{ cursor: "pointer" }}>
                    {ZODIAC_GLYPH[user.zodiac!] || "✦"} {user.zodiac}
                  </button>
                )}
                {(user.chineseZodiac || user.chinese) && showChinese && (
                  <button className="tag-pill" onClick={() => setBadgeInfo({ name: user.chineseZodiac || user.chinese || "", desc: CHINESE_FULL[user.chineseZodiac || user.chinese || ""] || "", icon: <ChineseZodiacIcon animal={user.chineseZodiac || user.chinese || ""} size={20} />, color: "#FFA500" })} style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <ChineseZodiacIcon animal={user.chineseZodiac || user.chinese || ""} size={12} /> {user.chineseZodiac || user.chinese}
                  </button>
                )}
                {user.mbti && showMbti && (
                  <button className="tag-pill" onClick={() => setBadgeInfo({ name: `${user.mbti} — ${MBTI_FULL[user.mbti!]?.tag || ""}`, desc: MBTI_FULL[user.mbti!]?.desc || "", icon: <MbtiIcon code={user.mbti!} size={20} />, color: "#7B68EE" })} style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <MbtiIcon code={user.mbti!} size={12} /> {user.mbti}
                  </button>
                )}
                {user.lifePath && showLifePath && (
                  <button className="tag-pill" onClick={() => setBadgeInfo({ name: `Life Path ${user.lifePath}`, desc: LIFE_PATH_FULL[String(user.lifePath)] || "", icon: <LifePathIcon n={Number(user.lifePath)} size={20} />, color: "#20B2AA" })} style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <LifePathIcon n={Number(user.lifePath)} size={12} /> Path {user.lifePath}
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* Stats Bar — role-aware */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 2, marginBottom: 20, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 16, overflow: "hidden" }}>
          {isMuseProfile ? (
            // Musa stats: briefs, team, hiring rate, response
            [
              { label: "Briefs", value: typeof user.collabs === "number" ? user.collabs : "—" },
              { label: "Team", value: user.teamSize || "—" },
              { label: "Hired", value: user.hiredCount ? `${user.hiredCount}` : "—" },
              { label: "Response", value: typeof user.responseRate === "number" ? `${user.responseRate}%` : "—" },
            ].map((s, i) => (
              <div key={i} style={{ padding: "14px 8px", textAlign: "center", borderRight: i < 3 ? "1px solid rgba(255,255,255,0.04)" : undefined }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: "var(--gold)", fontFamily: "monospace" }}>{s.value}</div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{s.label}</div>
              </div>
            ))
          ) : (
            // Creative stats: collabs, likes, response, last seen
            [
              { label: "Collabs", value: typeof user.collabs === "number" ? user.collabs : "—" },
              { label: "Likes", value: typeof user.likes === "number" ? user.likes : "—" },
              { label: "Response", value: typeof user.responseRate === "number" ? `${user.responseRate}%` : "—" },
              { label: "Last Seen", value: user.lastSeen || "—" },
            ].map((s, i) => (
              <div key={i} style={{ padding: "14px 8px", textAlign: "center", borderRight: i < 3 ? "1px solid rgba(255,255,255,0.04)" : undefined }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: "var(--gold)", fontFamily: "monospace" }}>{s.value}</div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{s.label}</div>
              </div>
            ))
          )}
        </div>

        {/* Badges & Verification */}
        {(user.badges && user.badges.length > 0) || user.isVerified || user.isAgeVerified ? (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.05 }}>Badges</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {user.isVerified && (
                <button type="button" onClick={() => setBadgeInfo({ name: "Identity Verified", desc: "Identity verified by Musa by WYZ — we confirmed this member's government ID and professional credentials.", icon: "🛡", color: "#22c55e" })} style={{ display: "inline-flex", alignItems: "center", gap: 4, minHeight: 44, fontSize: 12, fontWeight: 600, padding: "6px 12px", borderRadius: 99, background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)", color: "#22c55e", cursor: "pointer" }}>
                  <FiShield size={12} /> Identity Verified
                </button>
              )}
              {user.isAgeVerified && (
                <button type="button" onClick={() => setBadgeInfo({ name: "Age Verified", desc: "This member has verified they're a legal adult — required for 18+ work and age-gated content.", icon: "✅", color: "#3b82f6" })} style={{ display: "inline-flex", alignItems: "center", gap: 4, minHeight: 44, fontSize: 12, fontWeight: 600, padding: "6px 12px", borderRadius: 99, background: "rgba(59,130,246,0.12)", border: "1px solid rgba(59,130,246,0.3)", color: "#3b82f6", cursor: "pointer" }}>
                  <FiCheck size={12} /> Age Verified
                </button>
              )}
              {(user.badges || []).map((b: string) => (
                <button type="button" key={b} onClick={() => setBadgeInfo({ name: b, desc: `A recognition badge earned by ${displayName} on Musa.`, icon: "🏅", color: "var(--gold)" })} style={{ display: "inline-flex", alignItems: "center", gap: 4, minHeight: 44, fontSize: 12, fontWeight: 600, padding: "6px 12px", borderRadius: 99, background: "rgba(255,215,0,0.08)", border: "1px solid rgba(255,215,0,0.2)", color: "var(--gold)", cursor: "pointer" }}>
                  {b}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Buyer Trust Card (creative-trust) — real aggregate data */}
        {trust && (
          <div style={{ marginBottom: 20, padding: 16, borderRadius: 18, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,215,0,0.15)" }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 12, textTransform: "uppercase", letterSpacing: 0.05 }}>Trust & Track Record</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: (trust.rating || trust.completedAsHost || trust.responseRate != null || trust.lastSeenDaysAgo != null) ? 14 : 0 }}>
              {trust.verified && <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 600, padding: "5px 10px", borderRadius: 99, background: "rgba(34,197,94,0.12)", color: "#22c55e" }}><FiShield size={11} /> ID Verified</span>}
              {trust.ageVerified && <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 600, padding: "5px 10px", borderRadius: 99, background: "rgba(59,130,246,0.12)", color: "#3b82f6" }}><FiCheck size={11} /> Age Verified</span>}
              {trust.isBoosted && <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 600, padding: "5px 10px", borderRadius: 99, background: "rgba(255,69,0,0.12)", color: "var(--coral)" }}><EmojiIcon e="⚡" /> Boosted</span>}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}>
              {trust.rating != null && (
                <div style={{ padding: "10px 12px", borderRadius: 12, background: "rgba(255,255,255,0.03)" }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "var(--gold)", display: "flex", alignItems: "center", gap: 5 }}><FiStar size={14} /> {trust.rating}</div>
                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{trust.reviewCount} review{trust.reviewCount !== 1 ? "s" : ""}</div>
                </div>
              )}
              {trust.completedAsHost != null && (
                <div style={{ padding: "10px 12px", borderRadius: 12, background: "rgba(255,255,255,0.03)" }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text)" }}>{trust.completedAsHost}</div>
                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>Completed as host</div>
                </div>
              )}
              {trust.responseRate != null && (
                <div style={{ padding: "10px 12px", borderRadius: 12, background: "rgba(255,255,255,0.03)" }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "#4ecdc4" }}>{trust.responseRate}%</div>
                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>Response rate</div>
                </div>
              )}
              {trust.lastSeenDaysAgo != null && (
                <div style={{ padding: "10px 12px", borderRadius: 12, background: "rgba(255,255,255,0.03)" }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text)" }}>{trust.lastSeenDaysAgo === 0 ? "Today" : `${trust.lastSeenDaysAgo}d`}</div>
                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>Last active</div>
                </div>
              )}
            </div>
            {trust.criteria && Object.values(trust.criteria).some((v) => v != null) && (
              <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 6 }}>
                {["communication", "reliability", "creative_quality", "professionalism", "safety"].map((k) => {
                  const v = trust.criteria?.[k];
                  if (v == null) return null;
                  const label = k.replace("_", " ");
                  return (
                    <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11 }}>
                      <span style={{ width: 110, color: "var(--muted)", textTransform: "capitalize" }}>{label}</span>
                      <div style={{ flex: 1, height: 5, borderRadius: 3, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
                        <div style={{ width: `${(v / 5) * 100}%`, height: "100%", background: "linear-gradient(90deg,var(--gold),var(--coral))" }} />
                      </div>
                      <span style={{ color: "var(--text2)", fontWeight: 700 }}>{v}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Portfolio / Gallery */}
        {allPhotos.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.05 }}>Gallery</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4, borderRadius: 12, overflow: "hidden" }}>
              {allPhotos.map((p: string, i: number) => (
                <button key={i} type="button" aria-label={`Open photo ${i + 1}`} onClick={() => openLightbox(i)} style={{ position: "relative", aspectRatio: "1", cursor: "pointer", overflow: "hidden", display: "block", width: "100%", border: 0, padding: 0, background: "transparent" }}>
                  <Image loading="lazy" src={p} alt={`${displayName}'s photo ${i + 1}`} fill sizes="(max-width: 600px) 33vw, 150px" style={{ objectFit: "cover" }} onError={handleImgError} />
                  {i === photos.length && user.btsPhotos && user.btsPhotos.length > 0 && i === photos.length && (
                    <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: "var(--gold)" }}>BTS</div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Videos */}
        {user.videos && user.videos.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.05 }}>Videos</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
              {user.videos.map((v: string, i: number) => (
                <div key={i} style={{ position: "relative", aspectRatio: "9/16", borderRadius: 12, overflow: "hidden", background: "rgba(255,255,255,0.04)" }}>
                  <video src={v} style={{ width: "100%", height: "100%", objectFit: "cover" }} preload="metadata" />
                  <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <div style={{ width: 44, height: 44, borderRadius: "50%", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", border: "2px solid rgba(255,255,255,0.3)" }}>
                      <FiStar size={18} style={{ color: "#fff", marginLeft: 2 }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Feed Posts */}
        {feedPosts.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.05 }}>Recent Posts</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {feedPosts.slice(0, 3).map((post) => (
                <div key={post.id} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 16, overflow: "hidden" }}>
                  {post.image && (
                    <div style={{ position: "relative", aspectRatio: "16/10", overflow: "hidden" }}>
                      <Image loading="lazy" src={post.image} alt="Post" fill sizes="(max-width: 600px) 100vw, 500px" style={{ objectFit: "cover" }} onError={handleImgError} />
                    </div>
                  )}
                  <div style={{ padding: "12px 14px" }}>
                    {post.text && <p style={{ fontSize: 13, color: "var(--text2)", lineHeight: 1.5, margin: "0 0 8px" }}>{post.text}</p>}
                    <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 12, color: "var(--muted)" }}>
                      {typeof post.likes === "number" && <span style={{ display: "flex", alignItems: "center", gap: 4 }}><FiStar size={12} /> {post.likes}</span>}
                      {typeof post.comments === "number" && <span style={{ display: "flex", alignItems: "center", gap: 4 }}><FiMessageCircle size={12} /> {post.comments}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reviews */}
        {reviews.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: 0.05 }}>Reviews</div>
              {avgRating && (
                <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 14, fontWeight: 700, color: "var(--gold)" }}>
                  <FiStar size={14} style={{ fill: "var(--gold)" }} /> {avgRating}
                  <span style={{ fontSize: 12, fontWeight: 400, color: "var(--muted)" }}>({reviews.length})</span>
                </div>
              )}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {reviews.slice(0, 5).map((rv) => (
                <div key={rv.id} style={{ padding: "12px 14px", borderRadius: 14, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.04)" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text)" }}>{rv.reviewer_id?.name || "Anonymous"}</span>
                    <span style={{ fontSize: 13, color: "var(--gold)" }}>{"★".repeat(rv.rating)}{"☆".repeat(5 - rv.rating)}</span>
                  </div>
                  {rv.body && <div style={{ fontSize: 13, color: "var(--text2)", lineHeight: 1.5 }}>{rv.body}</div>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Social Links */}
        {hasSocialLinks && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.05 }}>Connect</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {socialLinks.instagram && (
                <a href={`https://instagram.com/${socialLinks.instagram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", textDecoration: "none", color: "var(--text)", transition: "background .15s" }} onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.07)")} onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}>
                  <FiInstagram size={18} style={{ color: "#E4405F" }} />
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>@{socialLinks.instagram.replace(/^@/, "")}</span>
                  <FiExternalLink size={14} style={{ color: "var(--muted)" }} />
                </a>
              )}
              {socialLinks.twitter && (
                <a href={`https://x.com/${socialLinks.twitter.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", textDecoration: "none", color: "var(--text)", transition: "background .15s" }} onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.07)")} onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}>
                  <FiTwitter size={18} style={{ color: "#1DA1F2" }} />
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>@{socialLinks.twitter.replace(/^@/, "")}</span>
                  <FiExternalLink size={14} style={{ color: "var(--muted)" }} />
                </a>
              )}
              {socialLinks.tiktok && (
                <a href={`https://tiktok.com/@${socialLinks.tiktok.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", textDecoration: "none", color: "var(--text)", transition: "background .15s" }} onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.07)")} onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}>
                  <span style={{ fontSize: 18, fontWeight: 800, color: "#00f2ea" }}>♪</span>
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>@{socialLinks.tiktok.replace(/^@/, "")}</span>
                  <FiExternalLink size={14} style={{ color: "var(--muted)" }} />
                </a>
              )}
              {socialLinks.youtube && (
                <a href={`https://youtube.com/@${socialLinks.youtube.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", textDecoration: "none", color: "var(--text)", transition: "background .15s" }} onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.07)")} onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}>
                  <FiYoutube size={18} style={{ color: "#FF0000" }} />
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>@{socialLinks.youtube.replace(/^@/, "")}</span>
                  <FiExternalLink size={14} style={{ color: "var(--muted)" }} />
                </a>
              )}
              {socialLinks.website && (
                <a href={socialLinks.website.startsWith("http") ? socialLinks.website : `https://${socialLinks.website}`} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", textDecoration: "none", color: "var(--text)", transition: "background .15s" }} onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.07)")} onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}>
                  <FiGlobe size={18} style={{ color: "var(--gold)" }} />
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>{socialLinks.website}</span>
                  <FiExternalLink size={14} style={{ color: "var(--muted)" }} />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Looking For */}
        {user.lookingFor && user.lookingFor.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.05 }}>Looking For</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {user.lookingFor.map((l: string) => (
                <button key={l} className="tag-pill" onClick={() => setBadgeInfo({ name: l, desc: `This member is looking for ${l.toLowerCase()}s to collaborate with.`, icon: "🤝", color: "#FF69B4" })} style={{ background: "rgba(255,105,180,0.08)", borderColor: "rgba(255,105,180,0.25)", color: "#FF69B4", cursor: "pointer" }}>{l}</button>
              ))}
            </div>
          </div>
        )}

        {/* Last Seen */}
        {user.lastSeen && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 20, fontSize: 12, color: "var(--muted)" }}>
            <FiClock size={13} /> Last active {user.lastSeen}
          </div>
        )}
      </div>

      {/* Sticky bottom bar — role-aware CTA */}
      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, padding: "12px 16px calc(12px + env(safe-area-inset-bottom, 0px))", background: "linear-gradient(to top,rgba(10,6,18,0.98) 60%,rgba(10,6,18,0.85) 80%,transparent 100%)", display: "flex", gap: 10, zIndex: 100 }}>
        {onMessage && (
          <button onClick={() => onMessage(user)} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "14px 0", borderRadius: 14, background: isMuseProfile ? "linear-gradient(135deg,#FFD700,#FFA500)" : "linear-gradient(135deg,var(--gold),#FFA07A)", border: "none", color: "#0a0612", fontSize: 15, fontWeight: 700, cursor: "pointer", transition: "opacity .15s" }} onMouseEnter={e => (e.currentTarget.style.opacity = "0.9")} onMouseLeave={e => (e.currentTarget.style.opacity = "1")}>
            {isMuseProfile ? <FiBriefcase size={18} /> : <FiMessageCircle size={18} />}
            {ctaText(viewerRole, "message")}
          </button>
        )}
      </div>

      {/* Lightbox */}
      {lightboxPhotos.length > 0 && (
        <Lightbox photos={lightboxPhotos} idx={lightboxIdx} onClose={() => setLightboxPhotos([])} onNavigate={setLightboxIdx} onError={handleImgError} />
      )}

      <BadgeInfoModal info={badgeInfo} onClose={() => setBadgeInfo(null)} />

      <style>{`
        @keyframes spin { from { transform: translate(-50%,-50%) rotate(0deg); } to { transform: translate(-50%,-50%) rotate(360deg); } }
      `}</style>
    </div>
  );
});

export default PublicProfileScreen;
