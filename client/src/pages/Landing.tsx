import { useAuth } from "@/_core/hooks/useAuth";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { getLoginUrl } from "@/const";

interface MenuItem {
  id: string;
  label: string;
  angle: number;
  path: string;
  color: string;
  ring: "outer" | "inner";
  speed: number;
  icon: ReactNode;
}

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const ITEMS: MenuItem[] = [
  { id: "dashboard", label: "Dashboard", angle: -90, path: "/", color: "#59E7FF", ring: "outer", speed: 8,
    icon: <svg {...iconProps}><path d="M4 20V10M10 20V4M16 20v-8M22 20H2" /></svg> },
  { id: "projects", label: "Gestão de Projetos", angle: 30, path: "/projects", color: "#D76BFF", ring: "outer", speed: 8,
    icon: <svg {...iconProps}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></svg> },
  { id: "budget", label: "Orçamento", angle: 150, path: "/budgets", color: "#3FFFD6", ring: "outer", speed: 8,
    icon: <svg {...iconProps}><path d="M12 2v20M17 6.5c-.8-1.2-2.6-2-5-2-3 0-5 1.6-5 3.8 0 5.4 10 3 10 7.4 0 2.2-2.2 3.8-5 3.8-2.6 0-4.4-1-5.2-2.4" /></svg> },
  { id: "briefing", label: "Criador de Briefing", angle: 90, path: "/briefing", color: "#FFCB6B", ring: "inner", speed: -11,
    icon: <svg {...iconProps}><path d="M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6" /></svg> },
  { id: "contracts", label: "Contratos", angle: 210, path: "/contracts", color: "#9B5CFF", ring: "inner", speed: -11,
    icon: <svg {...iconProps}><path d="M6 2h9l5 5v15H6zM14 2v6h6M9 15c2-2 4 2 6 0" /></svg> },
  { id: "client", label: "Área do Cliente", angle: 330, path: "/client-area", color: "#60A5FA", ring: "inner", speed: -11,
    icon: <svg {...iconProps}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5M16 5a3.5 3.5 0 0 1 0 6.6M18.5 15.3c1.7.7 2.7 2.2 3.1 4.7" /></svg> },
];

const RINGS = { outer: { rx: 41, ry: 37, tilt: -12 }, inner: { rx: 29, ry: 26, tilt: 15 } };

function point(ring: "outer" | "inner", angleDeg: number) {
  const r = RINGS[ring];
  const a = (angleDeg * Math.PI) / 180;
  const t = (r.tilt * Math.PI) / 180;
  const x = r.rx * Math.cos(a);
  const y = r.ry * Math.sin(a);
  return { x: 50 + x * Math.cos(t) - y * Math.sin(t), y: 50 + x * Math.sin(t) + y * Math.cos(t) };
}

function trail(ring: "outer" | "inner", angle: number, speed: number) {
  const dir = speed > 0 ? -1 : 1;
  let d = "";
  for (let i = 0; i <= 16; i++) {
    const p = point(ring, angle + dir * i * 2.6);
    d += `${i === 0 ? "M" : "L"}${(p.x * 10).toFixed(1)} ${(p.y * 9.2).toFixed(1)}`;
  }
  return d;
}

const STARS = (() => {
  let seed = 42;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  return Array.from({ length: 80 }, () => ({
    left: rnd() * 100, top: rnd() * 100, size: 1 + rnd() * 1.8,
    opacity: 0.18 + rnd() * 0.62, delay: -rnd() * 4, duration: 2.8 + rnd() * 3,
  }));
})();

export default function Landing() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [angles, setAngles] = useState(() => ITEMS.map((i) => i.angle));
  const [hover, setHover] = useState<string | null>(null);
  const hoverRef = useRef<string | null>(null);
  hoverRef.current = hover;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setAngles((prev) => prev.map((a, i) => a + ITEMS[i].speed * dt * (hoverRef.current ? 0.18 : 1)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleItemClick = (path: string) => { if (isAuthenticated) setLocation(path); };
  const handleLogin = () => { window.location.href = getLoginUrl(); };

  return (
    <div className="orbita-landing">
      <div className="orbit-wrap" aria-label="Órbita de navegação do Orbita">
        <div className="orbit-stars" aria-hidden="true">
          {STARS.map((s, i) => (
            <i key={i} style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size,
              ["--o" as string]: s.opacity, animationDelay: `${s.delay}s`, animationDuration: `${s.duration}s` }} />
          ))}
        </div>
        <div className="orbit-scene">
          <svg className="orbit-svg" viewBox="0 0 1000 920" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="gradOuter" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#8EE8CB" stopOpacity=".04" /><stop offset=".35" stopColor="#59E7FF" stopOpacity=".8" />
                <stop offset=".7" stopColor="#9B5CFF" stopOpacity=".5" /><stop offset="1" stopColor="#8EE8CB" stopOpacity=".04" />
              </linearGradient>
              <linearGradient id="gradInner" x1="1" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#D76BFF" stopOpacity=".05" /><stop offset=".4" stopColor="#9B5CFF" stopOpacity=".75" />
                <stop offset=".75" stopColor="#FFCB6B" stopOpacity=".5" /><stop offset="1" stopColor="#D76BFF" stopOpacity=".05" />
              </linearGradient>
              <filter id="ringBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4" /></filter>
            </defs>
            <ellipse cx="500" cy="460" rx="485" ry="359" fill="none" stroke="rgba(142,232,203,.16)" strokeWidth="1.2" strokeDasharray="2 7" transform="rotate(-12 500 460)" />
            <ellipse cx="500" cy="460" rx="331" ry="272" fill="none" stroke="rgba(215,107,255,.12)" strokeWidth="1" strokeDasharray="2 9" transform="rotate(15 500 460)" />
            <ellipse cx="500" cy="460" rx="410" ry="340" fill="none" stroke="rgba(255,255,255,.07)" transform="rotate(-12 500 460)" />
            <ellipse cx="500" cy="460" rx="410" ry="340" fill="none" stroke="url(#gradOuter)" strokeWidth="5" opacity=".35" filter="url(#ringBlur)" transform="rotate(-12 500 460)" />
            <ellipse cx="500" cy="460" rx="410" ry="340" fill="none" stroke="url(#gradOuter)" strokeWidth="1.6" transform="rotate(-12 500 460)" />
            <ellipse cx="500" cy="460" rx="290" ry="239" fill="none" stroke="rgba(255,255,255,.06)" transform="rotate(15 500 460)" />
            <ellipse cx="500" cy="460" rx="290" ry="239" fill="none" stroke="url(#gradInner)" strokeWidth="5" opacity=".32" filter="url(#ringBlur)" transform="rotate(15 500 460)" />
            <ellipse cx="500" cy="460" rx="290" ry="239" fill="none" stroke="url(#gradInner)" strokeWidth="1.6" transform="rotate(15 500 460)" />
            {ITEMS.map((item, i) => (
              <g key={item.id}>
                <path d={trail(item.ring, angles[i], item.speed)} fill="none" stroke={item.color} strokeWidth="6" strokeLinecap="round" opacity=".1" filter="url(#ringBlur)" />
                <path d={trail(item.ring, angles[i], item.speed)} fill="none" stroke={item.color} strokeWidth="2.2" strokeLinecap="round" opacity=".45" />
              </g>
            ))}
          </svg>

          <div className="orbit-center">
            <img className="core-logo" src="/icone-orbita.png" alt="Logo do Órbita" />
            <div className="core-over">
              <span className="tag">{isAuthenticated ? `Bem-vindo, ${user?.name || "Designer"}` : "seu universo de gestão"}</span>
              <button type="button" className="btn-briefing"
                onClick={() => (isAuthenticated ? setLocation("/briefing") : handleLogin())}>
                Criar Briefing
              </button>
            </div>
          </div>

          {ITEMS.map((item, i) => {
            const p = point(item.ring, angles[i]);
            const depth = (Math.sin((angles[i] * Math.PI) / 180) + 1) / 2;
            const isHover = hover === item.id;
            const scale = (0.84 + 0.25 * depth) * (isHover ? 1.09 : 1);
            return (
              <button key={item.id} type="button" className="node" aria-label={item.label}
                style={{ ["--c" as string]: item.color, left: `${p.x}%`, top: `${p.y}%`,
                  transform: `translate(-50%,-50%) scale(${scale.toFixed(3)})`,
                  opacity: isHover ? 1 : 0.58 + 0.42 * depth,
                  zIndex: isHover ? 6 : depth > 0.5 ? 5 : 2,
                  cursor: isAuthenticated ? "pointer" : "default" }}
                onClick={() => handleItemClick(item.path)}
                onPointerEnter={() => setHover(item.id)} onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(item.id)} onBlur={() => setHover(null)}>
                <span className="orb">{item.icon}</span>
                <span className="nl">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <style>{`
        .orbita-landing{min-height:100vh;width:100%;display:flex;align-items:center;justify-content:center;overflow:hidden;
          background:radial-gradient(560px 340px at 50% 46%,rgba(142,232,203,.10),transparent 62%),
          radial-gradient(430px 300px at 84% 10%,rgba(155,92,255,.15),transparent 65%),
          radial-gradient(430px 320px at 10% 90%,rgba(89,231,255,.10),transparent 65%),
          linear-gradient(160deg,#0d1424,#0B0F17 58%,#090c16)}
        .orbit-wrap{position:relative;width:min(980px,100vw);aspect-ratio:1/.92;overflow:hidden;perspective:1100px}
        .orbit-stars{position:absolute;inset:-26px;pointer-events:none}
        .orbit-stars i{position:absolute;border-radius:50%;background:#eafff6;animation:orbTwinkle 3.6s ease-in-out infinite}
        @keyframes orbTwinkle{0%,100%{opacity:var(--o)}50%{opacity:calc(var(--o)*.22)}}
        .orbit-scene{position:absolute;inset:0;transform-style:preserve-3d}
        .orbit-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
        .orbit-center{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:min(37%,300px);aspect-ratio:1;text-align:center;z-index:3;pointer-events:none}
        .orbit-center .core-logo{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:contain;border-radius:50%;mix-blend-mode:screen;
          -webkit-mask-image:radial-gradient(circle,#000 62%,transparent 72%);mask-image:radial-gradient(circle,#000 62%,transparent 72%);
          animation:coreGlow 5.5s ease-in-out infinite}
        @keyframes coreGlow{0%,100%{filter:drop-shadow(0 0 16px rgba(155,92,255,.38))}50%{filter:drop-shadow(0 0 30px rgba(89,231,255,.42))}}
        .orbit-center .core-over{position:absolute;left:0;right:0;top:58%;z-index:1;display:flex;flex-direction:column;align-items:center;gap:7px}
        .orbit-center .tag{white-space:nowrap;font-size:clamp(10px,2.4vw,12.5px);color:#c7d5e8;text-shadow:0 1px 10px rgba(0,0,0,.9)}
        .btn-briefing{pointer-events:auto;min-height:40px;padding:8px 18px;border:0;border-radius:999px;background:#FFF2B2;color:#0f0f0f;
          font-family:'Space Grotesk',sans-serif;font-size:13px;font-weight:700;white-space:nowrap;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.45)}
        .node{position:absolute;width:clamp(104px,24%,140px);border:0;background:transparent;display:flex;flex-direction:column;align-items:center;gap:8px;color:#fff;padding:0;text-align:center;-webkit-tap-highlight-color:transparent}
        .node .orb{position:relative;flex:none;width:clamp(74px,11vw,96px);height:clamp(74px,11vw,96px);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;
          background:radial-gradient(circle at 30% 20%,rgba(255,255,255,.95) 0 5%,rgba(255,255,255,.38) 14%,transparent 34%),
          radial-gradient(circle at 50% 118%,color-mix(in srgb,var(--c) 68%,transparent),transparent 58%),
          radial-gradient(circle at 36% 30%,color-mix(in srgb,var(--c) 52%,rgba(255,255,255,.22)),color-mix(in srgb,var(--c) 22%,rgba(10,16,28,.58)) 58%,rgba(4,8,16,.9) 100%);
          backdrop-filter:blur(12px) saturate(160%);border:1px solid color-mix(in srgb,var(--c) 72%,rgba(255,255,255,.25));
          box-shadow:inset -15px -19px 30px rgba(0,0,0,.48),inset 9px 11px 19px rgba(255,255,255,.2),0 19px 38px rgba(0,0,0,.52),0 0 34px color-mix(in srgb,var(--c) 42%,transparent);
          transition:box-shadow .25s,border-color .25s}
        .node .orb::before{content:"";position:absolute;top:12%;left:17%;width:36%;height:23%;border-radius:50%;
          background:radial-gradient(ellipse at center,rgba(255,255,255,.92),rgba(255,255,255,.28) 55%,transparent 75%);transform:rotate(-24deg);filter:blur(1px);pointer-events:none}
        .node svg{position:relative;z-index:1;width:31px;height:31px;filter:drop-shadow(0 0 8px var(--c)) drop-shadow(0 2px 6px rgba(0,0,0,.5))}
        .node .nl{display:inline-block;color:#fff;font-size:clamp(11px,2.4vw,13.5px);font-weight:650;line-height:1.18;padding:5px 12px;border-radius:999px;
          background:rgba(7,12,20,.7);backdrop-filter:blur(10px);border:1px solid color-mix(in srgb,var(--c) 48%,transparent);box-shadow:0 9px 22px rgba(0,0,0,.38)}
        .node:hover .orb,.node:focus-visible .orb{border-color:var(--c);box-shadow:inset -15px -19px 30px rgba(0,0,0,.42),0 22px 44px rgba(0,0,0,.55),0 0 52px color-mix(in srgb,var(--c) 62%,transparent)}
        .node:focus-visible{outline:none}
        @media (max-width:560px){.orbit-wrap{aspect-ratio:1/1.05}.orbit-center{width:45%}.orbit-center .core-over{top:56%;gap:5px}
          .orbit-center .tag{font-size:10px}.btn-briefing{min-height:38px;padding:6px 12px;font-size:11px}}
        @media (prefers-reduced-motion:reduce){.orbit-stars i,.orbit-center .core-logo{animation:none}}
      `}</style>
    </div>
  );
}
