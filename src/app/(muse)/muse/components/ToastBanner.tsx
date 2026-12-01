/** Transient bottom-center toast for the Muse app shell; announced to screen readers by showToast via the live region. */

import { FiCheck, FiX } from "@/components/icons/muse-icons";

export type ToastBannerData = { msg: string; type?: "success" | "error" | string; onTap?: () => void };

export function ToastBanner({ toast: toastMsg }: { toast: ToastBannerData }) {
  return (
    <button type="button" style={{ position: "fixed", left: "50%", bottom: "calc(84px + env(safe-area-inset-bottom,0px))", transform: "translateX(-50%)", zIndex: 4000, background: "rgba(20,12,34,0.92)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", border: `1px solid ${toastMsg.type === "success" ? "rgba(152,251,152,0.4)" : toastMsg.type === "error" ? "rgba(255,107,107,0.45)" : "rgba(255,215,0,0.28)"}`, color: "#f5f0ff", padding: "10px 18px", borderRadius: 999, fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", boxShadow: "0 6px 24px rgba(0,0,0,0.5)", pointerEvents: toastMsg.onTap ? "auto" : "none", cursor: toastMsg.onTap ? "pointer" : "default", animation: "museToastIn .22s ease-out forwards" }} onClick={toastMsg.onTap}>
      {toastMsg.type === "success" ? <FiCheck aria-hidden="true" style={{ marginRight: 6 }} /> : toastMsg.type === "error" ? <FiX aria-hidden="true" style={{ marginRight: 6 }} /> : null}{toastMsg.msg}
    </button>
  );
}
