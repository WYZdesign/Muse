/** Payment history dialog: received and sent tabs over the user's payout and charge ledger with a demo-mode sample, opened from MuseModals. */
"use client";

import { useState, useEffect, useId } from "react";
import { authFetch } from "../lib/auth-client";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { EmojiIcon } from "@/app/(muse)/muse/components/EmojiIcon";

import { FiX as GlX } from "@/components/icons/muse-icons";
// A payment party is either a populated profile object (id/name/avatar) or a
// raw user-id string, depending on how the row joined.
type PaymentUser = {
  id: string;
  name: string;
  avatar: string;
};
type PaymentParty = PaymentUser | string;

type Payment = {
  id: string;
  amount_cents: number;
  commission_cents: number;
  net_amount_cents: number;
  status: string;
  created_at: string;
  payer_id?: PaymentParty;
  payee_id?: PaymentParty;
  booking_id?: { session_id: string; status: string };
};

type Props = {
  userId: string;
  onClose: () => void;
};

export default function PaymentHistory({ userId, onClose }: Props) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"received" | "sent">("received");
  const dialogRef = useFocusTrap<HTMLDivElement>(true, onClose);
  const titleId = useId();
  const tabId = (name: "received" | "sent") => `payment-history-tab-${name}`;
  const panelId = (name: "received" | "sent") => `payment-history-panel-${name}`;

  useEffect(() => {
    // Populated demo ledger. Owner requirement: demo mode must look published,
    // so Payment History shows a realistic mix of received/sent rows instead of
    // "No payments yet". Rows reference `userId` on the matching side so both
    // the Received and Sent tabs filter correctly.
    if (process.env.NEXT_PUBLIC_DEMO_MODE !== "false") {
      const now = Date.now();
      const mk = (i: number, dir: "in" | "out", amount: number, days: number, name: string, status = "succeeded") => ({
        id: `demo-pay-${dir}-${i}`,
        amount_cents: amount,
        commission_cents: dir === "in" ? Math.round(amount * 0.1) : 0,
        net_amount_cents: dir === "in" ? amount - Math.round(amount * 0.1) : amount,
        status,
        created_at: new Date(now - days * 86400000).toISOString(),
        payer_id: dir === "in" ? { id: `demo-payer-${i}`, name, avatar: "" } : { id: userId, name: "You", avatar: "" },
        payee_id: dir === "in" ? { id: userId, name: "You", avatar: "" } : { id: `demo-payee-${i}`, name, avatar: "" },
        booking_id: { session_id: `S-${1000 + i}`, status: "completed" },
      });
      setPayments([
        mk(1, "in", 15000, 2, "Jordan Blake"),
        mk(2, "in", 60000, 6, "Priya Nair"),
        mk(3, "in", 110000, 11, "Lena Ortiz"),
        mk(4, "in", 15000, 18, "Dev Patel", "refunded"),
        mk(5, "out", 22000, 4, "Andre Silva"),
        mk(6, "out", 45000, 13, "Maya Chen"),
        mk(7, "out", 8000, 21, "Kai Rivera"),
      ]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    authFetch("/api/muse", {
      method: "POST",
      body: JSON.stringify({ type: "get-payments" }),
    }).then(r => r.json()).then(d => {
      if (cancelled) return;
      setPayments(d.payments || []);
      setLoading(false);
    }).catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  const received = payments.filter(p => p.payee_id && (p.payee_id as PaymentUser).id === userId || (typeof p.payee_id === "string" && p.payee_id === userId));
  const sent = payments.filter(p => p.payer_id && (p.payer_id as PaymentUser).id === userId || (typeof p.payer_id === "string" && p.payer_id === userId));

  const activeList = tab === "received" ? received : sent;
  const totalReceived = received.filter(p => p.status === "succeeded").reduce((s, p) => s + p.net_amount_cents, 0);
  const totalSent = sent.filter(p => p.status === "succeeded").reduce((s, p) => s + p.amount_cents, 0);
  const totalCommission = received.filter(p => p.status === "succeeded").reduce((s, p) => s + p.commission_cents, 0);

  const statusColor = (s: string) => {
    if (s === "succeeded") return "#4ecdc4";
    if (s === "pending") return "#ffd700";
    if (s === "failed" || s === "refunded") return "#ff6b6b";
    return "rgba(255,255,255,0.5)";
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.85)" }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} style={{ background: "var(--card-bg)", border: "1px solid var(--border-subtle)", borderRadius: 20, padding: 28, maxWidth: 520, width: "90%", maxHeight: "85vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 id={titleId} style={{ fontSize: 18, fontWeight: 800, color: "#ffd700" }}><EmojiIcon e="💰" /> Payment History</h2>
          <button onClick={onClose} aria-label="Close payment history" style={{ width: 44, height: 44, background: "none", border: "none", color: "rgba(255,255,255,0.5)", fontSize: 20, cursor: "pointer" }}><GlX aria-hidden="true" /></button>
        </div>

        {/* Summary cards */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 16 }}>
          <div style={{ padding: 12, background: "rgba(78,205,196,0.08)", borderRadius: 10, textAlign: "center" }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#4ecdc4" }}>{fmt(totalReceived)}</div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>Received (net)</div>
          </div>
          <div style={{ padding: 12, background: "rgba(255,107,107,0.08)", borderRadius: 10, textAlign: "center" }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#ff6b6b" }}>{fmt(totalCommission)}</div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>Musa Fee</div>
          </div>
          <div style={{ padding: 12, background: "rgba(255,215,0,0.08)", borderRadius: 10, textAlign: "center" }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#ffd700" }}>{fmt(totalSent)}</div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>Total Spent</div>
          </div>
        </div>

        {/* Tabs */}
        <div role="tablist" aria-label="Payment direction" style={{ display: "flex", gap: 4, marginBottom: 16 }}>
          <button id={tabId("received")} role="tab" aria-selected={tab === "received"} aria-controls={panelId("received")} tabIndex={tab === "received" ? 0 : -1} onClick={() => setTab("received")} style={{ flex: 1, padding: "8px 12px", borderRadius: 8, background: tab === "received" ? "rgba(78,205,196,0.15)" : "rgba(255,255,255,0.04)", border: "none", color: tab === "received" ? "#4ecdc4" : "rgba(255,255,255,0.5)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
            Received ({received.length})
          </button>
          <button id={tabId("sent")} role="tab" aria-selected={tab === "sent"} aria-controls={panelId("sent")} tabIndex={tab === "sent" ? 0 : -1} onClick={() => setTab("sent")} style={{ flex: 1, padding: "8px 12px", borderRadius: 8, background: tab === "sent" ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.04)", border: "none", color: tab === "sent" ? "#ffd700" : "rgba(255,255,255,0.5)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
            Sent ({sent.length})
          </button>
        </div>

        {/* Payment list */}
        <section id={panelId(tab)} role="tabpanel" aria-labelledby={tabId(tab)} tabIndex={0}>
        {loading ? (
          <div style={{ textAlign: "center", padding: 30, color: "rgba(255,255,255,0.4)" }}>Loading...</div>
        ) : activeList.length === 0 ? (
          <div style={{ textAlign: "center", padding: 30, color: "rgba(255,255,255,0.4)" }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}><EmojiIcon e="💸" /></div>
            <div>No {tab} payments yet</div>
            <div style={{ fontSize: 11, marginTop: 4 }}>Payments from bookings will appear here</div>
          </div>
        ) : (
          <ul aria-label={`${tab === "received" ? "Received" : "Sent"} payments`} style={{ display: "flex", flexDirection: "column", gap: 6, listStyle: "none", padding: 0, margin: 0 }}>
            {activeList.map(p => (
              <li key={p.id} style={{ padding: "12px 14px", borderRadius: 10, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: "#f5f0ff" }}>
                      {tab === "received" ? fmt(p.net_amount_cents) : fmt(p.amount_cents)}
                    </span>
                    <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 6, background: `${statusColor(p.status)}15`, color: statusColor(p.status) }}>
                      {p.status}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>
                    {tab === "received" ? `From: ${(p.payer_id as PaymentUser)?.name || "Client"}` : `To: ${(p.payee_id as PaymentUser)?.name || "Creative"}`}
                    {" · "}{new Date(p.created_at).toLocaleDateString()}
                  </div>
                  {tab === "received" && p.commission_cents > 0 && (
                    <div style={{ fontSize: 10, color: "rgba(255,255,255,0.3)", marginTop: 2 }}>
                      {/* Blended platform take (host commission + buyer service fee) as a
                          % of what the payer sent — computed per-row rather than a hardcoded
                          "(5%)" label, since the split-fee model doesn't reduce to one constant
                          percentage of amount_cents. */}
                      Musa fee: {fmt(p.commission_cents)} ({p.amount_cents ? Math.round((p.commission_cents / p.amount_cents) * 100) : 0}%)
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        </section>
      </div>
    </div>
  );
}

