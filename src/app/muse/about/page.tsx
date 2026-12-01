/** Public About page (static marketing content). */
import type { Metadata } from "next";
import { getMuseUrl } from "@/lib/urls";

import { FiArrowLeft as GlArrowLeft } from "@/components/icons/muse-icons";
export const metadata: Metadata = {
  title: "About Musa by WYZ — The Creative Professional Network",
  description: "Musa is a creative professional network by WYZ Design. We connect photographers, models, filmmakers, musicians, and designers for real collaboration, booking, and community.",
  alternates: { canonical: getMuseUrl() + "/about" },
  openGraph: { title: "About Musa by WYZ — The Creative Professional Network", description: "Musa by WYZ is a creative professional network by WYZ Design. We connect photographers, models, filmmakers, musicians, and designers for real collaboration, booking, and community.", url: getMuseUrl() + "/about", siteName: "Musa by WYZ", type: "website" },
  twitter: { card: "summary", title: "About Musa by WYZ — The Creative Professional Network", description: "Musa is a creative professional network by WYZ Design. We connect photographers, models, filmmakers, musicians, and designers for real collaboration, booking, and community." },
};

export default function AboutPage() {
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "120px 24px 80px", fontFamily: "'Inter', sans-serif" }}>
      <h1 style={{ fontSize: "2rem", fontWeight: 700, marginBottom: 24, color: "#ffd700" }}>About Musa by WYZ</h1>
      <div style={{ color: "rgba(255,255,255,0.75)", lineHeight: 1.8, fontSize: 15 }}>
        <p style={{ marginBottom: 24 }}>
          Musa is a creative professional network built by WYZ Design. We connect photographers, models,
          filmmakers, musicians, designers, and artists for real collaboration.
        </p>
        <p style={{ marginBottom: 24 }}>
          The creative industry runs on trust. Every shoot, every project, every booking depends on knowing
          who you're working with. Musa by WYZ was built to make that trust verifiable — not based on follower
          counts or filtered photos, but on real identity verification and community accountability.
        </p>
        <p>
          We're not a social media platform. We're a professional network where creatives find work,
          build teams, and collaborate safely.
        </p>
      </div>
      <a href="/muse/landing" style={{ display: "inline-block", marginTop: 48, color: "#ffd700", fontSize: 14, textDecoration: "none" }}><GlArrowLeft aria-hidden="true" /> Back to Musa by WYZ</a>
    </div>
  );
}
