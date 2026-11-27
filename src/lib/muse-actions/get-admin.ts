/** Admin analytics and audit-log read handlers for the GET type dispatcher. */
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { bearerTokenFromReq, isAdminEmail } from "./shared";
import type { GetCtx } from "./get-shared";
import { ProfileRow, ActivityUserRow, AmountRow, AuditRow, IncidentRow, StatusRow, CallRow, TopCreatorRow } from "./get-shared";

export async function handleGetAdminAnalytics({ req, sb }: GetCtx): Promise<Response | null> {
  const token = bearerTokenFromReq(req);
  if (!token) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { data: authData, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !authData.user) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { data: adminProfile } = await sb.from("muse_profiles").select("email").eq("auth_id", authData.user.id).maybeSingle();
  if (!isAdminEmail(adminProfile?.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const since30d = new Date(Date.now() - 30 * 86400000).toISOString();
  const since7d = new Date(Date.now() - 7 * 86400000).toISOString();
  const since14d = new Date(Date.now() - 14 * 86400000).toISOString();

  const [signups30d, activity7d, activity14dPrior, eventCounts, recentEvents] = await Promise.all([
    sb.from("muse_profiles").select("created_at").gte("created_at", since30d),
    sb.from("muse_activity_log").select("user_id").gte("created_at", since7d),
    sb.from("muse_activity_log").select("user_id").gte("created_at", since14d).lt("created_at", since7d),
    sb.from("muse_events_log").select("name").gte("created_at", since30d).limit(5000),
    sb.from("muse_events_log").select("name, props, created_at").order("created_at", { ascending: false }).limit(50),
  ]);

  // Daily signup buckets for the last 30 days
  const signupsByDay: Record<string, number> = {};
  for (const row of signups30d.data || []) {
    const day = String(row.created_at).slice(0, 10);
    signupsByDay[day] = (signupsByDay[day] || 0) + 1;
  }

  // Simple week-over-week retention: users active in the prior 7-14 day
  // window who were also active in the most recent 7 days.
  const activeLastWeek = new Set(((activity7d.data || []) as ActivityUserRow[]).map((r) => r.user_id).filter(Boolean));
  const activePriorWeek = new Set(((activity14dPrior.data || []) as ActivityUserRow[]).map((r) => r.user_id).filter(Boolean));
  let retained = 0;
  activePriorWeek.forEach((id) => { if (activeLastWeek.has(id)) retained++; });
  const retentionRate = activePriorWeek.size > 0 ? Math.round((retained / activePriorWeek.size) * 100) : null;

  // Feature usage breakdown by event name
  const featureUsage: Record<string, number> = {};
  for (const row of eventCounts.data || []) {
    featureUsage[row.name] = (featureUsage[row.name] || 0) + 1;
  }

  const { count: totalUsers } = await sb.from("muse_profiles").select("*", { count: "exact", head: true });
  const { count: totalMatches } = await sb.from("muse_matches").select("*", { count: "exact", head: true });
  const { count: totalAlbums } = await sb.from("muse_albums").select("*", { count: "exact", head: true });

  // Referral stats (safe to query even if tables don't exist yet)
  let referrals = undefined;
  try {
    const { count: refTotal } = await sb.from("muse_referrals").select("*", { count: "exact", head: true });
    const { count: refSignedUp } = await sb.from("muse_referrals").select("*", { count: "exact", head: true }).neq("status", "pending");
    const { count: refRewarded } = await sb.from("muse_referrals").select("*", { count: "exact", head: true }).eq("status", "reward_issued");
    referrals = { total: refTotal || 0, signedUp: refSignedUp || 0, rewarded: refRewarded || 0 };
  } catch { /* table may not exist yet */ }

  // Payment stats
  let payments = undefined;
  let connectedAccounts = 0;
  try {
    const { data: payData }: { data: Array<AmountRow & { commission_cents?: number | null }> | null } = await sb.from("muse_booking_payments").select("amount_cents, commission_cents, status");
    const succeeded = (payData || []).filter((p) => p.status === "succeeded");
    payments = {
      total: (payData || []).length,
      succeeded: succeeded.length,
      totalVolume: succeeded.reduce((s: number, p) => s + (p.amount_cents || 0), 0),
      totalCommission: succeeded.reduce((s: number, p) => s + (p.commission_cents || 0), 0),
    };
    const { count } = await sb.from("muse_stripe_connect").select("*", { count: "exact", head: true });
    connectedAccounts = count || 0;
  } catch { /* tables may not exist yet */ }

  // Audit log: recent 50 admin queries
  let auditLog: AuditRow[] = [];
  try {
    const { data: auditEntries } = await sb.from("muse_admin_audit_log")
      .select("*").order("created_at", { ascending: false }).limit(50);
    auditLog = auditEntries || [];
  } catch { /* table may not exist yet */ }

  // ── Round 2: moderation SLA, refunds, calls, top creators ──
  let moderation = undefined;
  try {
    const { data: inc }: { data: IncidentRow[] | null } = await sb.from("muse_safety_incidents").select("status, created_at, reviewed_at").limit(2000);
    const rows = inc || [];
    const open = rows.filter((r) => r.status !== "resolved" && r.status !== "dismissed").length;
    const resolved = rows.filter((r): r is IncidentRow & { reviewed_at: string } => !!r.reviewed_at);
    const avgHours = resolved.length
      ? Math.round(resolved.reduce((s: number, r) =>
          s + (new Date(r.reviewed_at).getTime() - new Date(r.created_at).getTime()) / 3600000, 0) / resolved.length)
      : null;
    moderation = { total: rows.length, open, resolved: resolved.length, avgResolutionHours: avgHours };
  } catch { /* table may not exist yet */ }

  // Reports — the SAME queue the ModerationPanel renders (`muse_reports`
  // with status "open"), counted EXACTLY rather than limited to the queue's
  // 50-row page. Previously the dashboard's "Reports Needing Review" tile
  // read `moderation.open` (which counts muse_safety_incidents), while the
  // moderation screen listed muse_reports — so the two surfaces disagreed.
  let reportCounts = undefined;
  try {
    const { count: openReports } = await sb.from("muse_reports").select("*", { count: "exact", head: true }).eq("status", "open");
    const { count: totalReports } = await sb.from("muse_reports").select("*", { count: "exact", head: true });
    reportCounts = { open: openReports ?? 0, total: totalReports ?? 0 };
  } catch { /* table may not exist yet */ }

  let refunds = undefined;
  try {
    const { data: rr }: { data: StatusRow[] | null } = await sb.from("muse_refund_requests").select("status").limit(2000);
    const rows = rr || [];
    refunds = {
      total: rows.length,
      open: rows.filter((r) => r.status === "open" || r.status === "pending").length,
      approved: rows.filter((r) => r.status === "approved").length,
      rejected: rows.filter((r) => r.status === "rejected").length,
    };
  } catch { /* table may not exist yet */ }

  let calls = undefined;
  try {
    const { data: cl }: { data: CallRow[] | null } = await sb.from("muse_calls").select("status, kind").limit(5000);
    const rows = cl || [];
    calls = {
      total: rows.length,
      answered: rows.filter((r) => r.status === "answered" || r.status === "ended").length,
      missed: rows.filter((r) => r.status === "missed" || r.status === "declined").length,
      voicemails: rows.filter((r) => r.status === "voicemail").length,
    };
  } catch { /* table may not exist yet */ }

  // Top creators by recorded activity (30d) — who's actually driving the app.
  let topCreators: TopCreatorRow[] = [];
  try {
    const counts = new Map<string, number>();
    for (const r of (activity7d.data || []) as ActivityUserRow[]) {
      const id = r.user_id;
      if (id) counts.set(String(id), (counts.get(String(id)) || 0) + 1);
    }
    const topIds = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => id);
    if (topIds.length) {
      const { data: profs }: { data: ProfileRow[] | null } = await sb.from("muse_profiles").select("id, name, type, avatar").in("id", topIds);
      topCreators = (profs || []).map((p) => ({ ...p, activity: counts.get(String(p.id)) || 0 }))
        .sort((a, b) => b.activity - a.activity);
    }
  } catch { /* best-effort */ }

  return NextResponse.json({
    totals: { users: totalUsers || 0, matches: totalMatches || 0, albums: totalAlbums || 0 },
    signupsByDay,
    retention: { activeLastWeek: activeLastWeek.size, activePriorWeek: activePriorWeek.size, retainedCount: retained, retentionRatePct: retentionRate },
    featureUsage,
    recentEvents: recentEvents.data || [],
    referrals,
    payments,
    connectedAccounts,
    auditLog,
    moderation,
    reportCounts,
    refunds,
    calls,
    topCreators,
  });
}

export async function handleGetAdminAuditLog({ req, sb, profileId }: GetCtx & { user: { id: string } }): Promise<Response | null> {
  const { data: adminProfile } = await sb.from("muse_profiles").select("email").eq("id", profileId).maybeSingle();
  if (!isAdminEmail(adminProfile?.email)) return NextResponse.json({ error: "Admin only" }, { status: 403 });
  const limit = Math.min(parseInt(req.nextUrl.searchParams.get("limit") || "50", 10), 200);
  const offset = parseInt(req.nextUrl.searchParams.get("offset") || "0", 10);
  const { data: entries } = await sb.from("muse_admin_audit_log")
    .select("id, admin_user_id, query_text, created_at")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  return NextResponse.json({ entries: entries || [], offset, limit });
}
