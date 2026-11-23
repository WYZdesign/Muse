/** Decorative starfield, comet, and orb canvas layer behind the app shell, deterministically seeded to avoid hydration mismatches. */
"use client";
// Ambient starfield + comet-flash canvas layer behind the app shell — purely
// decorative, so every value here (star count/positions, particle colors) is
// deterministic (seeded off index, not Math.random()) to avoid SSR/client
// hydration mismatches.
import { useEffect, useRef, useMemo } from "react";
import { hexToRgba } from "@/lib/color";
import { startFixedStepLoop } from "@/lib/frame-time";

const PC = ["#FFD700","#FF6B6B","#D4A5FF","#98FB98","#FFDAB9","#87CEEB","#FF8A80","#FFD1A4","#FFB5C2","#FFE4B5","#FF9A56","#E6E6FA"];

// A single comet spark and the comet that owns it, matching the fields pushed
// in spawnComet()/animate() below.
type CometSpark = { x: number; y: number; vx: number; vy: number; life: number; size: number; color: string };
type Comet = {
  x: number; y: number; vx: number; vy: number;
  color: string; tailLen: number; life: number; maxLife: number;
  sparks: CometSpark[]; active: boolean; size: number; freq: number; amp: number;
};

export default function BackgroundScene({ flash, paused = false }: { flash: string | null; paused?: boolean }) {
  const cometRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<HTMLDivElement>(null);

  const starPos = useMemo(() => Array.from({length:80}, (_,i) => ({
    l:`${(i*7.3+3.1)%100}%`, t:`${(i*11.7+5.8)%100}%`, d:`${2+(i*3.7)%6}s`, dl:`${(i*1.9)%10}s`
  })), []);

  const spPos = useMemo(() => Array.from({length:20}, (_,i) => ({
    l:`${(i*13.7+2.1)%100}%`, t:`${(i*9.3+4.5)%100}%`, d:`${5+(i*5.3)%8}s`, dl:`${(i*2.3)%10}s`,
    c:['#FFD700','#FFB5C2','#D4A5FF','#FFDAB9','#98FB98','#87CEEB','#FF6B6B'][i%7]
  })), []);

  const emPos = useMemo(() => Array.from({length:10}, (_,i) => ({
    l:`${10+(i*6.7)%80}%`, d:`${12+(i*3.1)%15}s`, dl:`${(i*4.3)%20}s`,
    w:`${2+(i*0.7)%2}px`, h:`${2+(i*1.1)%2}px`
  })), []);

  useEffect(() => {
    const orbs = document.querySelectorAll('.scene-orb');
    if (!orbs.length) return;
    // Time-based throttle (~20 fps): these orbs drift slowly, so there is no need
    // to restyle them every frame. The old frame-counter version (every 3rd
    // frame) ran at 40 fps on 120 Hz displays. The position itself is a pure
    // function of Date.now(), so it is already refresh-rate independent.
    let frame = 0;
    let lastRun = 0;
    const animate = (now: number = performance.now()) => {
      if (now - lastRun >= 50) {
        lastRun = now;
        const ts = Date.now();
        orbs.forEach((orb, i) => {
          const f = (i + 1) * 10;
          (orb as HTMLElement).style.transform = `translate(${(Math.sin(ts/6000 + i) - 0.5) * f}px,${(Math.cos(ts/7000 + i*2) - 0.5) * f}px)`;
        });
      }
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    const onVis = () => { cancelAnimationFrame(frame); if (!document.hidden) frame = requestAnimationFrame(animate); };
    document.addEventListener("visibilitychange", onVis);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", onVis); };
  }, []);

  useEffect(() => {
    if (!particlesRef.current) return;
    const c = particlesRef.current;
    c.innerHTML = "";
    for (let i = 0; i < 60; i++) {
      const p = document.createElement("div");
      p.className = "particle";
      p.style.cssText = `left:${Math.random()*100}%;animation-duration:${3+Math.random()*7}s;animation-delay:${Math.random()*8}s;width:${1.5+Math.random()*4}px;height:${1.5+Math.random()*4}px;background:${PC[~~(Math.random()*PC.length)]}`;
      c.appendChild(p);
    }
  }, []);

  useEffect(() => {
    if (paused) return;
    const canvas = cometRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let w = 0, h = 0;
    const resize = () => { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; };
    resize();
    window.addEventListener("resize", resize);
    const COLORS = ["#FFD700","#FF8A80","#D4A5FF","#FFBF00","#FFDAB9","#87CEEB","#98FB98","#FF69B4","#FFB5C2","#E6E6FA"];
    const comets: Comet[] = [];
    let spawnTimer = 0, t = 0;

    function spawnComet() {
      if (comets.filter((c) => c.active).length >= 6) return;
      const angle = Math.random() < 0.5
        ? (Math.PI * 0.08 + Math.random() * Math.PI * 0.22)   // down-right ~14-54°
        : (Math.PI * 0.72 + Math.random() * Math.PI * 0.2);   // down-left ~130-165°
      const speed = 3.2 + Math.random() * 0.8, edge = Math.random();
      let x: number, y: number;
      if (edge < 0.25) { x = -50; y = Math.random() * h; }
      else if (edge < 0.5) { x = w + 50; y = Math.random() * h; }
      else if (edge < 0.75) { x = Math.random() * w; y = -50; }
      else { x = Math.random() * w; y = h + 50; }
      comets.push({
        x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        color: COLORS[~~(Math.random() * COLORS.length)],
        tailLen: 80 + Math.random() * 140,
        life: 0, maxLife: 160 + Math.random() * 100,
        sparks: [], active: true,
        size: 2.5 + Math.random() * 3,
        freq: 0.12 + Math.random() * 0.2,
        amp: 8 + Math.random() * 24,
      });
    }

    function animate() {
      ctx!.clearRect(0, 0, w, h);
      spawnTimer++;
      if (spawnTimer > 35 + Math.random() * 70) { spawnComet(); spawnTimer = 0; }
      for (let i = comets.length - 1; i >= 0; i--) {
        const c = comets[i];
        if (!c.active) continue;
        c.life++;
        if (c.life > c.maxLife) { c.active = false; comets.splice(i, 1); continue; }
        c.x += c.vx; c.y += c.vy;
        if (Math.random() > 0.82) {
          c.sparks.push({ x: c.x, y: c.y, vx: (Math.random()-0.5)*2.5, vy: (Math.random()-0.5)*2.5, life: 25+Math.random()*35, size: 1+Math.random()*2.5, color: c.color });
        }
        const fadeIn = Math.min(c.life / 25, 1);
        const fadeOut = c.life > c.maxLife - 70 ? (c.maxLife - c.life) / 70 : 1;
        const opacity = fadeIn * fadeOut;

          // Super thin, smooth tail — follows velocity with a barely-there curve.
          // Step by 3 keeps the same length/curve while drawing ~1/3 the points
          // (this per-frame lineTo loop was the biggest canvas cost).
          const tailSteps = Math.floor(c.tailLen);
          ctx!.beginPath();
          ctx!.moveTo(c.x, c.y);
          for (let t = 1; t <= tailSteps; t += 3) {
            const p = t / tailSteps;
            const tx = c.x - c.vx * t * 0.9 + Math.sin(t * 0.18 + c.life * 0.03) * (1 - p) * 2.2;
            const ty = c.y - c.vy * t * 0.9 + Math.cos(t * 0.16 + c.life * 0.03) * (1 - p) * 1.8;
            ctx!.lineTo(tx, ty);
          }
        const endX = c.x - c.vx * tailSteps * 0.9, endY = c.y - c.vy * tailSteps * 0.9;
        const tailGrad = ctx!.createLinearGradient(c.x, c.y, endX, endY);
        tailGrad.addColorStop(0, hexToRgba(c.color, opacity));
        tailGrad.addColorStop(0.15, hexToRgba(c.color, opacity * 0.55));
        tailGrad.addColorStop(0.45, `rgba(160, 200, 255, ${opacity * 0.2})`);
        tailGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx!.strokeStyle = tailGrad;
        ctx!.lineWidth = Math.max(1, c.size * 0.6);
        ctx!.lineCap = 'round';
        ctx!.stroke();

        // Glow aura around head
        const g = ctx!.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.size * 5);
        g.addColorStop(0, `rgba(255, 255, 255, ${opacity})`);
        g.addColorStop(0.2, hexToRgba(c.color, opacity * 0.7));
        g.addColorStop(0.5, hexToRgba(c.color, opacity * 0.2));
        g.addColorStop(1, hexToRgba(c.color, 0));
        ctx!.beginPath(); ctx!.arc(c.x, c.y, c.size * 5, 0, Math.PI * 2); ctx!.fillStyle = g; ctx!.fill();
        ctx!.beginPath(); ctx!.arc(c.x, c.y, c.size * 0.6, 0, Math.PI * 2);
        ctx!.fillStyle = `rgba(255, 255, 255, ${opacity})`; ctx!.fill();

        // Sparks along tail
        for (let s = c.sparks.length - 1; s >= 0; s--) {
          const sp = c.sparks[s];
          sp.x += sp.vx; sp.y += sp.vy;
          sp.life--;
          if (sp.life <= 0) { c.sparks.splice(s, 1); continue; }
          const spOp = (sp.life / 30) * opacity;
          ctx!.beginPath(); ctx!.arc(sp.x, sp.y, sp.size * (sp.life / 35), 0, Math.PI * 2);
          ctx!.fillStyle = hexToRgba(sp.color, spOp * 0.8);
          ctx!.fill();
        }
      }
      t++;
    }

    for (let i = 0; i < 3; i++) spawnComet();
    // Fixed 60 steps/s regardless of display refresh rate (90/120/144 Hz screens
    // used to run every comet, spark and tail wobble 1.5-2.4x too fast), and no
    // catch-up burst when the tab returns from the background.
    const stopLoop = startFixedStepLoop(animate);
    return () => { stopLoop(); window.removeEventListener("resize", resize); };
  }, [paused]);

  return (
    <>
      <div className="scene">
        <div className="scene-wash" />
        <div className="scene-orb orb-coral" /><div className="scene-orb orb-gold" />
        <div className="scene-orb orb-pink" /><div className="scene-orb orb-lavender" />
        <div className="scene-orb orb-amber" /><div className="scene-orb orb-peach" />
        <div className="scene-orb orb-sunset" /><div className="scene-orb orb-honey" />
      </div>
      <div className="star-field">
        {starPos.map((s,i) => (
          <div key={i} className={"star"+(i%5===0?" bright":"")+(i%8===0?" warm":"")+(i%13===0?" blue":"")+(i%17===0?" gold":"")} style={{left:s.l,top:s.t,animationDuration:s.d,animationDelay:s.dl}} />
        ))}
      </div>
      <canvas className="comet-field" ref={cometRef} />
      <div className="nebula-fog nf-1" /><div className="nebula-fog nf-2" /><div className="nebula-fog nf-3" />
      <div className="nebula-fog nf-4" /><div className="nebula-fog nf-5" /><div className="nebula-fog nf-6" />
      <div className="nebula-fog nf-7" /><div className="nebula-fog nf-8" />
      <div className="aurora-strip aurora-s1" /><div className="aurora-strip aurora-s2" />
      <div className="aurora-strip aurora-s3" />
      <div className="sparkle-field">
        {spPos.map((s,i) => (
          <div key={i} className="sparkle-particle" style={{left:s.l,top:s.t,animationDuration:s.d,animationDelay:s.dl,color:s.c,background:s.c}} />
        ))}
      </div>
      <div className="ember-field">
        {emPos.map((s,i) => (
          <div key={i} className="ember" style={{left:s.l,animationDuration:s.d,animationDelay:s.dl,width:s.w,height:s.h}} />
        ))}
      </div>
      <div className="particles" ref={particlesRef} />
      <div className="ocean-waves-svg">
        <svg viewBox="0 0 1440 360" preserveAspectRatio="none" aria-hidden="true">
          <path className="owv owv-6" d="M0,10 C240,50 480,-10 720,30 C960,70 1200,0 1440,20 L1440,360 L0,360 Z" />
          <path className="owv owv-7" d="M0,35 C180,80 400,10 600,55 C800,90 1040,20 1240,60 C1360,75 1420,40 1440,50 L1440,360 L0,360 Z" />
          <path className="owv owv-8" d="M0,60 C220,20 460,90 700,40 C940,0 1180,80 1440,55 L1440,360 L0,360 Z" />
          <path className="owv owv-1" d="M0,120 C200,30 360,180 540,110 C720,40 900,160 1100,70 C1280,-10 1380,140 1440,110 L1440,360 L0,360 Z" />
          <path className="owv owv-2" d="M0,150 C160,240 320,80 480,180 C640,260 800,100 980,190 C1160,270 1320,110 1440,170 L1440,360 L0,360 Z" />
          <path className="owv owv-3" d="M0,190 C220,100 440,260 660,160 C880,80 1100,240 1300,130 C1380,90 1420,160 1440,180 L1440,360 L0,360 Z" />
          <path className="owv owv-4" d="M0,225 C180,310 380,150 580,240 C780,320 980,170 1180,260 C1320,310 1400,210 1440,235 L1440,360 L0,360 Z" />
          <path className="owv owv-5" d="M0,260 C260,170 520,310 780,220 C1040,150 1260,290 1440,240 L1440,360 L0,360 Z" />
        </svg>
      </div>
      {flash && <div className="screen-flash" style={{background:flash}} />}
    </>
  );
}
