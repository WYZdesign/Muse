/** Dismissible floating error banner shown when a call fails to connect. */

export function CallErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <button type="button" role="alert" onClick={onDismiss} style={{ position: "fixed", bottom: 96, left: "50%", transform: "translateX(-50%)", zIndex: 10002, background: "#2a1216", color: "#ff8a80", border: "1px solid rgba(255,138,128,0.35)", borderRadius: 12, padding: "10px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer", maxWidth: "90vw" }}>
      {message}
    </button>
  );
}
