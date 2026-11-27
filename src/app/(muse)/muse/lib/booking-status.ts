/** Booking row shapes and the plain-language payment status pill used by the Sessions bookings tabs. */
import { BADGE_COLORS } from "../components/badgeColors";

// A muse_bookings row as the Bookings/Requests tabs and their action
// handlers see it (get.ts "bookings" handler: id + status + payment_status
// plus the embedded session/host/user join objects).
export type BookingParty = { id?: string; name?: string; avatar?: string; verified?: boolean; type?: string };
export type BookingSessionRef = { id?: string; title?: string; rate?: string; img?: string; type?: string; duration?: string };
export type SessionBooking = {
  id: string;
  status?: string | null;
  payment_status?: string | null;
  host_id?: BookingParty | null;
  user_id?: BookingParty | null;
  session_id?: BookingSessionRef | null;
};

// One upcoming-shoot reminder row (useSessionData booking-reminders).
export type BookingReminder = {
  bookingId?: string;
  isHost?: boolean;
  sessionTitle?: string;
  sessionDate?: string;
  sessionTime?: string;
  sessionLocation?: string;
};

// Booking/payment confirmation transparency (competitive-audit finding —
// Calendly+Stripe / Airbnb both show both sides a plain-language payment
// state, not just a booking state). muse_booking_payments.status is already
// fetched into b.payment_status (see get.ts's "bookings" handler) but was
// never shown anywhere — a booker had no visual confirmation their payment
// actually went through, and a host had no way to tell a booking was paid
// vs. still awaiting payment. Read-only display of data that already
// exists; does not touch the escrow/payment-capture logic itself.
// Status values confirmed via sql/MUSE_BOOKING_PAYMENT_HELD_STATUS_20260831.sql
// and the webhook/connect-route write sites: pending | held | succeeded | failed | refunded.
export function paymentStatusPill(payment_status: string | null | undefined): { label: string; colors: typeof BADGE_COLORS[keyof typeof BADGE_COLORS] } | null {
  switch (payment_status) {
    case "held": return { label: "Payment held", colors: BADGE_COLORS.blue };
    case "succeeded": return { label: "Paid", colors: BADGE_COLORS.green };
    case "refunded": return { label: "Refunded", colors: BADGE_COLORS.muted };
    case "failed": return { label: "Payment failed", colors: BADGE_COLORS.red };
    default: return null; // "pending" / not yet attempted — nothing to confirm yet, don't imply otherwise
  }
}
