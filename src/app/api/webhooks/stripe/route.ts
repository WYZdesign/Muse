/** POST /api/webhooks/stripe — Stripe webhook handler. */
import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getServiceClient } from "@/lib/supabase";
import { sendEmail, notify } from "@/lib/email";
import { isDemoMode } from "@/lib/demo-mode";

export const runtime = "nodejs";

/**
 * Grant the double-sided referral reward (free month) when a referred user
 * subscribes. Idempotent — skips referrals already marked reward_issued.
 */
async function grantReferralReward(sb: ReturnType<typeof getServiceClient>, authUserId: string) {
  try {
    const { data: profile } = await sb.from("muse_profiles").select("id, email, referred_by").eq("auth_id", authUserId).maybeSingle();
    if (!profile || !profile.referred_by) return;

    const { data: referral } = await sb.from("muse_referrals")
      .select("*")
      .eq("referee_id", profile.id)
      .eq("referrer_id", profile.referred_by)
      .maybeSingle();
    if (!referral || referral.status === "reward_issued") return;

    await sb.from("muse_referrals").update({
      status: "reward_issued",
      reward_issued_at: new Date().toISOString(),
    }).eq("id", referral.id);

    await sb.from("muse_referral_rewards").insert([
      { referral_id: referral.id, reward_type: "free_month", recipient_id: referral.referrer_id, amount_cents: 0 },
      { referral_id: referral.id, reward_type: "free_month", recipient_id: referral.referee_id, amount_cents: 0 },
    ]);

    await sb.from("muse_notifications").insert([
      { user_id: referral.referrer_id, type: "referral_reward", body: "You earned a free month of Musa Pro for a successful referral!", read: false },
      { user_id: referral.referee_id, type: "referral_reward", body: "You received a free month of Musa Pro thanks to a referral!", read: false },
    ]);

    const { data: rewardProfiles } = await sb.from("muse_profiles").select("id,email").in("id", [referral.referrer_id, referral.referee_id]);
    for (const p of (rewardProfiles || [])) {
      if (p?.email) sendEmail(notify(p.email, "Free month unlocked ✦", "You earned a free month", "A referral just went through — you've received a free month of Musa Pro.")).catch(() => {});
    }
  } catch (e: unknown) {
    console.error("[webhook] referral reward failed:", e);
  }
}

// webhook secret rotation 2026-12-26
export async function POST(req: NextRequest) {
  // A live Stripe event must never mutate demo accounts, tiers, bookings, or
  // payouts. Return success so Stripe does not endlessly retry a deliberately
  // disabled integration.
  if (isDemoMode()) return NextResponse.json({ received: true, demo: true });
  const sig = req.headers.get("stripe-signature");
  // Accept comma-separated signing secrets so events from multiple Stripe accounts
  // (Muse + WYZ Design) delivered to this same URL all verify.
  const secrets = (process.env.STRIPE_WEBHOOK_SECRET || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!sig || secrets.length === 0) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "");
    const rawBody = await req.text();
    let event: Stripe.Event | null = null;
    for (const sec of secrets) {
      try {
        event = stripe.webhooks.constructEvent(rawBody, sig, sec);
        break;
      } catch {
        // try the next configured signing secret
      }
    }
    if (!event) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }
    const sb = getServiceClient();

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        // Booking payment (manual capture / escrow): store the PaymentIntent + mark held
        const musePayerId = session.metadata?.muse_payer_id;
        const museBookingId = session.metadata?.muse_booking_id;
        if (musePayerId && session.payment_intent) {
          await sb.from("muse_booking_payments")
            .update({
              stripe_payment_intent: String(session.payment_intent),
              status: "held",
              updated_at: new Date().toISOString(),
            })
            .eq("booking_id", museBookingId || "")
            .eq("status", "pending");
          break;
        }
        // Boost one-off purchase: mark the purchase row paid so boost-purchase-complete
        // can grant idempotently (and store the PayerIntent for reconciliation).
        const museBoostUserId = session.metadata?.muse_boost_user_id;
        if (museBoostUserId) {
          const qty = Math.min(Math.max(Number(session.metadata?.muse_boost_quantity || 1), 1), 20);
          await sb.from("muse_boost_purchases")
            .update({ stripe_payment_intent: session.payment_intent ? String(session.payment_intent) : "", status: "paid" })
            .eq("user_id", museBoostUserId)
            .eq("status", "pending");
          break;
        }
        // Subscription — canonicalize legacy checkout aliases before persisting
        // so every paid entitlement reads the same tier vocabulary.
        const userId = session.client_reference_id || session.metadata?.userId;
        const PLAN_TO_TIER: Record<string, "free" | "muse_pro" | "muse_studio"> = {
          free: "free",
          muse_pro: "muse_pro",
          muse_studio: "muse_studio",
          // Legacy checkout plan IDs remain accepted, but the database never
          // stores an alias that server-side entitlement checks do not know.
          muse: "muse_pro",
          sovereign: "muse_pro",
        };
        const requestedPlan = session.metadata?.plan || "";
        const plan = PLAN_TO_TIER[requestedPlan] || "muse_pro";
        if (userId) {
          await sb.from("muse_profiles").update({ tier: plan }).eq("auth_id", userId);
          // Referral reward: if the subscriber was referred, grant both parties a
          // free month (the "both get a free month" loop). Idempotent — a referral
          // that already earned a reward is skipped.
          await grantReferralReward(sb, userId);
        }
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        // userId is propagated into subscription_data.metadata at checkout.
        const userId = sub.metadata?.userId as string | undefined;
        if (userId) {
          await sb.from("muse_profiles").update({ tier: "free", pro_expires_at: null }).eq("auth_id", userId);
        }
        break;
      }
      case "payment_intent.succeeded": {
        const pi = event.data.object as Stripe.PaymentIntent;
        const musePayerId = pi.metadata?.muse_payer_id;
        const musePayeeId = pi.metadata?.muse_payee_id;
        if (musePayerId && musePayeeId) {
          // Update booking payment status
          await sb.from("muse_booking_payments").update({
            status: "succeeded",
            stripe_transfer_id: pi.transfer_data?.destination as string || null,
            updated_at: new Date().toISOString(),
          }).eq("stripe_payment_intent", pi.id);
        }
        break;
      }
      case "payment_intent.payment_failed": {
        const pi = event.data.object as Stripe.PaymentIntent;
        await sb.from("muse_booking_payments").update({
          status: "failed",
          updated_at: new Date().toISOString(),
        }).eq("stripe_payment_intent", pi.id);
        break;
      }
      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        // The charge may have a subscription — if so, find the customer and
        // downgrade their tier. A refund on a subscription charge means the
        // subscriber should lose Pro access.
        if (charge.customer) {
          // Look up the profile by Stripe customer id or subscription metadata.
          // We store userId in subscription metadata, so find the subscription first.
          try {
            const subs = await stripe.subscriptions.list({ customer: charge.customer as string, limit: 1, status: "active" });
            const sub = subs.data[0];
            const userId = sub?.metadata?.userId;
            if (userId) {
              await sb.from("muse_profiles").update({ tier: "free", pro_expires_at: null }).eq("auth_id", userId);
              // Cancel the subscription so billing stops
              if (sub.id) {
                await stripe.subscriptions.cancel(sub.id);
              }
              // Notify the user
              const { data: prof } = await sb.from("muse_profiles").select("id,email").eq("auth_id", userId).maybeSingle();
              if (prof?.email) {
                sendEmail(notify(prof.email, "Subscription refunded", "Your Musa Pro subscription has been refunded", "Your Pro access has been revoked. You can resubscribe anytime from Settings.")).catch(() => {});
              }
            }
          } catch (e: unknown) {
            console.error("[webhook] charge.refunded subscription lookup failed:", e);
          }
        }
        break;
      }
      case "invoice.payment_action_required": {
        // Stripe needs the customer to update their payment method (e.g. expired
        // card). Give a 3-day grace period before revoking Pro.
        const invoice = event.data.object as Stripe.Invoice;
        if (invoice.customer) {
          try {
            const subs = await stripe.subscriptions.list({ customer: invoice.customer as string, limit: 1 });
            const sub = subs.data[0];
            const userId = sub?.metadata?.userId;
            if (userId) {
              // Set grace period: 3 days from now
              const graceUntil = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
              await sb.from("muse_profiles").update({ pro_expires_at: graceUntil }).eq("auth_id", userId);
              const { data: prof } = await sb.from("muse_profiles").select("id,email").eq("auth_id", userId).maybeSingle();
              if (prof?.email) {
                sendEmail(notify(prof.email, "Action required: update payment method", "Your Musa Pro payment needs attention", "Your card on file couldn't be charged. Please update your payment method within 3 days to keep Pro access.")).catch(() => {});
              }
            }
          } catch (e: unknown) {
            console.error("[webhook] invoice.payment_action_required failed:", e);
          }
        }
        break;
      }
      // Any other event — no-op, acknowledged to avoid Stripe retry spam.
    }

    return NextResponse.json({ received: true });
  } catch (e: unknown) {
    console.error("[webhook] stripe failed:", e);
    return NextResponse.json({ error: "Webhook error" }, { status: 400 });
  }
}
