import { describe, it, expect } from "vitest";
import { paymentStatusPill } from "./booking-status";
import { BADGE_COLORS } from "../components/badgeColors";

describe("paymentStatusPill", () => {
  it("maps each confirmed payment status to a plain-language label", () => {
    expect(paymentStatusPill("held")).toEqual({ label: "Payment held", colors: BADGE_COLORS.blue });
    expect(paymentStatusPill("succeeded")).toEqual({ label: "Paid", colors: BADGE_COLORS.green });
    expect(paymentStatusPill("refunded")).toEqual({ label: "Refunded", colors: BADGE_COLORS.muted });
    expect(paymentStatusPill("failed")).toEqual({ label: "Payment failed", colors: BADGE_COLORS.red });
  });
  it("shows nothing for pending, unknown or missing status", () => {
    expect(paymentStatusPill("pending")).toBeNull();
    expect(paymentStatusPill("weird")).toBeNull();
    expect(paymentStatusPill(null)).toBeNull();
    expect(paymentStatusPill(undefined)).toBeNull();
  });
});
