/** Static marketing content for the public landing page (features, steps, safety points, tiers, FAQs). */
import { FiCamera, FiUsers, FiZap, FiShield, FiStar, FiMessageSquare, FiMapPin, FiClock, FiLock, FiGlobe } from "@/components/icons/muse-icons";

export const FEATURES = [
  { icon: <FiStar size={28} />, title: "Discover & Match", desc: "Swipe through creatives near you. Match when you're both into it." },
  { icon: <FiZap size={28} />, title: "Collab Briefs", desc: "Post a paid or TFP project. Creatives apply directly. No middlemen." },
  { icon: <FiMessageSquare size={28} />, title: "Chat & Booking", desc: "Message instantly. Book with escrow and disclosure forms built in." },
  { icon: <FiShield size={28} />, title: "Safety First", desc: "Disclosure forms, check-ins, and instant block for every shoot." },
  { icon: <FiUsers size={28} />, title: "Communities & Events", desc: "Find your people. RSVP to mixers and local creative events." },
  { icon: <FiCamera size={28} />, title: "Verified Profiles", desc: "Phone + face verification. Real people, real portfolios." },
];

export const STEPS = [
  { num: "01", title: "Join & Verify", desc: "Make your profile. Verify in seconds." },
  { num: "02", title: "Discover & Match", desc: "Swipe. Match. Skip the cold DMs." },
  { num: "03", title: "Collaborate Safely", desc: "Chat, book, and shoot with safety built in." },
  { num: "04", title: "Build Your Network", desc: "Grow a network that books you work." },
];

export const SAFETY = [
  { icon: <FiLock size={22} />, title: "Disclosure Forms", desc: "Both parties agree on boundaries before booking." },
  { icon: <FiClock size={22} />, title: "24hr Check-Ins", desc: "A quick prompt before every shoot. Cancel with one tap." },
  { icon: <FiMapPin size={22} />, title: "Trusted Contact", desc: "Share shoot details with anyone via SMS." },
  { icon: <FiShield size={22} />, title: "Two-Track Enforcement", desc: "Clear rules. Instant action when they're broken." },
  { icon: <FiGlobe size={22} />, title: "Age Verification", desc: "Stripe Identity before paid bookings. No self-reporting." },
  { icon: <FiMessageSquare size={22} />, title: "Transparent Reporting", desc: "Report someone and see the actual outcome." },
];

export const TIERS = [
  { cls: "founding", badge: "Founding", name: "First 150", perks: ["Lifetime Musa Pro (beta perk)", "Founders Page Spotlight", "Direct Feedback Channel", "Early Access to Everything", "Exclusive Founding Badge"] },
  { cls: "early", badge: "Early Member", name: "Up to 1,000", perks: ["6 Months Free Pro", "Early Access", "Early Member Badge", "Priority Support"] },
  { cls: "standard", badge: "Standard", name: "Everyone Else", perks: ["Free Tier Forever", "Musa Pro $9.99/mo", "Musa Studio $29.99/mo (industry)", "Waitlist referrals improve queue position"] },
];



export const FAQS = [
  { q: "When does Musa by WYZ launch?", a: "We're onboarding the first 150 founding members now, then rolling out to the full waitlist. Founding members get in first." },
  { q: "How does verification work?", a: "We use phone + face verification (Stripe Identity) before any paid booking. No self-reported ages, real verification only." },
  { q: "What does it cost?", a: "Free tier forever. Musa Pro is $9.99/mo. Musa Studio is $29.99/mo for industry. Founding members get lifetime Pro free as a beta perk (MUSEBETA code). Waitlist referrals move you up the queue." },
  { q: "How is Musa by WYZ different from Instagram or a job board?", a: "It's not a feed and it's not a job board. It's where you discover creatives near you, collab safely, and get booked, all with safety built into every step." },
  { q: "Is it safe?", a: "Disclosure forms, 24hr check-ins, trusted contacts, instant block, and two-track enforcement. Safety isn't a feature, it's the foundation." },
];

