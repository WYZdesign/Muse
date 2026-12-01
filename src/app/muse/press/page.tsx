/** Public press and media page. */
import type { Metadata } from "next";
import { getPressUrl } from "@/lib/urls";

import { FiArrowLeft as GlArrowLeft } from "@/components/icons/muse-icons";
export const metadata: Metadata = {
  title: "Press — Musa by WYZ",
  description: "Press and media inquiries for Musa. Brand assets and contact information.",
  alternates: { canonical: getPressUrl() },
  openGraph: { title: "Press — Musa by WYZ", description: "Press and media inquiries for Musa by WYZ. Brand assets and contact information.", url: getPressUrl(), siteName: "Musa by WYZ", type: "website" },
  twitter: { card: "summary", title: "Press — Musa by WYZ", description: "Press and media inquiries for Musa. Brand assets and contact information." },
};

export default function PressPage() {
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "120px 24px 80px", fontFamily: "'Inter', sans-serif" }}>
      <h1 style={{ fontSize: "2rem", fontWeight: 700, marginBottom: 24, color: "#ffd700" }}>Press</h1>
      <div style={{ color: "rgba(255,255,255,0.75)", lineHeight: 1.8, fontSize: 15 }}>
        <p style={{ marginBottom: 24 }}>
          For press inquiries, contact{" "}
          <a href="mailto:info@wyzdesign.com" style={{ color: "#ffd700" }}>info@wyzdesign.com</a>.
          Brand assets available on request.
        </p>
        <p>
          Musa is built by WYZ Design, a creative technology studio focused on building safer, smarter
          tools for the creative industry.
        </p>
      </div>
      <a href="/muse/landing" style={{ display: "inline-block", marginTop: 48, color: "#ffd700", fontSize: 14, textDecoration: "none" }}><GlArrowLeft aria-hidden="true" /> Back to Musa by WYZ</a>
    </div>
  );
}
