"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = `
  uniform float uTime;
  uniform float uAspect;
  uniform vec2 uPointer;
  uniform vec3 uTint;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
               mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0)), f.x), f.y);
  }

  float cloudNoise(vec2 p) {
    float value = 0.0;
    float weight = 0.55;
    mat2 turn = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      value += noise(p) * weight;
      p = turn * p * 2.03 + vec2(3.1, 1.7);
      weight *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);
    p += uPointer * 0.015;
    // Two drifting layers give soft cloud banks depth without particles or textures.
    vec2 drift = vec2(uTime * 0.022, uTime * 0.006);
    float broad = cloudNoise(p * 3.2 - drift + vec2(2.4, 7.1));
    float detail = cloudNoise(p * 7.0 - drift * 1.4 + broad * 1.6);
    float density = smoothstep(0.38, 0.78, broad * 0.7 + detail * 0.3);
    float upperDistance = (uv.y - 0.72 - sin(uv.x * 5.0 + uTime * 0.018) * 0.07) / 0.17;
    float lowerDistance = (uv.y - 0.27 - cos(uv.x * 4.0 - uTime * 0.015) * 0.06) / 0.14;
    float upper = exp(-upperDistance * upperDistance);
    float lower = exp(-lowerDistance * lowerDistance);
    float banks = max(upper, lower * 0.85);
    float rim = 1.0 - smoothstep(0.37, 0.69, length((uv - 0.5) * vec2(1.0, 0.95)));
    float moonClearance = mix(0.2, 1.0, smoothstep(0.13, 0.30, length(uv - 0.5)));
    float alpha = density * banks * rim * moonClearance * 0.76;
    vec3 shade = mix(uTint * 0.48, mix(uTint, vec3(1.0), 0.38), smoothstep(0.35, 0.72, detail));
    gl_FragColor = vec4(shade, alpha);
    #include <colorspace_fragment>
  }
`;

export default function MoonboardScene({ week, paused }: { week: number; paused: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const settings = useRef({ week, paused });
  const wake = useRef<(() => void) | null>(null);
  useEffect(() => { settings.current = { week, paused }; wake.current?.(); }, [week, paused]);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "low-power" }); }
    catch { canvas.hidden = true; return; }
    canvas.hidden = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const colors = ["#c6c2e8", "#c7dacb", "#e6cda3", "#dfb9ca"].map(color => new THREE.Color(color));
    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAspect: { value: 1 },
        uPointer: { value: new THREE.Vector2() },
        uTint: { value: (colors[settings.current.week] ?? colors[0]).clone() },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });
    const clouds = new THREE.Mesh(geometry, material);
    clouds.frustumCulled = false;
    scene.add(clouds);
    let frame = 0, last = 0, time = 0;
    let visible = true, lost = false;
    const pointer = new THREE.Vector2();
    function render(now: number) {
      frame = 0;
      if (!visible || lost || document.hidden) return;
      if (!settings.current.paused && last && now - last < 1000 / 30) { frame = requestAnimationFrame(render); return; }
      const dt = last ? Math.min((now - last) / 1000, .05) : 0; last = now;
      const { paused, week } = settings.current;
      if (!paused) time += dt;
      const blend = paused ? 1 : 1 - Math.exp(-dt * 3);
      material.uniforms.uTime.value = time;
      material.uniforms.uTint.value.lerp(colors[week] ?? colors[0], blend);
      if (!paused) material.uniforms.uPointer.value.lerp(pointer, blend);
      renderer.render(scene, camera);
      if (!paused) frame = requestAnimationFrame(render);
    }
    const schedule = () => { if (!frame && visible && !lost && !document.hidden) { last = 0; frame = requestAnimationFrame(render); } };
    wake.current = schedule;
    const resize = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, width < 600 ? 1 : 1.25));
      renderer.setSize(width, height, false); material.uniforms.uAspect.value = width / height; schedule();
    });
    resize.observe(canvas);
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; cancelAnimationFrame(frame); frame = 0; if (visible) schedule(); });
    observer.observe(canvas);
    const visibility = () => { cancelAnimationFrame(frame); frame = 0; if (!document.hidden) schedule(); };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || settings.current.paused) return;
      const rect = canvas.getBoundingClientRect(); pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, (event.clientY - rect.top) / rect.height * 2 - 1);
    };
    const lostContext = (event: Event) => { event.preventDefault(); lost = true; cancelAnimationFrame(frame); canvas.hidden = true; };
    const surface = canvas.parentElement;
    surface?.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("visibilitychange", visibility); canvas.addEventListener("webglcontextlost", lostContext);
    schedule();
    return () => {
      wake.current = null; cancelAnimationFrame(frame); resize.disconnect(); observer.disconnect();
      surface?.removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", visibility); canvas.removeEventListener("webglcontextlost", lostContext);
      geometry.dispose(); material.dispose(); renderer.dispose();
    };
  }, []);
  return <canvas ref={canvasRef} data-cloud-scene aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />;
}
