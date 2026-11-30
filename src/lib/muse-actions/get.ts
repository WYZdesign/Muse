// ══════════════════════════════════════════════════════════════════════════════
// MUSE ACTIONS — GET DISPATCHER (read-only type= switch)
// Extracted from api/muse/route.ts (monolith split). The GET handler routes on
// ?type=... to fetch read-only lists. Pure relocation — no behavior change.
// route.ts re-exports this as its GET, so the URL + frontend call sites are
// UNCHANGED.
// ══════════════════════════════════════════════════════════════════════════════
import { NextRequest, NextResponse } from "next/server";
import { supabase, getServiceClient } from "@/lib/supabase";
import { checkRate, checkRateUser, clientIp } from "@/lib/rate-limit";
import { bearerTokenFromReq, isConvoParticipant, UUID_RE, isAgeVerificationCurrent, isPaidTier } from "./shared";
import { isBoostActive } from "./misc";
import { publicAge } from "@/lib/muse-age";
import { CREATIVE_SIDE, calcMatchScore, BlockRow, blockedIdSet, ViewerVerifiedRow, ProfileRow, ReviewRow, ReviewCriteriaAccess, MatchTargetRow, MatchRow, PostRow, BriefRow, EventRow, RsvpRow, MemberRow, SessionRow, HostRefRow, ProfessionalRow, ProfileAuthRow, PhotoLikeRow, MomentRow, BookingRow, BookingPaymentRow, StatusRow } from "./get-shared";
import { handleGetAdminAnalytics, handleGetAdminAuditLog } from "./get-admin";
import { handleGetMyReports, handleGetMyStats, handleGetProfileViewers, handleGetProfileCompletion, handleGetMyAnalytics, handleGetNotifications, handleGetNotificationCount, handleGetNotificationsGrouped, handleGetNotificationPrefs, handleGetSavedSearchList, handleGetBoostStatus, handleGetPayoutReadiness, handleGetMyRefunds } from "./get-me";
import { handleGetAlbums, handleGetAlbumPhotos } from "./get-albums";

export async function GET(req: NextRequest) {
  try {
    const sb = getServiceClient();
    const type = req.nextUrl.searchParams.get("type") || "profiles";
    const token = bearerTokenFromReq(req);
    let user: { id: string } | null = null;
    let profileId: string | null = null;
    if (token) {
      const { data: authData } = await supabase.auth.getUser(token);
      if (authData.user) {
        user = { id: authData.user.id };
        const { data: prof } = await sb.from("muse_profiles").select("id").eq("auth_id", authData.user.id).maybeSingle();
        profileId = prof?.id ?? null;
      }
    }
    // Every mutating action in this codebase gates through checkRate/
    // checkRateUser (see rate-limit.ts), but this read-only dispatcher never
    // did — 37 `type=` branches, including unauthenticated-reachable ones
    // like "profiles"/"feed"/"forum"/"briefs", had no rate limit at any
    // layer (not here, not in the edge proxy's SENSITIVE_ROUTES, nothing).
    // At 100M-user scale that's a real scraping/abuse surface, not just a
    // theoretical one: anyone, logged in or not, could pull the entire
    // profiles table at an unbounded rate. Authenticated callers get a
    // looser cap (identifiable, accountable, immune to IP rotation);
    // anonymous callers are keyed by IP and capped tighter. Keyed per
    // `type` so a scraper hammering the expensive discover-ranked path
    // doesn't share a budget with (or get blocked by) normal, cheap reads.
    const rateOk = profileId
      ? await checkRateUser(profileId, `get:${type}`, 120)
      : await checkRate(clientIp(req), `get:${type}`, 60);
    if (!rateOk) return NextResponse.json({ error: "Rate limited" }, { status: 429 });

    if (type === "profiles") {
      // NSFW gating: only surface nsfw profiles/photos if the requesting user
      // has passed age verification AND that verification hasn't gone stale
      // (re-verification window — see isAgeVerificationCurrent). Enforced
      // server-side (the client blur is cosmetic, not a control). Default
      // deny unless the viewer is verified and current.
      let viewerVerified = false;
      if (profileId) {
        const { data: vp }: { data: ViewerVerifiedRow | null } = await sb.from("muse_profiles").select("age_verified, age_verified_at").eq("id", profileId).maybeSingle();
        viewerVerified = isAgeVerificationCurrent(vp);
      }
      // This had no ORDER BY at all, meaning Postgres was free to return
      // whatever's cheapest to produce (effectively physical/insertion
      // order) — the candidate pool trended toward the oldest-created rows
      // and newer profiles could go unseen indefinitely. Order by recent
      // activity instead, so the pool is at least biased toward profiles
      // that are actually active right now; it's still a flat `limit(100)`
      // over the whole table, not real pagination or random sampling, which
      // is a bigger design question for genuine 100M-scale fairness.
      const { data }: { data: ProfileRow[] | null } = await sb.from("muse_profiles").select("id, name, type, avatar, bio, loc, styles, looking, nsfw, suspended, travel_dates, availability_status, budget_range, travel_destinations, preferences, birthdate").order("last_seen_at", { ascending: false, nullsFirst: false }).limit(100);
      // Blocks were write-only until now — muse_blocks was never consulted
      // anywhere, so a blocked user could still show up in Discover, match,
      // and message the person who blocked them. Filter both directions:
      // people I've blocked, and people who've blocked me.
      let blockedIds = new Set<string>();
      if (profileId) {
        const { data: blocks }: { data: BlockRow[] | null } = await sb.from("muse_blocks").select("user_id, target_id").or(`user_id.eq.${profileId},target_id.eq.${profileId}`);
        blockedIds = blockedIdSet(blocks, profileId);
      }
      const visible = (data || []).filter((p) => {
        if (profileId && String(p.id) === String(profileId)) return false;
        if (blockedIds.has(String(p.id))) return false;
        if (p.suspended) return false;
        if (p.preferences?.incognito === true) return false;
        if (p.nsfw && !viewerVerified) return false;
        const hasAvatar = typeof p.avatar === "string" && p.avatar.trim().length > 0;
        const hasPhotos = Array.isArray(p.photos) && p.photos.length > 0;
        return hasAvatar || hasPhotos;
      }).map((p) => {
        // Derived age only (never the raw birthdate), gated by the owner's own
        // "Show age" preference — same showDistance/showAge pattern as
        // app/api/muse/match/route.ts. preferences is stripped after deriving.
        const out = { ...p, age: publicAge(p), showAge: p.preferences?.showAge !== false, birthdate: undefined, preferences: undefined };
        // Strip NSFW photos entirely unless the viewer is verified.
        if (p.nsfw && !viewerVerified) return { ...out, photos: undefined, avatar: undefined };
        return out;
      });
      return NextResponse.json({ profiles: visible });
    }

    if (type === "discover-ranked" && profileId) {
      // Server-side ranked discovery: fetch live profiles, score each against
      // the requesting user (professional fit + vibe, mirroring the client's
      // calcMatch), and surface actively-boosted profiles first. This makes
      // "getting discovered" real against live rows rather than demo data.
      const { data: viewer }: { data: ProfileRow | null } = await sb.from("muse_profiles")
        .select("id, type, styles, looking, zodiac, chinese, mbti, life_path, age_verified, age_verified_at")
        .eq("id", profileId).maybeSingle();
      if (!viewer) return NextResponse.json({ error: "Not found" }, { status: 404 });
      const viewerVerified = isAgeVerificationCurrent(viewer);
      // Same unordered-`.limit()` issue as "profiles" above: with no ORDER
      // BY, the 400-row candidate pool this scores against was effectively
      // physical/insertion order, biased toward old rows and blind to who's
      // actually active. Order by recent activity so the pool at least
      // reflects who's really around right now — the boost/priority/match
      // ranking below still decides final order within that pool.
      const { data }: { data: ProfileRow[] | null } = await sb.from("muse_profiles")
        .select("id, name, type, avatar, bio, loc, styles, looking, nsfw, suspended, zodiac, chinese, mbti, life_path, boost_expires_at, tier, preferences, birthdate, verified, last_seen_at")
        .order("last_seen_at", { ascending: false, nullsFirst: false })
        .limit(400);
      let blockedIds = new Set<string>();
      {
        const { data: blocks }: { data: BlockRow[] | null } = await sb.from("muse_blocks").select("user_id, target_id").or(`user_id.eq.${profileId},target_id.eq.${profileId}`);
        blockedIds = blockedIdSet(blocks, profileId);
      }
      // A profile the viewer already liked/matched (a muse_matches row with
      // user_id = profileId, mutual or not) kept resurfacing in the swipe deck
      // indefinitely — this endpoint never consulted muse_matches at all, so
      // "already acted on" had no effect on what Discover serves next. Only
      // the viewer's own outgoing rows count: the other person's own like of
      // the viewer doesn't mean the viewer has seen/decided on them yet.
      let alreadyMatchedIds = new Set<string>();
      {
        const { data: ownMatches }: { data: MatchTargetRow[] | null } = await sb.from("muse_matches").select("target_id").eq("user_id", profileId);
        alreadyMatchedIds = new Set((ownMatches || []).map((m) => String(m.target_id)));
      }
      const side = CREATIVE_SIDE[viewer.type as string] || null;
      const scored = (data || [])
        .filter((p) => {
          if (String(p.id) === String(profileId)) return false;
          if (blockedIds.has(String(p.id))) return false;
          if (alreadyMatchedIds.has(String(p.id))) return false;
          if (p.suspended) return false;
          // Incognito (Musa Pro): the owner browses without appearing in
          // anyone else's deck. Still excluded from their own deck by the
          // self check above, and matches/chat are untouched.
          if (p.preferences?.incognito === true) return false;
          if (p.nsfw && !viewerVerified) return false;
          const hasAvatar = typeof p.avatar === "string" && p.avatar.trim().length > 0;
          const hasPhotos = Array.isArray(p.photos) && p.photos.length > 0;
          return hasAvatar || hasPhotos;
        })
        .map((p) => {
          const base = calcMatchScore(viewer, p);
          const boosted = isBoostActive(p.boost_expires_at);
          // Derived age/online-visibility only, gated by the owner's own
          // "Show age"/"Show online status" preferences; the raw birthdate +
          // preferences blob never leave the server. verified/last_seen_at
          // pass through unchanged via the spread (added to the select above
          // — this card previously never showed the verified checkmark or
          // online dot for any real profile, since neither column was ever
          // fetched here, unlike the matches/feed/profiles handlers).
          // tier is read only to rank by; it is stripped like birthdate and
          // preferences so a viewer never learns who is paying.
          return { ...p, age: publicAge(p), showAge: p.preferences?.showAge !== false, showOnline: p.preferences?.showOnline !== false, birthdate: undefined, preferences: undefined, tier: undefined, matchScore: base, boosted, priority: isPaidTier(String(p.tier ?? "")), sideMatches: !!side && !!CREATIVE_SIDE[p.type as string] && CREATIVE_SIDE[p.type as string] !== side };
        });
      // Ranking ladder, highest weight first: an active Boost is the "top of
      // the stack" feature (1.0), then Musa Pro priority placement (0.75),
      // then complementary-side (0.5), then match score (0 to 1). A Boost
      // still outranks a Pro, but Pro placement beats a free profile at a
      // comparable match score, which is what "Priority placement in
      // Discover" is selling.
      scored.sort((a, b) => {
        const ap = (a.boosted ? 1 : 0) + (a.priority ? 0.75 : 0) + (a.sideMatches ? 0.5 : 0) + a.matchScore / 100;
        const bp = (b.boosted ? 1 : 0) + (b.priority ? 0.75 : 0) + (b.sideMatches ? 0.5 : 0) + b.matchScore / 100;
        return bp - ap;
      });
      return NextResponse.json({ profiles: scored.slice(0, 100) });
    }

    if (type === "matches" && profileId) {
      // NSFW gating: this endpoint never checked it at all — unlike "profiles"
      // (Discover) just above, a matched partner's avatar came through
      // unconditionally, verified or not. A match doesn't imply the same
      // consent Discover already gates on, so apply the identical rule here:
      // strip the avatar unless the viewer is currently age-verified. Reuses
      // the exact same viewerVerified computation and strip pattern as
      // "profiles" above, just against target_id instead of the row itself.
      let viewerVerified = false;
      {
        const { data: vp }: { data: ViewerVerifiedRow | null } = await sb.from("muse_profiles").select("age_verified, age_verified_at").eq("id", profileId).maybeSingle();
        viewerVerified = isAgeVerificationCurrent(vp);
      }
      const { data }: { data: MatchRow[] | null } = (await sb.from("muse_matches").select("id, user_id, target_id(id, name, type, avatar, bio, loc, styles, looking, zodiac, chinese, mbti, life_path, last_seen_at, nsfw, preferences, birthdate)").eq("user_id", profileId)) as unknown as { data: MatchRow[] | null };
      // Same gap the comment above "profiles"/"discover-ranked" describes:
      // blocking someone stops them appearing in future Discover results but
      // never hid an EXISTING match — a blocked person you'd already matched
      // with kept showing up right here in Musa > Matches. userBlock now
      // also deletes the underlying muse_matches rows going forward, but that
      // only helps for blocks that happen after this fix ships; filter here
      // too so it's correct immediately, including for any block action that
      // predates this patch and left an orphaned match row behind.
      const { data: blocks }: { data: BlockRow[] | null } = await sb.from("muse_blocks").select("user_id, target_id").or(`user_id.eq.${profileId},target_id.eq.${profileId}`);
      const blockedIds = blockedIdSet(blocks, profileId);
      const gated = (data || [])
        .filter((m) => !blockedIds.has(String(m.target_id?.id)))
        .map((m) => {
          const t: ProfileRow = m.target_id || {};
          // Same derived-age gating as the profiles/discover-ranked payloads:
          // only `age`, only when the target's own showAge allows it, and never
          // the raw birthdate or the preferences blob.
          const target = { ...t, age: publicAge(t), showAge: t.preferences?.showAge !== false, birthdate: undefined, preferences: undefined };
          if (t?.nsfw && !viewerVerified) return { ...m, target_id: { ...target, avatar: undefined } };
          return { ...m, target_id: target };
        });
      return NextResponse.json({ matches: gated });
    }

    if (type === "messages" && profileId) {
      const matchId = req.nextUrl.searchParams.get("match_id");
      if (!matchId) return NextResponse.json({ messages: [] });
      // Participant-only reads: the convo key embeds both profile ids, so an
      // arbitrary match_id can only be queried by one of the two people in it.
      if (!isConvoParticipant(matchId, profileId)) {
        return NextResponse.json({ error: "Not a conversation participant" }, { status: 403 });
      }
      const limit = Math.min(parseInt(req.nextUrl.searchParams.get("limit") || "200", 10) || 200, 500);
      const before = req.nextUrl.searchParams.get("before") || undefined;
      // Oldest-first (correct chat display order) so clients can render raw without reversing.
      let query = sb.from("muse_messages").select("*").eq("match_id", matchId).order("created_at", { ascending: true }).limit(limit);
      if (before) query = query.lt("created_at", before);
      const { data } = await query;
      return NextResponse.json({ messages: data || [] });
    }

    if (type === "feed") {
      // last_seen_at joined so the client can render an online indicator on
      // each post's author, same presence signal already used for matches
      // (see useDiscoveryData.ts's `online` computation).
      //
      // Cursor pagination, same shape as "messages" above: an optional
      // `before` (an ISO created_at from the last post the client already
      // has) narrows to strictly older posts. Omitting it preserves the
      // original behavior exactly — the newest 50 — so this is additive,
      // not a breaking change for any existing caller.
      const feedBefore = req.nextUrl.searchParams.get("before") || undefined;
      let feedQuery = sb.from("muse_feed_posts").select("*, author_id(id, name, avatar, last_seen_at, verified)").order("created_at", { ascending: false }).limit(50);
      if (feedBefore) feedQuery = feedQuery.lt("created_at", feedBefore);
      const { data }: { data: PostRow[] | null } = await feedQuery;
      // Blocking was enforced for discover-ranked/profiles/matches and for
      // cleaning up an existing match (see userBlock in forum.ts), but this
      // listing — and briefs/forum right below it — never consulted
      // muse_blocks at all: a blocked author's posts kept showing to the
      // person who blocked them (and vice versa) in Feed, Collab and the
      // Network forum. Same blockedIds pattern as discover-ranked/profiles.
      let posts = data || [];
      if (profileId) {
        const { data: blocks }: { data: BlockRow[] | null } = await sb.from("muse_blocks").select("user_id, target_id").or(`user_id.eq.${profileId},target_id.eq.${profileId}`);
        const blockedIds = blockedIdSet(blocks, profileId);
        posts = posts.filter((p) => !blockedIds.has(String(p.author_id?.id)));
      }
      return NextResponse.json({ posts });
    }

    if (type === "briefs") {
      // Embeds an applicant count per brief (muse_brief_applications(count))
      // so a brief's poster can see interest on their own post without a
      // separate round-trip — CollabScreen.tsx surfaces this only to the
      // brief's own author, not to other viewers.
      //
      // Boosted briefs are a paid promise ("front page" placement) that must
      // hold regardless of how old the brief is. Sorting-after-limit doesn't
      // do that: `.order(created_at).limit(50)` only ever fetches the 50
      // newest rows, so a boosted brief older than that window would never
      // even be IN the array to sort to the front — it'd silently vanish
      // from the feed the moment 50 newer briefs got posted, boost or not.
      // Fetch live-boosted briefs in their own unbounded-by-date query first,
      // then fill the rest of the page from the newest briefs, deduped.
      const briefCols = "*, author_id(id, name, avatar, tier), muse_brief_applications(count)";
      const nowIso = new Date().toISOString();
      const [{ data: boosted }, { data: recent }]: [{ data: BriefRow[] | null }, { data: BriefRow[] | null }] = await Promise.all([
        sb.from("muse_briefs").select(briefCols).gt("boost_expires_at", nowIso).order("created_at", { ascending: false }).limit(50),
        sb.from("muse_briefs").select(briefCols).order("created_at", { ascending: false }).limit(50),
      ]);
      const seen = new Set<string>();
      let briefs: BriefRow[] = [];
      for (const b of [...(boosted || []), ...(recent || [])]) {
        const bid = String(b.id);
        if (seen.has(bid)) continue;
        seen.add(bid);
        briefs.push(b);
      }
      briefs = briefs.slice(0, 50);
      // Same gap as "feed" above — blocking never reached this listing.
      if (profileId) {
        const { data: blocks }: { data: BlockRow[] | null } = await sb.from("muse_blocks").select("user_id, target_id").or(`user_id.eq.${profileId},target_id.eq.${profileId}`);
        const blockedIds = blockedIdSet(blocks, profileId);
        briefs = briefs.filter((b) => !blockedIds.has(String(b.author_id?.id)));
      }
      // Author-side interest ("see who's interested before they apply",
      // Musa Pro). Only the brief's own author reads this back, never a
      // third party. A free author gets the count; a paying author also
      // learns who they are, which is the tier's actual promise.
      const ownBriefIds = profileId
        ? briefs.filter((b) => String(b.author_id?.id) === String(profileId)).map((b) => String(b.id))
        : [];
      const viewCounts = new Map<string, number>();
      const viewersByBrief = new Map<string, { id: string; name: string; avatar: string }[]>();
      if (ownBriefIds.length) {
        const { data: viewRows }: { data: { brief_id?: string; viewer_id?: string }[] | null } =
          await sb.from("muse_brief_views").select("brief_id, viewer_id").in("brief_id", ownBriefIds);
        const rowsV = viewRows || [];
        for (const v of rowsV) viewCounts.set(String(v.brief_id), (viewCounts.get(String(v.brief_id)) || 0) + 1);
        const { data: me }: { data: { tier?: string | null } | null } =
          await sb.from("muse_profiles").select("tier").eq("id", profileId).maybeSingle();
        if (isPaidTier(String(me?.tier ?? ""))) {
          const viewerIds = [...new Set(rowsV.map((v) => String(v.viewer_id)))];
          const { data: people }: { data: { id: string; name?: string; avatar?: string }[] | null } =
            viewerIds.length ? await sb.from("muse_profiles").select("id, name, avatar").in("id", viewerIds) : { data: [] };
          const byId = new Map((people || []).map((p) => [String(p.id), p]));
          for (const v of rowsV) {
            const person = byId.get(String(v.viewer_id));
            if (!person) continue;
            const bid = String(v.brief_id);
            viewersByBrief.set(bid, [...(viewersByBrief.get(bid) || []), { id: String(person.id), name: person.name || "", avatar: person.avatar || "" }]);
          }
        }
      }
      // Placement ladder, matching the pricing copy: a live Brief boost is the
      // "front page" slot (Musa Pro weekly boost / every Musa Studio brief),
      // then a paying author's briefs (priority placement), then newest first
      // exactly as the DB returned them (Array.sort is stable).
      const boostLive = (v?: string | null) => !!v && new Date(v).getTime() > Date.now();
      briefs = [...briefs]
        .sort((a, b) => {
          const ab = boostLive(a.boost_expires_at) ? 1 : 0;
          const bb = boostLive(b.boost_expires_at) ? 1 : 0;
          if (ab !== bb) return bb - ab;
          const ap = isPaidTier(String(a.author_id?.tier ?? "")) ? 1 : 0;
          const bp = isPaidTier(String(b.author_id?.tier ?? "")) ? 1 : 0;
          return bp - ap;
        })
        // tier is read only to rank by, stripped like the other surfaces.
        .map((b) => {
          const bid = String(b.id);
          const own = String(b.author_id?.id) === String(profileId);
          return {
            ...b,
            viewCount: own ? (viewCounts.get(bid) || 0) : undefined,
            viewers: own ? (viewersByBrief.get(bid) || []) : undefined,
            author_id: b.author_id ? { ...b.author_id, tier: undefined } : b.author_id,
          };
        });
      return NextResponse.json({ briefs });
    }

    if (type === "forum") {
      // Same additive cursor pagination as "feed" above — `before` is
      // optional and backward compatible with every existing caller.
      const forumBefore = req.nextUrl.searchParams.get("before") || undefined;
      let forumQuery = sb.from("muse_forum_posts").select("*, author_id(id, name, avatar)").order("created_at", { ascending: false }).limit(50);
      if (forumBefore) forumQuery = forumQuery.lt("created_at", forumBefore);
      const { data }: { data: PostRow[] | null } = await forumQuery;
      // Same gap as "feed" above — blocking never reached this listing.
      let posts = data || [];
      if (profileId) {
        const { data: blocks }: { data: BlockRow[] | null } = await sb.from("muse_blocks").select("user_id, target_id").or(`user_id.eq.${profileId},target_id.eq.${profileId}`);
        const blockedIds = blockedIdSet(blocks, profileId);
        posts = posts.filter((p) => !blockedIds.has(String(p.author_id?.id)));
      }
      return NextResponse.json({ posts });
    }

    if (type === "events") {
      const { data }: { data: EventRow[] | null } = await sb.from("muse_events").select("*").limit(50);
      // Same gap as feed/briefs/forum/sessions/moments above — a blocked
      // organizer's (created_by, per communities.ts's eventCreate) events
      // kept showing on CommunityScreen's Events tab.
      let events = data || [];
      if (profileId) {
        const { data: blocks }: { data: BlockRow[] | null } = await sb.from("muse_blocks").select("user_id, target_id").or(`user_id.eq.${profileId},target_id.eq.${profileId}`);
        const blockedIds = blockedIdSet(blocks, profileId);
        events = events.filter((e) => !blockedIds.has(String(e.created_by)));
      }
      return NextResponse.json({ events });
    }

    if (type === "rsvps") {
      if (!profileId) return NextResponse.json({ rsvps: [] });
      const { data }: { data: RsvpRow[] | null } = await sb.from("muse_rsvps").select("event_id").eq("user_id", profileId);
      return NextResponse.json({ rsvps: (data || []).map((r) => r.event_id) });
    }

    if (type === "export") {
      const authSb = getServiceClient();
      const header = req.headers.get("authorization") || "";
      const bearer = header.replace(/^Bearer\s+/i, "").trim();
      const token = bearer;
      if (!token) return NextResponse.json({ error: "Authorization header required" }, { status: 400 });
      const { data: authUser, error: authErr } = await authSb.auth.getUser(token);
      if (authErr || !authUser.user) return NextResponse.json({ error: "Invalid token" }, { status: 401 });

      const { data: profile }: { data: ProfileRow | null } = await sb.from("muse_profiles").select("*").eq("auth_id", authUser.user.id).single();
      if (!profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 });
      const pid = profile.id;

      const [messages, matches, feed, briefs, forum, connections, communityMembers, bookings, notifications] = await Promise.all([
        sb.from("muse_messages").select("*").or(`sender_id.eq.${pid},receiver_id.eq.${pid}`).limit(5000),
        sb.from("muse_matches").select("*").or(`user_id.eq.${pid},target_id.eq.${pid}`).limit(5000),
        sb.from("muse_feed_posts").select("*").eq("author_id", pid).limit(2000),
        sb.from("muse_briefs").select("*").eq("author_id", pid).limit(2000),
        sb.from("muse_forum_posts").select("*").eq("author_id", pid).limit(2000),
        sb.from("muse_connections").select("*").or(`user_id.eq.${pid},target_id.eq.${pid}`).limit(5000),
        sb.from("muse_community_members").select("*").eq("user_id", pid).limit(2000),
        sb.from("muse_bookings").select("*").eq("user_id", pid),
        sb.from("muse_notifications").select("*").or(`user_id.eq.${pid},from_id.eq.${pid}`),
      ]);

      return NextResponse.json({
        exportedAt: new Date().toISOString(),
        auth: { id: authUser.user.id, email: authUser.user.email },
        muse_profiles: profile,
        muse_messages: messages.data || [],
        muse_matches: matches.data || [],
        muse_feed_posts: feed.data || [],
        muse_briefs: briefs.data || [],
        muse_forum_posts: forum.data || [],
        muse_connections: connections.data || [],
        muse_community_members: communityMembers.data || [],
        muse_bookings: bookings.data || [],
        muse_notifications: notifications.data || [],
      });
    }

    if (type === "communities") {
      const { data } = await sb.from("muse_communities").select("*").order("member_count", { ascending: false }).limit(20);
      return NextResponse.json({ communities: data || [] });
    }

    // Real member roster for a group's detail view — admin/mod badges next to
    // names come from the actual `role` column, ordered admin/moderator first.
    if (type === "community-members") {
      const communityId = req.nextUrl.searchParams.get("communityId") || "";
      if (!UUID_RE.test(communityId)) return NextResponse.json({ members: [] });
      const { data }: { data: MemberRow[] | null } = await sb.from("muse_community_members")
        .select("user_id, user_name, user_avatar, role, joined_at")
        .eq("community_id", communityId)
        .order("joined_at", { ascending: true })
        .limit(200);
      const rolePriority: Record<string, number> = { admin: 0, moderator: 1, member: 2 };
      const rows = (data || []).slice().sort((a, b) => (rolePriority[a.role as string] ?? 2) - (rolePriority[b.role as string] ?? 2));
      return NextResponse.json({ members: rows });
    }

    if (type === "sessions") {
      const { data }: { data: SessionRow[] | null } = await sb.from("muse_sessions").select("*").order("date", { ascending: true }).limit(20);
      // Same "blocking never reached this listing" gap as feed/briefs/forum
      // above — a blocked host's bookable sessions kept showing on Browse.
      let rows = data || [];
      if (profileId) {
        const { data: blocks }: { data: BlockRow[] | null } = await sb.from("muse_blocks").select("user_id, target_id").or(`user_id.eq.${profileId},target_id.eq.${profileId}`);
        const blockedIds = blockedIdSet(blocks, profileId);
        rows = rows.filter((s) => !blockedIds.has(String(s.host_id)));
      }
      // Trust signals for the browse cards: whether the host is identity-verified
      // and how many sessions they've actually completed as a host — both real
      // counts, not derived from the session's own (self-reported) `rating`.
      const hostIds = [...new Set(rows.map((s) => s.host_id).filter(Boolean))];
      let verifiedByHost = new Map<string, boolean>();
      // muse_sessions has no `name` column — it's the SESSION's title, not the
      // HOST's name. SessionsScreen's card headline, book-toast, aria-label and
      // modal title all read `s.name` expecting the host's name (matching the
      // demo-data convention where `name`=host, `title`=session), so without
      // this every real session silently showed its own title a second time
      // where the host's name belonged — normalizeSession()'s `s.name ?? s.title`
      // fallback masked it instead of surfacing a blank/undefined.
      let nameByHost = new Map<string, string | null | undefined>();
      const completedByHost = new Map<string, number>();
      if (hostIds.length) {
        const { data: hosts }: { data: HostRefRow[] | null } = await sb.from("muse_profiles").select("id, name, verified").in("id", hostIds);
        verifiedByHost = new Map((hosts || []).map((h) => [h.id, !!h.verified]));
        nameByHost = new Map((hosts || []).map((h) => [h.id, h.name]));
        const { data: completed }: { data: Array<{ host_id?: unknown }> | null } = await sb.from("muse_bookings").select("host_id").in("host_id", hostIds).eq("status", "completed");
        for (const b of completed || []) {
          const hid = String(b.host_id);
          completedByHost.set(hid, (completedByHost.get(hid) || 0) + 1);
        }
      }
      return NextResponse.json({
        sessions: rows.map((s) => ({
          ...s,
          name: nameByHost.get(s.host_id) || s.name,
          hostVerified: !!verifiedByHost.get(s.host_id),
          hostCompletedSessions: completedByHost.get(s.host_id) || 0,
        })),
      });
    }

    if (type === "discover-count" && user) {
      const { count: totalProfiles } = await sb.from("muse_profiles")
        .select("*", { count: "exact", head: true })
        .eq("suspended", false);
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { count: activeLastWeek } = await sb.from("muse_profiles")
        .select("*", { count: "exact", head: true })
        .eq("suspended", false)
        .gte("last_seen_at", sevenDaysAgo);
      return NextResponse.json({ total: totalProfiles || 0, activeLastWeek: activeLastWeek || 0 });
    }

    if (type === "professionals") {
      const { data }: { data: ProfessionalRow[] | null } = await sb.from("muse_professionals").select("*").order("created_at", { ascending: false }).limit(50);
      // muse_professionals.user_id references auth.users, not muse_profiles — resolve
      // each professional's real profile id so the client's connect action targets
      // something the handler can actually find (was silently 400ing for real pros).
      const rows = data || [];
      const userIds = rows.map((p) => p.user_id).filter(Boolean);
      let profileIdByAuthId = new Map<string, string>();
      let verifiedByProfileId = new Map<string, boolean>();
      if (userIds.length) {
        const { data: profiles }: { data: ProfileAuthRow[] | null } = await sb.from("muse_profiles").select("id, auth_id, verified").in("auth_id", userIds);
        profileIdByAuthId = new Map((profiles || []).map((pr) => [pr.auth_id, pr.id]));
        verifiedByProfileId = new Map((profiles || []).map((pr) => [pr.id, !!pr.verified]));
      }
      // Trust line ("N★ (M reviews)") sourced from real muse_reviews rows keyed
      // by the professional's resolved profile id — never a made-up number.
      const profileIds = [...profileIdByAuthId.values()];
      const reviewStatsByProfileId = new Map<string, { rating: number; count: number; criteria: Record<string, number> }>();
      if (profileIds.length) {
        const { data: reviews }: { data: ReviewRow[] | null } = await sb.from("muse_reviews").select("reviewee_id, rating, criteria_communication, criteria_reliability, criteria_creative_quality, criteria_professionalism, criteria_safety").in("reviewee_id", profileIds);
        const sums = new Map<string, { sum: number; count: number; criteria: Record<string, { sum: number; count: number }> }>();
        for (const r of reviews || []) {
          const rid = String(r.reviewee_id);
          const cur = sums.get(rid) || { sum: 0, count: 0, criteria: {} };
          cur.sum += r.rating || 0;
          cur.count += 1;
          for (const key of ["communication", "reliability", "creative_quality", "professionalism", "safety"]) {
            const val = (r as unknown as ReviewCriteriaAccess)[`criteria_${key}`];
            if (val) {
              const c = cur.criteria[key] || { sum: 0, count: 0 };
              c.sum += val;
              c.count += 1;
              cur.criteria[key] = c;
            }
          }
          sums.set(rid, cur);
        }
        for (const [rid, s] of sums) {
          const criteriaAvg: Record<string, number> = {};
          for (const [key, c] of Object.entries(s.criteria)) {
            criteriaAvg[key] = c.count ? Math.round((c.sum / c.count) * 10) / 10 : 0;
          }
          reviewStatsByProfileId.set(rid, {
            rating: s.count ? Math.round((s.sum / s.count) * 10) / 10 : 0,
            count: s.count,
            criteria: criteriaAvg,
          });
        }
      }
      return NextResponse.json({
        professionals: rows.map((p) => {
          const profileId = profileIdByAuthId.get(String(p.user_id)) || null;
          const stats = profileId ? reviewStatsByProfileId.get(profileId) : undefined;
          return {
            ...p,
            profileId,
            verified: profileId ? !!verifiedByProfileId.get(profileId) : false,
            reviewRating: stats?.rating ?? null,
            reviewCount: stats?.count ?? 0,
            reviewCriteria: stats?.criteria ?? null,
          };
        }),
      });
    }

    if (type === "reviews") {
      const targetProfileId = req.nextUrl.searchParams.get("profile_id") || (profileId || "");
      if (!targetProfileId) return NextResponse.json({ error: "profile_id required" }, { status: 400 });
      if (!UUID_RE.test(targetProfileId)) return NextResponse.json({ reviews: [] });
      const { data }: { data: ReviewRow[] | null } = (await sb.from("muse_reviews")
        .select("id, rating, body, created_at, reviewer_id(name, avatar, type), criteria_communication, criteria_reliability, criteria_creative_quality, criteria_professionalism, criteria_safety")
        .eq("reviewee_id", targetProfileId)
        .order("created_at", { ascending: false })
        .limit(50)) as unknown as { data: ReviewRow[] | null };
      const reviews = (data || []).map((r) => ({
        id: r.id, rating: r.rating, body: r.body, created_at: r.created_at, reviewer_id: r.reviewer_id,
        criteria: {
          communication: r.criteria_communication || null,
          reliability: r.criteria_reliability || null,
          creative_quality: r.criteria_creative_quality || null,
          professionalism: r.criteria_professionalism || null,
          safety: r.criteria_safety || null,
        },
      }));
      return NextResponse.json({ reviews });
    }

    if (type === "creative-trust") {
      // Buyer-side trust card for one creative: verification, review aggregate
      // + structured criteria, completed bookings (as host), and quick response
      // rate. This is the "can I trust this person to show up and deliver"
      // surface for agencies/brands/studios (the industry buyer side).
      const targetProfileId = req.nextUrl.searchParams.get("profile_id") || (profileId || "");
      if (!targetProfileId) return NextResponse.json({ error: "profile_id required" }, { status: 400 });
      if (!UUID_RE.test(targetProfileId)) return NextResponse.json({ trust: null });
      const { data: p }: { data: ProfileRow | null } = await sb.from("muse_profiles")
        .select("id, name, avatar, type, verified, age_verified, age_verified_at, boost_inventory, boost_expires_at, last_seen_at, created_at, profile_completion_pct")
        .eq("id", targetProfileId).maybeSingle();
      if (!p) return NextResponse.json({ trust: null });
      const { data: reviews }: { data: ReviewRow[] | null } = await sb.from("muse_reviews")
        .select("rating, criteria_communication, criteria_reliability, criteria_creative_quality, criteria_professionalism, criteria_safety")
        .eq("reviewee_id", targetProfileId);
      let reviewCount = 0, ratingSum = 0;
      const crit: Record<string, number> = {};
      for (const r of reviews || []) {
        reviewCount += 1;
        ratingSum += r.rating || 0;
        for (const k of ["communication", "reliability", "creative_quality", "professionalism", "safety"]) {
          const v = (r as unknown as ReviewCriteriaAccess)[`criteria_${k}`];
          if (v) crit[k] = (crit[k] || 0) + v;
        }
      }
      const avg = (k: string) => crit[k] ? Math.round((crit[k] / reviewCount) * 10) / 10 : null;
      const { count: completedAsHost } = await sb.from("muse_bookings")
        .select("*", { count: "exact", head: true })
        .eq("host_id", targetProfileId)
        .eq("status", "completed");
      const boosted = isBoostActive(p.boost_expires_at);
      const ageVerified = !!p.age_verified && new Date(p.age_verified_at || 0).getTime() > Date.now() - 150 * 24 * 60 * 60 * 1000;
      // Quick-response signal: of the incoming message requests this creative
      // received, how many did they respond to (accept/decline)? A high rate is a
      // strong "they actually reply" signal for a buyer — surfaced here with the
      // other trust data instead of silently omitted.
      const { data: reqs }: { data: StatusRow[] | null } = await sb.from("muse_message_requests")
        .select("status")
        .eq("request_to", targetProfileId);
      const totalReqs = (reqs || []).length;
      const respondedReqs = (reqs || []).filter((r) => r.status === "accepted" || r.status === "declined").length;
      const responseRate = totalReqs >= 3 ? Math.round((respondedReqs / totalReqs) * 100) : null;
      const lastSeen = p.last_seen_at || null;
      const lastSeenDaysAgo = lastSeen ? Math.floor((Date.now() - new Date(lastSeen).getTime()) / (24 * 60 * 60 * 1000)) : null;
      return NextResponse.json({
        trust: {
          verified: !!p.verified,
          ageVerified,
          rating: reviewCount ? Math.round((ratingSum / reviewCount) * 10) / 10 : null,
          reviewCount,
          criteria: { communication: avg("communication"), reliability: avg("reliability"), creative_quality: avg("creative_quality"), professionalism: avg("professionalism"), safety: avg("safety") },
          completedAsHost: completedAsHost || 0,
          profileCompletionPct: p.profile_completion_pct || 0,
          isBoosted: boosted,
          responseRate,
          lastSeen,
          lastSeenDaysAgo,
        },
      });
    }

    if (type === "photo-likes") {
      // Global per-photo like counts, keyed by photo URL. Accepts one or many
      // URLs so Discover/portfolio/profile can render real counts in one call.
      const urls = (req.nextUrl.searchParams.get("urls") || "").split(",").map((u: string) => u.trim()).filter(Boolean).slice(0, 50);
      if (!urls.length) return NextResponse.json({ counts: {} });
      const { data: rows }: { data: PhotoLikeRow[] | null } = await sb.from("muse_photo_likes").select("photo_url").in("photo_url", urls);
      const counts: Record<string, number> = {};
      for (const u of urls) counts[u] = 0;
      for (const r of rows || []) { const u = r.photo_url; if (counts[u] != null) counts[u]++; }
      // Whether the viewer liked each (if authed).
      const likedByMe: Record<string, boolean> = {};
      if (profileId) {
        const { data: mine }: { data: PhotoLikeRow[] | null } = await sb.from("muse_photo_likes").select("photo_url").eq("user_id", profileId).in("photo_url", urls);
        for (const r of mine || []) likedByMe[r.photo_url] = true;
      }
      return NextResponse.json({ counts, likedByMe });
    }

    if (type === "moments") {
      const { data }: { data: MomentRow[] | null } = (await sb.from("muse_moments")
        .select("id, text, img, type, likes, comments, created_at, author_id(id, name, avatar)")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(50)) as unknown as { data: MomentRow[] | null };
      // Same gap as feed/briefs/forum/sessions above — a blocked author's BTS
      // moments kept showing. author_id now also selects id (needed to filter).
      let moments = data || [];
      if (profileId) {
        const { data: blocks }: { data: BlockRow[] | null } = await sb.from("muse_blocks").select("user_id, target_id").or(`user_id.eq.${profileId},target_id.eq.${profileId}`);
        const blockedIds = blockedIdSet(blocks, profileId);
        moments = moments.filter((m) => !blockedIds.has(String(m.author_id?.id)));
      }
      return NextResponse.json({ moments });
    }

    if (type === "bookings") {
      if (!profileId) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
      const { data: asBooker }: { data: BookingRow[] | null } = await sb.from("muse_bookings")
        .select("id, status, created_at, completed_at, session_id(id, title, type, rate, duration, img), host_id(id, name, avatar, type, verified)")
        .eq("user_id", profileId).order("created_at", { ascending: false });
      const { data: asHost }: { data: BookingRow[] | null } = await sb.from("muse_bookings")
        .select("id, status, created_at, completed_at, session_id(id, title, type, rate, duration, img), user_id(id, name, avatar, type, verified)")
        .eq("host_id", profileId).order("created_at", { ascending: false });
      // The "Pay" button (client) needs to know whether a booking has already
      // been paid for (held in escrow or fully captured) so it can hide once
      // paid, rather than staying visible forever since a booking's own
      // `status` tracks session confirmation, not payment.
      const bookingIds = [...(asBooker || []), ...(asHost || [])].map((b) => b.id);
      const paymentStatusByBooking: Record<string, string | null> = {};
      if (bookingIds.length) {
        const { data: payments }: { data: BookingPaymentRow[] | null } = await sb.from("muse_booking_payments").select("booking_id, status").in("booking_id", bookingIds);
        for (const p of payments || []) paymentStatusByBooking[String(p.booking_id)] = p.status ?? null;
      }
      const withPaymentStatus = (rows: BookingRow[] | null) => (rows || []).map(b => ({ ...b, payment_status: paymentStatusByBooking[String(b.id)] || null }));
      return NextResponse.json({ asBooker: withPaymentStatus(asBooker), asHost: withPaymentStatus(asHost) });
    }

    if (type === "my-reports" && user) {
      const r = await handleGetMyReports({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "my-stats" && user) {
      const r = await handleGetMyStats({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "profile-viewers" && user) {
      const r = await handleGetProfileViewers({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "profile-completion" && user) {
      const r = await handleGetProfileCompletion({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "my-analytics" && user) {
      const r = await handleGetMyAnalytics({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "notifications" && user) {
      const r = await handleGetNotifications({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "notification-count" && user) {
      const r = await handleGetNotificationCount({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "notifications-grouped" && user) {
      const r = await handleGetNotificationsGrouped({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "notification-prefs" && user) {
      const r = await handleGetNotificationPrefs({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "saved-search-list" && profileId) {
      const r = await handleGetSavedSearchList({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "boost-status" && user) {
      const r = await handleGetBoostStatus({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "payout-readiness" && user && profileId) {
      const r = await handleGetPayoutReadiness({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "my-refunds" && user && profileId) {
      const r = await handleGetMyRefunds({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    // Albums: visibility is enforced here in application code, not by Postgres
    // RLS, because this route reads with the service-role client (bypasses
    // RLS by design). The RLS policies on muse_albums/muse_album_photos still
    // exist as defense-in-depth for any future direct client-side query.
    if (type === "albums") {
      const r = await handleGetAlbums({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "album-photos") {
      const r = await handleGetAlbumPhotos({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "admin-analytics") {
      const r = await handleGetAdminAnalytics({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    if (type === "admin-audit-log" && user) {
      const r = await handleGetAdminAuditLog({ req, sb, type, token, user, profileId });
      if (r) return r;
    }

    return NextResponse.json({ error: "Unknown type" }, { status: 400 });
  } catch (e: unknown) {
    console.error("[GET /api/muse] Unhandled error:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
