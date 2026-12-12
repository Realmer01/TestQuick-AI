"use client";
import Link from "next/link";
import { UserButton, useUser } from "@clerk/nextjs";
import { useState, useEffect, useRef, ReactNode, FC } from "react";

// ─── Design Tokens ───────────────────────────────────────────────
const C = {
  primary: "#6366f1",        // Indigo 500
  primaryDark: "#4f46e5",    // Indigo 600
  primaryLight: "#818cf8",   // Indigo 400
  primaryBg: "#eef2ff",      // Indigo 50
  primaryMid: "#c7d2fe",     // Indigo 200
  ink: "#0f172a",            // Slate 900
  inkMid: "#334155",         // Slate 700
  muted: "#64748b",          // Slate 500
  subtle: "#94a3b8",         // Slate 400
  border: "#cbd5e1",         // Slate 300
  borderMid: "#94a3b8",      // Slate 400
  surface: "#ffffff",
  surfaceAlt: "#f8fafc",     // Slate 50
  bg: "#fafaff",             // Indigo tint bg
} as const;

// ─── Hooks ────────────────────────────────────────────────────────
function useInView(threshold = 0.12): [React.RefObject<HTMLDivElement>, boolean] {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setInView(true); },
      { threshold }
    );
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  //@ts-ignore
  return [ref, inView];
}

function useScrollY(): number {
  const [y, setY] = useState(0);
  useEffect(() => {
    const fn = () => setY(window.scrollY);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);
  return y;
}

// ─── Components ───────────────────────────────────────────────────

interface GlowCardProps {
  children: ReactNode;
  accent?: string;
  style?: React.CSSProperties;
  className?: string;
}
const GlowCard: FC<GlowCardProps> = ({ children, accent = C.primary, style = {} }) => {
  const [hov, setHov] = useState(false);
  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: C.surface,
        border: `1px solid ${hov ? accent + "66" : C.border}`,
        borderRadius: 16,
        padding: "1.75rem",
        position: "relative",
        overflow: "hidden",
        transition: "border-color 0.3s, box-shadow 0.3s, transform 0.25s",
        boxShadow: hov
          ? `0 0 0 1px ${accent}18, 0 8px 32px ${accent}14, 0 2px 8px rgba(0,0,0,0.05)`
          : "0 1px 3px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.03)",
        transform: hov ? "translateY(-2px)" : "none",
        ...style,
      }}
    >
      {hov && (
        <div style={{
          position: "absolute", top: 0, left: 0, right: 0, height: 2,
          background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
          borderRadius: "16px 16px 0 0",
        }} />
      )}
      {children}
    </div>
  );
};

interface BadgeProps { children: ReactNode }
const GreenBadge: FC<BadgeProps> = ({ children }) => (
  <span style={{
    display: "inline-flex", alignItems: "center", gap: 7,
    padding: "6px 14px 6px 10px", borderRadius: 999,
    background: C.primaryBg, border: `1px solid ${C.primaryMid}`,
    fontSize: 12, fontFamily: "'Geist', sans-serif", fontWeight: 500,
    color: C.primaryDark, letterSpacing: "0.01em",
    position: "relative", overflow: "hidden",
  }}>
    <span style={{
      position: "absolute", top: 0, left: "-100%", width: "55%", height: "100%",
      background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)",
      animation: "shimmer 2.8s infinite",
    }} />
    {children}
  </span>
);

interface MagicButtonProps {
  children: ReactNode;
  primary?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}
const MagicButton: FC<MagicButtonProps> = ({ children, primary = true, onClick, style = {} }) => {
  const [hov, setHov] = useState(false);
  return primary ? (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        fontFamily: "'Geist', sans-serif", fontWeight: 600, fontSize: 14,
        padding: "11px 24px", borderRadius: 10, border: "none", cursor: "pointer",
        background: hov
          ? `linear-gradient(135deg, ${C.primaryDark}, ${C.primary})`
          : `linear-gradient(135deg, ${C.primary}, ${C.primaryLight})`,
        color: "#fff",
        boxShadow: hov
          ? `0 8px 24px ${C.primary}50, 0 2px 8px ${C.primary}30`
          : `0 4px 14px ${C.primary}38`,
        transform: hov ? "translateY(-1px)" : "none",
        transition: "all 0.2s ease",
        letterSpacing: "0.01em",
        ...style,
      }}
    >{children}</button>
  ) : (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        fontFamily: "'Geist', sans-serif", fontWeight: 500, fontSize: 14,
        padding: "10px 22px", borderRadius: 10, cursor: "pointer",
        background: hov ? C.primaryBg : C.surface,
        color: C.inkMid, border: `1px solid ${hov ? C.primaryMid : C.border}`,
        boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
        transform: hov ? "translateY(-1px)" : "none",
        transition: "all 0.2s ease",
        letterSpacing: "0.01em",
        ...style,
      }}
    >{children}</button>
  );
};

// ─── Connect GitHub CTA (only usable once signed in) ──────────────
interface GithubCTAProps { children: ReactNode; variant?: "primary" | "light" }
const GithubCTA: FC<GithubCTAProps> = ({ children, variant = "primary" }) => {
  const { isSignedIn } = useUser();
  const [hov, setHov] = useState(false);
  const locked = !isSignedIn;
  const showLocked = locked && hov;

  const base: React.CSSProperties = variant === "light"
    ? { background: "#fff", color: C.primaryDark, boxShadow: "0 4px 14px rgba(0,0,0,0.15)" }
    : {
      background: hov
        ? `linear-gradient(135deg, ${C.primaryDark}, ${C.primary})`
        : `linear-gradient(135deg, ${C.primary}, ${C.primaryLight})`,
      color: "#fff",
      boxShadow: `0 4px 14px ${C.primary}38`,
    };

  return (
    <div
      style={{ position: "relative", display: "inline-block" }}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
    >
      <button
        aria-disabled={locked}
        onClick={() => { if (!locked) window.location.href = "/api/github"; }}
        style={{
          fontFamily: "'Geist', sans-serif", fontWeight: 600, fontSize: 14,
          padding: "12px 26px", borderRadius: 10, border: "none",
          cursor: locked ? "not-allowed" : "pointer",
          letterSpacing: "0.01em", transition: "all 0.2s ease",
          ...base,
          ...(showLocked && { background: "#ef4444", color: "#fff", boxShadow: "0 4px 14px rgba(239,68,68,0.35)" }),
          transform: hov && !locked ? "translateY(-1px)" : "none",
        }}
      >{children}</button>

      {/* paddingTop bridges the gap so the pointer can reach the Sign in link */}
      {showLocked && (
        <div role="tooltip" style={{
          position: "absolute", top: "100%", left: "50%", transform: "translateX(-50%)",
          paddingTop: 8, zIndex: 20,
        }}>
          <div style={{
            whiteSpace: "nowrap", fontFamily: "'Geist', sans-serif", fontSize: 12.5,
            padding: "7px 12px", borderRadius: 8, background: C.ink, color: "#fff",
            boxShadow: "0 6px 18px rgba(0,0,0,0.18)",
          }}>
            🔒 Sign in first to connect your GitHub ·{" "}
            <Link href="/sign-in" style={{ color: C.primaryMid, fontWeight: 600, textDecoration: "none" }}>Sign in →</Link>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Terminal Animation ────────────────────────────────────────────
const TERM_LINES: { delay: number; color: string; text: string }[] = [
  { delay: 0, color: "#9aaa8c", text: "$ testquick connect --repo github.com/acme/shop-app" },
  { delay: 700, color: C.primary, text: "✦ Reading repository via GitHub API..." },
  { delay: 1400, color: C.inkMid, text: "  → 25 key source files selected  ·  app/  components/  lib/" },
  { delay: 2100, color: C.primary, text: "✦ Generating test cases with Gemini..." },
  { delay: 2800, color: C.inkMid, text: "  → 7 test cases  ·  ui  auth  form  api  edge-case" },
  { delay: 3500, color: C.primary, text: "✦ Writing Playwright script · opening Browserbase session..." },
  { delay: 4200, color: C.inkMid, text: "  → [NAVIGATION] https://shop.acme.dev/sign-in" },
  { delay: 5000, color: "#4ade80", text: "✓ Test passed  ·  console logs + session replay saved" },
];

const TerminalMockup: FC = () => {
  const [visible, setVisible] = useState(0);
  const [started, setStarted] = useState(false);
  const [ref, inView] = useInView(0.3);

  useEffect(() => {
    if (!inView || started) return;
    setStarted(true);
    TERM_LINES.forEach(({ delay }, i) => {
      setTimeout(() => setVisible(v => Math.max(v, i + 1)), delay);
    });
  }, [inView, started]);

  return (
    <div ref={ref} style={{
      background: "#0e1a08", borderRadius: 14, overflow: "hidden",
      border: "1px solid rgba(109,152,70,0.2)",
      boxShadow: `0 24px 64px rgba(13,26,5,0.16), 0 4px 16px rgba(13,26,5,0.08), 0 0 0 1px ${C.primary}18`,
    }}>
      {/* Title bar */}
      <div style={{
        padding: "10px 14px", background: "#0a1205",
        display: "flex", alignItems: "center", gap: 7,
        borderBottom: "1px solid rgba(109,152,70,0.12)",
      }}>
        {["#ff5f57", "#febc2e", "#28c840"].map(c => (
          <span key={c} style={{ width: 12, height: 12, borderRadius: "50%", background: c, display: "inline-block" }} />
        ))}
        <span style={{ fontFamily: "'Geist Mono', monospace", fontSize: 11, color: "#6b7a5e", marginLeft: 8 }}>
          testquick — zsh
        </span>
      </div>
      {/* Lines */}
      <div style={{ padding: "1.25rem 1.5rem", minHeight: 220 }}>
        {TERM_LINES.slice(0, visible).map((l, i) => (
          <div key={i} style={{
            fontFamily: "'Geist Mono', monospace", fontSize: 12.5,
            color: l.color, marginBottom: 5, lineHeight: 1.65,
            animation: "fadeUpLine 0.3s ease",
          }}>
            {l.text}
          </div>
        ))}
        {visible < TERM_LINES.length && (
          <span style={{ fontFamily: "'Geist Mono', monospace", fontSize: 13, color: C.primary, animation: "blink 1s steps(1) infinite" }}>▋</span>
        )}
      </div>
    </div>
  );
};

// ─── Pipeline Diagram ─────────────────────────────────────────────
const PIPELINE: { icon: string; label: string; sub: string }[] = [
  { icon: "⬡", label: "GitHub Repo", sub: "Connect via OAuth" },
  { icon: "✦", label: "AI Analysis", sub: "Read key source files" },
  { icon: "⚙", label: "Test Generation", sub: "5–8 test cases" },
  { icon: "☁", label: "Browserbase", sub: "Cloud Chromium run" },
  { icon: "✓", label: "Results", sub: "Logs + session replay" },
];

const PipelineViz: FC = () => {
  const [ref, inView] = useInView(0.2);
  return (
    <div ref={ref} style={{ display: "flex", alignItems: "center", gap: 0, overflowX: "auto", paddingBottom: 8 }}>
      {PIPELINE.map((p, i) => (
        <div key={p.label} style={{ display: "flex", alignItems: "center", flex: i < PIPELINE.length - 1 ? "1 0 auto" : "0 0 auto" }}>
          <div style={{
            display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
            minWidth: 96,
            opacity: inView ? 1 : 0,
            transform: inView ? "none" : "translateY(16px)",
            transition: `opacity 0.5s ease ${i * 0.1}s, transform 0.5s ease ${i * 0.1}s`,
          }}>
            <div style={{
              width: 52, height: 52, borderRadius: 14,
              background: i === 0 ? C.inkMid : i === PIPELINE.length - 1 ? C.primary : C.primaryBg,
              border: `1px solid ${i === 0 ? "transparent" : i === PIPELINE.length - 1 ? "transparent" : C.primaryMid}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 22, color: i === 0 || i === PIPELINE.length - 1 ? "#fff" : C.primary,
              boxShadow: i === PIPELINE.length - 1 ? `0 4px 16px ${C.primary}44` : "none",
            }}>
              {p.icon}
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontFamily: "'Geist', sans-serif", fontWeight: 600, fontSize: 12, color: C.inkMid }}>{p.label}</div>
              <div style={{ fontFamily: "'Geist', sans-serif", fontSize: 11, color: C.subtle, marginTop: 2 }}>{p.sub}</div>
            </div>
          </div>
          {i < PIPELINE.length - 1 && (
            <div style={{
              flex: 1, height: 1, minWidth: 20,
              background: `linear-gradient(90deg, ${C.primaryMid}, ${C.primaryMid})`,
              margin: "0 4px", marginBottom: 28,
              opacity: inView ? 1 : 0,
              transition: `opacity 0.4s ease ${(i + 0.5) * 0.1}s`,
              position: "relative",
            }}>
              <div style={{
                position: "absolute", right: -4, top: "50%", transform: "translateY(-50%)",
                width: 8, height: 8, borderRadius: "50%", background: C.primaryMid,
              }} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

// ─── Features Data ────────────────────────────────────────────────
interface Feature { icon: string; label: string; body: string; accent: string }
const FEATURES: Feature[] = [
  { icon: "⬡", label: "GitHub Integration", body: "Connect public or private repos with GitHub OAuth. TestQuickAI reads your routes, components and source files through the GitHub API — nothing to install.", accent: C.primary },
  { icon: "✦", label: "AI Test Generation", body: "Gemini reads up to 25 key source files and writes 5–8 focused test cases across UI, auth, forms, API, integration and edge cases.", accent: "#2e7d32" },
  { icon: "☁", label: "Browserbase Execution", body: "Every test runs in a real Chromium browser on Browserbase's cloud — no local browsers, Docker or Selenium grid.", accent: "#558b2f" },
  { icon: "🎬", label: "Session Replays", body: "Each run links to its Browserbase session replay, so you can watch exactly what the browser did when a test failed.", accent: "#33691e" },
  { icon: "🧩", label: "Context-Aware Scripts", body: "Playwright scripts are written from your real source code — labels, placeholders and button text — with waits and fallback clicks built in. Regenerate any time your UI changes.", accent: C.primaryDark },
  { icon: "📋", label: "Clear Failure Logs", body: "Step-by-step logs, browser console output, page navigations and plain-English hints like “redirected to sign-in” — not just a pass/fail badge.", accent: "#1b5e20" },
];

// ─── Steps Data ───────────────────────────────────────────────────
interface Step { n: string; icon: string; title: string; desc: string }
const STEPS: Step[] = [
  { n: "01", icon: "⬡", title: "Connect your GitHub repo", desc: "Authorize GitHub and pick a repository. TestQuickAI reads its file tree and selects the key source files to learn your app's structure." },
  { n: "02", icon: "✦", title: "AI generates test cases", desc: "Gemini analyzes your routes and components and writes 5–8 test cases with target routes and expected results. Edit any of them before running." },
  { n: "03", icon: "☁", title: "Browserbase runs the tests", desc: "Each test becomes a Playwright script that runs in a Chromium browser on Browserbase against your deployed or tunneled URL." },
  { n: "04", icon: "✓", title: "Review results & iterate", desc: "See pass/fail status, step-by-step logs and the generated code, open the session replay, then re-run cached scripts or regenerate after changes." },
];

// ─── Dot Grid Background ──────────────────────────────────────────
const DotGrid: FC = () => (
  <div style={{
    position: "absolute", inset: 0, zIndex: 0, pointerEvents: "none",
    backgroundImage: `radial-gradient(circle, ${C.primaryMid} 1px, transparent 1px)`,
    backgroundSize: "28px 28px",
    maskImage: "radial-gradient(ellipse 75% 55% at 50% 0%, black 0%, transparent 100%)",
  }} />
);

// ─── Orbs ─────────────────────────────────────────────────────────
const Orbs: FC = () => (
  <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 0 }}>
    <div style={{ position: "absolute", top: "-8%", right: "-6%", width: 560, height: 560, borderRadius: "50%", background: `radial-gradient(circle, ${C.primary}14 0%, transparent 70%)` }} />
    <div style={{ position: "absolute", top: "40%", left: "-6%", width: 380, height: 380, borderRadius: "50%", background: `radial-gradient(circle, ${C.primaryLight}0e 0%, transparent 70%)` }} />
    <div style={{ position: "absolute", bottom: "8%", right: "20%", width: 280, height: 280, borderRadius: "50%", background: `radial-gradient(circle, ${C.primaryDark}0a 0%, transparent 70%)` }} />
  </div>
);

// ═══════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════════════
const TestQuickAILanding: FC = () => {
  const scrollY = useScrollY();
  const { isLoaded, isSignedIn } = useUser();
  const [heroRef, heroIn] = useInView(0.05);
  const [featRef, featIn] = useInView(0.1);
  const [stepsRef, stepsIn] = useInView(0.1);
  const scrolled = scrollY > 30;

  const anim = (inView: boolean, delay = 0, from = "translateY(20px)"): React.CSSProperties => ({
    opacity: inView ? 1 : 0,
    transform: inView ? "none" : from,
    transition: `opacity 0.65s ease ${delay}s, transform 0.65s ease ${delay}s`,
  });

  return (
    <>
      <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Geist:wght@300;400;500;600&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet" />
      <style>{`
        @keyframes shimmer    { 0%{left:-100%} 100%{left:200%} }
        @keyframes fadeUpLine { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:none} }
        @keyframes blink      { 0%,100%{opacity:1} 50%{opacity:0} }
        @keyframes float      { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-7px)} }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::selection { background: ${C.primaryMid}; color: ${C.primaryDark}; }
        html { scroll-behavior: smooth; }
      `}</style>

      <div style={{ fontFamily: "'Geist', sans-serif", background: C.bg, color: C.ink, minHeight: "100vh" }}>

        {/* ── NAV ── */}
        <header style={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 100,
          background: scrolled ? "rgba(247,250,244,0.88)" : "transparent",
          backdropFilter: scrolled ? "blur(18px) saturate(180%)" : "none",
          // Always a 1px border, only its colour fades. Toggling from "none" animated a thick
          // near-black line (none = currentColor + medium width) on every scroll past the top.
          borderBottom: `1px solid ${scrolled ? C.border : "transparent"}`,
          transition: "background-color 0.4s ease, border-color 0.4s ease, backdrop-filter 0.4s ease",
        }}>
          <div style={{ maxWidth: 1200, margin: "0 auto", height: 60, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 2rem" }}>
            {/* Logo */}
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <div style={{
                width: 32, height: 32, borderRadius: 9,
                background: `linear-gradient(135deg, ${C.primaryDark}, ${C.primary})`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 16, boxShadow: `0 4px 12px ${C.primary}44`,
              }}>⚡</div>
              <span style={{ fontFamily: "'Geist', sans-serif", fontWeight: 600, fontSize: 16, letterSpacing: "-0.02em", color: C.ink }}>TestQuickAI</span>
              <span style={{
                fontFamily: "'Geist Mono', monospace", fontSize: 10, fontWeight: 500,
                color: C.primary, background: C.primaryBg, border: `1px solid ${C.primaryMid}`,
                borderRadius: 6, padding: "2px 7px", letterSpacing: "0.04em",
              }}>AI</span>
            </div>

            {/* Nav links */}
            <nav style={{ display: "flex", gap: 2 }}>
              {(["Features", "How it works"] as string[]).map(l => (
                <a key={l} href={`#${l.toLowerCase().replace(/\s+/g, "-")}`}
                  style={{ fontFamily: "'Geist', sans-serif", fontSize: 13, color: C.muted, textDecoration: "none", padding: "6px 14px", borderRadius: 8, transition: "color 0.2s, background 0.2s" }}
                  onMouseEnter={e => { (e.target as HTMLElement).style.color = C.ink; (e.target as HTMLElement).style.background = C.primaryBg; }}
                  onMouseLeave={e => { (e.target as HTMLElement).style.color = C.muted; (e.target as HTMLElement).style.background = "transparent"; }}
                >{l}</a>
              ))}
            </nav>

            {/* CTA */}
            <div style={{ display: "flex", gap: 12, alignItems: "center", minWidth: 96, justifyContent: "flex-end" }}>
              {isLoaded && (isSignedIn ? (
                <>
                  <Link href="/workspace"><MagicButton>Go to workspace →</MagicButton></Link>
                  <UserButton />
                </>
              ) : (
                <Link href="/sign-in"><MagicButton>Sign in</MagicButton></Link>
              ))}
            </div>
          </div>
        </header>

        {/* ── HERO ── */}
        <section ref={heroRef} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", padding: "7rem 2rem 4rem", position: "relative", overflow: "hidden" }}>
          <DotGrid />
          <Orbs />

          <div style={{ position: "relative", zIndex: 1, maxWidth: 820, margin: "0 auto" }}>
            {/* Badge */}
            <div style={{ marginBottom: 24, ...anim(heroIn, 0) }}>
              <GreenBadge>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.primary, display: "inline-block", animation: "blink 1.6s infinite" }} />
                Powered by AI + Browserbase — now in beta
              </GreenBadge>
            </div>

            {/* H1 */}
            <h1 style={{
              fontFamily: "'Instrument Serif', serif",
              fontSize: "clamp(3rem, 7.5vw, 6.5rem)",
              lineHeight: 1.02, letterSpacing: "-0.035em",
              color: C.ink, marginBottom: "1.4rem",
              ...anim(heroIn, 0.1),
            }}>
              Connect repo.<br />
              <span style={{
                background: `linear-gradient(135deg, ${C.primaryDark} 0%, ${C.primary} 50%, ${C.primaryLight} 100%)`,
                WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text",
              }}>AI tests it.</span>
            </h1>

            {/* Sub */}
            <p style={{
              fontSize: "clamp(1rem, 1.8vw, 1.2rem)", color: C.muted, lineHeight: 1.7,
              maxWidth: 560, margin: "0 auto 2.5rem",
              ...anim(heroIn, 0.2),
            }}>
              Connect your GitHub repository, let AI write focused end-to-end tests from your code, and watch them run in real cloud browsers on Browserbase — all in minutes.
            </p>

            {/* CTAs */}
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginBottom: "3rem", ...anim(heroIn, 0.3) }}>
              <GithubCTA>⬡ Connect GitHub repo →</GithubCTA>
            </div>

            {/* Trust chips */}
            <div style={{ display: "flex", gap: 20, justifyContent: "center", flexWrap: "wrap", ...anim(heroIn, 0.4) }}>
              {["1,000 free credits to start", "Built for Next.js apps", "No local browsers needed"].map(t => (
                <span key={t} style={{ fontFamily: "'Geist', sans-serif", fontSize: 12.5, color: C.subtle, display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ color: C.primary, fontWeight: 700 }}>✓</span> {t}
                </span>
              ))}
            </div>
          </div>

          {/* Terminal */}
          <div style={{
            maxWidth: 700, width: "100%", margin: "4rem auto 0",
            position: "relative", zIndex: 1,
            animation: heroIn ? "float 5s ease-in-out infinite" : "none",
            ...anim(heroIn, 0.55),
          }}>
            <div style={{ position: "absolute", inset: -1, borderRadius: 16, background: `linear-gradient(135deg, ${C.primary}44, ${C.primaryLight}22)`, filter: "blur(20px)", zIndex: -1 }} />
            <TerminalMockup />
          </div>
        </section>

        {/* ── PIPELINE ── */}
        <section style={{ background: C.surface, borderTop: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}`, padding: "3.5rem 2rem" }}>
          <div style={{ maxWidth: 1100, margin: "0 auto" }}>
            <p style={{ fontFamily: "'Geist Mono', monospace", fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: C.subtle, textAlign: "center", marginBottom: "2.5rem" }}>How it flows</p>
            <PipelineViz />
          </div>
        </section>

        {/* ── FEATURES ── */}
        <section id="features" ref={featRef} style={{ maxWidth: 1200, margin: "0 auto", padding: "5rem 2rem 5rem" }}>
          <div style={{ textAlign: "center", marginBottom: "3.5rem" }}>
            <GreenBadge>Capabilities</GreenBadge>
            <h2 style={{
              fontFamily: "'Instrument Serif', serif",
              fontSize: "clamp(2rem, 4vw, 3rem)", letterSpacing: "-0.03em",
              color: C.ink, marginTop: 16, lineHeight: 1.1,
            }}>
              Everything in one pipeline
            </h2>
            <p style={{ fontSize: 15, color: C.muted, marginTop: 12, maxWidth: 480, margin: "12px auto 0", lineHeight: 1.65 }}>
              From repository to running tests — no DevOps, no local browsers, no hand-written scripts.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 14 }}>
            {FEATURES.map((f, i) => (
              <GlowCard key={f.label} accent={f.accent} style={{
                ...anim(featIn, i * 0.08),
              }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 12, marginBottom: 16,
                  background: C.primaryBg, border: `1px solid ${C.primaryMid}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 20, color: f.accent,
                }}>
                  {f.icon}
                </div>
                <h3 style={{ fontFamily: "'Geist', sans-serif", fontWeight: 600, fontSize: 15.5, color: C.ink, marginBottom: 8 }}>{f.label}</h3>
                <p style={{ fontFamily: "'Geist', sans-serif", fontSize: 13.5, color: C.muted, lineHeight: 1.65 }}>{f.body}</p>
              </GlowCard>
            ))}
          </div>
        </section>

        {/* ── HOW IT WORKS ── */}
        <section id="how-it-works" ref={stepsRef} style={{ background: C.surface, borderTop: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}`, padding: "5rem 2rem" }}>
          <div style={{ maxWidth: 1100, margin: "0 auto" }}>
            <div style={{ textAlign: "center", marginBottom: "3.5rem" }}>
              <GreenBadge>Process</GreenBadge>
              <h2 style={{ fontFamily: "'Instrument Serif', serif", fontSize: "clamp(2rem, 4vw, 3rem)", letterSpacing: "-0.03em", color: C.ink, marginTop: 16, lineHeight: 1.1 }}>
                Zero to tested in four steps
              </h2>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
              {STEPS.map((s, i) => (
                <div key={s.n} style={anim(stepsIn, i * 0.12)}>
                  <GlowCard accent={C.primary} style={{ height: "100%" }}>
                    {/* Step number + icon */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
                      <span style={{
                        fontFamily: "'Geist Mono', monospace", fontSize: 11, fontWeight: 600,
                        color: C.primary, background: C.primaryBg, border: `1px solid ${C.primaryMid}`,
                        borderRadius: 6, padding: "3px 8px", letterSpacing: "0.06em",
                      }}>{s.n}</span>
                      <span style={{
                        width: 36, height: 36, borderRadius: 10,
                        background: C.primaryBg, border: `1px solid ${C.primaryMid}`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 17, color: C.primary,
                      }}>{s.icon}</span>
                    </div>
                    <h3 style={{ fontFamily: "'Geist', sans-serif", fontWeight: 600, fontSize: 15.5, color: C.ink, marginBottom: 10, lineHeight: 1.3 }}>{s.title}</h3>
                    <p style={{ fontFamily: "'Geist', sans-serif", fontSize: 13.5, color: C.muted, lineHeight: 1.65 }}>{s.desc}</p>
                  </GlowCard>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── BROWSERBASE CALLOUT ── */}
        <section style={{ maxWidth: 1100, margin: "0 auto", padding: "5rem 2rem" }}>
          <div style={{
            background: C.surface, border: `1px solid ${C.border}`, borderRadius: 20,
            padding: "3rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3rem",
            alignItems: "center", boxShadow: "0 4px 24px rgba(13,26,5,0.06)",
          }}>
            <div>
              <GreenBadge>Powered by Browserbase</GreenBadge>
              <h3 style={{ fontFamily: "'Instrument Serif', serif", fontSize: "clamp(1.6rem, 3vw, 2.4rem)", color: C.ink, marginTop: 16, marginBottom: 14, lineHeight: 1.15, letterSpacing: "-0.025em" }}>
                Real browsers.<br />Zero infrastructure.
              </h3>
              <p style={{ fontFamily: "'Geist', sans-serif", fontSize: 14.5, color: C.muted, lineHeight: 1.7, marginBottom: 24 }}>
                We use Browserbase to run every test in a real Chromium browser in the cloud. No Selenium grids to manage, no Docker to configure, nothing to install locally.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {[
                  "A fresh cloud Chromium session for every test run",
                  "Session replay link for every run",
                  "Browser console output and page navigations captured",
                  "Works with deployed URLs or ngrok tunnels",
                ].map(item => (
                  <div key={item} style={{ display: "flex", alignItems: "flex-start", gap: 10, fontFamily: "'Geist', sans-serif", fontSize: 13.5, color: C.inkMid }}>
                    <span style={{ width: 20, height: 20, borderRadius: "50%", background: C.primaryBg, border: `1px solid ${C.primaryMid}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: C.primary, fontWeight: 700, flexShrink: 0, marginTop: 1 }}>✓</span>
                    {item}
                  </div>
                ))}
              </div>
            </div>

            {/* Mini metrics panel — illustrative example, labelled as such */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <p style={{ fontFamily: "'Geist Mono', monospace", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: C.subtle }}>
                Example run report
              </p>
              {[
                { label: "auth flows", passed: 3, failed: 0, pct: 100 },
                { label: "landing page", passed: 2, failed: 0, pct: 100 },
                { label: "contact form", passed: 1, failed: 1, pct: 50 },
                { label: "api routes", passed: 2, failed: 0, pct: 100 },
              ].map(r => (
                <div key={r.label} style={{
                  background: C.surfaceAlt, border: `1px solid ${C.border}`,
                  borderRadius: 12, padding: "1rem 1.25rem",
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <span style={{ fontFamily: "'Geist Mono', monospace", fontSize: 12, color: C.inkMid }}>{r.label}</span>
                    <div style={{ display: "flex", gap: 8, fontSize: 12, fontFamily: "'Geist', sans-serif" }}>
                      <span style={{ color: C.primary, fontWeight: 600 }}>✓ {r.passed}</span>
                      {r.failed > 0 && <span style={{ color: "#d32f2f", fontWeight: 600 }}>✗ {r.failed}</span>}
                    </div>
                  </div>
                  <div style={{ background: C.border, borderRadius: 99, height: 5, overflow: "hidden" }}>
                    <div style={{ width: `${r.pct}%`, height: "100%", background: r.pct === 100 ? C.primary : `linear-gradient(90deg, ${C.primary}, ${C.primaryLight})`, borderRadius: 99, transition: "width 1s ease" }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── CTA ── */}
        <section style={{ padding: "1rem 2rem 6rem" }}>
          <div style={{
            maxWidth: 900, margin: "0 auto", position: "relative",
            background: `linear-gradient(145deg, ${C.primaryDark}, ${C.primary})`,
            borderRadius: 24, padding: "4.5rem 3rem", textAlign: "center",
            boxShadow: `0 32px 80px ${C.primary}30, 0 8px 24px ${C.primary}20`,
            overflow: "hidden",
          }}>
            <div style={{ position: "absolute", top: "-25%", right: "-8%", width: 360, height: 360, borderRadius: "50%", background: "rgba(255,255,255,0.06)", pointerEvents: "none" }} />
            <div style={{ position: "absolute", bottom: "-20%", left: "-4%", width: 280, height: 280, borderRadius: "50%", background: "rgba(255,255,255,0.04)", pointerEvents: "none" }} />
            <div style={{ position: "relative", zIndex: 1 }}>
              <div style={{ marginBottom: 20 }}>
                <span style={{ background: "rgba(255,255,255,0.15)", borderRadius: 999, padding: "5px 14px", fontSize: 12, fontFamily: "'Geist', sans-serif", fontWeight: 500, color: "rgba(255,255,255,0.9)", letterSpacing: "0.04em" }}>
                  ⚡ Ready when you are
                </span>
              </div>
              <h2 style={{ fontFamily: "'Instrument Serif', serif", fontSize: "clamp(2rem, 5vw, 3.4rem)", color: "#fff", marginBottom: 16, letterSpacing: "-0.03em", lineHeight: 1.08 }}>
                Ship with confidence.<br />
                <em>Always.</em>
              </h2>
              <p style={{ fontFamily: "'Geist', sans-serif", fontSize: 15.5, color: "rgba(255,255,255,0.72)", maxWidth: 460, margin: "0 auto 2.5rem", lineHeight: 1.65 }}>
                Connect your GitHub repo and have AI-generated tests running in Browserbase within minutes.
              </p>
              <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
                <GithubCTA variant="light">⬡ Connect GitHub →</GithubCTA>
              </div>
            </div>
          </div>
        </section>

        {/* ── FOOTER ── */}
        <footer style={{ borderTop: `1px solid ${C.border}`, padding: "2.5rem 2rem", background: C.surface }}>
          <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: `linear-gradient(135deg, ${C.primaryDark}, ${C.primary})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>⚡</div>
              <span style={{ fontFamily: "'Geist', sans-serif", fontWeight: 600, fontSize: 15, color: C.ink }}>TestQuickAI</span>
            </div>
            <span style={{ fontFamily: "'Geist', sans-serif", fontSize: 13, color: C.subtle }}>
              © {new Date().getFullYear()} TestQuickAI. All rights reserved.
            </span>
            <div style={{ display: "flex", gap: 24 }}>
              {(["Terms", "Privacy", "Contact", "Docs"] as string[]).map(l => (
                <a key={l} href="#" style={{ fontFamily: "'Geist', sans-serif", fontSize: 13, color: C.subtle, textDecoration: "none", transition: "color 0.2s" }}
                  onMouseEnter={e => (e.target as HTMLElement).style.color = C.ink}
                  onMouseLeave={e => (e.target as HTMLElement).style.color = C.subtle}
                >{l}</a>
              ))}
            </div>
          </div>
        </footer>
      </div>
    </>
  );
};

export default TestQuickAILanding;