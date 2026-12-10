import { useEffect, useRef } from 'react';

export interface SwarmCursorProps {
  count?: number;
  colors?: string[];
  radius?: number;
}

/**
 * Interactive SwarmCursor particle flocking overlay (inspired by reactbits.dev/c/animations/swarm-cursor).
 * Active on fine-pointer desktop devices and respects prefers-reduced-motion.
 */
export default function SwarmCursor({
  count = 18,
  colors = ['#1f7350', '#34d399', '#e0a93e'],
  radius = 22,
}: SwarmCursorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const fine = window.matchMedia?.('(pointer: fine)').matches ?? false;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (!fine || reduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false };
    const boids = Array.from({ length: count }, (_, i) => ({
      x: pointer.x + (Math.random() - 0.5) * 40,
      y: pointer.y + (Math.random() - 0.5) * 40,
      vx: 0,
      vy: 0,
      angle: (i / count) * Math.PI * 2,
      speed: 0.08 + (i % 5) * 0.015,
      size: 1.4 + (i % 3) * 0.65,
      color: colors[i % colors.length],
    }));

    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onDown = () => {
      for (const b of boids) {
        const dx = b.x - pointer.x;
        const dy = b.y - pointer.y;
        const d = Math.hypot(dx, dy) || 1;
        b.vx += (dx / d) * 6.5;
        b.vy += (dy / d) * 6.5;
      }
    };
    const onLeave = () => { pointer.active = false; };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    let raf = 0;
    const tick = () => {
      if (document.hidden) { raf = requestAnimationFrame(tick); return; }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (pointer.active) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        for (let i = 0; i < boids.length; i++) {
          const b = boids[i];
          b.angle += 0.045;
          const ox = pointer.x + Math.cos(b.angle) * radius * (0.65 + (i % 3) * 0.25);
          const oy = pointer.y + Math.sin(b.angle) * radius * (0.65 + (i % 3) * 0.25);

          b.vx = b.vx * 0.84 + (ox - b.x) * b.speed;
          b.vy = b.vy * 0.84 + (oy - b.y) * b.speed;

          // Gentle separation so boids don't collapse to one pixel
          for (let j = i + 1; j < boids.length; j++) {
            const o = boids[j];
            const dx = b.x - o.x;
            const dy = b.y - o.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 0 && distSq < 64) {
              const push = (8 - Math.sqrt(distSq)) * 0.035;
              b.vx += dx * push;
              b.vy += dy * push;
              o.vx -= dx * push;
              o.vy -= dy * push;
            }
          }

          b.x += b.vx;
          b.y += b.vy;

          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
          ctx.fillStyle = b.color;
          ctx.globalAlpha = 0.55;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [count, radius, colors]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[75] pointer-events-none w-screen h-screen"
    />
  );
}
