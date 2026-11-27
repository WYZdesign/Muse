/** Signed-in user read handlers (reports, stats, viewers, notifications, boosts, payouts, refunds) for the GET type dispatcher. */
import { NextResponse } from "next/server";
import { isPaidTier, applyLikeTierGate } from "./shared";
import { getBoostStatus } from "./misc";
import type { GetCtx } from "./get-shared";
import { ProfileRow, IdRow, ActivityActorRow, NotificationRow, AmountRow, NetAmountRow, ConnectRow } from "./get-shared";

export async function handleGetMyReports({ sb, profileId }: GetCtx & { user: { id: string } }): Promise<Response | null> {
  const { data: myReports } = await sb.from("muse_reports")
    .select("id, target_type, reason, status, created_at")
    .eq("reporter_id", profileId)
    .order("created_at", { ascending: false })
    .limit(50);
  return NextResponse.json({ reports: myReports || [] });
}

export async function handleGetMyStats({ sb, profileId }: GetCtx & { user: { id: string } }): Promise<Response | null> {
  const { count: likesReceived } = await sb.from("muse_matches")
    .select("*", { count: "exact", head: true })
    .eq("target_id", profileId);
  const { data: me }: { data: ProfileRow | null } = await sb.from("muse_profiles").select("views_count").eq("id", profileId).maybeSingle();
  return NextResponse.json({ views: me?.views_count || 0, likesReceived: likesReceived || 0 });
}

export async function handleGetProfileViewers({ sb, profileId }: GetCtx & { user: { id: string } }): Promise<Response | null> {
  const { data: viewers }: { data: ActivityActorRow[] | null } = await sb.from("muse_activity_log")
    .select("actor_id, created_at")
    .eq("user_id", profileId)
    .eq("action", "profile_view")
    .order("created_at", { ascending: false })
    .limit(50);
  const viewerIds = [...new Set((viewers || []).map((v) => v.actor_id).filter(Boolean))];
  if (viewerIds.length === 0) return NextResponse.json({ viewers: [] });
  const { data: profiles }: { data: ProfileRow[] | null } = await sb.from("muse_profiles")
    .select("id, name, avatar, verified, type")
    .in("id", viewerIds);
  const profileMap = new Map((profiles || []).map((p) => [p.id, p]));
  const result = (viewers || [])
    .filter((v) => profileMap.has(v.actor_id))
    .reduce<Array<ProfileRow & { viewedAt?: string | null }>>((acc, v) => {
      if (!acc.find((x) => x.id === v.actor_id)) {
        acc.push({ ...profileMap.get(v.actor_id), viewedAt: v.created_at });
      }
      return acc;
    }, []);
  return NextResponse.json({ viewers: result });
}

export async function handleGetProfileCompletion({ sb, profileId }: GetCtx & { user: { id: string } }): Promise<Response | null> {
  // Audit fix: this select included media_kit_url + photos, both
  // nonexistent on muse_profiles in production — selecting either fails
  // the whole query, `p` comes back null, and every user shows "0%".
  // Dropped both. Real per-user photos live in the albums system.
  const { data: p, error: pErr }: { data: ProfileRow | null; error: { message?: string } | null } = await sb.from("muse_profiles")
    .select("id, name, bio, styles, looking, avatar, type, age_verified, zodiac, chinese, mbti, life_path")
    .eq("id", profileId).maybeSingle();
  if (pErr) console.error("[profile-completion] query failed:", pErr.message);
  if (!p) return NextResponse.json({ completion: 0, breakdown: {} });
  const { count: promptCount } = await sb.from("muse_prompt_responses")
    .select("*", { count: "exact", head: true }).eq("user_id", profileId);
  const { count: totalPrompts } = await sb.from("muse_prompt_bank")
    .select("*", { count: "exact", head: true }).eq("active", true);
  const { data: myAlbums }: { data: IdRow[] | null } = await sb.from("muse_albums").select("id").eq("profile_id", profileId);
  const myAlbumIds = (myAlbums || []).map((a) => a.id);
  let myPhotoCount = 0;
  if (myAlbumIds.length) {
    const { count: pc } = await sb.from("muse_album_photos")
      .select("id", { count: "exact", head: true }).in("album_id", myAlbumIds);
    myPhotoCount = pc || 0;
  }
  const breakdown: Record<string, { done: boolean; weight: number }> = {
    avatar: { done: !!p.avatar, weight: 15 },
    bio: { done: !!(p.bio && p.bio.length >= 20), weight: 15 },
    styles: { done: !!(p.styles && p.styles.length > 0), weight: 10 },
    looking: { done: !!(p.looking && p.looking.length > 0), weight: 10 },
    type: { done: !!p.type, weight: 10 },
    prompts: { done: (promptCount || 0) >= 3, weight: 15 },
    verification: { done: !!p.age_verified, weight: 10 },
    photos: { done: myPhotoCount >= 2, weight: 10 },
    personality: { done: !!(p.zodiac || p.chinese || p.mbti || p.life_path), weight: 5 },
  };
  let totalWeight = 0;
  let doneWeight = 0;
  for (const item of Object.values(breakdown)) {
    totalWeight += item.weight;
    if (item.done) doneWeight += item.weight;
  }
  const completion = totalWeight > 0 ? Math.round((doneWeight / totalWeight) * 100) : 0;
  await sb.from("muse_profiles").update({ profile_completion_pct: completion }).eq("id", profileId);
  return NextResponse.json({ completion, breakdown });
}

export async function handleGetMyAnalytics({ sb, profileId }: GetCtx & { user: { id: string } }): Promise<Response | null> {
  // Profile views over time (last 30 days from activity log)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data: viewsLog } = await sb.from("muse_activity_log")
    .select("created_at")
    .eq("user_id", profileId)
    .eq("type", "profile_view")
    .gte("created_at", thirtyDaysAgo);

  // Matches received
  const { count: matchesReceived } = await sb.from("muse_matches")
    .select("*", { count: "exact", head: true })
    .eq("target_id", profileId);

  // Messages sent
  const { count: messagesSent } = await sb.from("muse_messages")
    .select("*", { count: "exact", head: true })
    .eq("from_id", profileId);

  // Brief applications
  const { count: briefApplications } = await sb.from("muse_brief_applications")
    .select("*", { count: "exact", head: true })
    .eq("applicant_id", profileId);

  // Bookings as host
  const { count: bookingsAsHost } = await sb.from("muse_bookings")
    .select("*", { count: "exact", head: true })
    .eq("host_id", profileId);

  // Bookings as booker
  const { count: bookingsAsBooker } = await sb.from("muse_bookings")
    .select("*", { count: "exact", head: true })
    .eq("user_id", profileId);

  // Earnings (completed bookings as host)
  const { data: completedBookings }: { data: IdRow[] | null } = await sb.from("muse_bookings")
    .select("id")
    .eq("host_id", profileId)
    .eq("status", "completed");
  const bookingIds = (completedBookings || []).map(b => b.id);
  let totalEarnings = 0;
  if (bookingIds.length) {
    const { data: payments }: { data: AmountRow[] | null } = await sb.from("muse_booking_payments")
      .select("amount_cents, status")
      .in("booking_id", bookingIds)
      .eq("status", "succeeded");
    totalEarnings = (payments || []).reduce((sum, p) => sum + (p.amount_cents || 0), 0);
  }

  // Profile views (current total)
  const { data: me }: { data: ProfileRow | null } = await sb.from("muse_profiles").select("views_count").eq("id", profileId).maybeSingle();

  return NextResponse.json({
    views: me?.views_count || 0,
    viewsLast30Days: viewsLog?.length || 0,
    matchesReceived: matchesReceived || 0,
    messagesSent: messagesSent || 0,
    briefApplications: briefApplications || 0,
    bookingsAsHost: bookingsAsHost || 0,
    bookingsAsBooker: bookingsAsBooker || 0,
    totalEarningsCents: totalEarnings,
    totalEarningsUsd: (totalEarnings / 100).toFixed(2),
  });
}

export async function handleGetNotifications({ sb, user }: GetCtx & { user: { id: string } }): Promise<Response | null> {
  const { data: profile } = await sb.from("muse_profiles").select("id, tier").eq("auth_id", user.id).maybeSingle();
  if (!profile) return NextResponse.json({ notifications: [] });
  // Root-cause fix (Torreé batch Part B item 8 — "Activity ghost 'S'
  // avatars"): this used to `select("*")` on the raw table, which
  // returns only from_id (a UUID FK, see muse_notifications' schema in
  // muse_fix_chat.sql) — no sender name or avatar. The client then had
  // nothing real to show, so ProfileScreen's Activity tab and
  // MenuModal's side-panel Notification sub-tab both fell back to
  // "Someone" -> its first-letter avatar "S" for every single
  // server-sourced notification, regardless of who actually triggered
  // it. This mirrors the same from_id -> muse_profiles(name, avatar)
  // embed feedbackGetNotifications (misc.ts's "get-notifications"
  // action, used by MenuModal's own panel) already does — that fix
  // just never made it to this GET endpoint, which is what
  // ProfileScreen's Activity tab / page.tsx's activityFeed merge
  // actually calls.
  const { data }: { data: NotificationRow[] | null } = await sb.from("muse_notifications").select("*, from_id(name, avatar)").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(30);
  // "See who likes you" gate: a Free recipient must not receive the liker's
  // name/avatar in the join or in the stored body. The normal from/avatar
  // mapping runs first so non-like notifications keep their sender.
  const recipientPaid = isPaidTier(String(profile.tier ?? ""));
  const notifications = (data || []).map((n) =>
    applyLikeTierGate({ ...n, from: n.from_id?.name || "", avatar: n.from_id?.avatar || "" }, n.from_id?.name, n.from_id?.avatar, recipientPaid));
  return NextResponse.json({ notifications });
}

export async function handleGetNotificationCount({ sb, user }: GetCtx & { user: { id: string } }): Promise<Response | null> {
  const { data: profile } = await sb.from("muse_profiles").select("id").eq("auth_id", user.id).maybeSingle();
  if (!profile) return NextResponse.json({ count: 0 });
  const { count } = await sb.from("muse_notifications").select("*", { count: "exact", head: true }).eq("user_id", profile.id).eq("read", false);
  const { count: requestCount } = await sb.from("muse_message_requests").select("*", { count: "exact", head: true }).eq("request_to", profile.id).eq("status", "pending");
  return NextResponse.json({ count: (count || 0) + (requestCount || 0) });
}

export async function handleGetNotificationsGrouped({ sb, user }: GetCtx & { user: { id: string } }): Promise<Response | null> {
  const { data: profile } = await sb.from("muse_profiles").select("id, tier").eq("auth_id", user.id).maybeSingle();
  if (!profile) return NextResponse.json({ groups: {} });
  // Same sender join as GET ?type=notifications — without it the stored
  // body (which leads with the liker's name) can't be redacted for Free.
  const { data }: { data: NotificationRow[] | null } = await sb.from("muse_notifications").select("*, from_id(name, avatar)").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(100);
  const recipientPaid = isPaidTier(String(profile.tier ?? ""));
  const groups: Record<string, { items: NotificationRow[]; unread: number }> = {};
  const categorize = (t: string) => {
    if (t === "match" || t === "like") return "matches";
    if (t === "message" || t === "message_request" || t === "message_request_accepted") return "messages";
    if (t === "booking" || t === "booking_update") return "bookings";
    if (t === "suspension" || t === "strike") return "safety";
    return "other";
  };
  for (const raw of (data || [])) {
    const n = applyLikeTierGate(raw, raw.from_id?.name, raw.from_id?.avatar, recipientPaid);
    const cat = categorize(String(n.type ?? ""));
    if (!groups[cat]) groups[cat] = { items: [], unread: 0 };
    groups[cat].items.push(n);
    if (!n.read) groups[cat].unread++;
  }
  const { count: pendingRequests } = await sb.from("muse_message_requests").select("*", { count: "exact", head: true }).eq("request_to", profile.id).eq("status", "pending");
  if (pendingRequests && pendingRequests > 0) {
    if (!groups.messages) groups.messages = { items: [], unread: 0 };
    groups.messages.unread += pendingRequests;
  }
  return NextResponse.json({ groups });
}

export async function handleGetNotificationPrefs({ sb, user }: GetCtx & { user: { id: string } }): Promise<Response | null> {
  const { data: profile }: { data: ProfileRow | null } = await sb.from("muse_profiles").select("id, preferences").eq("auth_id", user.id).maybeSingle();
  if (!profile) return NextResponse.json({ prefs: {} });
  const prefs = profile.preferences?.notifications || {};
  return NextResponse.json({ prefs });
}

export async function handleGetSavedSearchList({ sb, profileId }: GetCtx & { profileId: string }): Promise<Response | null> {
  const { data } = await sb.from("muse_saved_searches")
    .select("id, name, query, filters, created_at")
    .eq("user_id", profileId)
    .order("created_at", { ascending: false })
    .limit(20);
  return NextResponse.json({ searches: data || [] });
}

export async function handleGetBoostStatus({ sb, profileId }: GetCtx & { user: { id: string } }): Promise<Response | null> {
  const status = await getBoostStatus(sb, profileId || "");
  return NextResponse.json(status);
}

export async function handleGetPayoutReadiness({ sb, profileId }: GetCtx & { user: { id: string }; profileId: string }): Promise<Response | null> {
  // Host onboarding nudge: is the host Connected to Stripe, and do they
  // have earnings sitting unpaid? If a host has completed bookings but is
  // not Connected, that's the exact friction the UI should nudge on
  // ("connect Stripe to get paid"). Stripe Connect account state lives in
  // muse_stripe_connect; earnings aggregate from completed-as-host
  // succeeded payments.
  const { data: connectRow }: { data: ConnectRow | null } = await sb.from("muse_stripe_connect")
    .select("stripe_account_id, charges_enabled, payouts_enabled, details_submitted")
    .eq("user_id", profileId)
    .maybeSingle();
  const connected = !!connectRow?.stripe_account_id;
  const chargesEnabled = !!connectRow?.charges_enabled;
  const { data: completedAsHost }: { data: IdRow[] | null } = await sb.from("muse_bookings")
    .select("id").eq("host_id", profileId).eq("status", "completed");
  const ids = (completedAsHost || []).map((b) => b.id);
  let unpaidEarningsCents = 0;
  if (ids.length) {
    const { data: pays }: { data: NetAmountRow[] | null } = await sb.from("muse_booking_payments")
      .select("net_amount_cents, status").in("booking_id", ids)
      .in("status", ["succeeded", "held"]);
    unpaidEarningsCents = (pays || []).reduce((s, p) => s + Number(p.net_amount_cents || 0), 0);
  }
  return NextResponse.json({
    connected,
    chargesEnabled,
    payoutsEnabled: !!connectRow?.payouts_enabled,
    detailsSubmitted: !!connectRow?.details_submitted,
    completedBookingsCount: ids.length,
    unpaidEarningsCents,
    needsConnect: ids.length > 0 && !connected,
  });
}

export async function handleGetMyRefunds({ sb, profileId }: GetCtx & { user: { id: string }; profileId: string }): Promise<Response | null> {
  const { data: requests } = await sb.from("muse_refund_requests")
    .select("id, booking_id, reason, amount_cents, status, resolution_note, created_at, resolved_at")
    .eq("user_id", profileId)
    .order("created_at", { ascending: false })
    .limit(20);
  return NextResponse.json({ requests: requests || [] });
}
