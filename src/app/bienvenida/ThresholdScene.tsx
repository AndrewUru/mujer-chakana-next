"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { THRESHOLD_DURATION, THRESHOLD_EMBLEM as EMBLEM_SRC } from "./threshold";
import styles from "./bienvenida.module.css";

const FORM_END = 1.35; // segundos: el polvo termina de dibujar el emblema
const DIVE_START = 1.75; // la cámara empieza a cruzar la puerta
const DIVE_END = 2.75;

const ease = {
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inCubic: (t: number) => t * t * t,
};
const phase = (time: number, start: number, end: number) => THREE.MathUtils.clamp((time - start) / (end - start), 0, 1);

/** Posiciones (x, y, brillo) sacadas de los píxeles visibles del emblema. Sin imagen, un anillo. */
async function sampleEmblem(count: number): Promise<Float32Array> {
  const out = new Float32Array(count * 3);
  try {
    const image = new Image();
    image.src = EMBLEM_SRC;
    await image.decode();
    const size = 192;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("2d");
    context.drawImage(image, 0, 0, size, size);
    const { data } = context.getImageData(0, 0, size, size);
    const lit: number[] = [];
    for (let i = 0; i < size * size; i++) if (data[i * 4 + 3] > 110) lit.push(i);
    if (lit.length < 50) throw new Error("vacío");
    for (let i = 0; i < count; i++) {
      const pixel = lit[(Math.random() * lit.length) | 0];
      out[i * 3] = ((pixel % size) + Math.random()) / size * 2 - 1;
      out[i * 3 + 1] = 1 - (Math.floor(pixel / size) + Math.random()) / size * 2;
      out[i * 3 + 2] = data[pixel * 4 + 3] / 255;
    }
  } catch {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      out[i * 3] = Math.cos(angle) * .95;
      out[i * 3 + 1] = Math.sin(angle) * .95;
      out[i * 3 + 2] = 1;
    }
  }
  return out;
}

const DUST_VERTEX = `
uniform float uTime, uForm, uScale, uPixelRatio;
attribute vec3 aStart;
attribute vec3 aTarget;
attribute float aSeed;
varying float vBright, vFade, vForm;
void main() {
  // Antes de formarse, el polvo gira en un remolino; los más cercanos al centro, más rápido.
  float radius = length(aStart.xy);
  float angle = uTime * (0.9 / (0.6 + radius * 0.25)) + aSeed * 0.4;
  vec3 swirl = vec3(mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * aStart.xy, aStart.z);
  float local = clamp((uForm - aSeed * 0.38) / 0.62, 0.0, 1.0);
  float formed = 1.0 - pow(1.0 - local, 3.0);
  vec3 target = vec3(aTarget.xy * uScale, sin(uTime * 2.2 + aSeed * 6.28) * 0.04);
  vec3 position3 = mix(swirl, target, formed);
  vec4 view = modelViewMatrix * vec4(position3, 1.0);
  gl_Position = projectionMatrix * view;
  float depth = -view.z;
  gl_PointSize = clamp((2.0 + aTarget.z * 1.6) * 9.0 / depth, 1.0, 26.0) * uPixelRatio;
  vBright = aTarget.z;
  vForm = formed;
  vFade = smoothstep(0.15, 1.6, depth); // se desvanece al pasar junto a la cámara
}`;

const DUST_FRAGMENT = `
uniform vec3 uColor;
uniform float uGlow;
varying float vBright, vFade, vForm;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float glow = 1.0 - smoothstep(0.0, 0.5, d);
  glow *= glow;
  vec3 cream = vec3(1.0, 0.965, 0.92);
  vec3 color = mix(uColor, cream, vBright * vForm * 0.75);
  float alpha = glow * vFade * (0.35 + 0.65 * vForm) * uGlow;
  gl_FragColor = vec4(color * alpha, alpha);
}`;

const STREAK_VERTEX = `
uniform float uStretch;
attribute float aTail;
varying float vTail;
void main() {
  vec3 p = position;
  p.z -= aTail * uStretch; // cada estrella es un segmento que se alarga con la velocidad
  vTail = aTail;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const STREAK_FRAGMENT = `
uniform vec3 uColor;
uniform float uOpacity;
varying float vTail;
void main() {
  float a = (1.0 - vTail) * uOpacity;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.5) * a, a);
}`;

interface Props {
  accent: string;
  onComplete: () => void;
}

/**
 * El cruce del umbral: polvo de luz que dibuja el emblema y una cámara que lo atraviesa.
 * Termina a oscuras, en el mismo tono con el que empieza el dashboard.
 */
export default function ThresholdScene({ accent, onComplete }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const completeRef = useRef(onComplete);
  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const host = hostRef.current;
    const flash = flashRef.current;
    if (!host || !flash) return;
    let cancelled = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => { if (!cancelled) completeRef.current(); };

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "high-performance" });
    } catch {
      // Sin WebGL queda el velo con el mensaje; se mantiene un tiempo breve de lectura.
      fallbackTimer = setTimeout(finish, 900);
      return () => { cancelled = true; clearTimeout(fallbackTimer); };
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = styles.thresholdCanvas;
    host.appendChild(renderer.domElement);

    const mobile = window.innerWidth < 720;
    const color = new THREE.Color(accent);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, .05, 120);
    camera.position.set(0, 0, 9);

    // Polvo que forma el emblema.
    const count = mobile ? 3000 : 6800;
    const starts = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 3.5 + Math.pow(Math.random(), .7) * 9;
      starts[i * 3] = Math.cos(angle) * radius;
      starts[i * 3 + 1] = Math.sin(angle) * radius * .8;
      starts[i * 3 + 2] = -Math.random() * 10 + 1;
      seeds[i] = Math.random();
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    dustGeometry.setAttribute("aStart", new THREE.BufferAttribute(starts, 3));
    dustGeometry.setAttribute("aTarget", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    dustGeometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    const dustUniforms = {
      uTime: { value: 0 },
      uForm: { value: 0 },
      uScale: { value: 2.6 },
      uGlow: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uColor: { value: color },
    };
    const dustMaterial = new THREE.ShaderMaterial({
      uniforms: dustUniforms, vertexShader: DUST_VERTEX, fragmentShader: DUST_FRAGMENT,
      transparent: true, premultipliedAlpha: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const dust = new THREE.Points(dustGeometry, dustMaterial);
    dust.frustumCulled = false;
    scene.add(dust);

    // Estelas: el túnel que hay al otro lado de la puerta.
    const streakCount = mobile ? 420 : 900;
    const streakPositions = new Float32Array(streakCount * 6);
    const tails = new Float32Array(streakCount * 2);
    for (let i = 0; i < streakCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = .8 + Math.pow(Math.random(), .6) * 7;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      const z = -1 - Math.random() * 55;
      streakPositions.set([x, y, z, x, y, z], i * 6);
      tails[i * 2 + 1] = 1;
    }
    const streakGeometry = new THREE.BufferGeometry();
    streakGeometry.setAttribute("position", new THREE.BufferAttribute(streakPositions, 3));
    streakGeometry.setAttribute("aTail", new THREE.BufferAttribute(tails, 1));
    const streakUniforms = { uStretch: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: color } };
    const streakMaterial = new THREE.ShaderMaterial({
      uniforms: streakUniforms, vertexShader: STREAK_VERTEX, fragmentShader: STREAK_FRAGMENT,
      transparent: true, premultipliedAlpha: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const streaks = new THREE.LineSegments(streakGeometry, streakMaterial);
    streaks.frustumCulled = false;
    scene.add(streaks);

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = host;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // En vertical el emblema se encoge para caber a lo ancho.
      dustUniforms.uScale.value = 2.6 * Math.min(1, camera.aspect * 1.3);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    const pointer = new THREE.Vector2();
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.set(event.clientX / window.innerWidth * 2 - 1, 1 - event.clientY / window.innerHeight * 2);
    };
    window.addEventListener("pointermove", move, { passive: true });

    let started = 0;
    let done = false;
    const loop = (now: number) => {
      if (!started) started = now;
      const t = (now - started) / 1000;

      const form = phase(t, .05, FORM_END);
      const dive = ease.inCubic(phase(t, DIVE_START, DIVE_END));
      dustUniforms.uTime.value = t;
      dustUniforms.uForm.value = form;
      // Un latido de luz cuando el emblema queda completo, justo antes de cruzar.
      const settle = phase(t, FORM_END - .1, DIVE_START);
      dustUniforms.uGlow.value = Math.min(1, t / .35) * (1 + Math.sin(settle * Math.PI) * .45);

      // La cámara atraviesa la puerta del emblema y sigue por el túnel.
      const parallax = 1 - dive;
      // Mira un poco por debajo del emblema para dejar sitio al mensaje; al cruzar, vuelve al centro.
      camera.position.set(pointer.x * .35 * parallax, (pointer.y * .25 - .55) * parallax, THREE.MathUtils.lerp(9, -34, dive));
      camera.fov = THREE.MathUtils.lerp(50, 78, dive);
      camera.updateProjectionMatrix();
      camera.lookAt(0, 0, camera.position.z - 10);

      const speed = phase(t, DIVE_START, DIVE_END);
      streakUniforms.uOpacity.value = Math.min(1, speed * 3) * (1 - phase(t, DIVE_END - .15, DIVE_END + .1));
      streakUniforms.uStretch.value = speed * speed * 9;

      // Destello al cruzar el plano del emblema y fundido final a oscuro.
      const crossing = Math.exp(-Math.pow(camera.position.z / 1.6, 2));
      flash.style.opacity = String(Math.min(1, crossing * .85));
      renderer.domElement.style.opacity = String(1 - phase(t, DIVE_END - .2, DIVE_END + .1));

      renderer.render(scene, camera);
      if (!done && t * 1000 >= THRESHOLD_DURATION) {
        done = true;
        finish();
      }
    };

    // Empieza cuando el emblema está muestreado (o tras un breve margen si la imagen tarda).
    let begun = false;
    const begin = (targets: Float32Array | null) => {
      if (cancelled || begun) return;
      begun = true;
      if (targets) {
        dustGeometry.getAttribute("aTarget").array.set(targets);
        dustGeometry.getAttribute("aTarget").needsUpdate = true;
      }
      renderer.setAnimationLoop(loop);
    };
    void sampleEmblem(count).then(begin);
    const lateStart = setTimeout(() => begin(null), 600);
    // Si la pestaña se oculta, termina igual: la navegación no debe quedarse esperando.
    const safety = setTimeout(finish, THRESHOLD_DURATION + 1800);

    const contextLost = (event: Event) => { event.preventDefault(); renderer.setAnimationLoop(null); finish(); };
    renderer.domElement.addEventListener("webglcontextlost", contextLost);

    return () => {
      cancelled = true;
      clearTimeout(lateStart);
      clearTimeout(safety);
      renderer.setAnimationLoop(null);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      renderer.domElement.removeEventListener("webglcontextlost", contextLost);
      dustGeometry.dispose();
      dustMaterial.dispose();
      streakGeometry.dispose();
      streakMaterial.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [accent]);

  return (
    <div ref={hostRef} className={styles.threshold} aria-hidden="true">
      <div ref={flashRef} className={styles.thresholdFlash} />
    </div>
  );
}
