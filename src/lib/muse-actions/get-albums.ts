/** Album and album-photo read handlers for the GET type dispatcher. */
import { NextResponse } from "next/server";
import { safeServerError } from "@/lib/http";
import { UUID_RE } from "./shared";
import { resolvePortfolioGate } from "@/lib/muse-portfolio-visibility";
import type { GetCtx } from "./get-shared";
import { AlbumPhotoRow, albumPhotoForViewer, AlbumRow, AlbumGrantRow, AlbumPhotoCountRow } from "./get-shared";

export async function handleGetAlbums({ req, sb, profileId }: GetCtx): Promise<Response | null> {
  let targetProfileId = req.nextUrl.searchParams.get("profile_id");
  if (!targetProfileId) return NextResponse.json({ error: "profile_id required" }, { status: 400 });
  if (targetProfileId === "me") {
    if (!profileId) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    targetProfileId = profileId;
  } else if (!UUID_RE.test(targetProfileId)) {
    return NextResponse.json({ albums: [] });
  }
  const isOwner = !!profileId && String(profileId) === String(targetProfileId);
  // Outer privacy gate: the owner's preferences.portfolioVisibility applies
  // before any per-album access_level filtering. A denied viewer gets an
  // empty list, not a 403 — a list route should not leak that albums exist.
  const portfolioGate = await resolvePortfolioGate(sb, targetProfileId, profileId);
  if (!portfolioGate.allowed) return NextResponse.json({ albums: [] });
  const query = sb.from("muse_albums").select("id, profile_id, title, description, cover_url, access_level, tags, position, view_count, like_count, created_at").eq("profile_id", targetProfileId).order("position");
  const { data: albums, error }: { data: AlbumRow[] | null; error: unknown } = await query;
  if (error) return safeServerError(error, "db op");
  let visible = albums || [];
  if (!isOwner) {
    const inviteAlbumIds = (albums || []).filter((a) => a.access_level === "invite").map((a) => a.id);
    let grantedIds = new Set<string>();
    if (profileId && inviteAlbumIds.length) {
      const { data: grants }: { data: AlbumGrantRow[] | null } = await sb.from("muse_album_access").select("album_id").eq("viewer_profile_id", profileId).in("album_id", inviteAlbumIds);
      grantedIds = new Set((grants || []).map((g) => g.album_id));
    }
    visible = (albums || []).filter((a) => a.access_level === "public" || (a.access_level === "invite" && grantedIds.has(a.id)));
  }
  // Attach photo counts without exposing photo rows for albums the viewer can't open.
  const albumIds = visible.map((a) => a.id);
  const counts: Record<string, number> = {};
  if (albumIds.length) {
    const { data: photoRows }: { data: AlbumPhotoCountRow[] | null } = await sb.from("muse_album_photos").select("album_id").in("album_id", albumIds);
    for (const row of photoRows || []) counts[row.album_id] = (counts[row.album_id] || 0) + 1;
  }
  return NextResponse.json({ albums: visible.map((a) => ({ ...a, photo_count: counts[a.id] || 0 })) });
}

export async function handleGetAlbumPhotos({ req, sb, profileId }: GetCtx): Promise<Response | null> {
  const albumId = req.nextUrl.searchParams.get("album_id");
  if (!albumId) return NextResponse.json({ error: "album_id required" }, { status: 400 });
  if (!UUID_RE.test(albumId)) return NextResponse.json({ photos: [] });
  const { data: album }: { data: AlbumRow | null } = await sb.from("muse_albums").select("id, profile_id, access_level").eq("id", albumId).maybeSingle();
  if (!album) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const isOwner = !!profileId && String(profileId) === String(album.profile_id);
  // Outer privacy gate: the owner's portfolioVisibility applies before the
  // per-album access_level checks. A denied viewer never reaches the signed
  // URL step below, so no private storage locator can leak.
  const portfolioGate = await resolvePortfolioGate(sb, String(album.profile_id), profileId);
  if (!portfolioGate.allowed) {
    return NextResponse.json({ error: "This portfolio is private" }, { status: 403 });
  }
  if (!isOwner && album.access_level === "private") {
    return NextResponse.json({ error: "This album is private" }, { status: 403 });
  }
  if (!isOwner && album.access_level === "invite") {
    const hasGrant = profileId ? !!(await sb.from("muse_album_access").select("id").eq("album_id", albumId).eq("viewer_profile_id", profileId).maybeSingle()).data : false;
    if (!hasGrant) return NextResponse.json({ error: "You don't have access to this album" }, { status: 403 });
  }
  const { data: photos, error }: { data: AlbumPhotoRow[] | null; error: unknown } = await sb.from("muse_album_photos").select("id, img_url, caption, position, created_at").eq("album_id", albumId).order("position");
  if (error) return safeServerError(error, "db op");
  return NextResponse.json({ photos: await Promise.all((photos || []).map((photo) => albumPhotoForViewer(sb, photo))) });
}
