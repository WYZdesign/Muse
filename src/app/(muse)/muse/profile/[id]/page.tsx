/** Public profile route: server-renders one muse_profiles row with Open Graph metadata for shared links. */
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getServiceClient } from "@/lib/supabase";
import type { Metadata } from "next";
import { getProfileShareUrl } from "@/lib/urls";
import { EmojiIcon } from "@/app/(muse)/muse/components/EmojiIcon";

import { FiArrowLeft as GlArrowLeft, FiCheck as GlCheck } from "@/components/icons/muse-icons";
export const dynamic = "force-dynamic";

/** A muse_profiles row as selected for the public profile page. */
type ProfileRow = {
  id: string;
  name: string;
  type?: string;
  avatar?: string;
  bio?: string;
  loc?: string;
  styles?: string[];
  zodiac?: string;
  mbti?: string;
  verified?: boolean;
};

async function fetchProfile(id: string): Promise<ProfileRow | null> {
  const sb = getServiceClient();
  const { data }: { data: ProfileRow | null } = await sb
    .from("muse_profiles")
    .select("id, name, type, avatar, bio, loc, styles, zodiac, mbti, verified")
    .eq("id", id)
    .maybeSingle();
  return data;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await fetchProfile(id);
  if (!p) return { title: "Profile not found — Musa" };
  const title = `${p.name} — ${p.type || "Creative"} on Musa`;
  const description = p.bio || `${p.name} is a ${p.type || "creative"} on Musa${p.loc ? `, based in ${p.loc}` : ""}. Discover and collaborate.`;
  return {
    title,
    description,
    alternates: { canonical: getProfileShareUrl(p.id) },
    openGraph: { title, description, type: "profile", url: getProfileShareUrl(p.id), images: p.avatar ? [{ url: p.avatar, alt: p.name }] : undefined },
    twitter: { card: "summary_large_image", title, description, images: p.avatar ? [p.avatar] : undefined },
  };
}

export default async function ProfileDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await fetchProfile(id);
  if (!p) notFound();

  return (
    <div style={{minHeight:"100vh",background:"linear-gradient(160deg,#0a0612,#1a0a2e)",color:"#fff",fontFamily:"'Inter',system-ui,sans-serif",padding:24,maxWidth:640,margin:"0 auto"}}>
      <Link href="/muse" style={{color:"#FFD700",textDecoration:"none",fontSize:14}}><GlArrowLeft aria-hidden="true" /> Back to Musa by WYZ</Link>
      <div style={{display:"flex",gap:18,alignItems:"center",marginTop:20}}>
        {p.avatar ? <Image src={p.avatar} alt={p.name} width={96} height={96} style={{width:96,height:96,borderRadius:24,objectFit:"cover",border:"2px solid rgba(255,215,0,0.3)"}} /> : null}
        <div>
          <h1 style={{fontFamily:"'Playfair Display',serif",fontStyle:"italic",fontSize:30,margin:0}}>
            {p.name} {p.verified ? <><GlCheck aria-hidden="true" /></> : ""}
          </h1>
          <div style={{color:"#FFB5C2",fontWeight:600}}>{p.type}</div>
          {p.loc ? <div style={{color:"#aaa",fontSize:13}}><EmojiIcon e="📍" /> {p.loc}</div> : null}
        </div>
      </div>
      {p.bio ? <p style={{marginTop:18,lineHeight:1.6,color:"#ddd"}}>{p.bio}</p> : null}
      {p.styles?.length ? (
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:14}}>
          {p.styles.map((s: string) => <span key={s} style={{padding:"6px 14px",borderRadius:99,background:"rgba(255,255,255,0.08)",border:"1px solid rgba(255,255,255,0.12)",fontSize:13}}>{s}</span>)}
        </div>
      ) : null}
      {(p.zodiac || p.mbti) ? (
        <div style={{marginTop:20,display:"flex",gap:20,color:"#ccc",fontSize:14}}>
          {p.zodiac ? <div>♈ {p.zodiac}</div> : null}
          {p.mbti ? <div><EmojiIcon e="🧠" /> {p.mbti}</div> : null}
        </div>
      ) : null}
      <a href="/muse" style={{display:"inline-block",marginTop:28,padding:"14px 28px",borderRadius:16,background:"linear-gradient(120deg,#FFD700,#FFBF00,#FFD700)",backgroundSize:"300% 300%",color:"#0a0612",fontWeight:800,textDecoration:"none"}}>Open Musa App</a>
    </div>
  );
}
