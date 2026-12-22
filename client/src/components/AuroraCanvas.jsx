import React, { useEffect, useRef } from 'react';

const PALETTES = {
  aurora: ['#10b981', '#38bdf8', '#a78bfa', '#fbbf24'],
  emerald: ['#10b981', '#34d399', '#fbbf24', '#059669'],
  midnight: ['#38bdf8', '#818cf8', '#60a5fa', '#c084fc'],
  crimson: ['#f43f5e', '#fbbf24', '#fb7185', '#f59e0b'],
  obsidian: ['#fbbf24', '#94a3b8', '#fde68a', '#34d399'],
};

export default function AuroraCanvas({ themeId = 'aurora' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = null;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const colors = PALETTES[themeId] || PALETTES.aurora;
    const particles = Array.from({ length: 42 }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.1 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -0.12 - Math.random() * 0.28,
      alpha: 0.18 + Math.random() * 0.45,
      color: colors[i % colors.length],
    }));

    let t = 0;
    const render = () => {
      t += 0.008;
      ctx.clearRect(0, 0, w, h);

      // Soft drifting aurora orbs
      for (let i = 0; i < 3; i++) {
        const cx = w * (0.25 + 0.25 * i) + Math.sin(t + i * 2.1) * (w * 0.08);
        const cy = h * (0.32 + 0.18 * (i % 2)) + Math.cos(t * 0.8 + i) * (h * 0.06);
        const rad = Math.max(w, h) * 0.34;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        grad.addColorStop(0, colors[i % colors.length] + '24');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Floating casino dust motes
      for (const p of particles) {
        p.x += p.vx + Math.sin(t + p.y * 0.01) * 0.12;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(render);
    };
    render();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [themeId]);

  return <canvas ref={canvasRef} className="seq-aurora-canvas" aria-hidden="true" />;
}
