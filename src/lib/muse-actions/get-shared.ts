/** Shared types, row shapes and scoring helpers for the read-only GET type dispatcher (extracted from get.ts). */
import { getServiceClient } from "@/lib/supabase";
import { isAgeVerificationCurrent } from "./shared";

import type { NextRequest } from "next/server";
import type { getServiceClient as _gsc } from "@/lib/supabase";

/** Per-request context shared by the extracted GET type handlers. */
export type GetCtx = {
  req: NextRequest;
  sb: ReturnType<typeof _gsc>;
  type: string;
  token: string | null;
  user: { id: string } | null;
  profileId: string | null;
};


export const PRIVATE_ALBUM_PREFIX = "storage://muse-private/";
/** A gallery row as stored; only `img_url` is inspected, the rest pass through. */
export type AlbumPhotoRow = { img_url?: unknown } & Record<string, unknown>;

export async function albumPhotoForViewer(sb: ReturnType<typeof getServiceClient>, photo: AlbumPhotoRow): Promise<AlbumPhotoRow> {
  const value = typeof photo?.img_url === "string" ? photo.img_url : "";
  if (!value.startsWith(PRIVATE_ALBUM_PREFIX)) return photo;
  const path = value.slice(PRIVATE_ALBUM_PREFIX.length);
  if (!path || path.includes("..")) return { ...photo, img_url: "" };
  const { data, error } = await sb.storage.from("muse-private").createSignedUrl(path, 3600);
  return error || !data?.signedUrl ? { ...photo, img_url: "" } : { ...photo, img_url: data.signedUrl };
}

// Server-side mirror of the client's calcMatch (components/types.ts) so
// discovery can rank against live rows. Professional fit + vibe signals.
export const CREATIVE_SIDE: Record<string, "behind" | "front"> = {
  Photographer: "behind", Director: "behind", Videographer: "behind", Editor: "behind", Writer: "behind", Producer: "behind", Designer: "behind", MUA: "behind", Stylist: "behind",
  Model: "front", Actor: "front", "Content Creator": "front", Influencer: "front", Dancer: "front", Musician: "front",
};
export const Z_COMPAT: Record<string, string[]> = { Aries: ["Leo", "Sagittarius", "Gemini", "Aquarius"], Taurus: ["Virgo", "Capricorn", "Cancer", "Pisces"], Gemini: ["Libra", "Aquarius", "Aries", "Leo"], Cancer: ["Scorpio", "Pisces", "Taurus", "Virgo"], Leo: ["Aries", "Sagittarius", "Gemini", "Libra"], Virgo: ["Taurus", "Capricorn", "Cancer", "Scorpio"], Libra: ["Gemini", "Aquarius", "Aries", "Sagittarius"], Scorpio: ["Cancer", "Pisces", "Taurus", "Capricorn"], Sagittarius: ["Aries", "Leo", "Gemini", "Libra"], Capricorn: ["Taurus", "Virgo", "Cancer", "Scorpio"], Aquarius: ["Gemini", "Libra", "Aries", "Sagittarius"], Pisces: ["Cancer", "Scorpio", "Taurus", "Virgo"] };
export const M_COMPAT: Record<string, string[]> = { INTJ: ["ENTP", "ENFP"], INTP: ["ENTJ", "ENFJ"], ENTJ: ["INTP", "INFP"], ENTP: ["INTJ", "INFJ"], INFJ: ["ENFP", "ENTP"], INFP: ["ENFJ", "ENTJ"], ENFJ: ["INFP", "INTP"], ENFP: ["INFJ", "INTJ"], ISTJ: ["ESFP", "ESTP"], ISFJ: ["ESFP", "ESTP"], ESTJ: ["ISFP", "ISTP"], ESFJ: ["ISFP", "ISTP"], ISTP: ["ESFJ", "ESTJ"], ISFP: ["ESFJ", "ESTJ"], ESTP: ["ISTJ", "ISFJ"], ESFP: ["ISTJ", "ISFJ"] };
/** The subset of a profile row calcMatchScore reads. Fields are optional and
 *  loosely typed because the values come straight off Supabase rows. */
export type MatchProfile = {
  styles?: unknown;
  looking?: unknown;
  type?: string | null;
  zodiac?: string | null;
  chinese?: string | null;
  mbti?: string | null;
  life_path?: string | number | null;
  verified?: boolean | null;
};

export function calcMatchScore(a: MatchProfile, b: MatchProfile): number {
  let s = 40;
  const aStyles = Array.isArray(a.styles) ? a.styles : [];
  const bStyles = Array.isArray(b.styles) ? b.styles : [];
  const shared = aStyles.filter((x: string) => bStyles.includes(x));
  s += Math.min(shared.length * 7, 21);
  const aLooking = Array.isArray(a.looking) ? a.looking : [];
  const bLooking = Array.isArray(b.looking) ? b.looking : [];
  if (aLooking.some((l: string) => bLooking.some((bl: string) => bl.toLowerCase().includes(l.toLowerCase()) || l.toLowerCase().includes(bl.toLowerCase())))) s += 15;
  if (aLooking.some((l: string) => (b.type || "").toLowerCase().includes(l.toLowerCase()))) s += 8;
  const aSide = a.type ? CREATIVE_SIDE[a.type] : undefined; const bSide = b.type ? CREATIVE_SIDE[b.type] : undefined;
  if (aSide && bSide && aSide !== bSide) {
    s += 6;
    const aLooks = aLooking.some((l: string) => (b.type || "").toLowerCase().includes(l.toLowerCase()));
    const bLooks = bLooking.some((l: string) => (a.type || "").toLowerCase().includes(l.toLowerCase()));
    if (aLooks && bLooks) s += 4;
  }
  if (a.zodiac && b.zodiac) { if (a.zodiac === b.zodiac) s += 6; else if (Z_COMPAT[a.zodiac]?.includes(b.zodiac)) s += 4; }
  if (a.chinese && b.chinese && a.chinese === b.chinese) s += 6;
  if (a.mbti && b.mbti) { if (a.mbti === b.mbti) s += 5; else if (M_COMPAT[a.mbti]?.includes(b.mbti)) s += 4; }
  if (a.life_path && b.life_path && a.life_path === b.life_path) s += 5;
  if (b.verified) s += 3;
  return Math.min(s, 99);
}

// Row shapes for the Supabase reads below. The clients are created without a
// generated Database type, so every `.data` comes back as `any`; these name
// only the columns the code actually reads and are narrowed at each query.
// Fields are optional so one shape can serve the several selects that hit the
// same table. Genuinely opaque values stay `unknown`.
export type BlockRow = { user_id?: unknown; target_id?: unknown };

/** The single "other party" id per muse_blocks row: if the row's user_id is me,
 *  the other party is target_id, otherwise it is user_id. Every block check in
 *  this file (Discover/feed/briefs/forum/events/sessions/moments) maps rows
 *  through exactly this expression - one helper keeps them in lockstep. */
export function blockedIdSet(
  blocks: BlockRow[] | null | undefined,
  profileId: string | null | undefined,
): Set<string> {
  return new Set((blocks || []).map((b) => (String(b.user_id) === String(profileId) ? String(b.target_id) : String(b.user_id))));
}

/** The age-verification columns read by isAgeVerificationCurrent(). */
export type ViewerVerifiedRow = { age_verified?: boolean | null; age_verified_at?: string | null };

/** A muse_profiles row, narrowed to the columns this dispatcher reads. */
export type ProfileRow = {
  id?: unknown;
  auth_id?: string | null;
  name?: string | null;
  type?: string | null;
  avatar?: string | null;
  bio?: string | null;
  loc?: string | null;
  email?: string | null;
  styles?: string[] | null;
  looking?: string[] | null;
  nsfw?: boolean | null;
  suspended?: boolean | null;
  photos?: unknown;
  preferences?: {
    showAge?: boolean;
    showOnline?: boolean;
    notifications?: Record<string, unknown>;
    [key: string]: unknown;
  } | null;
  birthdate?: string | null;
  zodiac?: string | null;
  chinese?: string | null;
  mbti?: string | null;
  life_path?: string | number | null;
  age_verified?: boolean | null;
  age_verified_at?: string | null;
  verified?: boolean | null;
  tier?: string | null;
  boost_inventory?: string | number | null;
  boost_expires_at?: string | null;
  last_seen_at?: string | null;
  views_count?: number | null;
  profile_completion_pct?: number | null;
  created_at?: string | null;
};

/** Just the id of a row (album ids, completed-booking ids, etc.). */
export type IdRow = { id?: unknown };

/** A nested reviewer reference (muse_reviews.reviewer_id). */
export type ReviewerRef = { name?: string | null; avatar?: string | null; type?: string | null };

/** A muse_reviews row, including the five structured criteria columns. */
export type ReviewRow = {
  id?: unknown;
  rating?: number | null;
  body?: string | null;
  created_at?: string | null;
  reviewee_id?: unknown;
  reviewer_id?: ReviewerRef | null;
  criteria_communication?: number | null;
  criteria_reliability?: number | null;
  criteria_creative_quality?: number | null;
  criteria_professionalism?: number | null;
  criteria_safety?: number | null;
};

/** Criteria columns keyed dynamically by the short name in the review loops. */
export type ReviewCriteriaAccess = Record<string, number | null | undefined>;

/** A muse_matches row that only carries an outgoing target id. */
export type MatchTargetRow = { target_id?: unknown };

/** A muse_matches row with its embedded target profile. */
export type MatchRow = { id?: unknown; user_id?: unknown; target_id?: ProfileRow | null };

/** A feed or forum post with its embedded author profile. */
export type PostRow = { author_id?: ProfileRow | null };

/** A muse_briefs row with its embedded author profile. */
export type BriefRow = { id?: string; author_id?: ProfileRow | null; boost_expires_at?: string | null };

/** A muse_events row (the organizer lives in created_by). */
export type EventRow = { created_by?: unknown };

/** A muse_rsvps row. */
export type RsvpRow = { event_id?: unknown };

/** A muse_community_members row for the roster view. */
export type MemberRow = {
  user_id?: unknown;
  user_name?: string | null;
  user_avatar?: string | null;
  role?: string | null;
  joined_at?: string | null;
};

/** A muse_sessions row. host_id is a required FK; name is the session title. */
export type SessionRow = { host_id: string; name?: string | null; title?: string | null };

/** The profile columns used to resolve a session host's trust signals. */
export type HostRefRow = { id: string; name?: string | null; verified?: boolean | null };

/** A muse_professionals row (user_id references auth.users). */
export type ProfessionalRow = { user_id?: string | null };

/** The muse_profiles columns used to resolve a professional's profile id. */
export type ProfileAuthRow = { id: string; auth_id: string; verified?: boolean | null };

/** A muse_activity_log row with just its actor. */
export type ActivityActorRow = { actor_id?: unknown; created_at?: string | null };

/** A muse_activity_log row with just its user. */
export type ActivityUserRow = { user_id?: unknown };

/** A muse_notifications row with its embedded sender profile. */
export type NotificationRow = {
  id?: unknown;
  user_id?: unknown;
  type?: string | null;
  read?: boolean | null;
  body?: string | null;
  created_at?: string | null;
  from_id?: { name?: string | null; avatar?: string | null } | null;
};

/** A muse_photo_likes row. */
export type PhotoLikeRow = { photo_url: string };

/** A muse_moments row with its embedded author profile. */
export type MomentRow = { author_id?: ProfileRow | null };

/** A muse_bookings row (embedded session/host/user rows pass through). */
export type BookingRow = {
  id: string;
  status?: string | null;
  created_at?: string | null;
  completed_at?: string | null;
  session_id?: unknown;
  host_id?: unknown;
  user_id?: unknown;
};

/** A muse_booking_payments row joined to a booking. */
export type BookingPaymentRow = { booking_id?: unknown; status?: string | null };

/** A muse_booking_payments row carrying an amount (my-analytics). */
export type AmountRow = { amount_cents?: number | null; status?: string | null };

/** A muse_booking_payments row carrying a net amount (payout readiness). */
export type NetAmountRow = { net_amount_cents?: number | null; status?: string | null };

/** A muse_stripe_connect row. */
export type ConnectRow = {
  stripe_account_id?: unknown;
  charges_enabled?: boolean | null;
  payouts_enabled?: boolean | null;
  details_submitted?: boolean | null;
};

/** A muse_albums row. */
export type AlbumRow = {
  id: string;
  profile_id?: string | null;
  title?: string | null;
  description?: string | null;
  cover_url?: string | null;
  access_level?: string | null;
  tags?: unknown;
  position?: number | null;
  view_count?: number | null;
  like_count?: number | null;
  created_at?: string | null;
};

/** A muse_album_access grant row. */
export type AlbumGrantRow = { album_id: string };

/** A muse_album_photos row counted per album. */
export type AlbumPhotoCountRow = { album_id: string };

/** A muse_admin_audit_log row (shape varies, only passed through to JSON). */
export type AuditRow = Record<string, unknown>;

/** A muse_safety_incidents row for the moderation SLA tile. */
export type IncidentRow = { status?: string | null; created_at: string; reviewed_at?: string | null };

/** A status-only row (refund requests). */
export type StatusRow = { status?: string | null };

/** A muse_calls row for the call stats tile. */
export type CallRow = { status?: string | null; kind?: string | null };

/** A profile row plus a recorded activity count (top creators). */
export type TopCreatorRow = ProfileRow & { activity: number };

