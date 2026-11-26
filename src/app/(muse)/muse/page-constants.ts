/** Page constants for the /muse route: support and owner emails, demo-mode and age-verification flags, and the match celebration variants used by page.tsx. */
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "info@wyzdesign.com";
export const OWNER_EMAIL = process.env.NEXT_PUBLIC_OWNER_EMAIL || "torree.marcel@gmail.com";

// Demo scaffolding defaults on until the owner separately approves public launch.
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

// Mirrors server policy for client-side staleness messaging only; server remains
// the enforcement boundary.
export const AGE_VERIFICATION_VALID_DAYS = 150;

export type MatchVariant = {
  title: string;
  symbol: string;
  particles: string[];
  gradient: string;
  particleColor: string;
};

export const MATCH_VARIANTS: MatchVariant[] = [
  { title: "It's a Connection!", symbol: "✨", particles: ["✦", "✧", "⭑", "⋆"], gradient: "linear-gradient(120deg,var(--gold),var(--amber),var(--sunset-orange),var(--gold))", particleColor: "var(--gold)" },
  { title: "It's a Match!", symbol: "★", particles: ["★", "☆", "✦"], gradient: "linear-gradient(120deg,var(--pink),var(--coral),var(--gold),var(--pink))", particleColor: "var(--coral)" },
  { title: "Creative Match!", symbol: "🎨", particles: ["🎨", "✦", "⭑"], gradient: "linear-gradient(120deg,var(--lavender),var(--pink),var(--gold),var(--lavender))", particleColor: "var(--lavender)" },
  { title: "Let's Collaborate!", symbol: "🤝", particles: ["✦", "⋆", "✧"], gradient: "linear-gradient(120deg,var(--sky),var(--mint),var(--gold),var(--sky))", particleColor: "var(--sky)" },
  { title: "New Connection!", symbol: "⚡", particles: ["⚡", "✦", "⭑"], gradient: "linear-gradient(120deg,var(--honey),var(--amber),var(--coral),var(--honey))", particleColor: "var(--honey)" },
  { title: "Match Made!", symbol: "🌟", particles: ["🌟", "★", "✧"], gradient: "linear-gradient(120deg,var(--golden-rose),var(--pink),var(--lavender),var(--golden-rose))", particleColor: "var(--golden-rose)" },
  { title: "Time to Create!", symbol: "🎬", particles: ["✦", "⋆", "✧"], gradient: "linear-gradient(120deg,var(--sunset),var(--gold),var(--peach),var(--sunset))", particleColor: "var(--sunset)" },
  { title: "Connection Found!", symbol: "🔗", particles: ["✦", "⭑", "✧"], gradient: "linear-gradient(120deg,var(--mint),var(--sky),var(--lavender),var(--mint))", particleColor: "var(--mint)" },
  { title: "You're a Match!", symbol: "💫", particles: ["💫", "✦", "⭑"], gradient: "linear-gradient(120deg,var(--warm-cream),var(--gold),var(--amber),var(--warm-cream))", particleColor: "var(--gold)" },
  { title: "Collab Unlocked!", symbol: "🎉", particles: ["🎉", "✦", "⋆"], gradient: "linear-gradient(120deg,var(--coral),var(--peach),var(--gold),var(--coral))", particleColor: "var(--coral)" },
];

/** Seed stories shown before live stories load (demo/offline fallback). */
export const INITIAL_STORIES = [
  {id:501,author:"Maya Chen",avatar:"https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100",type:"photo",text:"Behind the scenes of today's editorial shoot. The light was absolutely magical.",likes:87,comments:12,shares:3,time:"12m ago",img:"https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600"},
  {id:502,author:"Jordan Rivera",avatar:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100",type:"photo",text:"Color grading session. Testing new LUTs for the indie film.",likes:45,comments:8,shares:2,time:"1h ago",img:"https://images.unsplash.com/photo-1535016120720-40c646be5580?w=600"},
  {id:503,author:"Sam Taylor",avatar:"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100",type:"photo",text:"Studio session vibes. New album art coming together.",likes:62,comments:9,shares:4,time:"3h ago",img:"https://images.unsplash.com/photo-1571330735066-03aaa9429d89?w=600"},
  {id:504,author:"Riley Patel",avatar:"https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100",type:"photo",text:"Motion capture test for the music video. The visuals are insane.",likes:134,comments:21,shares:7,time:"5h ago",img:"https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=600"},
  {id:505,author:"Avery Nguyen",avatar:"https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100",type:"photo",text:"Golden hour at the pier. Sometimes the best shots are the simplest.",likes:98,comments:15,shares:6,time:"8h ago",img:"https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600"},
];
