import { useEffect, useRef } from "react";

export interface FluxLinesProps {
  className?: string;
  /** Primary background tint, mid emerald flux, and highlight rim colors (hex). */
  colors?: [string, string, string];
  /** Draw dark/muted ink lines for light backgrounds instead of glowing lines on dark surfaces. */
  lightMode?: boolean;
  /** Width of the glowing rim around each flux contour. */
  rimWidth?: number;
  /** Sharpness of the rim falloff. */
  rimSharpness?: number;
  /** Thickness of the core flux lines. */
  lineWidth?: number;
  /** Spatial frequency / scale of the magnetic field. */
  scale?: number;
  /** Complexity and curl turbulence of the fluid field. */
  turbulence?: number;
  /** Smoothness / domain-warp intensity. */
  fluidity?: number;
  /** Animation speed multiplier. */
  speed?: number;
  /** Angle in radians for the drift direction. */
  flowDirection?: number;
  /** Strength of the cursor magnetic curl. */
  cursorStrength?: number;
  /** Radius of cursor magnetic influence in normalized viewport space. */
  cursorRadius?: number;
  /** Enables cursor magnet attraction and curl reveal. */
  cursorMagnet?: boolean;
  /** Optional overall opacity multiplier (0–1). */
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
uniform float u_mouseActive;

uniform vec3 u_colBg;
uniform vec3 u_colLine;
uniform vec3 u_colRim;

uniform float u_lightMode;
uniform float u_rimWidth;
uniform float u_rimSharpness;
uniform float u_lineWidth;
uniform float u_scale;
uniform float u_turbulence;
uniform float u_fluidity;
uniform float u_speed;
uniform float u_flowDir;
uniform float u_cursorStrength;
uniform float u_cursorRadius;
uniform float u_cursorMagnet;
uniform float u_opacity;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(13.1, 7.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 p = (v_uv - 0.5) * vec2(aspect, 1.0) * u_scale;

  // Cursor magnet: curls and reveals flux lines around pointer
  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0) * u_scale;
  vec2 dm = p - m;
  float dist = length(dm);
  float radius = max(0.05, u_cursorRadius * u_scale);
  float influence = smoothstep(radius, 0.0, dist) * u_mouseActive * u_cursorMagnet;

  if (influence > 0.001) {
    float angle = influence * u_cursorStrength * 1.65;
    float s = sin(angle);
    float c = cos(angle);
    vec2 curled = mat2(c, -s, s, c) * dm;
    // Slight inward magnetic pull
    p = m + curled * (1.0 - 0.18 * influence);
  }

  float t = u_time * u_speed;
  vec2 drift = vec2(cos(u_flowDir), sin(u_flowDir)) * t * 0.28;

  // Domain-warped magnetic fluid field
  vec2 q = vec2(
    fbm(p + drift + vec2(0.0, 0.0)),
    fbm(p - drift * 0.7 + vec2(5.2, 1.3))
  );
  vec2 r = vec2(
    fbm(p + u_fluidity * q + vec2(1.7, 9.2) + 0.18 * t),
    fbm(p + u_fluidity * q + vec2(8.3, 2.8) - 0.14 * t)
  );

  float field = fbm(p + u_turbulence * r + drift * 0.5);
  field += influence * 0.22 * sin(dist * 7.5 - t * 2.4);

  // Contour isolines + glowing rims
  float freq = 14.0;
  float wave = fract(field * freq);
  float distToLine = abs(wave - 0.5) * 2.0; // 0 at crest, 1 at trough

  float core = 1.0 - smoothstep(0.0, clamp(u_lineWidth, 0.04, 0.9), distToLine);
  float rim = pow(clamp(1.0 - smoothstep(0.0, clamp(u_rimWidth, 0.08, 1.0), distToLine), 0.0, 1.0), u_rimSharpness);

  // Subtle magnetic shimmer along field gradient
  float shimmer = 0.65 + 0.35 * sin(field * 12.0 + t * 1.2 + q.x * 4.0);
  float revealBoost = 1.0 + influence * 1.15;

  vec3 col = u_colBg;
  if (u_lightMode > 0.5) {
    // Ink-style contours for light theme
    float inkAlpha = clamp((core * 0.72 + rim * 0.45) * shimmer * revealBoost, 0.0, 1.0);
    col = mix(u_colBg, u_colLine, inkAlpha * 0.45);
    col = mix(col, u_colRim, rim * 0.28 * revealBoost);
    gl_FragColor = vec4(col, inkAlpha * u_opacity);
  } else {
    vec3 glow = u_colLine * (core * 0.9 + rim * 0.75) * shimmer * revealBoost;
    glow += u_colRim * pow(core, 1.5) * (0.45 + influence * 0.85);
    col += glow;
    float alpha = clamp((core * 0.85 + rim * 0.55) * u_opacity * revealBoost, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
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
 * Interactive WebGL Flux Lines background (inspired by reactbits.dev/backgrounds/flux-lines).
 * Renders glowing, churning magnetic-fluid contour lines with smooth cursor magnet curl.
 */
export default function FluxLines({
  className = "",
  colors,
  lightMode = false,
  rimWidth = 0.42,
  rimSharpness = 1.8,
  lineWidth = 0.16,
  scale = 2.4,
  turbulence = 1.35,
  fluidity = 1.65,
  speed = 0.55,
  flowDirection = -0.65,
  cursorStrength = 1.1,
  cursorRadius = 0.36,
  cursorMagnet = true,
  opacity = 0.9,
}: FluxLinesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({
    colors, lightMode, rimWidth, rimSharpness, lineWidth, scale, turbulence,
    fluidity, speed, flowDirection, cursorStrength, cursorRadius, cursorMagnet, opacity,
  });
  propsRef.current = {
    colors, lightMode, rimWidth, rimSharpness, lineWidth, scale, turbulence,
    fluidity, speed, flowDirection, cursorStrength, cursorRadius, cursorMagnet, opacity,
  };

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
      mouseActive: gl.getUniformLocation(prog, "u_mouseActive"),
      colBg: gl.getUniformLocation(prog, "u_colBg"),
      colLine: gl.getUniformLocation(prog, "u_colLine"),
      colRim: gl.getUniformLocation(prog, "u_colRim"),
      lightMode: gl.getUniformLocation(prog, "u_lightMode"),
      rimWidth: gl.getUniformLocation(prog, "u_rimWidth"),
      rimSharpness: gl.getUniformLocation(prog, "u_rimSharpness"),
      lineWidth: gl.getUniformLocation(prog, "u_lineWidth"),
      scale: gl.getUniformLocation(prog, "u_scale"),
      turbulence: gl.getUniformLocation(prog, "u_turbulence"),
      fluidity: gl.getUniformLocation(prog, "u_fluidity"),
      speed: gl.getUniformLocation(prog, "u_speed"),
      flowDir: gl.getUniformLocation(prog, "u_flowDir"),
      cursorStrength: gl.getUniformLocation(prog, "u_cursorStrength"),
      cursorRadius: gl.getUniformLocation(prog, "u_cursorRadius"),
      cursorMagnet: gl.getUniformLocation(prog, "u_cursorMagnet"),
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

    const target = { x: 0.5, y: 0.5, active: 0 };
    const current = { x: 0.5, y: 0.5, active: 0 };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (e.clientX - rect.left) / rect.width;
      const y = 1 - (e.clientY - rect.top) / rect.height;
      if (x >= -0.1 && x <= 1.1 && y >= -0.1 && y <= 1.1) {
        target.x = x;
        target.y = y;
        target.active = 1;
      } else {
        target.active = 0;
      }
    };
    const onLeave = () => { target.active = 0; };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);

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

      current.x += (target.x - current.x) * 0.08;
      current.y += (target.y - current.y) * 0.08;
      current.active += (target.active - current.active) * 0.08;

      const defaultColors: [string, string, string] = p.lightMode
        ? ["#f4f6f4", "#12603f", "#c4882a"]
        : ["#051d15", "#1f7350", "#e0a93e"];
      const [bgHex, lineHex, rimHex] = p.colors ?? defaultColors;
      const bg = hexToRgb(bgHex);
      const line = hexToRgb(lineHex);
      const rim = hexToRgb(rimHex);

      gl.useProgram(prog);
      gl.uniform2f(loc.res, canvas.width, canvas.height);
      gl.uniform1f(loc.time, elapsed);
      gl.uniform2f(loc.mouse, current.x, current.y);
      gl.uniform1f(loc.mouseActive, current.active);
      gl.uniform3f(loc.colBg, bg[0], bg[1], bg[2]);
      gl.uniform3f(loc.colLine, line[0], line[1], line[2]);
      gl.uniform3f(loc.colRim, rim[0], rim[1], rim[2]);
      gl.uniform1f(loc.lightMode, p.lightMode ? 1 : 0);
      gl.uniform1f(loc.rimWidth, p.rimWidth);
      gl.uniform1f(loc.rimSharpness, p.rimSharpness);
      gl.uniform1f(loc.lineWidth, p.lineWidth);
      gl.uniform1f(loc.scale, p.scale);
      gl.uniform1f(loc.turbulence, p.turbulence);
      gl.uniform1f(loc.fluidity, p.fluidity);
      gl.uniform1f(loc.speed, p.speed);
      gl.uniform1f(loc.flowDir, p.flowDirection);
      gl.uniform1f(loc.cursorStrength, p.cursorStrength);
      gl.uniform1f(loc.cursorRadius, p.cursorRadius);
      gl.uniform1f(loc.cursorMagnet, p.cursorMagnet ? 1 : 0);
      gl.uniform1f(loc.opacity, p.opacity);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reducedMotion) raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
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
