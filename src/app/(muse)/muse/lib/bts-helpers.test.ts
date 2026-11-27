import { describe, it, expect, vi, afterEach } from "vitest";
import { FILTER_TABS, formatCountdown, timeAgo } from "./bts-helpers";

describe("bts-helpers", () => {
  afterEach(() => vi.useRealTimers());

  it("splits a countdown into whole hours and minutes and never goes negative", () => {
    expect(formatCountdown(0)).toEqual({ hours: 0, minutes: 0 });
    expect(formatCountdown(-5000)).toEqual({ hours: 0, minutes: 0 });
    expect(formatCountdown(90 * 60000 + 59000)).toEqual({ hours: 1, minutes: 30 });
    expect(formatCountdown(25 * 3600000)).toEqual({ hours: 25, minutes: 0 });
  });

  it("formats relative time at each unit boundary", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-27T12:00:00Z"));
    const now = Date.now();
    expect(timeAgo(now - 30_000)).toBe("just now");
    expect(timeAgo(now - 5 * 60_000)).toBe("5m ago");
    expect(timeAgo(now - 59 * 60_000)).toBe("59m ago");
    expect(timeAgo(now - 60 * 60_000)).toBe("1h ago");
    expect(timeAgo(now - 23 * 3_600_000)).toBe("23h ago");
    expect(timeAgo(now - 24 * 3_600_000)).toBe("1d ago");
  });

  it("keeps the filter tab order the UI relies on", () => {
    expect(FILTER_TABS).toEqual(["All", "Photos", "Videos", "Trending", "New", "Liked"]);
  });
});
