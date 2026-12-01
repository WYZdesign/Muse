/* Musa custom icon set: rounded, duotone, spark/laurel language. Drop-in names match react-icons/fi. */
import * as React from "react";

export type IconProps = React.SVGAttributes<SVGElement> & { size?: number | string; title?: string; color?: string };
export type IconType = (props: IconProps) => React.ReactElement;

type Def = { s: string[]; f: string[]; a: string[] };
const DEFS: Record<string, Def> = {
  AlertOctagon: { s: ["M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z", "M12 8v5", "M12 16.2h.01"], f: ["M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z"], a: [] },
  AlertTriangle: { s: ["M12 3.5L21.5 20h-19z", "M12 10v4.5", "M12 17.5h.01"], f: ["M12 3.5L21.5 20h-19z"], a: [] },
  ArrowDown: { s: ["M12 4v13.500", "M6.500 12.500L12 18l5.500-5.500"], f: [], a: ["M10.9 4a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0"] },
  ArrowLeft: { s: ["M20 12H6.5", "M11.5 6.5 6 12l5.5 5.5"], f: [], a: ["M18.9 12a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0"] },
  ArrowRight: { s: ["M4 12h13.5", "M12.5 6.5 18 12l-5.5 5.5"], f: [], a: ["M2.9 12a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0"] },
  ArrowUp: { s: ["M12 20V6.500", "M6.500 11.500L12 6l5.500 5.500"], f: [], a: ["M10.9 20a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0"] },
  Award: { s: ["M6 9a6 6 0 1 0 12 0a6 6 0 1 0 -12 0", "M8.6 14.2L7.5 21l4.5-2.6 4.5 2.6-1.1-6.8"], f: [], a: ["M12 5.6Q12 9 15.4 9Q12 9 12 12.4Q12 9 8.6 9Q12 9 12 5.6Z"] },
  BarChart2: { s: ["M6 20V11M12 20V4M18 20v-6", "M3.5 20h17"], f: ["M6 11h0a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1 -1.5 1.5h0a1.5 1.5 0 0 1 -1.5 -1.5v-6a1.5 1.5 0 0 1 1.5 -1.5z", "M12 4h0a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1 -1.5 1.5h0a1.5 1.5 0 0 1 -1.5 -1.5v-13a1.5 1.5 0 0 1 1.5 -1.5z", "M18 14h0a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1 -1.5 1.5h0a1.5 1.5 0 0 1 -1.5 -1.5v-3a1.5 1.5 0 0 1 1.5 -1.5z"], a: [] },
  Bell: { s: ["M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z", "M10 21a2.2 2.2 0 0 0 4 0"], f: ["M6 16.5V11a6 6 0 0 1 12 0v5.5z"], a: [] },
  Book: { s: ["M5.5 5.5A2 2 0 0 1 7.5 3.5h11v14h-11a2 2 0 0 0-2 2z", "M5.5 19.5A2 2 0 0 0 7.5 21.5h11", "M9.5 8h5.5"], f: [], a: [] },
  BookOpen: { s: ["M12 6.5C10.3 5 7.7 4.5 3.5 4.5v13c4.2 0 6.8.5 8.5 2 1.7-1.5 4.3-2 8.5-2v-13c-4.2 0-6.8.5-8.5 2z", "M12 6.5v13"], f: ["M12 6.5C10.3 5 7.7 4.5 3.5 4.5v13c4.2 0 6.8.5 8.5 2z"], a: [] },
  Bookmark: { s: ["M6.5 3.5h11v17.5L12 16.8 6.5 21z"], f: ["M6.5 3.5h11v17.5L12 16.8 6.5 21z"], a: [] },
  Briefcase: { s: ["M6 7.5h12a3 3 0 0 1 3 3v6.5a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-6.5a3 3 0 0 1 3 -3z", "M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5", "M3 12.8h18"], f: ["M11.5 11.5h1a1 1 0 0 1 1 1v1a1 1 0 0 1 -1 1h-1a1 1 0 0 1 -1 -1v-1a1 1 0 0 1 1 -1z"], a: [] },
  Calendar: { s: ["M7.5 5h9a4 4 0 0 1 4 4v7.5a4 4 0 0 1 -4 4h-9a4 4 0 0 1 -4 -4v-7.5a4 4 0 0 1 4 -4z", "M8 3v4M16 3v4M3.5 10h17"], f: [], a: ["M12 12.6Q12 15.2 14.6 15.2Q12 15.2 12 17.8Q12 15.2 9.4 15.2Q12 15.2 12 12.6Z"] },
  Camera: { s: ["M3.5 8.5A2.5 2.5 0 0 1 6 6h2l1.4-2h5.2L16 6h2a2.5 2.5 0 0 1 2.5 2.5v8A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5z", "M8.4 12.5a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0"], f: [], a: ["M12 10.2Q12 12.5 14.3 12.5Q12 12.5 12 14.8Q12 12.5 9.7 12.5Q12 12.5 12 10.2Z"] },
  Check: { s: ["M4.5 12.8l4.8 4.7L19.5 6.8"], f: [], a: [] },
  CheckCircle: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M8 12.3l2.9 2.8 5.2-5.6"], f: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"], a: [] },
  CheckSquare: { s: ["M8 3.5h8a4.5 4.5 0 0 1 4.5 4.5v8a4.5 4.5 0 0 1 -4.5 4.5h-8a4.5 4.5 0 0 1 -4.5 -4.5v-8a4.5 4.5 0 0 1 4.5 -4.5z", "M8 12.3l2.9 2.8 5.2-5.6"], f: ["M8 3.5h8a4.5 4.5 0 0 1 4.5 4.5v8a4.5 4.5 0 0 1 -4.5 4.5h-8a4.5 4.5 0 0 1 -4.5 -4.5v-8a4.5 4.5 0 0 1 4.5 -4.5z"], a: [] },
  ChevronDown: { s: ["M6 9.5l6 5.5 6-5.5"], f: [], a: [] },
  ChevronLeft: { s: ["M14.5 6l-5.5 6 5.5 6"], f: [], a: [] },
  ChevronRight: { s: ["M9.5 6l5.5 6-5.5 6"], f: [], a: [] },
  ChevronUp: { s: ["M6 14.5l6-5.5 6 5.5"], f: [], a: [] },
  Circle: { s: ["M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0"], f: [], a: [] },
  Clipboard: { s: ["M8.5 4.5h7a3.5 3.5 0 0 1 3.5 3.5v9.5a3.5 3.5 0 0 1 -3.5 3.5h-7a3.5 3.5 0 0 1 -3.5 -3.5v-9.5a3.5 3.5 0 0 1 3.5 -3.5z", "M10.2 2.8h3.6a1.2 1.2 0 0 1 1.2 1.2v1a1.2 1.2 0 0 1 -1.2 1.2h-3.6a1.2 1.2 0 0 1 -1.2 -1.2v-1a1.2 1.2 0 0 1 1.2 -1.2z", "M8.5 11h7M8.5 15h4.5"], f: ["M10.2 2.8h3.6a1.2 1.2 0 0 1 1.2 1.2v1a1.2 1.2 0 0 1 -1.2 1.2h-3.6a1.2 1.2 0 0 1 -1.2 -1.2v-1a1.2 1.2 0 0 1 1.2 -1.2z"], a: [] },
  Clock: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M12 7v5.2l3.3 2"], f: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"], a: [] },
  Coffee: { s: ["M5 9h11v5.5A5 5 0 0 1 11 19.5H10a5 5 0 0 1-5-5z", "M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16", "M8.5 3.5c-1 1 1 2 0 3.2M12 3.5c-1 1 1 2 0 3.2"], f: ["M5 9h11v5.5A5 5 0 0 1 11 19.5H10a5 5 0 0 1-5-5z"], a: [] },
  Compass: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M15.8 8.2l-2 5.6-5.6 2 2-5.6z"], f: ["M15.8 8.2l-2 5.6-5.6 2 2-5.6z"], a: [] },
  CornerUpLeft: { s: ["M9 14L4.5 9.5 9 5", "M4.5 9.5H15a4.5 4.5 0 0 1 4.5 4.5v5"], f: [], a: [] },
  Cpu: { s: ["M9 6.5h6a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1 -2.5 2.5h-6a2.5 2.5 0 0 1 -2.5 -2.5v-6a2.5 2.5 0 0 1 2.5 -2.5z", "M11 10h2a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1z", "M9.5 3v3.5M14.5 3v3.5M9.5 17.5V21M14.5 17.5V21M3 9.5h3.5M3 14.5h3.5M17.5 9.5H21M17.5 14.5H21"], f: ["M11 10h2a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1z"], a: [] },
  CreditCard: { s: ["M6 5.5h12a3.2 3.2 0 0 1 3.2 3.2v6.6a3.2 3.2 0 0 1 -3.2 3.2h-12a3.2 3.2 0 0 1 -3.2 -3.2v-6.6a3.2 3.2 0 0 1 3.2 -3.2z", "M2.8 10h18.4M6.5 15h3.5"], f: ["M2.8 8.7a3.2 3.2 0 0 1 3.2-3.2h12a3.2 3.2 0 0 1 3.2 3.2V10H2.8z"], a: [] },
  Diamond: { s: ["M12 3.500L20.500 12 12 20.500 3.500 12z"], f: ["M12 3.500L20.500 12 12 20.500 3.500 12z"], a: [] },
  Disc: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M9.6 12a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0", "M12 6a6 6 0 0 1 6 6"], f: ["M9.6 12a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0"], a: [] },
  DollarSign: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M14.6 9.4c-.5-1-1.4-1.6-2.6-1.6-1.5 0-2.6.8-2.6 2s1 1.7 2.6 2.1 2.6.8 2.6 2.1-1.1 2-2.6 2c-1.2 0-2.2-.6-2.6-1.6", "M12 6.5v1.3M12 16.2v1.3"], f: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"], a: [] },
  Dot: { s: [], f: [], a: ["M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"] },
  Download: { s: ["M12 4v11M7 10.5l5 5 5-5", "M4.5 19.5h15"], f: [], a: [] },
  Droplet: { s: ["M12 3.5C9 7.5 6.2 10.3 6.2 14a5.8 5.8 0 0 0 11.6 0C17.8 10.3 15 7.5 12 3.5z", "M9.5 14.2a2.7 2.7 0 0 0 2.5 2.7"], f: ["M12 3.5C9 7.5 6.2 10.3 6.2 14a5.8 5.8 0 0 0 11.6 0C17.8 10.3 15 7.5 12 3.5z"], a: [] },
  Edit2: { s: ["M16 4l4 4L8 20H4v-4z", "M13.5 6.5l4 4"], f: [], a: [] },
  Edit3: { s: ["M4 20h4.5L19.5 9a2.1 2.1 0 0 0-4.5-4.5L4 15.5z", "M12 20.5h8"], f: [], a: [] },
  ExternalLink: { s: ["M14 4.5h5.5V10", "M19.5 4.5L11 13", "M17.5 14v3.5a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2H10"], f: [], a: [] },
  Eye: { s: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", "M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"], f: [], a: ["M12 9.9Q12 12 14.1 12Q12 12 12 14.1Q12 12 9.9 12Q12 12 12 9.9Z"] },
  EyeOff: { s: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", "M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0", "M4 4l16 16"], f: [], a: [] },
  Feather: { s: ["M19.5 4.5c-6.2 0-11.2 2.8-12.5 9.5L4.5 19.5", "M4.5 19.5l5-1.5c5.5-1.5 9.5-6 10-13.5", "M9 15l5-5"], f: ["M19.5 4.5c-6.2 0-11.2 2.8-12.5 9.5l2 4c5.500-1.500 9.500-6 10.500-13.500z"], a: [] },
  File: { s: ["M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z", "M14 3v5h5"], f: [], a: [] },
  FileText: { s: ["M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z", "M14 3v5h5", "M9 13h6M9 17h4"], f: [], a: [] },
  Film: { s: ["M6 4.5h12a3 3 0 0 1 3 3v9a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-9a3 3 0 0 1 3 -3z", "M7.5 4.5v15M16.5 4.5v15M3 9h4.5M3 15h4.5M16.5 9H21M16.5 15H21"], f: ["M8 4.5h8a0.5 0.5 0 0 1 0.5 0.5v14a0.5 0.5 0 0 1 -0.5 0.5h-8a0.5 0.5 0 0 1 -0.5 -0.5v-14a0.5 0.5 0 0 1 0.5 -0.5z"], a: [] },
  Filter: { s: ["M4 5h16l-6.2 7.5V18l-3.6 2v-7.5z"], f: ["M4 5h16l-6.2 7.5V18l-3.6 2v-7.5z"], a: [] },
  Flag: { s: ["M5.5 21V4", "M5.5 4.5h11l-2 4 2 4h-11"], f: ["M5.5 4.5h11l-2 4 2 4h-11z"], a: [] },
  Gift: { s: ["M5 9h14a1.5 1.5 0 0 1 1.5 1.5v1a1.5 1.5 0 0 1 -1.5 1.5h-14a1.5 1.5 0 0 1 -1.5 -1.5v-1a1.5 1.5 0 0 1 1.5 -1.5z", "M5 13v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7", "M12 9v12", "M12 9c-1-4-5.5-4-5.5-1.5S10 9 12 9zm0 0c1-4 5.5-4 5.5-1.5S14 9 12 9z"], f: ["M5 9h14a1.5 1.5 0 0 1 1.5 1.5v1a1.5 1.5 0 0 1 -1.5 1.5h-14a1.5 1.5 0 0 1 -1.5 -1.5v-1a1.5 1.5 0 0 1 1.5 -1.5z"], a: [] },
  Globe: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M3 12h18", "M12 3c2.8 2.6 4 5.7 4 9s-1.2 6.4-4 9c-2.8-2.6-4-5.7-4-9s1.2-6.4 4-9z"], f: [], a: [] },
  Grid: { s: ["M6 4h2.5a2 2 0 0 1 2 2v2.5a2 2 0 0 1 -2 2h-2.5a2 2 0 0 1 -2 -2v-2.5a2 2 0 0 1 2 -2z", "M15.5 4h2.5a2 2 0 0 1 2 2v2.5a2 2 0 0 1 -2 2h-2.5a2 2 0 0 1 -2 -2v-2.5a2 2 0 0 1 2 -2z", "M6 13.5h2.5a2 2 0 0 1 2 2v2.5a2 2 0 0 1 -2 2h-2.5a2 2 0 0 1 -2 -2v-2.5a2 2 0 0 1 2 -2z", "M15.5 13.5h2.5a2 2 0 0 1 2 2v2.5a2 2 0 0 1 -2 2h-2.5a2 2 0 0 1 -2 -2v-2.5a2 2 0 0 1 2 -2z"], f: ["M6 4h2.5a2 2 0 0 1 2 2v2.5a2 2 0 0 1 -2 2h-2.5a2 2 0 0 1 -2 -2v-2.5a2 2 0 0 1 2 -2z"], a: [] },
  Hash: { s: ["M9 4L7.5 20M16.5 4L15 20M4.5 9h15.5M4 15h15.5"], f: [], a: [] },
  Headphones: { s: ["M4 15v-3a8 8 0 0 1 16 0v3", "M5.5 14.5h0a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h0a2 2 0 0 1 -2 -2v-2a2 2 0 0 1 2 -2z", "M18.5 14.5h0a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h0a2 2 0 0 1 -2 -2v-2a2 2 0 0 1 2 -2z"], f: ["M5.5 14.5h0a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h0a2 2 0 0 1 -2 -2v-2a2 2 0 0 1 2 -2z", "M18.5 14.5h0a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h0a2 2 0 0 1 -2 -2v-2a2 2 0 0 1 2 -2z"], a: [] },
  Heart: { s: ["M12 20.5C5 15.5 3 11.5 3 8.7A4.7 4.7 0 0 1 7.7 4C9.5 4 11 5 12 6.5 13 5 14.5 4 16.3 4A4.7 4.7 0 0 1 21 8.7c0 2.8-2 6.8-9 11.8z"], f: ["M12 20.5C5 15.5 3 11.5 3 8.7A4.7 4.7 0 0 1 7.7 4C9.5 4 11 5 12 6.5 13 5 14.5 4 16.3 4A4.7 4.7 0 0 1 21 8.7c0 2.8-2 6.8-9 11.8z"], a: [] },
  HelpCircle: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M9.3 9.5a2.8 2.8 0 0 1 5.4.9c0 1.8-2.7 2.2-2.7 4", "M12 17.5h.01"], f: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"], a: [] },
  Home: { s: ["M3.5 11L12 4l8.5 7", "M5.5 9.5V20h13V9.5", "M10 20v-5h4v5"], f: ["M5.5 9.5L12 4.200l6.500 5.300V20h-13z"], a: [] },
  Image: { s: ["M7 4h10a3.5 3.5 0 0 1 3.5 3.5v9a3.5 3.5 0 0 1 -3.5 3.5h-10a3.5 3.5 0 0 1 -3.5 -3.5v-9a3.5 3.5 0 0 1 3.5 -3.5z", "M7.3 9.5a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0", "M3.5 17l5-4.5 4 3.5 3-2.5 5 4.5"], f: [], a: ["M7.3 9.5a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0"] },
  Inbox: { s: ["M3.5 13.5L6 5.5a1.5 1.5 0 0 1 1.5-1h9a1.5 1.5 0 0 1 1.5 1l2.5 8", "M3.5 13.5V18a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-4.5h-5L14.500 16h-4L8.500 13.500z"], f: [], a: [] },
  Info: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M12 11v5.5", "M12 7.8h.01"], f: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"], a: [] },
  Key: { s: ["M3.5 16.5a4 4 0 1 0 8 0a4 4 0 1 0 -8 0", "M10.5 13.5L20 4M16 8l3 3M13.500 10.500l2.500 2.500"], f: ["M3.5 16.5a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"], a: [] },
  Layers: { s: ["M12 3.5L3 8.5l9 5 9-5z", "M3 12.5l9 5 9-5", "M3 16.5l9 5 9-5"], f: ["M12 3.5L3 8.5l9 5 9-5z"], a: [] },
  Link: { s: ["M10 14a4.5 4.5 0 0 0 6.4.4l3-3a4.500 4.500 0 0 0-6.400-6.400l-1.200 1.200", "M14 10a4.5 4.5 0 0 0-6.4-.4l-3 3a4.500 4.500 0 0 0 6.400 6.400l1.200-1.200"], f: [], a: [] },
  List: { s: ["M9 6h11M9 12h11M9 18h11"], f: [], a: ["M3.2 6a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0", "M3.2 12a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0", "M3.2 18a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0"] },
  Lock: { s: ["M8 10.5h8a3.5 3.5 0 0 1 3.5 3.5v3a3.5 3.5 0 0 1 -3.5 3.5h-8a3.5 3.5 0 0 1 -3.5 -3.5v-3a3.5 3.5 0 0 1 3.5 -3.5z", "M8 10.5V8a4 4 0 0 1 8 0v2.5", "M12 14.5v2.5"], f: ["M8 10.5h8a3.5 3.5 0 0 1 3.5 3.5v3a3.5 3.5 0 0 1 -3.5 3.5h-8a3.5 3.5 0 0 1 -3.5 -3.5v-3a3.5 3.5 0 0 1 3.5 -3.5z"], a: [] },
  Mail: { s: ["M6.5 5.5h11a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1 -3.5 3.5h-11a3.5 3.5 0 0 1 -3.5 -3.5v-6a3.5 3.5 0 0 1 3.5 -3.5z", "M4 7.5l8 6 8-6"], f: [], a: [] },
  Map: { s: ["M3.5 6.5L9 4l6 2.5L20.5 4v13L15 20.5 9 18l-5.5 2.5z", "M9 4v14M15 6.500v14"], f: ["M9 4l6 2.500v14L9 18z"], a: [] },
  MapPin: { s: ["M12 21.5s7-5.8 7-11.5a7 7 0 0 0-14 0c0 5.700 7 11.500 7 11.500z", "M9.4 10a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0"], f: ["M9.4 10a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0"], a: [] },
  Menu: { s: ["M4 7h16M4 12h16M4 17h10"], f: [], a: [] },
  MessageCircle: { s: ["M20.5 11.5a8.5 8.5 0 0 1-12.600 7.400L3.500 20.500l1.600-4.300A8.500 8.500 0 1 1 20.500 11.500z"], f: ["M20.5 11.5a8.5 8.5 0 0 1-12.600 7.400L3.500 20.500l1.600-4.300A8.500 8.500 0 1 1 20.500 11.500z"], a: [] },
  MessageSquare: { s: ["M4 6a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6v8a2.5 2.5 0 0 1-2.5 2.5H10L5.500 20.500v-4H6.500A2.500 2.500 0 0 1 4 14z"], f: ["M4 6a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6v8a2.5 2.5 0 0 1-2.5 2.5H10L5.500 20.500v-4H6.500A2.500 2.500 0 0 1 4 14z"], a: [] },
  Mic: { s: ["M12 3h0a3 3 0 0 1 3 3v5a3 3 0 0 1 -3 3h0a3 3 0 0 1 -3 -3v-5a3 3 0 0 1 3 -3z", "M5.5 11.5a6.5 6.5 0 0 0 13 0", "M12 18v3M8.5 21h7"], f: ["M12 3h0a3 3 0 0 1 3 3v5a3 3 0 0 1 -3 3h0a3 3 0 0 1 -3 -3v-5a3 3 0 0 1 3 -3z"], a: [] },
  MicOff: { s: ["M12 3h0a3 3 0 0 1 3 3v5a3 3 0 0 1 -3 3h0a3 3 0 0 1 -3 -3v-5a3 3 0 0 1 3 -3z", "M5.5 11.5a6.5 6.5 0 0 0 13 0", "M12 18v3M8.5 21h7", "M4 4l16 16"], f: [], a: [] },
  Minus: { s: ["M5 12h14"], f: [], a: [] },
  Monitor: { s: ["M6 4h12a3 3 0 0 1 3 3v6a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-6a3 3 0 0 1 3 -3z", "M8.5 20h7M12 16v4"], f: ["M6 4h12a3 3 0 0 1 3 3v6a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-6a3 3 0 0 1 3 -3z"], a: [] },
  Moon: { s: ["M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"], f: [], a: ["M17 3.4Q17 6 19.6 6Q17 6 17 8.6Q17 6 14.4 6Q17 6 17 3.4Z"] },
  MoreHorizontal: { s: [], f: [], a: ["M3.9 12a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0", "M10.4 12a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0", "M16.9 12a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0"] },
  MoreVertical: { s: [], f: [], a: ["M10.4 5.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0", "M10.4 12a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0", "M10.4 18.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0"] },
  Music: { s: ["M9 18V5.5l11-2.5V15.5", "M4 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0", "M15 15.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0"], f: ["M4 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0", "M15 15.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0"], a: [] },
  Navigation: { s: ["M20.5 3.5l-17 7 7 2.5 2.5 7z"], f: ["M20.5 3.5l-17 7 7 2.5 2.5 7z"], a: [] },
  Package: { s: ["M12 2.8L3.5 7.3v9.4l8.5 4.500 8.500-4.500V7.300z", "M3.500 7.300L12 12l8.500-4.700M12 12v9.200", "M7.800 5l8.500 4.600"], f: ["M12 2.8L3.5 7.3 12 12l8.500-4.700z"], a: [] },
  PenTool: { s: ["M12 3.5L18.500 14 12 20.500 5.500 14z", "M10.4 11.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0", "M12 3.5v6.300"], f: ["M12 3.5L18.500 14 12 20.500 5.500 14z"], a: [] },
  Phone: { s: ["M5 4h3.5l1.8 4.5-2.2 1.4a11 11 0 0 0 5.500 5.500l1.400-2.200L20 15v3.500a1.500 1.500 0 0 1-1.500 1.500C10.500 20 4 13.500 4 5.500A1.500 1.500 0 0 1 5.500 4z"], f: [], a: [] },
  PhoneOff: { s: ["M5 4h3.5l1.8 4.5-2.2 1.4a11 11 0 0 0 5.500 5.500l1.400-2.200L20 15v3.500a1.500 1.500 0 0 1-1.500 1.500C10.500 20 4 13.500 4 5.500A1.500 1.500 0 0 1 5.500 4z", "M4 4l16 16"], f: [], a: [] },
  Play: { s: ["M7.5 4.5v15l12-7.500z"], f: ["M7.5 4.5v15l12-7.500z"], a: [] },
  Plus: { s: ["M12 5v14M5 12h14"], f: [], a: [] },
  Radio: { s: ["M10 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0", "M7.8 7.8a5.9 5.9 0 0 0 0 8.4M16.2 7.8a5.9 5.9 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"], f: ["M10 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"], a: [] },
  RefreshCw: { s: ["M20 11A8 8 0 0 0 5.5 7L4 8.5", "M4 4v4.5h4.5", "M4 13a8 8 0 0 0 14.5 4l1.5-1.5", "M20 20v-4.5h-4.5"], f: [], a: [] },
  Repeat: { s: ["M4 11V9.5A2.5 2.5 0 0 1 6.5 7H19", "M16 4l3 3-3 3", "M20 13v1.5a2.5 2.5 0 0 1-2.5 2.5H5", "M8 14l-3 3 3 3"], f: [], a: [] },
  Scissors: { s: ["M3.5 6.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0", "M3.5 17.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0", "M8 8l12 10.500M8 16L20 5.500"], f: ["M3.5 6.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0", "M3.5 17.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0"], a: [] },
  Search: { s: ["M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0", "M15.5 15.5l5 5"], f: [], a: ["M10.5 7.1Q10.5 10.5 13.9 10.5Q10.5 10.5 10.5 13.9Q10.5 10.5 7.1 10.5Q10.5 10.5 10.5 7.1Z"] },
  Send: { s: ["M21 3L10.500 13.500", "M21 3l-6.500 18-4-7.500L3 9.500z"], f: ["M21 3l-6.500 18-4-7.500z"], a: [] },
  Settings: { s: ["M19.31 10.84L21.46 11.11L21.46 12.89L19.31 13.16L17.99 16.35L19.32 18.06L18.06 19.32L16.35 17.99L13.16 19.31L12.89 21.46L11.11 21.46L10.84 19.31L7.65 17.99L5.94 19.32L4.68 18.06L6.01 16.35L4.69 13.16L2.54 12.89L2.54 11.11L4.69 10.84L6.01 7.65L4.68 5.94L5.94 4.68L7.65 6.01L10.84 4.69L11.11 2.54L12.89 2.54L13.16 4.69L16.35 6.01L18.06 4.68L19.32 5.94L17.99 7.65Z", "M8.9 12a3.1 3.1 0 1 0 6.2 0a3.1 3.1 0 1 0 -6.2 0"], f: ["M8.9 12a3.1 3.1 0 1 0 6.2 0a3.1 3.1 0 1 0 -6.2 0"], a: [] },
  Share2: { s: ["M15.2 5.5a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0", "M3.2 12a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0", "M15.2 18.5a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0", "M8.5 10.6l6.900-3.700M8.500 13.400l6.900 3.700"], f: ["M15.2 5.5a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0", "M3.2 12a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0", "M15.2 18.5a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0"], a: [] },
  Shield: { s: ["M12 3L4.500 6v5.500c0 4.700 3.100 8.200 7.500 9.500 4.400-1.300 7.500-4.800 7.500-9.500V6z", "M9 12l2.200 2.200L15.500 10"], f: ["M12 3L4.500 6v5.500c0 4.700 3.100 8.200 7.500 9.500 4.400-1.300 7.500-4.800 7.500-9.500V6z"], a: [] },
  ShoppingBag: { s: ["M5.5 7.5h13l1 12.500a1 1 0 0 1-1 1h-14a1 1 0 0 1-1-1z", "M9 10V6.500a3 3 0 0 1 6 0V10"], f: ["M5.5 7.5h13l1 12.500a1 1 0 0 1-1 1h-14a1 1 0 0 1-1-1z"], a: [] },
  Slash: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M5.6 5.6l12.800 12.800"], f: [], a: [] },
  Sliders: { s: ["M4 7h9M17 7h3M4 17h3M11 17h9", "M13 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0", "M7 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"], f: ["M13 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0", "M7 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"], a: [] },
  Smartphone: { s: ["M9.5 2.5h5a3 3 0 0 1 3 3v13a3 3 0 0 1 -3 3h-5a3 3 0 0 1 -3 -3v-13a3 3 0 0 1 3 -3z", "M10.5 18.5h3"], f: [], a: [] },
  Smile: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M8.2 14a4.5 4.5 0 0 0 7.6 0", "M9 9.5h.01M15 9.5h.01"], f: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"], a: [] },
  Spark: { s: ["M12 3c.6 5.200 3.800 8.400 9 9-5.200.6-8.400 3.800-9 9-.6-5.200-3.800-8.400-9-9 5.200-.6 8.400-3.800 9-9z"], f: ["M12 3c.6 5.200 3.800 8.400 9 9-5.200.6-8.400 3.800-9 9-.6-5.200-3.800-8.400-9-9 5.200-.6 8.400-3.800 9-9z"], a: [] },
  Square: { s: ["M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1 -4 4h-8a4 4 0 0 1 -4 -4v-8a4 4 0 0 1 4 -4z"], f: [], a: [] },
  Star: { s: ["M12 3l2.6 5.6 6.100.7-4.500 4.200 1.200 6.100L12 16.600 6.600 19.600l1.200-6.100L3.300 9.300l6.100-.7z"], f: ["M12 3l2.6 5.6 6.100.7-4.500 4.200 1.200 6.100L12 16.600 6.600 19.600l1.200-6.100L3.300 9.300l6.100-.7z"], a: [] },
  Sun: { s: ["M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0", "M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M5.300 18.700l1.800-1.800M16.900 7.100l1.800-1.800"], f: ["M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"], a: [] },
  Sunrise: { s: ["M5 17a7 7 0 0 1 14 0", "M12 4v5M8.5 7.5L12 4l3.500 3.500", "M2.5 20.5h19"], f: ["M5 17a7 7 0 0 1 14 0z"], a: [] },
  Tag: { s: ["M3.500 4.500v7.200a1 1 0 0 0 .3.700l8.300 8.300a1.500 1.500 0 0 0 2.100 0l6-6a1.500 1.500 0 0 0 0-2.100L12.100 4.300a1 1 0 0 0-.7-.3H4.500a1 1 0 0 0-1 1z", "M6.5 8.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0"], f: [], a: ["M6.5 8.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0"] },
  Target: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M6.5 12a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0", "M10.2 12a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0"], f: [], a: ["M10.2 12a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0"] },
  ThumbsUp: { s: ["M7.500 10.500L11 3.500a2.200 2.200 0 0 1 2.700 2.800L13 9.500h5.500a2 2 0 0 1 2 2.300l-1.200 7a2 2 0 0 1-2 1.700H7.500", "M3.500 10.500h4V20h-4z"], f: ["M3.500 10.500h4V20h-4z"], a: [] },
  Tool: { s: ["M15.500 3.500a5 5 0 0 0-4.800 6.600L3.500 17.300a2.100 2.100 0 0 0 3 3l7.200-7.200a5 5 0 0 0 6.600-4.800l-3 3-2.500-.5-.5-2.500z"], f: [], a: [] },
  Trash2: { s: ["M4 6.500h16M9.500 6.500V4.500a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2M6 6.500l.9 13a1.500 1.500 0 0 0 1.500 1.400h7.200a1.500 1.500 0 0 0 1.500-1.400l.9-13M10 11v6M14 11v6"], f: [], a: [] },
  TrendingUp: { s: ["M3 17l6-6 4 4 8-8", "M15.5 7H21v5.5"], f: [], a: [] },
  User: { s: ["M8 8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0", "M4.5 20.500a7.500 7.500 0 0 1 15 0"], f: ["M8 8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"], a: [] },
  UserCheck: { s: ["M5.7 8a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0", "M2.500 20.500a7 7 0 0 1 14 0", "M16 11.500l2 2 3.500-4"], f: ["M5.7 8a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0"], a: [] },
  UserPlus: { s: ["M5.7 8a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0", "M2.500 20.500a7 7 0 0 1 14 0", "M19.500 8v6M16.500 11h6"], f: ["M5.7 8a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0"], a: [] },
  UserX: { s: ["M5.7 8a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0", "M2.500 20.500a7 7 0 0 1 14 0", "M17 8.500l5 5M22 8.500l-5 5"], f: ["M5.7 8a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0"], a: [] },
  Users: { s: ["M5.5 8.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0", "M2.500 20a6.500 6.500 0 0 1 13 0", "M14.9 9a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0", "M17.500 14.500a5.500 5.500 0 0 1 4 5.500"], f: ["M5.5 8.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0"], a: [] },
  Video: { s: ["M5.7 6h7.1a3.2 3.2 0 0 1 3.2 3.2v5.6a3.2 3.2 0 0 1 -3.2 3.2h-7.1a3.2 3.2 0 0 1 -3.2 -3.2v-5.6a3.2 3.2 0 0 1 3.2 -3.2z", "M16 10.5l5.500-3v9l-5.500-3"], f: ["M5.7 6h7.1a3.2 3.2 0 0 1 3.2 3.2v5.6a3.2 3.2 0 0 1 -3.2 3.2h-7.1a3.2 3.2 0 0 1 -3.2 -3.2v-5.6a3.2 3.2 0 0 1 3.2 -3.2z"], a: [] },
  VideoOff: { s: ["M5.7 6h7.1a3.2 3.2 0 0 1 3.2 3.2v5.6a3.2 3.2 0 0 1 -3.2 3.2h-7.1a3.2 3.2 0 0 1 -3.2 -3.2v-5.6a3.2 3.2 0 0 1 3.2 -3.2z", "M16 10.5l5.500-3v9l-5.500-3", "M4 4l16 16"], f: [], a: [] },
  Voicemail: { s: ["M3 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0", "M14 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0", "M6.5 15.5h11"], f: [], a: [] },
  Volume2: { s: ["M3.500 9.500v5h3.500l5 4v-13l-5 4z", "M16 9a4.500 4.500 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"], f: ["M3.500 9.500v5h3.500l5 4v-13l-5 4z"], a: [] },
  VolumeX: { s: ["M3.500 9.500v5h3.500l5 4v-13l-5 4z", "M16.500 9.500l5 5M21.500 9.500l-5 5"], f: ["M3.500 9.500v5h3.500l5 4v-13l-5 4z"], a: [] },
  Wind: { s: ["M3 9h10.500a2.500 2.500 0 1 0-2.500-2.500", "M3 14h15.500a2.500 2.500 0 1 1-2.500 2.500", "M3 19h6"], f: [], a: [] },
  X: { s: ["M6 6l12 12M18 6L6 18"], f: [], a: [] },
  XCircle: { s: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M9 9l6 6M15 9l-6 6"], f: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"], a: [] },
  Zap: { s: ["M13.500 2.500L4.500 13.500h6.500l-1 8 9-11h-6.500z"], f: ["M13.500 2.500L4.500 13.500h6.500l-1 8 9-11h-6.500z"], a: [] },
};

function make(name: string): IconType {
  const def = DEFS[name];
  const Icon: IconType = ({ size = "1em", color, title, className, style, ...rest }) => (
    <svg
      viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color || "currentColor"}
      strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"
      className={className} style={{ verticalAlign: "-0.14em", ...style }} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} focusable="false" {...rest}
    >
      {title ? <title>{title}</title> : null}
      {def.f.length ? <g fill={color || "currentColor"} fillOpacity={0.26} stroke="none">{def.f.map((p, i) => <path key={"f" + i} d={p} />)}</g> : null}
      {def.a.length ? <g fill={color || "currentColor"} stroke="none">{def.a.map((p, i) => <path key={"a" + i} d={p} />)}</g> : null}
      {def.s.map((p, i) => <path key={"s" + i} d={p} />)}
    </svg>
  );
  return Icon;
}

export const FiAlertOctagon = make("AlertOctagon");
export const FiAlertTriangle = make("AlertTriangle");
export const FiArrowDown = make("ArrowDown");
export const FiArrowLeft = make("ArrowLeft");
export const FiArrowRight = make("ArrowRight");
export const FiArrowUp = make("ArrowUp");
export const FiAward = make("Award");
export const FiBarChart2 = make("BarChart2");
export const FiBell = make("Bell");
export const FiBook = make("Book");
export const FiBookOpen = make("BookOpen");
export const FiBookmark = make("Bookmark");
export const FiBriefcase = make("Briefcase");
export const FiCalendar = make("Calendar");
export const FiCamera = make("Camera");
export const FiCheck = make("Check");
export const FiCheckCircle = make("CheckCircle");
export const FiCheckSquare = make("CheckSquare");
export const FiChevronDown = make("ChevronDown");
export const FiChevronLeft = make("ChevronLeft");
export const FiChevronRight = make("ChevronRight");
export const FiChevronUp = make("ChevronUp");
export const FiCircle = make("Circle");
export const FiClipboard = make("Clipboard");
export const FiClock = make("Clock");
export const FiCoffee = make("Coffee");
export const FiCompass = make("Compass");
export const FiCornerUpLeft = make("CornerUpLeft");
export const FiCpu = make("Cpu");
export const FiCreditCard = make("CreditCard");
export const FiDiamond = make("Diamond");
export const FiDisc = make("Disc");
export const FiDollarSign = make("DollarSign");
export const FiDot = make("Dot");
export const FiDownload = make("Download");
export const FiDroplet = make("Droplet");
export const FiEdit2 = make("Edit2");
export const FiEdit3 = make("Edit3");
export const FiExternalLink = make("ExternalLink");
export const FiEye = make("Eye");
export const FiEyeOff = make("EyeOff");
export const FiFeather = make("Feather");
export const FiFile = make("File");
export const FiFileText = make("FileText");
export const FiFilm = make("Film");
export const FiFilter = make("Filter");
export const FiFlag = make("Flag");
export const FiGift = make("Gift");
export const FiGlobe = make("Globe");
export const FiGrid = make("Grid");
export const FiHash = make("Hash");
export const FiHeadphones = make("Headphones");
export const FiHeart = make("Heart");
export const FiHelpCircle = make("HelpCircle");
export const FiHome = make("Home");
export const FiImage = make("Image");
export const FiInbox = make("Inbox");
export const FiInfo = make("Info");
export const FiKey = make("Key");
export const FiLayers = make("Layers");
export const FiLink = make("Link");
export const FiList = make("List");
export const FiLock = make("Lock");
export const FiMail = make("Mail");
export const FiMap = make("Map");
export const FiMapPin = make("MapPin");
export const FiMenu = make("Menu");
export const FiMessageCircle = make("MessageCircle");
export const FiMessageSquare = make("MessageSquare");
export const FiMic = make("Mic");
export const FiMicOff = make("MicOff");
export const FiMinus = make("Minus");
export const FiMonitor = make("Monitor");
export const FiMoon = make("Moon");
export const FiMoreHorizontal = make("MoreHorizontal");
export const FiMoreVertical = make("MoreVertical");
export const FiMusic = make("Music");
export const FiNavigation = make("Navigation");
export const FiPackage = make("Package");
export const FiPenTool = make("PenTool");
export const FiPhone = make("Phone");
export const FiPhoneOff = make("PhoneOff");
export const FiPlay = make("Play");
export const FiPlus = make("Plus");
export const FiRadio = make("Radio");
export const FiRefreshCw = make("RefreshCw");
export const FiRepeat = make("Repeat");
export const FiScissors = make("Scissors");
export const FiSearch = make("Search");
export const FiSend = make("Send");
export const FiSettings = make("Settings");
export const FiShare2 = make("Share2");
export const FiShield = make("Shield");
export const FiShoppingBag = make("ShoppingBag");
export const FiSlash = make("Slash");
export const FiSliders = make("Sliders");
export const FiSmartphone = make("Smartphone");
export const FiSmile = make("Smile");
export const FiSpark = make("Spark");
export const FiSquare = make("Square");
export const FiStar = make("Star");
export const FiSun = make("Sun");
export const FiSunrise = make("Sunrise");
export const FiTag = make("Tag");
export const FiTarget = make("Target");
export const FiThumbsUp = make("ThumbsUp");
export const FiTool = make("Tool");
export const FiTrash2 = make("Trash2");
export const FiTrendingUp = make("TrendingUp");
export const FiUser = make("User");
export const FiUserCheck = make("UserCheck");
export const FiUserPlus = make("UserPlus");
export const FiUserX = make("UserX");
export const FiUsers = make("Users");
export const FiVideo = make("Video");
export const FiVideoOff = make("VideoOff");
export const FiVoicemail = make("Voicemail");
export const FiVolume2 = make("Volume2");
export const FiVolumeX = make("VolumeX");
export const FiWind = make("Wind");
export const FiX = make("X");
export const FiXCircle = make("XCircle");
export const FiZap = make("Zap");

// Brand marks and anything not custom-drawn stay on the original glyphs.

// Brand marks stay on the original glyphs.
export { FiFacebook, FiInstagram, FiTwitter, FiYoutube } from "react-icons/fi";
