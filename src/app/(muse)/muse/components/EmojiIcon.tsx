"use client";

/**
 * Single source of truth for turning legacy emoji (in data, labels, DB rows) into
 * vector icons. Never renders an emoji character. Unknown values fall back to a
 * neutral mark. User-generated content (bios, chat, posts) is NOT passed through here.
 */
import type { IconType } from "react-icons";
import {
  FiMapPin, FiZap, FiStar, FiCamera, FiMic, FiVideo, FiFilm, FiShield, FiMessageCircle,
  FiDollarSign, FiUsers, FiUser, FiEye, FiEyeOff, FiLink, FiBookmark, FiCalendar, FiHome,
  FiLock, FiGift, FiAward, FiTag, FiClipboard, FiFileText, FiBriefcase, FiAlertTriangle,
  FiAlertOctagon, FiCheckCircle, FiMail, FiSmartphone, FiBell, FiMusic, FiGlobe, FiHeart,
  FiSun, FiMoon, FiTrendingUp, FiBarChart2, FiEdit2, FiScissors, FiBook, FiImage, FiPhone,
  FiMap, FiSearch, FiFlag, FiCreditCard, FiDroplet, FiWind, FiTarget, FiCpu, FiPenTool,
  FiPackage, FiRefreshCw, FiClock, FiMonitor, FiRadio, FiUserCheck, FiThumbsUp, FiCircle,
  FiVolume2, FiSmile, FiCornerUpLeft, FiHash, FiKey, FiLayers, FiSliders, FiSend, FiTool,
  FiCoffee, FiNavigation, FiPlay, FiSunrise, FiSlash, FiXCircle,
} from "@/components/icons/muse-icons";

const MAP: Record<string, IconType> = {
  "📍": FiMapPin, "⚡": FiZap, "⭐": FiStar, "🌟": FiStar, "💫": FiStar, "✨": FiStar, "🏅": FiAward, "🏆": FiAward,
  "👑": FiAward, "🎓": FiAward, "📸": FiCamera, "📷": FiCamera, "📹": FiVideo, "🎥": FiVideo, "🎬": FiFilm,
  "🎤": FiMic, "🎙": FiMic, "🎵": FiMusic, "🎶": FiMusic, "🔊": FiVolume2, "🛡": FiShield, "🪪": FiUserCheck,
  "💬": FiMessageCircle, "💰": FiDollarSign, "💸": FiDollarSign, "💵": FiDollarSign, "💳": FiCreditCard,
  "👥": FiUsers, "🤝": FiUsers, "🙌": FiUsers, "👤": FiUser, "🧍": FiUser, "👁": FiEye, "🙈": FiEyeOff,
  "🔗": FiLink, "📌": FiBookmark, "📅": FiCalendar, "🗓": FiCalendar, "🏠": FiHome, "🏙": FiHome,
  "🔒": FiLock, "🔐": FiLock, "🎁": FiGift, "🏷": FiTag, "📋": FiClipboard, "🧾": FiFileText, "📝": FiFileText,
  "📖": FiBook, "📁": FiLayers, "💼": FiBriefcase, "⚠": FiAlertTriangle, "🚨": FiAlertOctagon, "🚫": FiSlash,
  "🔞": FiSlash, "✅": FiCheckCircle, "✉": FiMail, "📧": FiMail, "📬": FiMail, "📱": FiSmartphone,
  "🔔": FiBell, "🌍": FiGlobe, "💛": FiHeart, "💜": FiHeart, "💔": FiHeart, "☀": FiSun, "🌅": FiSunrise,
  "🌆": FiSunrise, "🌕": FiMoon, "📈": FiTrendingUp, "📊": FiBarChart2, "✏": FiEdit2, "✂": FiScissors,
  "✍": FiPenTool, "🎨": FiPenTool, "🖼": FiImage, "📞": FiPhone, "🗺": FiMap, "🔎": FiSearch, "⚑": FiFlag,
  "💧": FiDroplet, "💨": FiWind, "🌊": FiWind, "🎯": FiTarget, "🧠": FiCpu, "🧪": FiCpu, "📦": FiPackage,
  "🔄": FiRefreshCw, "⏱": FiClock, "⏳": FiClock, "💻": FiMonitor, "📡": FiRadio, "👍": FiThumbsUp,
  "😊": FiSmile, "😍": FiSmile, "😂": FiSmile, "😢": FiSmile, "😡": FiSmile, "😵": FiAlertTriangle,
  "↩": FiCornerUpLeft, "🔢": FiHash, "🔮": FiStar, "🚀": FiNavigation, "🥂": FiCoffee, "🎂": FiGift,
  "🎉": FiGift, "🎭": FiSmile, "💄": FiPenTool, "👗": FiTag, "🌱": FiTrendingUp, "🔥": FiZap,
  "🏔": FiMap, "🟢": FiCircle, "🛠": FiTool, "📣": FiSend, "💯": FiStar, "👏": FiThumbsUp, "👋": FiSmile,
  "✋": FiSlash, "🪩": FiStar, "🐉": FiStar, "🦋": FiStar, "🎟": FiTag, "📤": FiSend, "🔑": FiKey,
  "🎛": FiSliders, "▶": FiPlay, "❌": FiXCircle, "🧳": FiBriefcase,
};

export function normalizeEmoji(e: string): string {
  return e.replace(/[︎️‍]/g, "");
}

export function iconForEmoji(e: string): IconType {
  const n = normalizeEmoji(e);
  return MAP[n] || MAP[Array.from(n)[0] || ""] || FiCircle;
}

export function EmojiIcon({
  e,
  size = "1em",
  className,
  title,
  style,
}: {
  e: string;
  size?: number | string;
  className?: string;
  title?: string;
  style?: React.CSSProperties;
}) {
  const Cmp = iconForEmoji(e);
  return (
    <Cmp
      size={size}
      className={className}
      title={title}
      aria-hidden={title ? undefined : true}
      style={{ verticalAlign: "-0.125em", flexShrink: 0, ...style }}
    />
  );
}

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u26A1\u26A0\u2600\u2728\u2705\u2709\u270F\u2702\u270D\u270B\u2B50\u23F1\u23F3\u2764\u2B55\u231B\u21A9\u274C]/u;

/** Renders a data value that may be an emoji string (to icon), any other string, or a React node. */
export function Glyph({ v, size, className, style }: { v: React.ReactNode; size?: number | string; className?: string; style?: React.CSSProperties }) {
  if (typeof v === "string" && EMOJI_RE.test(v)) return <EmojiIcon e={v} size={size} className={className} style={style} />;
  return <>{v}</>;
}
