/** Public landing and waitlist page at /muse/landing with referral attribution and share-link QR sources. */
"use client";
// Public landing and waitlist page with referral attribution.


import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { FiStar, FiArrowRight, FiLink, FiGift } from "@/components/icons/muse-icons";
import BackgroundScene from "@/components/BackgroundScene";
import "@/components/BackgroundScene.css";
import "./landing.css";
import { Glyph } from "@/app/(muse)/muse/components/EmojiIcon";
import { SectionDivider, Reveal, SplitText, Magnetic, useParallax, CountUp, TiltCard, ScrollCue, Cursor, Marquee, FaqItem } from "./landing-ui";
import { FEATURES, STEPS, SAFETY, TIERS, FAQS } from "./landing-data";

const QR_SOURCES = {
  default: "",
  la_founder: "?src=la_founder",
  la_ambassador: "?src=la_ambassador",
  la_partner: "?src=la_partner",
  la_content: "?src=la_content",
  mixer_la: "?src=mixer_la",
  mixer_nyc: "?src=mixer_nyc",
  mixer_chi: "?src=mixer_chi",
  instagram: "?src=instagram_bio",
  twitter: "?src=twitter_link",
  personal: "?src=personal_invite",
} as const;

// DeviceOrientationEvent carries the iOS-style permission API only on some
// browsers, so it is read off window through this narrow shape.
// The waitlist join response: position/total/shareUrl are read behind a guard.
type JoinResult = { position?: unknown; total?: unknown; shareUrl?: string };

export default function MuseLandingPage({ initialSignupCount = 0 }: { initialSignupCount?: number }) {
  // Seeded from the server so the real count is in the SSR HTML (crawlers,
  // preview bots and no-JS all see it). The client fetch below still refreshes
  // it after hydration.
  const [signupCount, setSignupCount] = useState(initialSignupCount);
  const [selectedSource, setSelectedSource] = useState("default");
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [formData, setFormData] = useState({ email: "", phone: "" });
  const [heroEmail, setHeroEmail] = useState("");
  const [heroSubmitting, setHeroSubmitting] = useState(false);
  const [heroDone, setHeroDone] = useState(false);
  const [heroError, setHeroError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ success: boolean; message: string } | null>(null);
  // Referral loop: ?ref=<code> on arrival is attributed to the sharer, and the
  // signup response carries the slot number + personal invite link back.
  const [refCode, setRefCode] = useState("");
  const [joinInfo, setJoinInfo] = useState<{ position: number; total: number; shareUrl: string } | null>(null);
  const [gateClosing, setGateClosing] = useState(false);
  // NOTE: always initialize false so server and client's first render match.
  // Reading sessionStorage in the initializer caused a hydration mismatch
  // (React error #418) for returning visitors whose gate should stay hidden —
  // the server always renders the gate, so the client must too, on first paint.
  const [gateGone, setGateGone] = useState(false);
  const [navScrolled, setNavScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);
  const railFillRef = useRef<HTMLDivElement>(null);
  const railDotRef = useRef<HTMLDivElement>(null);
  const heroParallax = useParallax<HTMLDivElement>(16);

  useEffect(() => {
    fetch("/api/muse/landing-stats").then(r => r.json()).then(d => { if (d.count !== undefined) setSignupCount(d.count); }).catch(() => {});
  }, []);

  // Read the invite code from the URL once. Anything not shaped like a code is
  // ignored rather than sent, so a mangled link can never fail a signup.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref") || "";
    const source = params.get("src") || "";
    if (/^[A-Za-z0-9]{3,16}$/.test(ref)) setRefCode(ref.toUpperCase());
    if (/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(source)) setSelectedSource(source.toLowerCase());
  }, []);

  // Runs after hydration completes, so flipping this doesn't cause a
  // server/client mismatch — see the note on the gateGone useState above.
  useEffect(() => {
    try {
      if (sessionStorage.getItem("muse_entered") === "1") setGateGone(true);
    } catch { /* storage may be unavailable */ }
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setNavScrolled(window.scrollY > 40);
      const h = document.documentElement;
      const p = h.scrollTop / (h.scrollHeight - h.clientHeight) * 100;
      if (progressRef.current) progressRef.current.style.width = p + "%";
      if (railFillRef.current) railFillRef.current.style.height = p + "%";
      if (railDotRef.current) railDotRef.current.style.top = p + "%";
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);

  const generateQrCode = async (source: string) => {
    const query = source === "default" ? "" : `?src=${encodeURIComponent(source)}`;
    const url = `${window.location.origin}/muse/landing${query}`;
    try {
      const res = await fetch(`/api/qr?url=${encodeURIComponent(url)}&source=${encodeURIComponent(source)}`);
      if (!res.ok) throw new Error("QR generation failed");
      const svg = await res.text();
      // Convert SVG to data URL for reliable display (blob URLs expire on navigation)
      const encoded = btoa(unescape(encodeURIComponent(svg)));
      setQrDataUrl(`data:image/svg+xml;base64,${encoded}`);
    } catch {
      // Client-side fallback: generate a simple QR-like SVG placeholder
      setQrDataUrl("");
    }
    setShowQrModal(true);
  };

  const applyJoinResult = (data: JoinResult | null) => {
    if (data && typeof data.position === "number" && data.shareUrl) {
      setJoinInfo({ position: data.position, total: Number(data.total) || 0, shareUrl: data.shareUrl });
    }
  };

  const handleHeroSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!heroEmail.trim() || heroSubmitting) return;
    setHeroSubmitting(true);
    try {
      const res = await fetch("/api/muse/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: heroEmail.trim(), source: selectedSource, ...(refCode ? { ref: refCode } : {}) }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) { setHeroDone(true); setSignupCount(c => c + 1); applyJoinResult(data); }
      else if (data?.code === "ALREADY_ON_LIST") { setHeroDone(true); }
      else { setHeroError(data?.error || "Something went wrong, please try again."); }
    } catch { setHeroError("Something went wrong, please try again."); }
    finally { setHeroSubmitting(false); }
  };

  const copyLink = () => {
    const query = selectedSource === "default" ? "" : `?src=${encodeURIComponent(selectedSource)}`;
    navigator.clipboard?.writeText(`${window.location.origin}/muse/landing${query}`);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/muse/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...formData, source: selectedSource, ...(refCode ? { ref: refCode } : {}) }) });
      const data = await res.json();
      if (res.ok) {
        setSubmitResult({ success: true, message: "You're on the list! We'll notify you when Musa by WYZ launches." });
        setFormData({ email: "", phone: "" });
        applyJoinResult(data);
      } else if (data?.code === "ALREADY_ON_LIST") {
        setSubmitResult({ success: true, message: "You're already on the list. We'll email you when it's your turn." });
        setFormData({ email: "", phone: "" });
      } else setSubmitResult({ success: false, message: data.error || "Something went wrong" });
    } catch { setSubmitResult({ success: false, message: "Network error. Please try again." }); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="muse-landing">
      <BackgroundScene flash={null} paused={!gateGone} />
      <div className="muse-bg-overlay" aria-hidden="true" />
      <div className="muse-noise" />
      <div ref={progressRef} className="muse-progress" />
      <div className="muse-scroll-rail" aria-hidden="true">
        <div ref={railFillRef} className="muse-scroll-rail-fill" />
        <div ref={railDotRef} className="muse-scroll-rail-dot" />
      </div>
      <Cursor />

      <div className="muse-content">
      {/* Nav */}
      <nav className={`muse-nav ${navScrolled ? "scrolled" : ""}`}>
        <div className="muse-nav-logo"><Image src="/muse-app-icon.png" alt="Musa by WYZ" className="muse-nav-icon" width={30} height={30} priority /></div>
        <div className="muse-nav-links">
          <a href="#features">Features</a>
          <a href="#how">How It Works</a>
          <a href="#safety">Safety</a>
          <a href="#founding">Founding</a>
        </div>
        <a href="#join" className="muse-nav-cta">Join the Waitlist</a>
        <button className="muse-nav-hamburger" onClick={() => setMobileMenuOpen(v => !v)} aria-label="Toggle menu">
          <span /><span /><span />
        </button>
      </nav>
      {mobileMenuOpen && (
        <div className="muse-mobile-menu" onClick={() => setMobileMenuOpen(false)}>
          <a href="#features">Features</a>
          <a href="#how">How It Works</a>
          <a href="#safety">Safety</a>
          <a href="#founding">Founding</a>
          <a href="#join" className="muse-nav-cta" style={{ marginTop: 8 }}>Join the Waitlist</a>
        </div>
      )}

      {/* Hero */}
      <section className="muse-hero" ref={heroParallax}>
        <div className="muse-hero-bg">
          <div className="muse-orb gold" data-depth="1" />
          <div className="muse-orb coral" data-depth="1.7" />
          <div className="muse-orb lavender" data-depth="2.4" />
        </div>
        <div className="muse-hero-inner">
          <div className="muse-hero-eyebrow" data-depth="-0.6"><span className="dot" /> <span className="muse-hero-eyebrow-text">Founding members get lifetime Pro (beta) — {Math.max(0, 150 - signupCount)} spots remaining</span></div>
          <h1 className="muse-hero-title">
            <span className="line" data-depth="-0.4"><SplitText text="Where Creatives" delay={0.15} /></span>
            <span className="line" data-depth="-0.4"><SplitText text="Find Their" delay={0.38} /></span>
            <span className="line" data-depth="-0.4">
              <span className="gradient muse-animated-gradient" style={{ display: "inline-block", padding: "0 0.1em" }}>Musa<span style={{ display: "block", fontFamily: "Inter, system-ui, sans-serif", fontStyle: "normal", fontWeight: 800, letterSpacing: ".3em", textTransform: "uppercase", marginTop: ".02em", textIndent: ".3em" }}><span style={{ fontSize: ".2em" }}>by </span><span style={{ fontSize: ".3em" }}>WYZ</span></span></span>
            </span>
          </h1>
          <p className="muse-hero-sub" data-depth="-0.3">Connect with photographers, models, filmmakers, and more. Work together on real projects. Get booked, safely.</p>
          <div className="muse-hero-actions">
            <Magnetic><a href="#join" className="muse-btn primary muse-shimmer">Join the Waitlist <FiArrowRight size={16} /></a></Magnetic>
            <Magnetic><a href="#features" className="muse-btn ghost">Explore Features</a></Magnetic>
          </div>
          {!heroDone ? (
            <>
              <form onSubmit={handleHeroSubmit} className="muse-hero-email" data-depth="-0.3">
                <input type="email" placeholder="Enter your email for early access" value={heroEmail} onChange={e => { setHeroEmail(e.target.value); if (heroError) setHeroError(""); }} required aria-label="Email address" />
                <button type="submit" disabled={heroSubmitting}>{heroSubmitting ? <span className="muse-spinner" style={{ borderTopColor: "#0a0612", borderColor: "rgba(10,6,18,0.25)" }} /> : "Join"}</button>
              </form>
              {heroError && <div style={{ color: "#ff8a80", fontSize: 13, marginTop: 8 }} role="alert">{heroError}</div>}
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginTop: 8 }}>By joining you agree to our <a href="/muse/terms" style={{ color: "#ffd700", textDecoration: "none" }}>Terms</a> &amp; <a href="/muse/privacy" style={{ color: "#ffd700", textDecoration: "none" }}>Privacy</a></div>
            </>
          ) : (
            <div className="muse-hero-email-done" data-depth="-0.3" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>✓ You're on the list, we'll email you when it's your turn.</span>
              {joinInfo && <span style={{ fontSize: 13, color: "#ffd700" }}>You're #{joinInfo.position}{joinInfo.total ? ` of ${joinInfo.total}` : ""} in line.</span>}
              <span style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>Founding members get lifetime Pro free (beta). {joinInfo ? "Each friend you bring moves you up the waitlist." : ""}</span>
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <button onClick={() => { navigator.clipboard?.writeText(joinInfo?.shareUrl || `${window.location.origin}/muse/landing`); }} style={{ fontSize: 11, padding: "6px 14px", borderRadius: 99, background: "rgba(255,215,0,0.12)", border: "1px solid rgba(255,215,0,0.25)", color: "#ffd700", cursor: "pointer" }}>Copy Invite Link</button>
                <a href={`https://twitter.com/intent/tweet?text=${encodeURIComponent("Just joined the Musa by WYZ waitlist ✦ Creative professional network for photographers, models, and filmmakers")}&url=${encodeURIComponent(joinInfo?.shareUrl || `${window.location.origin}/muse/landing`)}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, padding: "6px 14px", borderRadius: 99, background: "rgba(255,215,0,0.12)", border: "1px solid rgba(255,215,0,0.25)", color: "#ffd700", textDecoration: "none" }}>Share on X</a>
              </div>
            </div>
          )}
        </div>
        <div className="muse-hero-scroll">
          <span>Scroll</span>
          <div className="track" />
        </div>
      </section>

      <Marquee />

      {/* Stats */}
      <section className="muse-stats">
        <Reveal>
          <div className="muse-stats-grid">
            <div className="muse-stat">{signupCount > 0 ? <><span className="num"><CountUp end={signupCount} />+</span><span className="lbl">Creatives joined Musa</span></> : <><span className="num">0</span><span className="lbl">Creatives joined Musa</span></>}</div>
            <div className="muse-stat"><span className="num">150</span><span className="lbl">Founding members</span></div>
            <div className="muse-stat"><span className="num">100%</span><span className="lbl">Verified at booking</span></div>
          </div>
        </Reveal>
      </section>

      <ScrollCue />

      {/* Features */}
      <section id="features" className="muse-section">
        <div className="muse-container">
          <Reveal className="muse-section-head">
            <span className="muse-kicker">The Platform</span>
            <h2 className="muse-section-title">Built for How You <span className="accent">Actually Work</span></h2>
            <p className="muse-section-sub">Not a dating app. Not a job board. Something built for how you actually work.</p>
          </Reveal>
          <div className="muse-features-grid">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i * 0.08}>
                <TiltCard className="h-full">
                  <article className="muse-feature-card">
                    <div className="muse-feature-icon"><Glyph v={f.icon} /></div>
                    <h3>{f.title}</h3>
                    <p>{f.desc}</p>
                  </article>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <SectionDivider />

      {/* How it works */}
      <section id="how" className="muse-section">
        <div className="muse-container">
          <Reveal className="muse-section-head">
            <span className="muse-kicker">The Journey</span>
            <h2 className="muse-section-title">From Signup to <span className="accent">Shoot</span> in 4 Steps</h2>
          </Reveal>
          <div className="muse-steps">
            {STEPS.map((s, i) => (
              <Reveal key={s.num} delay={i * 0.1}>
                <div className="muse-step">
                  <div className="muse-step-num">{s.num}</div>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <SectionDivider />

      {/* Safety */}
      <section id="safety" className="muse-section muse-safety">
        <div className="muse-container">
          <Reveal className="muse-section-head">
            <span className="muse-kicker">Trust &amp; Safety</span>
            <h2 className="muse-section-title">Safety Isn't a Feature.<br /><span className="accent">It's the Foundation.</span></h2>
            <p className="muse-section-sub">Every tool exists because someone needed it and didn't have it.</p>
          </Reveal>
          <div className="muse-safety-grid">
            {SAFETY.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.06}>
                <TiltCard className="h-full">
                  <div className="muse-safety-card">
                    <Glyph v={s.icon} />
                    <h3>{s.title}</h3>
                    <p>{s.desc}</p>
                  </div>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <SectionDivider />

      {/* Testimonials */}
      <section className="muse-section">
        <div className="muse-container">
          <Reveal className="muse-section-head">
            <span className="muse-kicker">Why Musa</span>
            <h2 className="muse-section-title">Built for <span className="accent">Working Creatives</span></h2>
          </Reveal>
          <div className="muse-testimonials-grid">
            {[
              { h: "Safety that isn't optional", p: "Structured content disclosures, pre-shoot check-ins, and verified identity on every paid booking, built in from day one." },
              { h: "Book and get paid, escrowed", p: "Stripe-backed payments hold funds until the shoot wraps. No invoices, no chasing, no ghosting on either side." },
              { h: "Matched by craft and vibe", p: "Discovery weighs your styles, looking-for, zodiac, MBTI and life path, so briefs and collabs find the right people." },
            ].map((t) => (
              <Reveal key={t.h}>
                <figure className="muse-testimonial">
                  <blockquote style={{ fontStyle: "normal" }}><strong style={{ display: "block", color: "var(--gold)", marginBottom: 10 }}>{t.h}</strong>{t.p}</blockquote>
                </figure>
              </Reveal>
            ))}
          </div>
          <p style={{ textAlign: "center", marginTop: 18, fontSize: "0.8rem", color: "var(--muted)" }}>Musa is in early access, real member stories will live here as the community grows.</p>
        </div>
      </section>

      <SectionDivider />

      {/* Founding members */}
      <section id="founding" className="muse-section">
        <div className="muse-container">
          <Reveal className="muse-section-head">
            <span className="muse-kicker">Founding Program</span>
            <h2 className="muse-section-title">Founding Members <span className="accent">Get More</span></h2>
            <p className="muse-section-sub">The first 150 creatives shape what Musa becomes.</p>
          </Reveal>
          <div className="muse-tiers">
            {TIERS.map((t, i) => (
              <Reveal key={t.name} delay={i * 0.1}>
                <TiltCard className="h-full">
                  <article className={`muse-tier-card ${t.cls}`}>
                    <span className="muse-tier-badge">{t.badge}</span>
                    <h3>{t.name}</h3>
                    {t.perks.map(p => <div key={p} className="muse-tier-perk"><FiStar size={13} /> {p}</div>)}
                  </article>
                </TiltCard>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.2}>
            <div className="muse-referral-blurb"><FiGift size={24} /> Share your invite link — each friend who joins moves you up the waitlist.</div>
          </Reveal>
        </div>
      </section>

      <SectionDivider />

      {/* CTA */}
      <section id="join" className="muse-cta">
        <div className="muse-container">
          <Reveal>
            <div className="muse-cta-card">
              <h2>Ready to Find Your <span className="accent" style={{ color: "var(--gold)", fontStyle: "italic" }}>Musa?</span></h2>
              <p>{signupCount > 0 ? `Join ${signupCount.toLocaleString()}+ creatives who have joined Musa.` : "Join the founding cohort."} Founding member spots available.</p>
              <form onSubmit={handleSubmit} className="muse-form">
                <div className="muse-form-row">
                  <div className="muse-form-group">
                    <label htmlFor="email">Email</label>
                    <input id="email" type="email" placeholder="you@domain.com" value={formData.email} onChange={e => setFormData(p => ({ ...p, email: e.target.value }))} required />
                  </div>
                  <div className="muse-form-group">
                    <label htmlFor="phone">Phone (optional)</label>
                    <input id="phone" type="tel" placeholder="+1 (555) 000-0000" value={formData.phone} onChange={e => setFormData(p => ({ ...p, phone: e.target.value.replace(/[^0-9+\-\s()]/g, "").slice(0, 20) }))} />
                  </div>
                </div>
                <button type="submit" className="muse-btn primary" style={{ width: "100%", justifyContent: "center" }} disabled={submitting}>{submitting ? (<><span className="muse-spinner" /> Joining...</>) : (<>Claim My Spot <FiArrowRight size={16} /></>)}</button>
                {submitResult && <div className={`muse-toast ${submitResult.success ? "success" : "error"}`}>{submitResult.message}{joinInfo && submitResult.success && <div style={{ marginTop: 6, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><button type="button" onClick={() => { navigator.clipboard?.writeText(joinInfo.shareUrl); }} style={{ fontSize: 11, padding: "4px 12px", borderRadius: 99, background: "rgba(10,6,18,0.35)", border: "1px solid rgba(255,255,255,0.25)", color: "inherit", cursor: "pointer" }}>Copy invite link</button><span style={{ fontSize: 12, opacity: 0.8 }}>#{joinInfo.position}{joinInfo.total ? ` of ${joinInfo.total}` : ""} · each friend moves you up</span></div>}</div>}
                <p className="muse-form-note">By joining, you agree to our <a href="/muse/terms">Terms</a> &amp; <a href="/muse/privacy">Privacy Policy</a>. No spam, ever.</p>
              </form>

              <div className="muse-qr">
                <button type="button" className="muse-qr-btn" onClick={() => generateQrCode(selectedSource)}><FiLink size={16} /> Get Your Personal QR Code</button>
                <div className="muse-qr-sources">
                  <label htmlFor="muse-qr-source">Track your referrals:</label>
                  <select id="muse-qr-source" value={selectedSource} onChange={e => setSelectedSource(e.target.value)} className="muse-qr-select">
                    <option value="default">General Link</option>
                    <option value="la_founder">LA Founder Outreach</option>
                    <option value="la_ambassador">LA Founding Ambassadors</option>
                    <option value="la_partner">LA Community Partners</option>
                    <option value="la_content">LA Social Content</option>
                    <option value="mixer_la">LA Photo Mixer</option>
                    <option value="mixer_nyc">NYC Photo Mixer</option>
                    <option value="mixer_chi">Chicago Photo Mixer</option>
                    <option value="instagram">Instagram Bio</option>
                    <option value="twitter">Twitter/X Link</option>
                    <option value="personal">Personal Invite</option>
                  </select>
                  <button type="button" className="muse-copy-btn" onClick={copyLink}>{copied ? "✓ Copied!" : "Copy Link"}</button>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <SectionDivider />

      {/* FAQ */}
      <section id="faq" className="muse-section">
        <div className="muse-container" style={{ maxWidth: 760 }}>
          <Reveal className="muse-section-head">
            <span className="muse-kicker">Questions</span>
            <h2 className="muse-section-title">Frequently Asked</h2>
          </Reveal>
          <div className="muse-faq">
            {FAQS.map(f => <FaqItem key={f.q} q={f.q} a={f.a} />)}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="muse-footer">
        <div className="muse-container">
          <div className="muse-footer-grid">
            <div>
              <div className="muse-footer-logo">Musa <span className="accent" style={{ fontFamily: "Inter, system-ui, sans-serif", fontStyle: "normal" }}><span style={{ fontSize: ".6em" }}>by</span> <span style={{ fontSize: ".9em" }}>WYZ</span></span> <span className="accent">✦</span></div>
              <p>Where creatives converge.</p>
            </div>
            <nav><h4>Product</h4><ul><li><a href="#features">Features</a></li><li><a href="#safety">Safety</a></li><li><a href="/muse/pricing">Pricing</a></li><li><a href="/muse/faq">FAQ</a></li></ul></nav>
            <nav><h4>Company</h4><ul><li><a href="/muse/about">About</a></li><li><a href="/muse/blog">Blog</a></li><li><a href="/muse/careers">Careers</a></li><li><a href="/muse/press">Press</a></li></ul></nav>
            <nav><h4>Legal</h4><ul><li><a href="/muse/terms">Terms</a></li><li><a href="/muse/privacy">Privacy</a></li><li><a href="/muse/guidelines">Guidelines</a></li><li><a href="/muse/safety">Safety Center</a></li></ul></nav>
          </div>
          <div className="muse-footer-bottom"><p>© {new Date().getFullYear()} Musa. Built by WYZ Design.</p></div>
        </div>
      </footer>
      {/* Footer ocean waves — matches splash screen */}
      <div className="muse-footer-wave" aria-hidden="true">
        <svg className="muse-footer-wave-svg" viewBox="0 0 1440 360" preserveAspectRatio="none" aria-hidden="true">
          <path className="fwm fwm-1" d="M0,150 L110,92 L235,138 L370,66 L520,128 L650,84 L810,132 L950,72 L1110,126 L1250,88 L1360,120 L1440,96 L1440,360 L0,360 Z" />
          <path className="fwm fwm-2" d="M0,196 L90,150 L210,192 L330,140 L470,188 L600,148 L760,194 L900,146 L1060,190 L1200,152 L1330,186 L1440,158 L1440,360 L0,360 Z" />
          <path className="fww fww-1" d="M0,130 C120,70 240,190 360,130 C480,70 600,190 720,130 C840,70 960,190 1080,130 C1200,70 1320,190 1440,130 L1440,360 L0,360 Z" />
          <path className="fww fww-2" d="M0,165 C120,100 260,230 400,165 C540,100 680,230 820,165 C960,100 1100,230 1240,165 C1320,120 1400,130 1440,160 L1440,360 L0,360 Z" />
          <path className="fww fww-3" d="M0,185 C200,215 380,135 560,196 C760,250 940,145 1120,200 C1260,236 1380,168 1440,196 L1440,360 L0,360 Z" />
          <path className="fww fww-4" d="M0,228 C180,262 380,168 580,242 C780,302 980,176 1180,248 C1320,292 1400,210 1440,248 L1440,360 L0,360 Z" />
          <path className="fww fww-5" d="M0,268 C220,312 420,198 640,282 C860,348 1060,206 1260,290 C1360,326 1410,252 1440,288 L1440,360 L0,360 Z" />
        </svg>
      </div>
      </div>

      {/* QR Modal */}
      {showQrModal && (
        <div className="muse-modal-overlay" onClick={() => setShowQrModal(false)}>
          <div className="muse-modal" onClick={e => e.stopPropagation()}>
            <button className="muse-modal-close" onClick={() => setShowQrModal(false)}>✕</button>
            <h3>Your Personal QR Code</h3>
            <p>Share this to track referrals from <strong>{String(selectedSource).replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</strong></p>
            {qrDataUrl ? <img src={qrDataUrl} alt="QR Code" className="muse-modal-qr" /> : <div className="muse-modal-qr-placeholder">QR Code Generator API needed</div>}
            <div className="muse-modal-actions">
              <button className="muse-modal-btn" onClick={copyLink}>{copied ? "✓ Copied!" : "Copy Link"}</button>
              <button className="muse-modal-btn secondary" onClick={() => setShowQrModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {!gateGone && (
        <div className={`muse-enter-gate ${gateClosing ? "closing" : ""}`} onClick={() => { if (!gateClosing) { setGateClosing(true); try { sessionStorage.setItem("muse_entered", "1"); } catch { /* storage may be unavailable */ } setTimeout(() => setGateGone(true), 850); } }}>
          <div className="sunset-scene" aria-hidden="true">
            <div className="sunset-sky" />
            <div className="sunset-overlay" />
            <div className="sunset-stars">
              {Array.from({ length: 48 }).map((_, i) => (
                <span key={i} className="star" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 13) % 45}%`, animationDelay: `${(i % 10) * 0.45}s` }} />
              ))}
            </div>
            {/* Shooting stars / Meteors */}
            <div className="sunset-shooting-star ss-1" />
            <div className="sunset-shooting-star ss-2" />
            <div className="sunset-shooting-star ss-3" />
            <div className="sunset-shooting-star ss-4" />
            <div className="sunset-shooting-star ss-5" />
            {/* Dreamy nebula clouds */}
            <div className="sunset-nebula neb-1" /><div className="sunset-nebula neb-2" /><div className="sunset-nebula neb-3" />
            <div className="sunset-nebula neb-4" /><div className="sunset-nebula neb-5" /><div className="sunset-nebula neb-6" />
            {/* Golden hour sun + horizon aura */}
            <div className="sunset-sun-glow" />
            <div className="sunset-sun" />
            {/* Smaller varied drifting clouds */}
            <div className="sunset-clouds">
              <span className="sunset-cloud c-1" />
              <span className="sunset-cloud c-2" />
              <span className="sunset-cloud c-3" />
              <span className="sunset-cloud c-4" />
              <span className="sunset-cloud c-5" />
            </div>
            {/* Dynamic flying birds with wing-flapping */}
            <div className="sunset-birds">
              <div className="sunset-flock bf-0">
                <span className="bird-wing-left" /><span className="bird-wing-right" />
              </div>
              <div className="sunset-flock bf-1">
                <span className="bird-wing-left" /><span className="bird-wing-right" />
              </div>
              <div className="sunset-flock bf-2">
                <span className="bird-wing-left" /><span className="bird-wing-right" />
              </div>
              <div className="sunset-flock bf-3">
                <span className="bird-wing-left" /><span className="bird-wing-right" />
              </div>
            </div>
            {/* Layered ocean waves in rich ocean blues — stacked to sun */}
            <div className="sunset-ocean">
              <div className="sunset-reflection" />
              <div className="sunset-sparkles">
                {Array.from({ length: 12 }).map((_, i) => (
                  <span
                    key={i}
                    className="sunset-sparkle"
                    style={{
                      left: `${5 + (i * 8.33)}%`,
                      top: `${15 + (i % 4) * 18}%`,
                      animationDelay: `${i * 0.25}s`,
                    }}
                  />
                ))}
              </div>
              <div className="sunset-reflection sunset-reflection-beam" />
              <svg className="sunset-waves-svg" viewBox="0 0 1440 360" preserveAspectRatio="none" aria-hidden="true">
                <path className="wv wv-6" d="M0,10 C240,50 480,-10 720,30 C960,70 1200,0 1440,20 L1440,360 L0,360 Z" />
                <path className="wv wv-7" d="M0,35 C180,80 400,10 600,55 C800,90 1040,20 1240,60 C1360,75 1420,40 1440,50 L1440,360 L0,360 Z" />
                <path className="wv wv-8" d="M0,60 C220,20 460,90 700,40 C940,0 1180,80 1440,55 L1440,360 L0,360 Z" />
                <path className="wv wv-1" d="M0,120 C200,30 360,180 540,110 C720,40 900,160 1100,70 C1280,-10 1380,140 1440,110 L1440,360 L0,360 Z" />
                <path className="wv wv-2" d="M0,150 C160,240 320,80 480,180 C640,260 800,100 980,190 C1160,270 1320,110 1440,170 L1440,360 L0,360 Z" />
                <path className="wv wv-3" d="M0,190 C220,100 440,260 660,160 C880,80 1100,240 1300,130 C1380,90 1420,160 1440,180 L1440,360 L0,360 Z" />
                <path className="wv wv-4" d="M0,225 C180,310 380,150 580,240 C780,320 980,170 1180,260 C1320,310 1400,210 1440,235 L1440,360 L0,360 Z" />
                <path className="wv wv-5" d="M0,260 C260,170 520,310 780,220 C1040,150 1260,290 1440,240 L1440,360 L0,360 Z" />
              </svg>
            </div>
          </div>
          <div className="muse-enter-content">
            <div className="muse-enter-icon-wrap">
              <Image src="/muse-app-icon.png" alt="Musa by WYZ app" className="muse-enter-icon" width={174} height={174} />
            </div>
            <div className="muse-enter-titlebox">
              <div className="muse-enter-logo">Musa <span className="muse-enter-logo-sub"><span className="by">by </span><span className="wyz">WYZ</span></span></div>
              <div className="muse-enter-sub">Creative Professional Network</div>
            </div>
            <div className="muse-enter-prompt">Tap to Enter <span style={{fontSize:'1.5em',lineHeight:1}}>✦</span></div>
          </div>
        </div>
      )}
    </div>
  );
}
// force rebuild 2
