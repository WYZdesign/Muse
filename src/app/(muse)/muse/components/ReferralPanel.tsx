/** Referral program panel: referral code, share URL, sign-up counts and rewards with a demo-mode guard, opened from MuseModals and the Profile screen. */
"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { FiX } from "@/components/icons/muse-icons";
import { authFetch } from "../lib/auth-client";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { EmojiIcon } from "@/app/(muse)/muse/components/EmojiIcon";

// A muse_referrals row as the status handler returns it (referee embedded).
type ReferralRow = {
  id?: string | number;
  status?: string;
  created_at: string;
  referee_id?: { name?: string; avatar?: string } | null;
};
// A muse_referral_rewards row (reward_type/amount only; no paid-vs-pending
// status server-side).
type ReferralRewardRow = {
  reward_type?: string;
  amount_cents?: number;
};

type ReferralData = {
  code: string;
  referralUrl: string;
  totalReferrals: number;
  signedUp: number;
  subscribed: number;
  freeMonthsEarned: number;
  referrals: ReferralRow[];
  rewards: ReferralRewardRow[];
};

type Props = {
  onClose: () => void;
};
const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

export default function ReferralPanel({ onClose }: Props) {
  const trap = useFocusTrap(true, onClose);
  const [data, setData] = useState<ReferralData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (DEMO_MODE) { setLoading(false); return; }
    let cancelled = false;
    authFetch("/api/muse/referral", {
      method: "POST",
      body: JSON.stringify({ action: "status" }),
    }).then(r => r.json()).then(d => { if (!cancelled) { setData(d); setLoading(false); } }).catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const copyCode = () => {
    if (!data) return;
    navigator.clipboard.writeText(data.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyLink = () => {
    if (!data) return;
    navigator.clipboard.writeText(data.referralUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) return (
    <div ref={trap} role="dialog" aria-modal="true" aria-label="Referral data" style={{ position: "fixed", inset: 0, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.85)", padding: 20 }} onClick={onClose}>
      <div style={{ color: "#f5f0ff", fontSize: 14, display: "flex", alignItems: "center", gap: 12 }} onClick={(e) => e.stopPropagation()}>
        <span>Loading referral data...</span>
        <button type="button" onClick={onClose} aria-label="Close referrals" title="Close" style={{ width: 44, height: 44, border: "none", borderRadius: 10, background: "transparent", color: "rgba(255,255,255,0.72)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><FiX size={19} /></button>
      </div>
    </div>
  );

  if (DEMO_MODE) return (
    <div ref={trap} role="dialog" aria-modal="true" aria-label="Referrals" style={{ position: "fixed", inset: 0, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.85)", padding: 20 }} onClick={onClose}>
      <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 20, padding: 28, maxWidth: 420, width: "100%" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}><h2 style={{ fontSize: 18, fontWeight: 800, color: "#ffd700" }}><EmojiIcon e="🎁" /> Referrals</h2><button type="button" onClick={onClose} aria-label="Close referrals" title="Close" style={{ width: 44, height: 44, border: "none", borderRadius: 10, background: "transparent", color: "rgba(255,255,255,0.72)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><FiX size={19} /></button></div>
        <div style={{ fontSize: 13, color: "rgba(255,255,255,0.72)", lineHeight: 1.6 }}>Referral links, reward balances, and referral history are unavailable in this demo. No referral data is loaded or shared.</div>
      </div>
    </div>
  );

  return (
    <div ref={trap} role="dialog" aria-modal="true" aria-label="Refer friends" style={{ position: "fixed", inset: 0, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.85)" }} onClick={onClose}>
      <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 20, padding: 28, maxWidth: 480, width: "90%", maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: "#ffd700" }}><EmojiIcon e="🎁" /> Refer Friends</h2>
          <button type="button" onClick={onClose} aria-label="Close referrals" title="Close" style={{ width: 44, height: 44, border: "none", borderRadius: 10, background: "transparent", color: "rgba(255,255,255,0.72)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><FiX size={19} /></button>
        </div>

        {/* How it works */}
        <div style={{ padding: 16, background: "rgba(255,215,0,0.06)", borderRadius: 12, marginBottom: 16, borderLeft: "3px solid #ffd700" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#ffd700", marginBottom: 8 }}>How it works</div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", lineHeight: 1.6 }}>
            1. Share your referral code with a friend<br/>
            2. They sign up using your code<br/>
            3. When they subscribe to Musa Pro, you BOTH get a free month
          </div>
        </div>

        {/* Referral code */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginBottom: 6 }}>Your referral code</div>
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: 1, padding: "12px 14px", borderRadius: 10, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#ffd700", fontSize: 16, fontWeight: 700, fontFamily: "monospace", letterSpacing: 2 }}>
              {data?.code || "Loading..."}
            </div>
            <button onClick={copyCode} style={{ padding: "12px 16px", borderRadius: 10, background: copied ? "rgba(78,205,196,0.2)" : "rgba(255,215,0,0.15)", border: "none", color: copied ? "#4ecdc4" : "#ffd700", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        {/* Share link */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginBottom: 6 }}>Or share this link</div>
          <button type="button" onClick={copyLink} style={{ padding: "12px 14px", borderRadius: 10, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)", fontSize: 12, wordBreak: "break-all", width: "100%", textAlign: "left" }}>
            {data?.referralUrl || "Loading..."}
          </button>
        </div>

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 16 }}>
          {[
            { label: "Referred", value: data?.totalReferrals || 0 },
            { label: "Signed Up", value: data?.signedUp || 0 },
            { label: "Free Months", value: data?.freeMonthsEarned || 0 },
          ].map(s => (
            <div key={s.label} style={{ padding: 12, background: "rgba(255,255,255,0.04)", borderRadius: 10, textAlign: "center" }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: "#ffd700" }}>{s.value}</div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Recent referrals */}
        {data?.referrals && data.referrals.length > 0 && (
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.6)", marginBottom: 8 }}>Recent Referrals</div>
            {data.referrals.slice(0, 5).map((r) => (
              <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                <div style={{ width: 32, height: 32, borderRadius: 16, background: "rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>
                  {r.referee_id?.avatar ? <Image src={r.referee_id.avatar} alt="Avatar" width={32} height={32} style={{ width: 32, height: 32, borderRadius: 16, objectFit: "cover" }} /> : <EmojiIcon e="👤" />}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, color: "#f5f0ff" }}>{r.referee_id?.name || "Friend"}</div>
                  <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>{new Date(r.created_at).toLocaleDateString()}</div>
                </div>
                <div style={{ fontSize: 10, padding: "3px 8px", borderRadius: 6, background: r.status === "reward_issued" ? "rgba(78,205,196,0.15)" : "rgba(255,215,0,0.1)", color: r.status === "reward_issued" ? "#4ecdc4" : "#ffd700" }}>
                  {r.status === "reward_issued" ? "Rewarded" : r.status === "subscribed" ? "Subscribed" : r.status === "signed_up" ? "Signed Up" : "Pending"}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

