import { useEffect, useRef } from "react";

export interface GhostFibersProps {
  className?: string;
  /** [background, primary fiber, secondary glow] hex colors. */
  colors?: [string, string, string];
  /** Light theme ink mode. */
  lightMode?: boolean;
  /** Animation speed multiplier. */
  speed?: number;
  /** Number/density of fiber bands. */
  density?: number;
  /** Radial twist intensity across depth layers. */
  twist?: number;
  /** Atmospheric glow intensity. */
  glow?: number;
  /** Overall opacity (0–1). */
  opacity?: number;
}

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;

varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform vec3 u_colBg;
uniform vec3 u_colPrimary;
uniform vec3 u_colGlow;
uniform float u_lightMode;
uniform float u_speed;
uniform float u_density;
uniform float u_twist;
uniform float u_glow;
uniform float u_opacity;

mat2 rot(float a) {
  float s = sin(a);
  float c = cos(a);
  return mat2(c, -s, s, c);
}

void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = (v_uv - 0.5) * vec2(aspect, 1.0);
  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);

  float t = u_time * u_speed;
  vec3 accum = vec3(0.0);
  float alphaSum = 0.0;

  // 6 recursive depth-of-field fiber layers
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float depth = 0.25 + fi * 0.15; // near -> far
    vec2 p = uv * (1.2 + fi * 0.32);

    // Subtle depth parallax from cursor
    p += m * (0.14 / depth);

    // Radial twist & recursive ribbon folding
    float r = length(p);
    float angle = r * u_twist * (0.45 + 0.1 * fi) - t * (0.22 + fi * 0.04) + fi * 0.7;
    p = rot(angle) * p;

    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      p = abs(p) - (0.38 + 0.08 * sin(t * 0.4 + fi + fk));
      p = rot(0.55 + 0.12 * sin(t * 0.25 + fi)) * p;
      p.y += 0.16 * sin(p.x * 3.2 + t * 0.7 + fi);
    }

    // Fine glowing fiber core + soft atmospheric ribbon
    float wave = sin(p.y * u_density + sin(p.x * 2.4 + t * 0.6) * 1.4);
    float dist = abs(wave);
    float blur = mix(0.035, 0.14, depth);

    float core = exp(-dist / blur);
    float halo = (0.045 * u_glow) / (dist * dist + 0.03 + depth * 0.05);

    float layerWeight = (1.0 - fi * 0.11);
    vec3 tint = mix(u_colPrimary, u_colGlow, 0.35 + 0.65 * sin(fi * 1.1 + t * 0.35) * 0.5 + 0.325);

    accum += tint * (core * 0.55 + halo * 0.22) * layerWeight;
    alphaSum += (core * 0.42 + halo * 0.14) * layerWeight;
  }

  // Soft vignette fade toward outer edges
  float vig = smoothstep(1.45, 0.2, length(uv));
  accum *= (0.55 + 0.45 * vig);

  if (u_lightMode > 0.5) {
    float ink = clamp(alphaSum * 0.38 * u_opacity, 0.0, 0.75);
    vec3 col = mix(u_colBg, u_colPrimary, ink);
    col = mix(col, u_colGlow, clamp(alphaSum * 0.14 * u_opacity, 0.0, 0.35));
    gl_FragColor = vec4(col, ink);
  } else {
    vec3 col = u_colBg + accum * u_opacity;
    gl_FragColor = vec4(col, clamp((0.35 + alphaSum * 0.65) * u_opacity, 0.0, 1.0));
  }
}
`;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [0.12, 0.45, 0.31];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

/**
 * Interactive WebGL Ghost Fibers background (inspired by reactbits.dev/backgrounds/ghost-fibers).
 * Renders layered ribbons of fine, glowing fibers that twist, fold, and drift with soft depth of field.
 */
export default function GhostFibers({
  className = "",
  colors,
  lightMode = false,
  speed = 0.65,
  density = 5.5,
  twist = 1.65,
  glow = 1.15,
  opacity = 0.95,
}: GhostFibersProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ colors, lightMode, speed, density, twist, glow, opacity });
  propsRef.current = { colors, lightMode, speed, density, twist, glow, opacity };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const loc = {
      res: gl.getUniformLocation(prog, "u_res"),
      time: gl.getUniformLocation(prog, "u_time"),
      mouse: gl.getUniformLocation(prog, "u_mouse"),
      colBg: gl.getUniformLocation(prog, "u_colBg"),
      colPrimary: gl.getUniformLocation(prog, "u_colPrimary"),
      colGlow: gl.getUniformLocation(prog, "u_colGlow"),
      lightMode: gl.getUniformLocation(prog, "u_lightMode"),
      speed: gl.getUniformLocation(prog, "u_speed"),
      density: gl.getUniformLocation(prog, "u_density"),
      twist: gl.getUniformLocation(prog, "u_twist"),
      glow: gl.getUniformLocation(prog, "u_glow"),
      opacity: gl.getUniformLocation(prog, "u_opacity"),
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const target = { x: 0.5, y: 0.5 };
    const current = { x: 0.5, y: 0.5 };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      target.x = Math.min(1.2, Math.max(-0.2, (e.clientX - rect.left) / rect.width));
      target.y = Math.min(1.2, Math.max(-0.2, 1 - (e.clientY - rect.top) / rect.height));
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let raf = 0;
    const start = performance.now();

    const render = (now: number) => {
      if (document.hidden) {
        raf = requestAnimationFrame(render);
        return;
      }
      const p = propsRef.current;
      const elapsed = reducedMotion ? 0 : (now - start) / 1000;

      current.x += (target.x - current.x) * 0.05;
      current.y += (target.y - current.y) * 0.05;

      const defaultColors: [string, string, string] = p.lightMode
        ? ["#f4f6f4", "#12603f", "#c4882a"]
        : ["#041a12", "#229668", "#e8c06a"];
      const [bgHex, primaryHex, glowHex] = p.colors ?? defaultColors;
      const bg = hexToRgb(bgHex);
      const pri = hexToRgb(primaryHex);
      const glw = hexToRgb(glowHex);

      gl.useProgram(prog);
      gl.uniform2f(loc.res, canvas.width, canvas.height);
      gl.uniform1f(loc.time, elapsed);
      gl.uniform2f(loc.mouse, current.x, current.y);
      gl.uniform3f(loc.colBg, bg[0], bg[1], bg[2]);
      gl.uniform3f(loc.colPrimary, pri[0], pri[1], pri[2]);
      gl.uniform3f(loc.colGlow, glw[0], glw[1], glw[2]);
      gl.uniform1f(loc.lightMode, p.lightMode ? 1 : 0);
      gl.uniform1f(loc.speed, p.speed);
      gl.uniform1f(loc.density, p.density);
      gl.uniform1f(loc.twist, p.twist);
      gl.uniform1f(loc.glow, p.glow);
      gl.uniform1f(loc.opacity, p.opacity);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reducedMotion) raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block w-full h-full ${className}`}
    />
  );
}
