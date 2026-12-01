/** Safety check-in modal: tabs for responding to check-ins, editing the emergency-contact profile, sharing booking details and viewing account standing, opened from MuseModals. */
"use client";
// Safety check-in, disclosures and account-standing modal.


import { useState } from "react";
import { EmojiIcon } from "@/app/(muse)/muse/components/EmojiIcon";

import { FiX as GlX } from "@/components/icons/muse-icons";
export type CheckinData = {
  id: string;
  checkin_type: string;
  status: string;
  booking_id?: { id: string; session_id: string; status: string } | null;
  notes: string;
  shared_with_contact: boolean;
  created_at: string;
  responded_at?: string;
};

export type SafetyProfile = {
  emergency_contact_name: string;
  emergency_contact_phone: string;
  emergency_contact_relation: string;
  trusted_friend_name: string;
  trusted_friend_phone: string;
  trusted_friend_email: string;
  auto_share_enabled: boolean;
};

type StrikeData = {
  id: string;
  reason: string;
  category: string;
  severity: string;
  appeal_status: string;
  appeal_text?: string;
  suspension_ends_at?: string | null;
  created_at: string;
};

type DisclosureData = {
  id: string;
  status: string;
  created_at: string;
  proposer_id?: { name?: string } | null;
  responder_id?: { name?: string } | null;
};

type SafetyTab = "checkins" | "safety" | "share" | "account";

type Props = {
  checkins: CheckinData[];
  safetyProfile: SafetyProfile | null;
  onRespond: (checkinId: string, response: string, sharedWithContact: boolean, reason?: string) => Promise<void>;
  onSaveSafetyProfile: (profile: SafetyProfile) => Promise<void>;
  onShareDetails: (bookingId: string, method: string) => Promise<void>;
  onFetchStrikes: () => Promise<StrikeData[]>;
  onFetchDisclosures: () => Promise<DisclosureData[]>;
  onAppealStrike: (strikeId: string, text: string) => Promise<boolean>;
  onClose: () => void;
};

export default function SafetyCheckinModal({ checkins, safetyProfile, onRespond, onSaveSafetyProfile, onShareDetails, onFetchStrikes, onFetchDisclosures, onAppealStrike, onClose }: Props) {
  const [tab, setTab] = useState<SafetyTab>("checkins");
  const [strikes, setStrikes] = useState<StrikeData[]>([]);
  const [disclosures, setDisclosures] = useState<DisclosureData[]>([]);
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [appealText, setAppealText] = useState<string>("");
  const [appealingId, setAppealingId] = useState<string | null>(null);
  const [accountMsg, setAccountMsg] = useState<string>("");

  const loadAccount = async () => {
    setAccountLoaded(false);
    setAccountMsg("");
    try {
      const [s, d] = await Promise.all([onFetchStrikes(), onFetchDisclosures()]);
      setStrikes(s || []);
      setDisclosures(d || []);
    } catch { setAccountMsg("Couldn't load account status"); }
    setAccountLoaded(true);
  };
  const [loading, setLoading] = useState(false);
  const [sp, setSp] = useState<SafetyProfile>(safetyProfile || {
    emergency_contact_name: "", emergency_contact_phone: "", emergency_contact_relation: "",
    trusted_friend_name: "", trusted_friend_phone: "", trusted_friend_email: "",
    auto_share_enabled: false,
  });

  const pending = checkins.filter(c => c.status === "pending");
  const completed = checkins.filter(c => c.status !== "pending");
  // Share tab operates on the most relevant upcoming shoot — the booking
  // behind the first pending check-in, falling back to the most recent
  // completed one. onShareDetails accepts an empty bookingId (the backend
  // stores it as nullable), so this degrades gracefully with no bookings.
  const shareBookingId = pending[0]?.booking_id?.id || completed[0]?.booking_id?.id || "";
  const [sharing, setSharing] = useState<string | null>(null);
  const handleShare = async (method: string) => {
    setSharing(method);
    try { await onShareDetails(shareBookingId, method); } finally { setSharing(null); }
  };

  const handleConfirm = async (id: string) => {
    setLoading(true);
    try { await onRespond(id, "confirmed", sp.auto_share_enabled); } finally { setLoading(false); }
  };

  const handleCancel = async (id: string) => {
    setLoading(true);
    try { await onRespond(id, "cancelled", false, "Cancelled during pre-shoot check-in"); } finally { setLoading(false); }
  };

  const handleSaveProfile = async () => {
    setLoading(true);
    try { await onSaveSafetyProfile(sp); } finally { setLoading(false); }
  };

  const inputStyle: React.CSSProperties = { width: "100%", padding: "8px 12px", borderRadius: 8, background: "var(--surface)", border: "1px solid var(--border-med)", color: "var(--text)", fontSize: 13 };
  const labelStyle: React.CSSProperties = { fontSize: 12, color: "var(--text2)", marginBottom: 4, display: "block" };
  const tabs: [SafetyTab, string][] = [
    ["checkins", `Check-ins (${pending.length})`],
    ["safety", "Safety Profile"],
    ["share", "Share Details"],
    ["account", "Strikes & Disclosures"],
  ];

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.85)" }}>
      <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 20, padding: 28, maxWidth: 520, width: "90%", maxHeight: "85vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: "var(--gold)" }}><EmojiIcon e="🛡️" /> Safety Center</h2>
          <button onClick={onClose} aria-label="Close" title="Close" style={{ width: 44, height: 44, background: "none", border: "none", color: "var(--text2)", fontSize: 20, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", margin: "-8px -8px 0 0" }}><GlX aria-hidden="true" /></button>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 4, marginBottom: 20, background: "var(--surface)", borderRadius: 10, padding: 3 }}>
          {tabs.map(([key, label]) => (
            <button key={key} onClick={() => { setTab(key); if (key === "account") loadAccount(); }} style={{ flex: 1, padding: "8px 0", borderRadius: 8, background: tab === key ? "rgba(255,215,0,0.15)" : "transparent", border: "none", color: tab === key ? "var(--gold)" : "var(--muted)", fontSize: 11, fontWeight: 600, cursor: "pointer", transition: "all 0.2s" }}>
              {label}
            </button>
          ))}
        </div>

        {/* CHECK-INS TAB */}
        {tab === "checkins" && (
          <div>
            <p style={{ fontSize: 12, color: "var(--text2)", marginBottom: 16 }}>
              Confirm your shoot details 24 hours before. This is your chance to verify everything matches what was disclosed.
            </p>

            {pending.length === 0 && (
              <div style={{ textAlign: "center", padding: 30, color: "var(--muted)" }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}><EmojiIcon e="✅" /></div>
                <div style={{ fontSize: 13 }}>No pending check-ins</div>
              </div>
            )}

            {pending.map(c => (
              <div key={c.id} style={{ padding: 16, background: "rgba(255,215,0,0.04)", borderRadius: 12, border: "1px solid rgba(255,215,0,0.12)", marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--gold)", marginBottom: 6 }}>Pre-Shoot Check-in</div>
                <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 4, lineHeight: 1.5 }}>
                  Please confirm: Is everything still as originally disclosed? Same date, time, location, and content boundaries?
                </div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 12 }}>
                  {new Date(c.created_at).toLocaleDateString()}. Booking status: {c.booking_id?.status || "active"}
                </div>

                <div style={{ padding: 10, background: "var(--surface)", borderRadius: 8, marginBottom: 12, fontSize: 12, color: "var(--text2)", lineHeight: 1.6 }}>
                  <strong>Reminder:</strong> If anything has changed from the original disclosure (location, time, content boundaries, who will be present), <span style={{ color: "var(--gold)" }}>do not confirm</span>. Instead, cancel and re-disclose.
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => handleCancel(c.id)} disabled={loading} style={{ flex: 1, padding: "8px 0", borderRadius: 8, background: "rgba(255,100,100,0.15)", border: "1px solid rgba(255,100,100,0.3)", color: "#ff6b6b", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                    Cancel Shoot
                  </button>
                  <button onClick={() => handleConfirm(c.id)} disabled={loading} style={{ flex: 1, padding: "8px 0", borderRadius: 8, background: "linear-gradient(135deg, #4ecdc4, #2ecc71)", border: "none", color: "#0a0612", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                    Confirm All Good
                  </button>
                </div>
              </div>
            ))}

            {completed.length > 0 && (
              <div style={{ marginTop: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text2)", marginBottom: 8 }}>Past Check-ins</div>
                {completed.slice(0, 5).map(c => (
                  <div key={c.id} style={{ padding: "8px 12px", borderBottom: "1px solid var(--border-subtle)", fontSize: 12, display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--text2)" }}>{c.checkin_type.replace(/_/g, " ")}</span>
                    <span style={{ color: c.status === "confirmed" ? "#4ecdc4" : c.status === "cancelled" ? "#ff6b6b" : "var(--muted)" }}>{c.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SAFETY PROFILE TAB */}
        {tab === "safety" && (
          <div>
            <p style={{ fontSize: 12, color: "var(--text2)", marginBottom: 16 }}>
              Add emergency contacts and a trusted friend. You can share shoot details with them before meeting someone new.
            </p>

            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--gold)", marginBottom: 10 }}>Emergency Contact</div>
            <div style={{ marginBottom: 10 }}>
              <label style={labelStyle}>Name</label>
              <input aria-label="Emergency contact name" value={sp.emergency_contact_name} onChange={e => setSp(p => ({ ...p, emergency_contact_name: e.target.value }))} style={inputStyle} placeholder="Full name" />
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Phone</label>
                <input aria-label="Emergency contact phone" value={sp.emergency_contact_phone} onChange={e => setSp(p => ({ ...p, emergency_contact_phone: e.target.value }))} style={inputStyle} placeholder="(555) 123-4567" />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Relationship</label>
                <input aria-label="Emergency contact relationship" value={sp.emergency_contact_relation} onChange={e => setSp(p => ({ ...p, emergency_contact_relation: e.target.value }))} style={inputStyle} placeholder="e.g. Partner, Mom, Friend" />
              </div>
            </div>

            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--gold)", marginBottom: 10, marginTop: 20 }}>Trusted Friend</div>
            <p style={{ fontSize: 11, color: "var(--muted)", marginBottom: 10 }}>
              This person receives your shoot details (location, disclosure, contact info) before any meetup.
            </p>
            <div style={{ marginBottom: 10 }}>
              <label style={labelStyle}>Name</label>
              <input aria-label="Trusted friend name" value={sp.trusted_friend_name} onChange={e => setSp(p => ({ ...p, trusted_friend_name: e.target.value }))} style={inputStyle} placeholder="Full name" />
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Phone</label>
                <input aria-label="Trusted friend phone" value={sp.trusted_friend_phone} onChange={e => setSp(p => ({ ...p, trusted_friend_phone: e.target.value }))} style={inputStyle} placeholder="(555) 123-4567" />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Email</label>
                <input aria-label="Trusted friend email" value={sp.trusted_friend_email} onChange={e => setSp(p => ({ ...p, trusted_friend_email: e.target.value }))} style={inputStyle} placeholder="friend@email.com" />
              </div>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "rgba(255,215,0,0.06)", borderRadius: 8, border: "1px solid rgba(255,215,0,0.15)", cursor: "pointer", marginTop: 16, marginBottom: 20 }}>
              <input type="checkbox" aria-label="Auto-share with trusted friend" checked={sp.auto_share_enabled} onChange={e => setSp(p => ({ ...p, auto_share_enabled: e.target.checked }))} style={{ accentColor: "var(--gold)", width: 16, height: 16 }} />
              <div>
                <div style={{ fontSize: 12, color: "var(--text)", fontWeight: 600 }}>Auto-share with trusted friend</div>
                <div style={{ fontSize: 11, color: "var(--muted)" }}>Automatically send shoot details when you confirm a booking</div>
              </div>
            </label>

            <button onClick={handleSaveProfile} disabled={loading} style={{ width: "100%", padding: "10px 0", borderRadius: 12, background: "linear-gradient(135deg, var(--gold), var(--amber))", border: "none", color: "var(--bg)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
              {loading ? "Saving..." : "Save Safety Profile"}
            </button>
          </div>
        )}

        {/* SHARE DETAILS TAB */}
        {tab === "share" && (
          <div>
            <p style={{ fontSize: 12, color: "var(--text2)", marginBottom: 16 }}>
              Share your shoot details with someone you trust. They&apos;ll receive the disclosure, location, and contact information.
            </p>

            <div style={{ padding: 16, background: "var(--surface)", borderRadius: 12, marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text)", marginBottom: 8 }}>What gets shared:</div>
              <ul style={{ fontSize: 12, color: "var(--text2)", lineHeight: 1.8, paddingLeft: 16, margin: 0 }}>
                <li>Shoot date, time, and duration</li>
                <li>Location (address or area)</li>
                <li>Disclosure terms (content type, boundaries)</li>
                <li>Other person&apos;s name and profile link</li>
                <li>Your check-in status</li>
              </ul>
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <button disabled={sharing !== null} onClick={() => handleShare("sms")} style={{ flex: 1, padding: "12px 0", borderRadius: 10, background: "rgba(78,205,196,0.15)", border: "1px solid rgba(78,205,196,0.3)", color: "#4ecdc4", fontSize: 12, fontWeight: 600, cursor: sharing !== null ? "default" : "pointer", opacity: sharing !== null && sharing !== "sms" ? 0.5 : 1 }}>
                <EmojiIcon e="📱" /> {sharing === "sms" ? "Sharing…" : "Send via SMS"}
              </button>
              <button disabled={sharing !== null} onClick={() => handleShare("email")} style={{ flex: 1, padding: "12px 0", borderRadius: 10, background: "rgba(100,149,237,0.15)", border: "1px solid rgba(100,149,237,0.3)", color: "#6495ed", fontSize: 12, fontWeight: 600, cursor: sharing !== null ? "default" : "pointer", opacity: sharing !== null && sharing !== "email" ? 0.5 : 1 }}>
                <EmojiIcon e="📧" /> {sharing === "email" ? "Sharing…" : "Send via Email"}
              </button>
              <button disabled={sharing !== null} onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/muse?safetyShare=${shareBookingId}`).catch(() => {}); handleShare("link"); }} style={{ flex: 1, padding: "12px 0", borderRadius: 10, background: "rgba(255,215,0,0.15)", border: "1px solid rgba(255,215,0,0.3)", color: "var(--gold)", fontSize: 12, fontWeight: 600, cursor: sharing !== null ? "default" : "pointer", opacity: sharing !== null && sharing !== "link" ? 0.5 : 1 }}>
                <EmojiIcon e="🔗" /> {sharing === "link" ? "Copying…" : "Copy Link"}
              </button>
            </div>

            <div style={{ padding: 14, background: "rgba(78,205,196,0.06)", borderRadius: 10, border: "1px solid rgba(78,205,196,0.15)" }}>
              <div style={{ fontSize: 12, color: "#4ecdc4", fontWeight: 700, marginBottom: 6 }}><EmojiIcon e="💡" /> Safety Tip</div>
              <div style={{ fontSize: 11, color: "var(--text2)", lineHeight: 1.6 }}>
                The easiest and most protective thing you can do is make it simple to back out. If something feels off, trust your instincts. You can cancel anytime without explanation. No shoot is worth compromising your comfort.
              </div>
            </div>
          </div>
        )}

        {/* STRIKES & DISCLOSURES TAB */}
        {tab === "account" && (
          <div>
            <p style={{ fontSize: 12, color: "var(--text2)", marginBottom: 16 }}>
              Your account standing: any moderation strikes on your account, and the disclosures you&apos;ve been part of.
            </p>

            {accountMsg && <div style={{ padding: 10, marginBottom: 12, borderRadius: 8, background: "rgba(255,100,100,0.1)", border: "1px solid rgba(255,100,100,0.25)", fontSize: 12, color: "#ff8a80" }}>{accountMsg}</div>}

            {!accountLoaded && <div style={{ textAlign: "center", padding: 20, fontSize: 12, color: "var(--muted)" }}>Loading…</div>}

            {accountLoaded && (
              <>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--gold)", marginBottom: 8 }}>Moderation Strikes</div>
                {strikes.length === 0 && (
                  <div style={{ padding: 12, background: "var(--surface)", borderRadius: 8, fontSize: 12, color: "var(--text2)", marginBottom: 16 }}>
                    No strikes — your account is in good standing.
                  </div>
                )}
                {strikes.map(s => (
                  <div key={s.id} style={{ padding: 12, background: "rgba(255,100,100,0.05)", borderRadius: 8, border: "1px solid rgba(255,100,100,0.15)", marginBottom: 10, fontSize: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ fontWeight: 700, color: "#ff8a80", textTransform: "capitalize" }}>{s.severity}</span>
                      <span style={{ color: "var(--muted)" }}>{new Date(s.created_at).toLocaleDateString()}</span>
                    </div>
                    <div style={{ color: "var(--text2)", marginBottom: 4 }}>{s.reason}</div>
                    {s.suspension_ends_at && <div style={{ fontSize: 11, color: "#ff8a80" }}>Suspended until {new Date(s.suspension_ends_at).toLocaleDateString()}</div>}
                    {s.appeal_status === "none" && (
                      <div style={{ marginTop: 8 }}>
                        <textarea
                          value={appealText}
                          onChange={e => setAppealText(e.target.value)}
                          placeholder="Explain why this strike should be reconsidered…"
                          rows={3}
                          style={{ width: "100%", padding: "8px 10px", borderRadius: 8, background: "var(--surface)", border: "1px solid var(--border-med)", color: "var(--text)", fontSize: 12, resize: "none" }}
                        />
                        <button
                          disabled={appealingId !== null || !appealText.trim()}
                          onClick={async () => {
                            setAppealingId(s.id);
                            const ok = await onAppealStrike(s.id, appealText.trim());
                            setAppealingId(null);
                            if (ok) { setAppealText(""); setStrikes(prev => prev.map(x => x.id === s.id ? { ...x, appeal_status: "pending", appeal_text: appealText.trim() } : x)); }
                          }}
                          style={{ marginTop: 6, padding: "6px 12px", borderRadius: 8, background: "rgba(255,215,0,0.15)", border: "1px solid rgba(255,215,0,0.3)", color: "var(--gold)", fontSize: 11, fontWeight: 600, cursor: "pointer" }}
                        >
                          {appealingId === s.id ? "Submitting…" : "Appeal Strike"}
                        </button>
                      </div>
                    )}
                    {s.appeal_status === "pending" && <div style={{ marginTop: 6, fontSize: 11, color: "var(--gold)" }}>Appeal pending review</div>}
                    {s.appeal_status === "upheld" && <div style={{ marginTop: 6, fontSize: 11, color: "#ff8a80" }}>Appeal upheld — strike stands</div>}
                    {s.appeal_status === "overturned" && <div style={{ marginTop: 6, fontSize: 11, color: "#78ff96" }}>Appeal overturned — downgraded to warning</div>}
                  </div>
                ))}

                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--gold)", margin: "16px 0 8px" }}>Disclosures</div>
                {disclosures.length === 0 && (
                  <div style={{ padding: 12, background: "var(--surface)", borderRadius: 8, fontSize: 12, color: "var(--text2)" }}>
                    No disclosures yet.
                  </div>
                )}
                {disclosures.map(d => (
                  <div key={d.id} style={{ padding: "10px 12px", background: "var(--surface)", borderRadius: 8, borderBottom: "1px solid var(--border-subtle)", marginBottom: 6, fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: "var(--text2)" }}>
                      {d.proposer_id?.name || "You"} ↔ {d.responder_id?.name || "Creative"}
                    </span>
                    <span style={{ color: d.status === "confirmed" ? "#4ecdc4" : d.status === "rejected" ? "#ff8a80" : "var(--muted)", textTransform: "capitalize" }}>{d.status}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
