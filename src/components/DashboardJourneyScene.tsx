"use client";

import { useEffect, useRef } from "react";
import type { MotionValue } from "framer-motion";
import * as THREE from "three";

interface Props { scene: number; color: string; paused: boolean; progress: MotionValue<number>; }

const VERTEX = `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// Humo con vetas de agua: ruido fractal deformado sobre sí mismo (domain warping).
// Las volutas son el humo; las crestas finas del mismo campo son brillos líquidos.
// Cada capítulo gira la dirección de la corriente; el scroll la hace subir.
const FRAGMENT = `
uniform vec2 uRes;
uniform float uTime;
uniform float uChapter;
uniform float uProgress;
uniform float uFocus;
uniform float uStrength;
uniform vec2 uPointer;
uniform vec3 uColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = gl_FragCoord.xy / uRes.y * 1.7 + uPointer * 0.06;
  p.y -= uProgress * 0.8;
  float t = uTime * 0.05;
  float heading = uChapter * 0.9;
  vec2 flow = vec2(cos(heading), sin(heading) * 0.6 + 0.4) * t;

  vec2 q = vec2(fbm(p + flow), fbm(p + vec2(5.2, 1.3) - flow * 0.8));
  vec2 r = vec2(fbm(p + 3.2 * q + vec2(1.7, 9.2) + t * 0.6), fbm(p + 3.2 * q + vec2(8.3, 2.8) - t * 0.5));
  float n = fbm(p + 3.2 * r);

  float smoke = smoothstep(0.34, 0.88, n);
  smoke *= smoke;
  float veins = pow(1.0 - abs(sin((n + q.x) * 9.42)), 10.0) * smoothstep(0.3, 0.75, n);

  // Deja más limpia la columna de lectura (izquierda) y aclara el borde inferior.
  float side = mix(1.0, smoothstep(0.12, 0.78, uv.x), uFocus);
  float floorFade = smoothstep(0.0, 0.18, uv.y);
  float alpha = clamp((smoke * 0.46 + veins * 0.24) * side * floorFade * uStrength, 0.0, 1.0);
  vec3 color = mix(uColor, vec3(1.0), smoke * 0.18 + veins * 0.45);
  gl_FragColor = vec4(color * alpha, alpha);
}`;

// Una sola escena GPU persistente. Los capítulos cambian la corriente sin recrear WebGL.
export default function DashboardJourneyScene({ scene: chapter, color, paused, progress }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const settings = useRef({ chapter, color, paused });
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => {
    settings.current = { chapter, color, paused };
    redraw.current?.();
  }, [chapter, color, paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "low-power" });
    } catch {
      canvas.hidden = true;
      canvas.dataset.renderer = "fallback";
      return;
    }
    canvas.dataset.renderer = "threejs";
    canvas.hidden = false;
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const mobile = window.innerWidth < 720;
    const uniforms = {
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 40 }, // Desfase fijo: el primer fotograma (o el único, en pausa) ya tiene humo formado.
      uChapter: { value: chapter },
      uProgress: { value: 0 },
      uFocus: { value: mobile ? 0.25 : 1 },
      uStrength: { value: mobile ? 0.75 : 1 },
      uPointer: { value: new THREE.Vector2() },
      uColor: { value: new THREE.Color(color) },
    };
    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    });
    const quad = new THREE.Mesh(geometry, material);
    quad.frustumCulled = false;
    scene.add(quad);

    const pointer = new THREE.Vector2();
    const targetColor = new THREE.Color(color);
    let frame = 0;
    let lastTime = 0;
    let scrolling = false;
    let scrollTimer: ReturnType<typeof setTimeout> | undefined;
    let lost = false;
    const render = (now: number) => {
      frame = 0;
      if (lost || document.hidden || scrolling) return;
      const current = settings.current;
      // La decoración ambiental solo necesita 30 fps; deja margen al scroll y a la interfaz.
      if (!current.paused && lastTime && now - lastTime < 1000 / 30) {
        frame = requestAnimationFrame(render);
        return;
      }
      const dt = lastTime ? Math.min((now - lastTime) / 1000, .05) : 0;
      lastTime = now;
      const blend = current.paused ? 1 : 1 - Math.exp(-dt * 2.5);
      if (!current.paused) uniforms.uTime.value += dt;
      uniforms.uChapter.value = THREE.MathUtils.lerp(uniforms.uChapter.value, current.chapter, blend);
      uniforms.uProgress.value = current.paused ? 0 : progress.get();
      uniforms.uFocus.value = mobile ? .25 : current.chapter === 0 ? 1 : .8;
      targetColor.set(current.color);
      uniforms.uColor.value.lerp(targetColor, blend);
      uniforms.uPointer.value.lerp(current.paused ? pointer.set(0, 0) : pointer, blend);
      renderer.render(scene, camera);
      if (!current.paused) frame = requestAnimationFrame(render);
    };
    const schedule = () => { if (!frame && !lost && !document.hidden && !scrolling) { lastTime = 0; frame = requestAnimationFrame(render); } };
    // Mantiene visible el último fotograma durante todo el gesto de scroll, inercia incluida.
    const scroll = () => {
      scrolling = true;
      cancelAnimationFrame(frame);
      frame = 0;
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => { scrolling = false; schedule(); }, 160);
    };
    redraw.current = schedule;
    // Media resolución con tope: el humo es suave y el shader cubre toda la pantalla.
    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      renderer.setPixelRatio(Math.min(.5, 960 / Math.max(width, height)));
      renderer.setSize(width, height, false);
      renderer.getDrawingBufferSize(uniforms.uRes.value);
      schedule();
    };
    const move = (event: PointerEvent) => {
      if (settings.current.paused || event.pointerType !== "mouse") return;
      pointer.set(event.clientX / window.innerWidth * 2 - 1, 1 - event.clientY / window.innerHeight * 2);
    };
    const visibility = () => { cancelAnimationFrame(frame); frame = 0; if (!document.hidden) schedule(); };
    const contextLost = (event: Event) => { event.preventDefault(); lost = true; cancelAnimationFrame(frame); canvas.hidden = true; canvas.dataset.renderer = "fallback"; };
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    canvas.addEventListener("webglcontextlost", contextLost);
    resize();
    return () => {
      redraw.current = null;
      cancelAnimationFrame(frame);
      clearTimeout(scrollTimer);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", contextLost);
      geometry.dispose();
      material.dispose();
      // Mantiene reutilizable el contexto del canvas en la repetición de efectos de StrictMode.
      renderer.dispose();
    };
    // El renderer persiste; los ajustes reactivos se leen del ref de arriba.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress]);
  return <canvas ref={canvasRef} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />;
}
