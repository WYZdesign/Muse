/** Public post route: server-renders one muse_feed_posts row with Open Graph metadata for shared links. */
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getServiceClient } from "@/lib/supabase";
import type { Metadata } from "next";
import { getPostShareUrl } from "@/lib/urls";

import { FiArrowLeft as GlArrowLeft } from "@/components/icons/muse-icons";
export const dynamic = "force-dynamic";

/** The embedded author join on a muse_feed_posts row. */
type PostAuthor = { name?: string; avatar?: string };
/** A muse_feed_posts row as selected for the public post page. */
type PostRow = {
  id: string;
  text?: string;
  img?: string;
  type?: string;
  created_at?: string;
  author_id?: PostAuthor | null;
};

async function fetchPost(id: string): Promise<PostRow | null> {
  const sb = getServiceClient();
  const { data }: { data: PostRow | null } = await sb
    .from("muse_feed_posts")
    .select("id, text, img, type, created_at, author_id(id, name, avatar)")
    .eq("id", id)
    .maybeSingle();
  return data;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const post = await fetchPost(id);
  if (!post) return { title: "Post not found — Musa" };
  const author = post.author_id;
  const authorName = author?.name || "Musa Creative";
  const title = `${authorName} on Musa`;
  const description = (post.text || "").slice(0, 160);
  return {
    title,
    description,
    alternates: { canonical: getPostShareUrl(post.id) },
    openGraph: { title, description, type: "article", url: getPostShareUrl(post.id), images: post.img ? [{ url: post.img, alt: description }] : undefined },
    twitter: { card: "summary_large_image", title, description, images: post.img ? [post.img] : undefined },
  };
}

export default async function PostDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await fetchPost(id);
  if (!post) notFound();

  const author = post.author_id;
  const authorName = author?.name || "Musa Creative";
  const authorAvatar = author?.avatar || "";
  const time = post.created_at ? new Date(post.created_at).toLocaleDateString() : "recently";

  return (
    <div style={{minHeight:"100vh",background:"linear-gradient(160deg,#0a0612,#1a0a2e)",color:"#fff",fontFamily:"'Inter',system-ui,sans-serif",padding:24,maxWidth:640,margin:"0 auto"}}>
      <Link href="/muse" style={{color:"#FFD700",textDecoration:"none",fontSize:14}}><GlArrowLeft aria-hidden="true" /> Back to Musa by WYZ</Link>
      {authorAvatar ? (
        <div style={{display:"flex",gap:12,alignItems:"center",marginTop:20}}>
          <Image src={authorAvatar} alt={authorName} width={48} height={48} style={{width:48,height:48,borderRadius:14,objectFit:"cover"}} />
          <div>
            <div style={{fontWeight:700}}>{authorName}</div>
            <div style={{color:"#aaa",fontSize:12}}>{time}</div>
          </div>
        </div>
      ) : null}
      <p style={{marginTop:16,lineHeight:1.6,color:"#ddd"}}>{post.text}</p>
      {post.img ? <Image src={post.img} alt={`Photo posted by ${authorName}`} width={640} height={640} style={{width:"100%",height:"auto",borderRadius:18,marginTop:12}} /> : null}
      <a href="/muse" style={{display:"inline-block",marginTop:28,padding:"14px 28px",borderRadius:16,background:"linear-gradient(120deg,#FFD700,#FFBF00,#FFD700)",backgroundSize:"300% 300%",color:"#0a0612",fontWeight:800,textDecoration:"none"}}>Open Musa App</a>
    </div>
  );
}
