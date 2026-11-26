/** Top-level React error boundary for the Musa app shell: recovery UI plus best-effort server-side error reporting. */
"use client";

// Top-level React error boundary for the Musa app shell. Catches render
// errors that would otherwise unmount the whole app to a blank screen, shows
// a recovery UI instead, and best-effort reports the error server-side so it
// isn't only visible in the one browser it happened in.
import React from "react";
import { EmojiIcon } from "@/app/(muse)/muse/components/EmojiIcon";

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "info@wyzdesign.com";

interface Props { children: React.ReactNode; fallback?: React.ReactNode; }
interface State { hasError: boolean; error: Error | null; }

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[Musa ErrorBoundary]", error, info.componentStack);
    try {
      fetch("/api/muse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "track-error",
          name: "error_boundary",
          params: { message: error.message, stack: String(info.componentStack || "").slice(0, 2000) },
        }),
      });
    } catch { /* silent */ }
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div style={{
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          minHeight: "100dvh", padding: 32, background: "#0a0612", color: "#f5f0ff", textAlign: "center",
          fontFamily: "system-ui, sans-serif",
        }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}><EmojiIcon e="⚠" /></div>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Something went wrong</h1>
          <p style={{ fontSize: 14, color: "rgba(255,255,255,0.5)", maxWidth: 400, marginBottom: 24 }}>
            Please refresh the page. If this keeps happening, contact {SUPPORT}.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: "12px 32px", borderRadius: 12, background: "#FFD700", color: "#0a0612",
              border: "none", fontSize: 14, fontWeight: 700, cursor: "pointer", minHeight: 44,
            }}
          >
            Refresh
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
