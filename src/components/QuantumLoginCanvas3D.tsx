import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type LoginFocusField = 'none' | 'name' | 'email' | 'password';
export type LoginVisualStatus = 'idle' | 'loading' | 'error';

export interface QuantumLoginCanvas3DProps {
  authMode: 'signin' | 'signup';
  focusField: LoginFocusField;
  activityPulse: number;
  status: LoginVisualStatus;
  inspectMode: boolean;
}

interface LiveSceneState {
  authMode: 'signin' | 'signup';
  focusField: LoginFocusField;
  activityPulse: number;
  lastPulseSeen: number;
  status: LoginVisualStatus;
  inspectMode: boolean;
}

interface ShardOrbitData {
  radius: number;
  speed: number;
  angle: number;
  yAmp: number;
  yPhase: number;
  scale: number;
  tilt: number;
}

interface SatelliteOrbiter {
  mesh: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  speed: number;
  offset: number;
}

// Pre-allocated scratch math objects (zero allocations inside render loop)
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _colCyan = new THREE.Color('#38d9ff');
const _colIndigo = new THREE.Color('#818cf8');
const _colEmerald = new THREE.Color('#10b981');
const _colCrimson = new THREE.Color('#f43f5e');
const _colAmber = new THREE.Color('#f59e0b');
const _colGold = new THREE.Color('#e8c782');
const _colSky = new THREE.Color('#bae6fd');
const _colWorkA = new THREE.Color();
const _colWorkB = new THREE.Color();

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
    return /swiftshader|llvmpipe|software|mesa offscreen|angle.*warp|basic render driver/.test(
      renderer,
    );
  } catch {
    return false;
  }
}

function createChapterDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    ctx.clearRect(0, 0, size, size);

    // Subtle metallic dark dial base ring
    const grad = ctx.createRadialGradient(cx, cy, size * 0.34, cx, cy, size * 0.49);
    grad.addColorStop(0, 'rgba(6, 20, 36, 0.92)');
    grad.addColorStop(0.55, 'rgba(13, 35, 58, 0.95)');
    grad.addColorStop(1, 'rgba(4, 14, 26, 0.96)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
    ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2, true);
    ctx.fill();

    // Precision concentric hairline rings
    const rings = [0.352, 0.388, 0.456, 0.482];
    rings.forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, size * r, 0, Math.PI * 2);
      ctx.strokeStyle =
        idx === 0 || idx === 3 ? 'rgba(125, 223, 255, 0.72)' : 'rgba(232, 199, 130, 0.28)';
      ctx.lineWidth = idx === 0 || idx === 3 ? 2.5 : 1.2;
      ctx.stroke();
    });

    // 180 precision radial ticks (every 2 degrees)
    for (let i = 0; i < 180; i++) {
      const angle = (i / 180) * Math.PI * 2;
      const isMajor = i % 15 === 0;
      const isMid = i % 5 === 0;
      const rInner = size * (isMajor ? 0.395 : isMid ? 0.415 : 0.432);
      const rOuter = size * 0.454;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
      ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
      ctx.strokeStyle = isMajor
        ? '#f5d896'
        : isMid
          ? 'rgba(103, 232, 249, 0.85)'
          : 'rgba(125, 211, 252, 0.35)';
      ctx.lineWidth = isMajor ? 3.2 : isMid ? 1.8 : 1.0;
      ctx.stroke();
    }

    // Crisp degree & cardinal glyph labels around the chapter ring
    ctx.save();
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labels = [
      '000°',
      '030°',
      '060°',
      'GREEN',
      '120°',
      '150°',
      '180°',
      '210°',
      '240°',
      'RED',
      '300°',
      '330°',
    ];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const rText = size * 0.371;
      ctx.save();
      ctx.translate(cx + Math.cos(angle) * rText, cy + Math.sin(angle) * rText);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle =
        labels[i] === 'GREEN'
          ? '#6ee7b7'
          : labels[i] === 'RED'
            ? '#fda4af'
            : i % 6 === 0
              ? '#fef3c7'
              : '#bae6fd';
      ctx.fillText(labels[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();

    // Subtle segmented energy arcs
    const arcSpecs: Array<[number, number, string]> = [
      [0.2, 0.9, 'rgba(56, 217, 255, 0.85)'],
      [1.75, 2.35, 'rgba(16, 185, 129, 0.78)'],
      [3.35, 4.05, 'rgba(245, 158, 11, 0.78)'],
      [4.9, 5.5, 'rgba(244, 63, 94, 0.78)'],
    ];
    for (const [a0, a1, color] of arcSpecs) {
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.469, a0, a1);
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.5;
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

function createNotchedRingGeometry(
  innerR: number,
  outerR: number,
  notchCount: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const segments = notchCount * 8;
  for (let i = 0; i <= segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const phase = (i % 8) / 8;
    const lug = phase >= 0.25 && phase <= 0.625 ? 0.11 : 0;
    const r = outerR + lug;
    const x = Math.cos(t) * r;
    const y = Math.sin(t) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const hole = new THREE.Path();
  const holeSegs = 96;
  for (let i = 0; i <= holeSegs; i++) {
    const t = (i / holeSegs) * Math.PI * 2;
    const x = Math.cos(t) * innerR;
    const y = Math.sin(t) * innerR;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.center();
  return geo;
}

function createIrisBladeGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.46, 0.16);
  s.lineTo(0.58, 0.02);
  s.lineTo(0.32, -0.14);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.translate(-0.08, 0, -0.015);
  return geo;
}

function createOrbitCurve(radius: number, tiltX: number, tiltZ: number, eccentricity: number): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  const euler = new THREE.Euler(tiltX, 0, tiltZ);
  const count = 40;
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    const p = new THREE.Vector3(
      Math.cos(t) * radius * eccentricity,
      Math.sin(t * 2) * 0.12,
      Math.sin(t) * radius,
    );
    p.applyEuler(euler);
    pts.push(p);
  }
  return new THREE.CatmullRomCurve3(pts, true);
}

const QUANTUM_CORE_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  uniform float uTime;
  uniform float uPulse;

  void main() {
    vLocalPos = position;
    float wave = sin(position.y * 7.5 + uTime * 2.8) * cos(position.x * 6.0 - uTime * 2.1);
    float disp = wave * (0.022 + uPulse * 0.045);
    vec3 displaced = position + normal * disp;
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = -mvPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const QUANTUM_CORE_FRAG = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  uniform float uTime;
  uniform float uPulse;
  uniform float uError;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.35);

    // Constructive interference wave bands across the crystal sphere
    float w1 = sin(vLocalPos.y * 14.0 - uTime * 3.4 + vLocalPos.x * 6.0);
    float w2 = cos(vLocalPos.z * 13.0 + uTime * 2.6 - vLocalPos.y * 5.0);
    float interference = smoothstep(0.15, 0.95, (w1 * w2) * 0.5 + 0.5);

    float latBand = smoothstep(0.72, 0.98, abs(sin(vLocalPos.y * 11.0 - uTime * 2.0)));
    vec3 baseCol = mix(uColorA, uColorB, interference * 0.72 + fresnel * 0.28);
    vec3 errCol = vec3(1.0, 0.26, 0.42);
    vec3 finalCol = mix(baseCol, errCol, uError);

    float alpha = clamp(fresnel * 0.78 + latBand * 0.28 + interference * 0.14 + uPulse * 0.22, 0.04, 0.92);
    gl_FragColor = vec4(finalCol * (1.15 + uPulse * 0.85 + fresnel * 0.6), alpha);
  }
`;

const FLOOR_GRID_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FLOOR_GRID_FRAG = /* glsl */ `
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform float uCenterX;
  uniform float uPulse;
  uniform vec3 uAccent;

  void main() {
    vec2 p = vec2(vWorldPos.x - uCenterX, vWorldPos.z);
    float dist = length(p);

    // Horizon fade
    float fade = 1.0 - smoothstep(1.2, 16.5, dist);
    if (fade <= 0.001) discard;

    // Fine cartesian grid
    vec2 g = abs(fract(p * 0.85 - 0.5) - 0.5);
    float lineX = 1.0 - smoothstep(0.0, 0.028, g.x);
    float lineY = 1.0 - smoothstep(0.0, 0.028, g.y);
    float grid = max(lineX, lineY) * 0.20;

    // Concentric radar rings
    float ringCoord = abs(fract(dist * 0.52) - 0.5);
    float rings = (1.0 - smoothstep(0.0, 0.024, ringCoord)) * (1.0 - smoothstep(1.4, 8.5, dist)) * 0.34;

    // Traveling quantum pulse wave
    float pulseR = mod(uTime * 1.65, 10.5);
    float pulseRing = (1.0 - smoothstep(0.0, 0.48, abs(dist - pulseR))) * (1.0 - smoothstep(0.8, 10.5, dist)) * (0.28 + uPulse * 0.35);

    // Pedestal contact glow pool
    float coreGlow = exp(-dist * dist * 0.36) * (0.34 + uPulse * 0.18);

    vec3 col = mix(vec3(0.04, 0.14, 0.24), uAccent, clamp(rings + pulseRing + coreGlow, 0.0, 1.0));
    float alpha = (grid + rings + pulseRing + coreGlow) * fade;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
  }
`;

const BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BEAM_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uIntensity;
  void main() {
    float vFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.15, 1.0, vUv.y));
    float streak = 0.65 + 0.35 * sin(vUv.x * 18.84955 + uTime * 1.8);
    float alpha = vFade * streak * 0.11 * uIntensity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export const QuantumLoginCanvas3D: React.FC<QuantumLoginCanvas3DProps> = ({
  authMode,
  focusField,
  activityPulse,
  status,
  inspectMode,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const liveRef = useRef<LiveSceneState>({
    authMode,
    focusField,
    activityPulse,
    lastPulseSeen: activityPulse,
    status,
    inspectMode,
  });

  liveRef.current.authMode = authMode;
  liveRef.current.focusField = focusField;
  liveRef.current.activityPulse = activityPulse;
  liveRef.current.status = status;
  liveRef.current.inspectMode = inspectMode;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      // Probe software renderer carefully via a lightweight temporary context
      const probeCanvas = document.createElement('canvas');
      const probeGl =
        probeCanvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
        probeCanvas.getContext('webgl', { powerPreference: 'high-performance' });
      if (!probeGl) {
        setWebglFailed(true);
        return undefined;
      }
      const isSoftwareProbe = detectSoftwareWebGL(probeGl);
      const loseExt = probeGl.getExtension('WEBGL_lose_context');
      if (loseExt) loseExt.loseContext();

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareProbe,
        alpha: false,
        powerPreference: isSoftwareProbe ? 'default' : 'high-performance',
        stencil: false,
        depth: true,
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareWebGL(gl);
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    // Scene & Horizon-Matched Atmospheric Fog
    const scene = new THREE.Scene();
    const bgColor = new THREE.Color('#020812');
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2('#030b18', 0.044);

    // Procedural Studio IBL Environment on ALL devices (so metals/glass read rich immediately)
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    if ('environmentIntensity' in scene) {
      (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.74;
    }
    roomEnv.dispose();

    // Camera
    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(40, initW / Math.max(1, initH), 0.1, 80);
    camera.position.set(0, 0.9, 8.2);

    // Balanced 3-Point Key / Fill / Rim Lighting
    const hemiLight = new THREE.HemisphereLight('#8ce0ff', '#091526', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff1d6', 2.65);
    keyLight.position.set(5.5, 7.5, 6.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#22d3ee', 2.15);
    rimLight.position.set(-6.0, 2.8, -5.5);
    scene.add(rimLight);

    const underFill = new THREE.DirectionalLight('#38bdf8', 0.9);
    underFill.position.set(0.5, -5.0, 2.5);
    scene.add(underFill);

    let corePointLight: THREE.PointLight | null = null;
    if (!isSoftwareGl) {
      corePointLight = new THREE.PointLight('#38d9ff', 6.5, 11, 1.8);
      corePointLight.position.set(0, 0.2, 0.4);
      scene.add(corePointLight);
    }

    // Track disposable resources
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // Shared high-craft PBR materials
    const darkTitaniumMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#102338',
        metalness: 0.92,
        roughness: 0.26,
        clearcoat: 0.55,
        clearcoatRoughness: 0.22,
      }),
    );
    const brushedGoldMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#d9b56c',
        metalness: 0.95,
        roughness: 0.2,
        clearcoat: 0.45,
        clearcoatRoughness: 0.18,
      }),
    );
    const chromeCyanMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#8be8ff',
        metalness: 0.94,
        roughness: 0.16,
        clearcoat: 0.65,
      }),
    );
    const emitterCyanMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#67e8f9',
        emissive: '#38d9ff',
        emissiveIntensity: 2.1,
        roughness: 0.18,
        metalness: 0.2,
      }),
    );

    // Architectural Quantum Wave Floor (grounded plane)
    const floorUniforms = {
      uTime: { value: 0 },
      uCenterX: { value: 0 },
      uPulse: { value: 0 },
      uAccent: { value: new THREE.Color('#38d9ff') },
    };
    const floorMat = trackMat(
      new THREE.ShaderMaterial({
        vertexShader: FLOOR_GRID_VERT,
        fragmentShader: FLOOR_GRID_FRAG,
        uniforms: floorUniforms,
        transparent: true,
        depthWrite: false,
      }),
    );
    const floorMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(24, 64)), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -2.42;
    scene.add(floorMesh);

    // Root Hero Assembly (shifted horizontally on desktop so left half frames sculpture cleanly)
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // User-interactive orbit group (handles pointer drag & smooth hover tilt)
    const vaultGroup = new THREE.Group();
    stageGroup.add(vaultGroup);

    // 1. Machined Pedestal Emitter Base (LatheGeometry)
    const pedestalProfile = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(1.92, 0.0),
      new THREE.Vector2(1.86, 0.11),
      new THREE.Vector2(1.56, 0.14),
      new THREE.Vector2(1.48, 0.26),
      new THREE.Vector2(1.18, 0.30),
      new THREE.Vector2(1.06, 0.42),
      new THREE.Vector2(0.74, 0.42),
      new THREE.Vector2(0.62, 0.34),
      new THREE.Vector2(0.01, 0.34),
    ];
    const pedestalMesh = new THREE.Mesh(
      trackGeo(new THREE.LatheGeometry(pedestalProfile, 48)),
      darkTitaniumMat,
    );
    pedestalMesh.position.y = -2.42;
    stageGroup.add(pedestalMesh);

    // 2. Pedestal Gold Trim & Glowing Emitter Aperture Rings
    const pedestalGoldRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.52, 0.024, 14, 72)),
      brushedGoldMat,
    );
    pedestalGoldRing.rotation.x = Math.PI / 2;
    pedestalGoldRing.position.y = -2.28;
    stageGroup.add(pedestalGoldRing);

    const pedestalEmitterRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.86, 0.032, 16, 64)),
      emitterCyanMat,
    );
    pedestalEmitterRing.rotation.x = Math.PI / 2;
    pedestalEmitterRing.position.y = -2.01;
    stageGroup.add(pedestalEmitterRing);

    // 3. Subtle Volumetric Projector Beam rising from pedestal
    const beamUniforms = {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#38d9ff') },
      uIntensity: { value: 1.0 },
    };
    const beamMat = trackMat(
      new THREE.ShaderMaterial({
        vertexShader: BEAM_VERT,
        fragmentShader: BEAM_FRAG,
        uniforms: beamUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    const beamMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.65, 0.72, 2.75, 36, 1, true)),
      beamMat,
    );
    beamMesh.position.y = -0.68;
    stageGroup.add(beamMesh);

    // Floating Core Group (gentle levitation above pedestal)
    const coreFloatGroup = new THREE.Group();
    coreFloatGroup.position.y = 0.25;
    vaultGroup.add(coreFloatGroup);

    // 4. Outer Notched Containment Ring (Gimbal A)
    const gimbalA = new THREE.Group();
    coreFloatGroup.add(gimbalA);

    const outerRingMesh = new THREE.Mesh(
      trackGeo(createNotchedRingGeometry(1.88, 2.16, 12, 0.13)),
      darkTitaniumMat,
    );
    gimbalA.add(outerRingMesh);

    // 4 Precision Gold Clamp Brackets around Outer Ring
    const clampGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.42, 0.26));
    const clampLedGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.20, 0.28));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const clampGroup = new THREE.Group();
      clampGroup.position.set(Math.cos(a) * 2.04, Math.sin(a) * 2.04, 0);
      clampGroup.rotation.z = a;
      clampGroup.add(new THREE.Mesh(clampGeo, brushedGoldMat));
      clampGroup.add(new THREE.Mesh(clampLedGeo, emitterCyanMat));
      gimbalA.add(clampGroup);
    }

    // 5. High-Res Procedural Engraved Chapter Dial Ring (front & back faces)
    const dialTex = createChapterDialTexture(maxAnisotropy);
    textures.push(dialTex);
    const dialMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: dialTex,
        transparent: true,
        roughness: 0.34,
        metalness: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    const dialGeo = trackGeo(new THREE.RingGeometry(1.52, 2.14, 96));
    const dialFront = new THREE.Mesh(dialGeo, dialMat);
    dialFront.position.z = 0.098;
    gimbalA.add(dialFront);
    const dialBack = new THREE.Mesh(dialGeo, dialMat);
    dialBack.position.z = -0.098;
    dialBack.rotation.y = Math.PI;
    gimbalA.add(dialBack);

    // 6. Middle Gyroscopic Gimbal Ring (Gimbal B - brushed champagne gold)
    const gimbalB = new THREE.Group();
    gimbalB.rotation.set(0.45, 0.25, 0);
    coreFloatGroup.add(gimbalB);

    const midRingMesh = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.56, 0.048, 18, 96)),
      brushedGoldMat,
    );
    gimbalB.add(midRingMesh);

    const collarGeo = trackGeo(new THREE.TorusGeometry(0.088, 0.022, 12, 24));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const collar = new THREE.Mesh(collarGeo, darkTitaniumMat);
      collar.position.set(Math.cos(a) * 1.56, Math.sin(a) * 1.56, 0);
      collar.rotation.z = a;
      collar.rotation.y = Math.PI / 2;
      gimbalB.add(collar);
    }

    // 7. Inner Phase Gimbal Ring (Gimbal C - chrome cyan + luminous filament)
    const gimbalC = new THREE.Group();
    gimbalC.rotation.set(-0.55, 0.4, 0.3);
    coreFloatGroup.add(gimbalC);

    const innerRingMesh = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.26, 0.032, 16, 96)),
      chromeCyanMat,
    );
    gimbalC.add(innerRingMesh);

    const filamentMesh = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.26, 0.012, 10, 96)),
      emitterCyanMat,
    );
    gimbalC.add(filamentMesh);

    // 8. 8 Radial Quantum Security Iris Blades (close tighter when focusing password field!)
    const irisGroup = new THREE.Group();
    coreFloatGroup.add(irisGroup);
    const bladeGeo = trackGeo(createIrisBladeGeometry());
    const irisBlades: THREE.Group[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0);
      pivot.rotation.z = a + Math.PI * 0.5;
      const blade = new THREE.Mesh(bladeGeo, i % 2 === 0 ? darkTitaniumMat : brushedGoldMat);
      pivot.add(blade);
      irisGroup.add(pivot);
      irisBlades.push(pivot);
    }

    // 9. Inner Helical Torus-Knot Resonator (brushed gold-platinum)
    const knotMesh = new THREE.Mesh(
      trackGeo(new THREE.TorusKnotGeometry(0.46, 0.095, isSoftwareGl ? 72 : 136, 18, 2, 3)),
      brushedGoldMat,
    );
    coreFloatGroup.add(knotMesh);

    // 10. Custom GLSL Quantum Interference Wave-Field Core
    const coreUniforms = {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uError: { value: 0 },
      uColorA: { value: _colCyan.clone() },
      uColorB: { value: _colEmerald.clone() },
    };
    const coreWaveMat = trackMat(
      new THREE.ShaderMaterial({
        vertexShader: QUANTUM_CORE_VERT,
        fragmentShader: QUANTUM_CORE_FRAG,
        uniforms: coreUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const coreWaveMesh = new THREE.Mesh(
      trackGeo(new THREE.IcosahedronGeometry(0.76, isSoftwareGl ? 2 : 3)),
      coreWaveMat,
    );
    coreFloatGroup.add(coreWaveMesh);

    // 11. Optical Sapphire Glass Containment Shell
    const glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#c7f2ff',
        metalness: 0.0,
        roughness: 0.05,
        ior: 1.52,
        thickness: 1.0,
        transmission: isSoftwareGl ? 0 : 0.86,
        transparent: true,
        opacity: isSoftwareGl ? 0.24 : 1.0,
        depthWrite: false,
        envMapIntensity: 1.45,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      }),
    );
    const glassShellMesh = new THREE.Mesh(
      trackGeo(new THREE.IcosahedronGeometry(0.84, 1)),
      glassMat,
    );
    coreFloatGroup.add(glassShellMesh);

    // 12. Geodesic Wireframe Lattice Cage
    const cageBaseGeo = new THREE.IcosahedronGeometry(0.95, 1);
    const cageGeo = trackGeo(new THREE.EdgesGeometry(cageBaseGeo, 15));
    cageBaseGeo.dispose();
    const cageMat = trackMat(
      new THREE.LineBasicMaterial({
        color: '#7dd3fc',
        transparent: true,
        opacity: 0.36,
      }),
    );
    const cageLines = new THREE.LineSegments(cageGeo, cageMat);
    coreFloatGroup.add(cageLines);

    // 13. Dual-Market Orbital Tracks & Signal Satellites (GREEN / RED / CYAN BIG / AMBER SMALL)
    const orbitGroup = new THREE.Group();
    coreFloatGroup.add(orbitGroup);

    const trackCurveA = createOrbitCurve(2.58, 0.52, 0.28, 1.06);
    const trackCurveB = createOrbitCurve(2.68, -0.58, -0.34, 1.04);
    const orbitalTrackMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.2,
      }),
    );
    orbitGroup.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(trackCurveA, 96, 0.008, 6, true)), orbitalTrackMat));
    orbitGroup.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(trackCurveB, 96, 0.008, 6, true)), orbitalTrackMat));

    const satSpecs: Array<{ curve: THREE.CatmullRomCurve3; color: THREE.Color; speed: number; offset: number }> = [
      { curve: trackCurveA, color: _colEmerald, speed: 0.14, offset: 0.0 },
      { curve: trackCurveA, color: _colCrimson, speed: 0.14, offset: 0.5 },
      { curve: trackCurveB, color: _colCyan, speed: -0.11, offset: 0.2 },
      { curve: trackCurveB, color: _colAmber, speed: -0.11, offset: 0.7 },
    ];
    const satGeo = trackGeo(new THREE.OctahedronGeometry(0.115, 0));
    const satRingGeo = trackGeo(new THREE.TorusGeometry(0.18, 0.014, 10, 28));
    const satellites: SatelliteOrbiter[] = [];

    for (const spec of satSpecs) {
      const sg = new THREE.Group();
      const sm = trackMat(
        new THREE.MeshStandardMaterial({
          color: spec.color,
          emissive: spec.color,
          emissiveIntensity: 1.9,
          roughness: 0.15,
          metalness: 0.35,
        }),
      );
      sg.add(new THREE.Mesh(satGeo, sm));
      const halo = new THREE.Mesh(satRingGeo, sm);
      halo.rotation.x = Math.PI / 3;
      sg.add(halo);
      orbitGroup.add(sg);
      satellites.push({ mesh: sg, curve: spec.curve, speed: spec.speed, offset: spec.offset });
    }

    // 14. Instanced Quantum Lattice Shards (floating spiral field)
    const shardCount = isSoftwareGl ? 96 : 180;
    const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.036, 0));
    const shardMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#38bdf8',
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.75,
      }),
    );
    const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
    shardMesh.frustumCulled = false;

    const shardOrbits: ShardOrbitData[] = [];
    const palette = [_colCyan, _colSky, _colGold, _colEmerald, _colCrimson];
    for (let i = 0; i < shardCount; i++) {
      // Deterministic golden-ratio spiral distribution
      const frac = i / shardCount;
      const golden = i * 2.399963229728653;
      const radius = 2.4 + frac * 3.8 + Math.sin(i * 1.7) * 0.35;
      shardOrbits.push({
        radius,
        speed: (0.04 + (1 - frac) * 0.11) * (i % 2 === 0 ? 1 : -1),
        angle: golden,
        yAmp: 0.55 + Math.cos(i * 2.3) * 0.95,
        yPhase: i * 0.618,
        scale: 0.45 + ((i * 37) % 100) / 110,
        tilt: (i % 13) * 0.22 - 1.2,
      });
      shardMesh.setColorAt(i, palette[i % palette.length]);
    }
    if (shardMesh.instanceColor) {
      shardMesh.instanceColor.needsUpdate = true;
    }
    stageGroup.add(shardMesh);

    // Interactive Pointer Parallax & Drag-to-Orbit state
    let pointerX = 0;
    let pointerY = 0;
    let isDragging = false;
    let lastDragX = 0;
    let lastDragY = 0;
    let dragYawTarget = 0;
    let dragPitchTarget = 0;
    let dragYaw = 0;
    let dragPitch = 0;
    let zoomDistanceTarget = 8.0;
    let zoomDistance = 8.0;

    // Animated reactive scalars
    let pulseEnergy = 0;
    let errorEnergy = 0;
    let irisClose = 0;
    let spinBoost = 1;
    let stageX = 0;
    let stageY = 0;
    let stageScale = 1;
    let modeBlend = 0; // 0 = signin (cyan/emerald), 1 = signup (indigo/gold)
    let elapsed = 0;
    let prevNow = performance.now();
    let contextLost = false;
    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      pointerX = (e.clientX / w) * 2 - 1;
      pointerY = (e.clientY / h) * 2 - 1;
      if (isDragging) {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        dragYawTarget += dx * 0.0085;
        dragPitchTarget = THREE.MathUtils.clamp(dragPitchTarget + dy * 0.0065, -0.78, 0.78);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDragging = true;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };

    const handlePointerUp = () => {
      isDragging = false;
    };

    const handleWheel = (e: WheelEvent) => {
      if (!liveRef.current.inspectMode) return;
      e.preventDefault();
      zoomDistanceTarget = THREE.MathUtils.clamp(zoomDistanceTarget + e.deltaY * 0.0035, 4.6, 10.5);
    };

    const handleResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
      renderer.setSize(w, h);
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };

    const handleContextRestored = () => {
      contextLost = false;
      prevNow = performance.now();
      scheduleNextFrame();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('resize', handleResize);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Software WebGL fenceSync pacing so frames never queue-stall
    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(cb);
        return;
      }
      const gl2 = gl as WebGL2RenderingContext;
      if (typeof gl2.fenceSync === 'function' && gl2.SYNC_GPU_COMMANDS_COMPLETE) {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl2.flush();
          const poll = () => {
            if (disposed) {
              try {
                gl2.deleteSync(sync);
              } catch {
                // ignore
              }
              return;
            }
            const statusCode = gl2.clientWaitSync(sync, 0, 0);
            if (statusCode === gl2.ALREADY_SIGNALED || statusCode === gl2.CONDITION_SATISFIED) {
              gl2.deleteSync(sync);
              rafId = window.requestAnimationFrame(cb);
            } else if (statusCode === gl2.WAIT_FAILED) {
              gl2.deleteSync(sync);
              timeoutId = window.setTimeout(cb, 16);
            } else {
              timeoutId = window.setTimeout(poll, 4);
            }
          };
          timeoutId = window.setTimeout(poll, 4);
          return;
        }
      }
      timeoutId = window.setTimeout(cb, 24);
    };

    const scheduleNextFrame = () => {
      if (disposed || contextLost) return;
      afterDraw(renderFrame);
    };

    const renderFrame = () => {
      if (disposed || contextLost) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;

      const st = liveRef.current;
      const motionScale = prefersReducedMotion ? 0 : 1;
      const desiredTouch = st.inspectMode ? 'none' : 'pan-y';
      if (renderer.domElement.style.touchAction !== desiredTouch) {
        renderer.domElement.style.touchAction = desiredTouch;
      }

      // Consume typing / interaction pulses
      if (st.activityPulse !== st.lastPulseSeen) {
        st.lastPulseSeen = st.activityPulse;
        pulseEnergy = Math.min(1.0, pulseEnergy + 0.55);
      }

      // Reactive damping
      pulseEnergy = THREE.MathUtils.damp(pulseEnergy, st.status === 'loading' ? 0.55 : 0, 4.2, dt);
      errorEnergy = THREE.MathUtils.damp(errorEnergy, st.status === 'error' ? 1.0 : 0, 5.5, dt);
      modeBlend = THREE.MathUtils.damp(modeBlend, st.authMode === 'signup' ? 1.0 : 0.0, 3.2, dt);
      irisClose = THREE.MathUtils.damp(
        irisClose,
        st.focusField === 'password' ? 1.0 : st.status === 'loading' ? 0.65 : 0.0,
        5.8,
        dt,
      );
      spinBoost = THREE.MathUtils.damp(
        spinBoost,
        st.status === 'loading' ? 3.2 : st.focusField !== 'none' ? 1.35 : 1.0,
        3.5,
        dt,
      );

      elapsed += dt * motionScale * spinBoost;

      // Responsive layout framing
      const vw = container.clientWidth || window.innerWidth;
      const isDesktop = vw >= 1024;
      const targetX = st.inspectMode ? 0 : isDesktop ? -2.15 : 0;
      const targetY = st.inspectMode ? -0.15 : isDesktop ? 0.0 : 1.62;
      const targetScale = st.inspectMode ? 1.08 : isDesktop ? 0.98 : 0.64;

      stageX = THREE.MathUtils.damp(stageX, targetX, 4.5, dt);
      stageY = THREE.MathUtils.damp(stageY, targetY, 4.5, dt);
      stageScale = THREE.MathUtils.damp(stageScale, targetScale, 4.5, dt);
      stageGroup.position.set(stageX, stageY, 0);
      stageGroup.scale.setScalar(stageScale);

      // Gentle return when not inspecting & not dragging
      if (!st.inspectMode && !isDragging) {
        dragYawTarget = THREE.MathUtils.damp(dragYawTarget, 0, 2.2, dt);
        dragPitchTarget = THREE.MathUtils.damp(dragPitchTarget, 0, 2.2, dt);
        zoomDistanceTarget = THREE.MathUtils.damp(
          zoomDistanceTarget,
          st.focusField !== 'none' ? 7.55 : isDesktop ? 8.1 : 8.55,
          3.0,
          dt,
        );
      }

      dragYaw = THREE.MathUtils.damp(dragYaw, dragYawTarget, 6.5, dt);
      dragPitch = THREE.MathUtils.damp(dragPitch, dragPitchTarget, 6.5, dt);
      zoomDistance = THREE.MathUtils.damp(zoomDistance, zoomDistanceTarget, 5.2, dt);

      // Update camera with smooth pointer parallax
      const parallaxStrength = st.inspectMode ? 0.0 : isDesktop ? 0.42 : 0.18;
      const camX = THREE.MathUtils.damp(camera.position.x, pointerX * parallaxStrength, 3.2, dt);
      const camY = THREE.MathUtils.damp(
        camera.position.y,
        (isDesktop ? 0.72 : 0.95) - pointerY * parallaxStrength * 0.65,
        3.2,
        dt,
      );
      camera.position.set(camX, camY, zoomDistance);
      _lookTarget.set(0, isDesktop ? 0.02 : 0.15, 0);
      camera.lookAt(_lookTarget);

      // Update vault orientation & levitation
      vaultGroup.rotation.y = dragYaw + pointerX * (isDesktop ? 0.22 : 0.1);
      vaultGroup.rotation.x = dragPitch + pointerY * (isDesktop ? 0.12 : 0.06);
      coreFloatGroup.position.y = 0.25 + Math.sin(elapsed * 1.15) * 0.11;

      // Counter-rotating gyroscopic gimbals
      gimbalA.rotation.z = elapsed * 0.16;
      gimbalA.rotation.y = Math.sin(elapsed * 0.42) * 0.14 + modeBlend * 0.35;

      gimbalB.rotation.x = 0.45 + elapsed * 0.42;
      gimbalB.rotation.y = 0.25 - elapsed * 0.28;

      gimbalC.rotation.y = 0.4 + elapsed * 0.68;
      gimbalC.rotation.z = 0.3 - elapsed * 0.52;

      // Iris security blades pivot inward smoothly on password focus
      irisGroup.rotation.z = -elapsed * 0.22;
      for (let i = 0; i < irisBlades.length; i++) {
        const baseA = (i / irisBlades.length) * Math.PI * 2;
        const r = 1.18 - irisClose * 0.24;
        irisBlades[i].position.set(Math.cos(baseA) * r, Math.sin(baseA) * r, 0);
        irisBlades[i].rotation.z = baseA + Math.PI * 0.5 + irisClose * 0.58;
      }

      // Inner crystal & knot resonance
      knotMesh.rotation.x = elapsed * 0.55;
      knotMesh.rotation.y = -elapsed * 0.72;
      const pulseScale = 1.0 + pulseEnergy * 0.08 + Math.sin(elapsed * 2.4) * 0.018;
      knotMesh.scale.setScalar(pulseScale);
      glassShellMesh.rotation.y = elapsed * 0.24;
      glassShellMesh.rotation.z = -elapsed * 0.15;
      cageLines.rotation.y = -elapsed * 0.31;
      cageLines.rotation.x = elapsed * 0.19;

      // Update dual-market orbiting satellites along spline curves
      for (let i = 0; i < satellites.length; i++) {
        const sat = satellites[i];
        const u = ((sat.offset + elapsed * sat.speed) % 1 + 1) % 1;
        sat.curve.getPointAt(u, _vecA);
        sat.mesh.position.copy(_vecA);
        sat.mesh.rotation.y = elapsed * 1.8 + i;
        sat.mesh.rotation.x = elapsed * 1.1;
      }

      // Update instanced quantum lattice shards
      for (let i = 0; i < shardCount; i++) {
        const s = shardOrbits[i];
        const a = s.angle + elapsed * s.speed;
        const r = s.radius + Math.sin(elapsed * 0.9 + s.yPhase) * 0.14 + pulseEnergy * 0.18;
        _vecB.set(
          Math.cos(a) * r,
          s.tilt + Math.sin(elapsed * 0.75 + s.yPhase) * s.yAmp * 0.45,
          Math.sin(a) * r,
        );
        _dummy.position.copy(_vecB);
        _dummy.rotation.set(a * 0.7, elapsed * 0.9 + i, s.yPhase);
        _dummy.scale.setScalar(s.scale * (0.88 + pulseEnergy * 0.25));
        _dummy.updateMatrix();
        shardMesh.setMatrixAt(i, _dummy.matrix);
      }
      shardMesh.instanceMatrix.needsUpdate = true;

      // Shader & accent color blending (Sign In: Cyan/Emerald, Sign Up: Indigo/Gold, Error: Crimson)
      _colWorkA.copy(_colCyan).lerp(_colIndigo, modeBlend);
      _colWorkB.copy(_colEmerald).lerp(_colGold, modeBlend);
      if (errorEnergy > 0.01) {
        _colWorkA.lerp(_colCrimson, errorEnergy);
      }

      coreUniforms.uTime.value = elapsed;
      coreUniforms.uPulse.value = pulseEnergy;
      coreUniforms.uError.value = errorEnergy;
      coreUniforms.uColorA.value.copy(_colWorkA);
      coreUniforms.uColorB.value.copy(_colWorkB);

      floorUniforms.uTime.value = elapsed;
      floorUniforms.uCenterX.value = stageX;
      floorUniforms.uPulse.value = pulseEnergy;
      floorUniforms.uAccent.value.copy(_colWorkA);

      beamUniforms.uTime.value = elapsed;
      beamUniforms.uColor.value.copy(_colWorkA);
      beamUniforms.uIntensity.value = 0.9 + pulseEnergy * 0.8 + (st.status === 'loading' ? 0.45 : 0);

      emitterCyanMat.emissive.copy(_colWorkA);
      emitterCyanMat.emissiveIntensity = 1.9 + pulseEnergy * 1.4;
      rimLight.color.copy(_colWorkA);
      if (corePointLight) {
        corePointLight.color.copy(_colWorkA);
        corePointLight.position.set(stageX, stageY + 0.25, 0.5);
        corePointLight.intensity = 6.2 + pulseEnergy * 4.5;
      }

      renderer.render(scene, camera);
      scheduleNextFrame();
    };

    // Initial synchronous paint so the first frame is populated immediately
    renderFrame();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timeoutId) window.clearTimeout(timeoutId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 30% 42%, rgba(56, 217, 255, 0.22), transparent 52%), radial-gradient(ellipse at 76% 68%, rgba(16, 185, 129, 0.14), transparent 46%), linear-gradient(180deg, #020812 0%, #061526 55%, #020812 100%)',
        }}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 cursor-grab active:cursor-grabbing"
    />
  );
};
