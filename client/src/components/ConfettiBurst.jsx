import React, { useEffect, useRef } from 'react';

const CONFETTI_COLORS = ['#fbbf24', '#34d399', '#38bdf8', '#fb7185', '#c084fc', '#fef08a'];

export default function ConfettiBurst({ active, continuous = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = null;
    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);

    const spawnPiece = (fromTop = false) => ({
      x: fromTop ? Math.random() * w : w * 0.5 + (Math.random() - 0.5) * 260,
      y: fromTop ? -12 - Math.random() * 80 : h * 0.45 + (Math.random() - 0.5) * 80,
      vx: fromTop ? (Math.random() - 0.5) * 2.5 : (Math.random() - 0.5) * 14,
      vy: fromTop ? 2.2 + Math.random() * 3.5 : -6 - Math.random() * 10,
      size: 5 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      alpha: 1,
    });

    const pieces = Array.from({ length: continuous ? 85 : 70 }, () => spawnPiece(continuous));
    let frame = 0;

    const tick = () => {
      frame++;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += continuous ? 0.04 : 0.28;
        p.rot += p.vrot;
        if (!continuous && frame > 45) p.alpha = Math.max(0, p.alpha - 0.025);

        if (continuous && p.y > h + 20) {
          Object.assign(p, spawnPiece(true));
        }

        if (p.alpha > 0.02 && p.y < h + 40) {
          alive++;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
          ctx.restore();
        }
      }
      if (continuous || alive > 0) {
        rafId = requestAnimationFrame(tick);
      }
    };
    tick();

    return () => cancelAnimationFrame(rafId);
  }, [active, continuous]);

  if (!active) return null;
  return <canvas ref={canvasRef} className="seq-confetti-canvas" aria-hidden="true" />;
}
