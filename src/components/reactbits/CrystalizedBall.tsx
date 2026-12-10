import { useEffect, useRef } from 'react';

export interface CrystalizedBallProps {
  size?: number;
  className?: string;
  colors?: [string, string, string];
  speed?: number;
}

/**
 * Interactive 3D faceted CrystalizedBall canvas (inspired by reactbits.dev/c/animations/crystalized-ball).
 */
export default function CrystalizedBall({
  size = 84,
  className = '',
  colors = ['#0b4a31', '#229668', '#e8c06a'],
  speed = 0.65,
}: CrystalizedBallProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Golden-ratio icosahedron vertices
    const phi = (1 + Math.sqrt(5)) / 2;
    const rawVerts: [number, number, number][] = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
    ];
    const verts = rawVerts.map(([x, y, z]) => {
      const len = Math.hypot(x, y, z);
      return [x / len, y / len, z / len] as [number, number, number];
    });
    const faces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ];

    const pointer = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 0.9;
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 0.9;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let raf = 0;
    const start = performance.now();
    const radius = size * 0.4;
    const cx = size / 2;
    const cy = size / 2;

    const parseHex = (h: string) => {
      const c = h.replace('#', '');
      const n = parseInt(c.length === 3 ? c.split('').map(x => x + x).join('') : c, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const cDark = parseHex(colors[0]);
    const cMid = parseHex(colors[1]);
    const cHi = parseHex(colors[2]);

    const draw = (now: number) => {
      if (document.hidden) { raf = requestAnimationFrame(draw); return; }
      const t = reduced ? 0.4 : ((now - start) / 1000) * speed;
      const ay = t * 0.9 + pointer.x;
      const ax = t * 0.55 + pointer.y;

      ctx.clearRect(0, 0, size, size);

      // Ambient halo
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, size * 0.5);
      halo.addColorStop(0, `rgba(${cMid[0]}, ${cMid[1]}, ${cMid[2]}, 0.35)`);
      halo.addColorStop(0.65, `rgba(${cHi[0]}, ${cHi[1]}, ${cHi[2]}, 0.1)`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);

      const cosY = Math.cos(ay), sinY = Math.sin(ay);
      const cosX = Math.cos(ax), sinX = Math.sin(ax);

      const rotated = verts.map(([vx, vy, vz]) => {
        const x1 = vx * cosY - vz * sinY;
        const z1 = vx * sinY + vz * cosY;
        const y2 = vy * cosX - z1 * sinX;
        const z2 = vy * sinX + z1 * cosX;
        return [x1, y2, z2] as [number, number, number];
      });

      const tris = faces.map(([i, j, k]) => {
        const a = rotated[i], b = rotated[j], c = rotated[k];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        const zAvg = (a[2] + b[2] + c[2]) / 3;
        return { a, b, c, nx: nx / nl, ny: ny / nl, nz: nz / nl, zAvg };
      }).filter(f => f.nz > -0.15).sort((p, q) => p.zAvg - q.zAvg);

      for (const f of tris) {
        const light = Math.max(0, f.nx * -0.45 + f.ny * -0.55 + f.nz * 0.7);
        const spec = Math.pow(Math.max(0, f.nx * -0.35 + f.ny * -0.6 + f.nz * 0.72), 6);
        const r = Math.round(cDark[0] + (cMid[0] - cDark[0]) * light + (cHi[0] - cMid[0]) * spec);
        const g = Math.round(cDark[1] + (cMid[1] - cDark[1]) * light + (cHi[1] - cMid[1]) * spec);
        const b = Math.round(cDark[2] + (cMid[2] - cDark[2]) * light + (cHi[2] - cMid[2]) * spec);

        ctx.beginPath();
        ctx.moveTo(cx + f.a[0] * radius, cy + f.a[1] * radius);
        ctx.lineTo(cx + f.b[0] * radius, cy + f.b[1] * radius);
        ctx.lineTo(cx + f.c[0] * radius, cy + f.c[1] * radius);
        ctx.closePath();
        ctx.fillStyle = `rgba(${Math.min(255, r)}, ${Math.min(255, g)}, ${Math.min(255, b)}, 0.92)`;
        ctx.fill();
        ctx.strokeStyle = `rgba(${cHi[0]}, ${cHi[1]}, ${cHi[2]}, ${0.22 + spec * 0.5})`;
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }

      if (!reduced) raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
    };
  }, [size, speed, colors]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`pointer-events-none shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}
