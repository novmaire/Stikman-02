import * as THREE from 'three';
import { getLighting } from './catalog';
import { CameraPresetId, EnvironmentId, LightingPresetId } from './types';

export interface CameraTarget {
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
}

export interface BuiltEnvironment {
  group: THREE.Group;
  windowGlowMats: THREE.MeshBasicMaterial[];
  lampLights: THREE.PointLight[];
  lampBulbMats: THREE.MeshStandardMaterial[];
  skyMat: THREE.ShaderMaterial | null;
  textures: THREE.Texture[];
  dispose: () => void;
  getCameraPreset: (preset: CameraPresetId, vertical?: boolean) => CameraTarget;
  /** World-space anchors for Uji Animasi 9:16 character staging */
  stageAnchors: {
    maleSeat: [number, number, number];
    maleStandStart: [number, number, number];
    maleWalkEnd: [number, number, number];
    femaleStand: [number, number, number];
    seatHeight: number;
  };
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function makeCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, Math.min(8, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

export function createSkyDome(topHex: string, horizonHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      horizonColor: { value: new THREE.Color(horizonHex) },
      cloudOpacity: { value: 0.65 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform float cloudOpacity;
      varying vec3 vWorldPos;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float h = normalize(vWorldPos).y;
        float t = clamp(pow(max(h, 0.0), 0.55), 0.0, 1.0);
        vec3 col = mix(horizonColor, topColor, t);
        if (h > 0.04) {
          vec2 uv = vWorldPos.xz / (vWorldPos.y + 8.0) * 1.45;
          float n = noise(uv * 2.2) * 0.6 + noise(uv * 4.8) * 0.3 + noise(uv * 9.5) * 0.1;
          float c = smoothstep(0.54, 0.72, n) * smoothstep(0.04, 0.28, h);
          vec3 cloudCol = mix(horizonColor * 1.15, vec3(1.0), 0.72);
          col = mix(col, cloudCol, c * cloudOpacity);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function makeWoodTexture(base: string, grain: string, planks: boolean, maxAniso: number, rx = 3, ry = 3) {
  return makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      const count = planks ? 8 : 1;
      const ph = h / count;
      for (let i = 0; i < count; i++) {
        const shade = (i % 3 - 1) * 8;
        if (planks) {
          ctx.fillStyle = shade > 0 ? 'rgba(255,245,225,0.06)' : 'rgba(30,18,10,0.07)';
          ctx.fillRect(0, i * ph, w, ph);
        }
        ctx.strokeStyle = grain;
        for (let g = 0; g < 18; g++) {
          ctx.globalAlpha = 0.08 + Math.random() * 0.12;
          ctx.lineWidth = 1 + Math.random() * 2;
          const gy = i * ph + Math.random() * ph;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(w * 0.3, gy + (Math.random() - 0.5) * 8, w * 0.7, gy + (Math.random() - 0.5) * 8, w, gy);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (planks) {
          ctx.strokeStyle = 'rgba(35,22,12,0.38)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, i * ph);
          ctx.lineTo(w, i * ph);
          ctx.stroke();
          const jointX = ((i * 197 + 90) % w);
          ctx.beginPath();
          ctx.moveTo(jointX, i * ph);
          ctx.lineTo(jointX, (i + 1) * ph);
          ctx.stroke();
        }
      }
    },
    rx,
    ry,
    maxAniso
  );
}

export function makePlasterTexture(base: string, speckle: string, maxAniso: number) {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = speckle;
        ctx.globalAlpha = Math.random() * 0.045;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 2 + Math.random() * 4);
      }
      ctx.globalAlpha = 1;
    },
    2,
    1,
    maxAniso
  );
}

export function makeTileTexture(base: string, grout: string, maxAniso: number, rx = 4, ry = 4) {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = grout;
      ctx.fillRect(0, 0, w, h);
      const step = 64;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          ctx.fillStyle = base;
          ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(x + 2, y + 2, step - 4, 6);
        }
      }
    },
    rx,
    ry,
    maxAniso
  );
}

export function makeRugTexture(bg: string, stripe: string, accent: string, maxAniso: number) {
  return makeCanvasTexture(
    512,
    384,
    (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = stripe;
      ctx.lineWidth = 10;
      ctx.strokeRect(26, 26, w - 52, h - 52);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, w - 96, h - 96);
      // Geometric center diamond motif
      ctx.strokeStyle = stripe;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(w / 2, 86);
      ctx.lineTo(w - 110, h / 2);
      ctx.lineTo(w / 2, h - 86);
      ctx.lineTo(110, h / 2);
      ctx.closePath();
      ctx.stroke();
      // Subtle weave grain
      for (let y = 0; y < h; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.03)';
        ctx.fillRect(0, y, w, 2);
      }
    },
    1,
    1,
    maxAniso
  );
}

export function makeSoftAOTexture(maxAniso: number): THREE.CanvasTexture {
  return makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.08, w / 2, h / 2, w * 0.5);
      grad.addColorStop(0, 'rgba(18, 12, 10, 0.72)');
      grad.addColorStop(0.55, 'rgba(18, 12, 10, 0.34)');
      grad.addColorStop(1, 'rgba(18, 12, 10, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    },
    1,
    1,
    maxAniso
  );
}

export function makeCornerAOTexture(vertical: boolean, maxAniso: number): THREE.CanvasTexture {
  return makeCanvasTexture(
    64,
    64,
    (ctx, w, h) => {
      const grad = vertical
        ? ctx.createLinearGradient(0, h, 0, 0)
        : ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(16, 12, 10, 0.36)');
      grad.addColorStop(0.42, 'rgba(16, 12, 10, 0.14)');
      grad.addColorStop(1, 'rgba(16, 12, 10, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    },
    1,
    1,
    maxAniso
  );
}

export function addContactAO(
  parent: THREE.Object3D,
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
  aoTex: THREE.Texture,
  opacity = 0.55
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: aoTex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.008, z);
  parent.add(m);
  return m;
}

export function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  cast = true,
  receive = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

export function addRoomShell(
  group: THREE.Group,
  roomW: number,
  roomH: number,
  roomD: number,
  floorMat: THREE.Material,
  wallMat: THREE.Material,
  ceilingMat: THREE.Material,
  baseboardMat: THREE.Material,
  aoVertTex?: THREE.Texture,
  aoHorizTex?: THREE.Texture
): void {
  // Floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.16, roomD), floorMat);
  floor.position.set(0, -0.08, 0);
  floor.receiveShadow = true;
  group.add(floor);

  // Back wall
  addBox(group, roomW, roomH, 0.18, wallMat, 0, roomH / 2, -roomD / 2 - 0.09, false, true);
  // Left wall
  addBox(group, 0.18, roomH, roomD, wallMat, -roomW / 2 - 0.09, roomH / 2, 0, false, true);
  // Right wall (partial cutaway so 3/4 cameras read cleanly inside room)
  addBox(group, 0.18, roomH, roomD * 0.68, wallMat, roomW / 2 + 0.09, roomH / 2, -roomD * 0.16, false, true);
  // Ceiling
  addBox(group, roomW + 0.36, 0.14, roomD + 0.2, ceilingMat, 0, roomH + 0.07, 0, false, true);

  // Baseboards
  addBox(group, roomW, 0.16, 0.05, baseboardMat, 0, 0.08, -roomD / 2 + 0.025, false, true);
  addBox(group, 0.05, 0.16, roomD, baseboardMat, -roomW / 2 + 0.025, 0.08, 0, false, true);
  addBox(group, 0.05, 0.16, roomD * 0.68, baseboardMat, roomW / 2 - 0.025, 0.08, -roomD * 0.16, false, true);

  // Ceiling crown molding
  addBox(group, roomW, 0.1, 0.08, baseboardMat, 0, roomH - 0.05, -roomD / 2 + 0.04, false, false);
  addBox(group, 0.08, 0.1, roomD, baseboardMat, -roomW / 2 + 0.04, roomH - 0.05, 0, false, false);

  // Subtle ambient occlusion gradient strips at wall-floor & corner joints for realistic depth
  if (aoVertTex) {
    const aoFloorMat = new THREE.MeshBasicMaterial({ map: aoVertTex, transparent: true, opacity: 0.72, depthWrite: false });
    const aoBack = new THREE.Mesh(new THREE.PlaneGeometry(roomW, 0.55), aoFloorMat);
    aoBack.rotation.x = -Math.PI / 2;
    aoBack.position.set(0, 0.006, -roomD / 2 + 0.28);
    group.add(aoBack);

    const aoLeft = new THREE.Mesh(new THREE.PlaneGeometry(roomD, 0.55), aoFloorMat);
    aoLeft.rotation.x = -Math.PI / 2;
    aoLeft.rotation.z = Math.PI / 2;
    aoLeft.position.set(-roomW / 2 + 0.28, 0.006, 0);
    group.add(aoLeft);

    const aoRight = new THREE.Mesh(new THREE.PlaneGeometry(roomD * 0.68, 0.55), aoFloorMat);
    aoRight.rotation.x = -Math.PI / 2;
    aoRight.rotation.z = -Math.PI / 2;
    aoRight.position.set(roomW / 2 - 0.28, 0.006, -roomD * 0.16);
    group.add(aoRight);

    // Wall-to-ceiling gentle crease shadow
    const aoCeilMat = new THREE.MeshBasicMaterial({ map: aoVertTex, transparent: true, opacity: 0.48, depthWrite: false });
    const aoBackTop = new THREE.Mesh(new THREE.PlaneGeometry(roomW, 0.45), aoCeilMat);
    aoBackTop.rotation.x = Math.PI;
    aoBackTop.position.set(0, roomH - 0.26, -roomD / 2 + 0.02);
    group.add(aoBackTop);
  }
  if (aoHorizTex) {
    const aoCornerMat = new THREE.MeshBasicMaterial({ map: aoHorizTex, transparent: true, opacity: 0.58, depthWrite: false });
    const cLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.45, roomH), aoCornerMat);
    cLeft.position.set(-roomW / 2 + 0.22, roomH / 2, -roomD / 2 + 0.02);
    group.add(cLeft);

    const cRight = new THREE.Mesh(new THREE.PlaneGeometry(0.45, roomH), aoCornerMat);
    cRight.rotation.y = Math.PI;
    cRight.position.set(roomW / 2 - 0.22, roomH / 2, -roomD / 2 + 0.02);
    group.add(cRight);
  }
}

export function addWindowWithCurtains(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotY: number,
  curtainColor: string,
  windowGlowMats: THREE.MeshBasicMaterial[]
): void {
  const win = new THREE.Group();
  win.position.set(x, y, z);
  win.rotation.y = rotY;

  const frameMat = new THREE.MeshStandardMaterial({ color: '#EDE6D8', roughness: 0.45, metalness: 0.05 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#FFF3CF' });
  windowGlowMats.push(glowMat);

  // Glowing outside glass backing
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, h - 0.12), glowMat);
  pane.position.z = 0.015;
  win.add(pane);

  // Outer casing
  addBox(win, w, 0.12, 0.12, frameMat, 0, h / 2, 0.03);
  addBox(win, w + 0.18, 0.1, 0.22, frameMat, 0, -h / 2, 0.06); // windowsill
  addBox(win, 0.12, h, 0.12, frameMat, -w / 2, 0, 0.03);
  addBox(win, 0.12, h, 0.12, frameMat, w / 2, 0, 0.03);
  // Mullions
  addBox(win, 0.06, h - 0.12, 0.08, frameMat, 0, 0, 0.03);
  addBox(win, w - 0.12, 0.06, 0.08, frameMat, 0, 0.08, 0.03);

  // Curtain rod
  const rodMat = new THREE.MeshStandardMaterial({ color: '#4A3A32', roughness: 0.35, metalness: 0.65 });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, w + 0.65, 12), rodMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, h / 2 + 0.2, 0.16);
  win.add(rod);

  // Soft folded curtains left & right
  const curtMat = new THREE.MeshStandardMaterial({ color: curtainColor, roughness: 0.92, metalness: 0.0 });
  [-1, 1].forEach((side) => {
    for (let f = 0; f < 3; f++) {
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, h + 0.36, 10), curtMat);
      drape.position.set(side * (w / 2 + 0.04 + f * 0.1), 0.0, 0.16 + (f % 2) * 0.03);
      drape.castShadow = true;
      win.add(drape);
    }
  });

  group.add(win);
}

export function addDoor(
  group: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  woodColor: string
): void {
  const door = new THREE.Group();
  door.position.set(x, 0, z);
  door.rotation.y = rotY;
  const frameMat = new THREE.MeshStandardMaterial({ color: '#E8E0D1', roughness: 0.5 });
  const panelMat = new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.62 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#513726', roughness: 0.55 });
  const handleMat = new THREE.MeshStandardMaterial({ color: '#D4AF5A', roughness: 0.25, metalness: 0.9 });

  // Frame
  addBox(door, 1.08, 0.1, 0.14, frameMat, 0, 2.15, 0);
  addBox(door, 0.1, 2.15, 0.14, frameMat, -0.52, 1.075, 0);
  addBox(door, 0.1, 2.15, 0.14, frameMat, 0.52, 1.075, 0);
  // Slab
  addBox(door, 0.96, 2.1, 0.07, panelMat, 0, 1.05, 0.02);
  // Recessed panels
  addBox(door, 0.68, 0.72, 0.09, trimMat, 0, 1.5, 0.03);
  addBox(door, 0.68, 0.72, 0.09, trimMat, 0, 0.58, 0.03);
  // Knob
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), handleMat);
  knob.position.set(-0.34, 0.98, 0.1);
  door.add(knob);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 12), handleMat);
  plate.rotation.x = Math.PI / 2;
  plate.position.set(-0.34, 0.98, 0.06);
  door.add(plate);

  group.add(door);
}

export function addPottedPlant(group: THREE.Group, x: number, z: number, scale = 1): void {
  const p = new THREE.Group();
  p.position.set(x, 0, z);
  p.scale.setScalar(scale);

  const potMat = new THREE.MeshStandardMaterial({ color: '#B56B45', roughness: 0.78 });
  const soilMat = new THREE.MeshStandardMaterial({ color: '#3E2E23', roughness: 0.95 });
  const stemMat = new THREE.MeshStandardMaterial({ color: '#3E6B40', roughness: 0.8 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#538C4E', roughness: 0.65 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.42, 14), potMat);
  pot.position.y = 0.21;
  pot.castShadow = true;
  pot.receiveShadow = true;
  p.add(pot);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 14), potMat);
  rim.position.y = 0.42;
  p.add(rim);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 12), soilMat);
  soil.position.y = 0.42;
  p.add(soil);

  // Layered leaves
  const leafConfigs = [
    { ang: 0.2, tilt: 0.55, h: 0.62, r: 0.22 },
    { ang: 1.4, tilt: 0.42, h: 0.78, r: 0.2 },
    { ang: 2.5, tilt: 0.6, h: 0.65, r: 0.24 },
    { ang: 3.7, tilt: 0.48, h: 0.74, r: 0.21 },
    { ang: 5.0, tilt: 0.52, h: 0.68, r: 0.22 },
  ];
  leafConfigs.forEach((lc) => {
    const pivot = new THREE.Group();
    pivot.position.y = 0.44;
    pivot.rotation.y = lc.ang;
    pivot.rotation.z = lc.tilt * 0.6;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, lc.h, 6), stemMat);
    stem.position.y = lc.h / 2;
    pivot.add(stem);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(lc.r, 10, 8), leafMat);
    leaf.scale.set(1.1, 0.22, 1.45);
    leaf.position.set(0, lc.h, 0.05);
    leaf.rotation.x = 0.3;
    leaf.castShadow = true;
    pivot.add(leaf);
    p.add(pivot);
  });

  group.add(p);
}

export function addFramedArt(group: THREE.Group, x: number, y: number, z: number, rotY: number, w: number, h: number, bg: string, accent: string, maxAniso: number, textures: THREE.Texture[]) {
  const artTex = makeCanvasTexture(
    256,
    256,
    (ctx, cw, ch) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cw * 0.36, ch * 0.34, cw * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#384654';
      ctx.beginPath();
      ctx.moveTo(0, ch);
      ctx.lineTo(cw * 0.38, ch * 0.52);
      ctx.lineTo(cw * 0.72, ch * 0.78);
      ctx.lineTo(cw, ch * 0.45);
      ctx.lineTo(cw, ch);
      ctx.closePath();
      ctx.fill();
    },
    1,
    1,
    maxAniso
  );
  textures.push(artTex);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const frameMat = new THREE.MeshStandardMaterial({ color: '#4B3626', roughness: 0.48 });
  addBox(g, w + 0.12, h + 0.12, 0.05, frameMat, 0, 0, 0);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.7 }));
  pic.position.z = 0.028;
  g.add(pic);
  group.add(g);
}

export interface BuildEnvOptions {
  /** Omit static door so D01 mounts an articulated hinged door with identical visual detail */
  omitStaticDoor?: boolean;
  /** Omit static street cars so D05/D06 position unobstructed cars & interactive car */
  omitCars?: boolean;
  /** Omit right-side workstations so D04 mounts workbench/trolley while keeping detailed kantor shell & PC desk */
  omitFrontWorkstations?: boolean;
}

export function buildEnvironment(
  envId: EnvironmentId,
  maxAniso: number,
  options?: BuildEnvOptions
): BuiltEnvironment {
  const group = new THREE.Group();
  const windowGlowMats: THREE.MeshBasicMaterial[] = [];
  const lampLights: THREE.PointLight[] = [];
  const lampBulbMats: THREE.MeshStandardMaterial[] = [];
  const textures: THREE.Texture[] = [];

  const skyMat = createSkyDome('#3C7EC0', '#F0CFA0');
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(55, 24, 16), skyMat);
  group.add(skyMesh);

  const softAOTex = makeSoftAOTexture(maxAniso);
  const aoVertTex = makeCornerAOTexture(true, maxAniso);
  const aoHorizTex = makeCornerAOTexture(false, maxAniso);
  textures.push(softAOTex, aoVertTex, aoHorizTex);

  let stageAnchors: BuiltEnvironment['stageAnchors'] = {
    maleSeat: [-1.15, 0, -0.5],
    maleStandStart: [-1.05, 0, 0.15],
    maleWalkEnd: [0.95, 0, 0.55],
    femaleStand: [1.65, 0, 0.55],
    seatHeight: 0.56,
  };

  if (envId === 'kamar_tidur') {
    const floorTex = makeWoodTexture('#7E5838', '#4A311B', true, maxAniso, 4, 3);
    const wallTex = makePlasterTexture('#223047', '#131B29', maxAniso);
    const quiltTex = makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#365880';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(20,30,48,0.28)';
        ctx.lineWidth = 4;
        for (let i = 0; i <= w; i += 64) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, h);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(w, i);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 2;
        for (let i = 2; i <= w; i += 64) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, h);
          ctx.stroke();
        }
      },
      1,
      1,
      maxAniso
    );
    const rugTex = makeRugTexture('#9E8A73', '#4E3929', '#B99247', maxAniso);
    const alarmTex = makeCanvasTexture(
      256,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = '#0D1219';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = '#F6C453';
        ctx.font = 'bold 64px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('06:00', w / 2, h / 2 + 2);
      },
      1,
      1,
      maxAniso
    );
    textures.push(floorTex, wallTex, quiltTex, rugTex, alarmTex);

    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 });
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.94 });
    const ceilingMat = new THREE.MeshStandardMaterial({ color: '#CFC5B8', roughness: 0.96 });
    const baseboardMat = new THREE.MeshStandardMaterial({ color: '#B6AA9A', roughness: 0.65 });
    const oakMat = new THREE.MeshStandardMaterial({ color: '#634126', roughness: 0.56 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#3F2817', roughness: 0.52 });
    const sheetMat = new THREE.MeshStandardMaterial({ color: '#DCD4C8', roughness: 0.9 });
    const quiltMat = new THREE.MeshStandardMaterial({ map: quiltTex, roughness: 0.88 });
    const paddedMat = new THREE.MeshStandardMaterial({ color: '#455164', roughness: 0.92 });

    addRoomShell(group, 6.4, 3.2, 5.2, floorMat, wallMat, ceilingMat, baseboardMat, aoVertTex, aoHorizTex);
    // Subtle exposed timber ceiling beams for architectural richness
    [-1.6, 0.4, 2.2].forEach((bx) => addBox(group, 0.14, 0.12, 5.2, darkWoodMat, bx, 3.12, 0, false, false));

    // Bed group with padded tufted headboard panels, trim rails, and grounded contact AO
    const bed = new THREE.Group();
    bed.position.set(-1.75, 0, -1.05);
    addBox(bed, 1.88, 1.2, 0.14, darkWoodMat, 0, 0.6, -1.06);
    addBox(bed, 1.62, 0.72, 0.06, paddedMat, 0, 0.82, -0.98);
    [-0.4, 0.4].forEach((tx) => addBox(bed, 0.03, 0.7, 0.08, darkWoodMat, tx, 0.82, -0.98));
    addBox(bed, 1.88, 0.58, 0.12, darkWoodMat, 0, 0.29, 1.06);
    addBox(bed, 1.82, 0.24, 2.1, oakMat, 0, 0.28, 0);
    // Corner bedposts
    [[-0.9, -1.05], [0.9, -1.05], [-0.9, 1.05], [0.9, 1.05]].forEach(([px, pz]) =>
      addBox(bed, 0.12, 0.16, 0.12, darkWoodMat, px, 0.08, pz)
    );
    addBox(bed, 1.68, 0.24, 1.98, sheetMat, 0, 0.48, 0);
    addBox(bed, 1.74, 0.26, 1.32, quiltMat, 0, 0.51, 0.34);
    // Subtle blanket side overhang & sheet cuff
    addBox(bed, 1.78, 0.2, 1.15, quiltMat, 0, 0.44, 0.38);
    addBox(bed, 1.74, 0.08, 0.26, sheetMat, 0, 0.65, -0.24);
    // Two plump pillows with soft rounded tilt
    [-0.4, 0.4].forEach((px) => {
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.42), sheetMat);
      pillow.position.set(px, 0.67, -0.74);
      pillow.rotation.x = 0.14;
      pillow.castShadow = true;
      pillow.receiveShadow = true;
      bed.add(pillow);
    });
    group.add(bed);
    addContactAO(group, 2.35, 2.65, -1.75, 0, -1.05, softAOTex, 0.65);

    // Nightstand + Alarm clock + Bedside lamp + pull cord
    const nightstand = new THREE.Group();
    nightstand.position.set(-0.35, 0, -1.95);
    addBox(nightstand, 0.72, 0.06, 0.58, darkWoodMat, 0, 0.62, 0);
    addBox(nightstand, 0.66, 0.58, 0.52, oakMat, 0, 0.31, 0);
    addBox(nightstand, 0.58, 0.2, 0.05, darkWoodMat, 0, 0.42, 0.27);
    addBox(nightstand, 0.58, 0.2, 0.05, darkWoodMat, 0, 0.18, 0.27);
    const knobMat = new THREE.MeshStandardMaterial({ color: '#C99E44', metalness: 0.9, roughness: 0.24 });
    addBox(nightstand, 0.1, 0.03, 0.06, knobMat, 0, 0.42, 0.31);
    addBox(nightstand, 0.1, 0.03, 0.06, knobMat, 0, 0.18, 0.31);
    const alarmBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.14, 0.12),
      new THREE.MeshStandardMaterial({ color: '#1B2028', roughness: 0.35, metalness: 0.3 })
    );
    alarmBody.position.set(-0.14, 0.72, 0.05);
    alarmBody.castShadow = true;
    nightstand.add(alarmBody);
    const alarmScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.1),
      new THREE.MeshBasicMaterial({ map: alarmTex })
    );
    alarmScreen.position.set(-0.14, 0.72, 0.112);
    nightstand.add(alarmScreen);
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.24, 14), knobMat);
    lampBase.position.set(0.16, 0.77, -0.04);
    nightstand.add(lampBase);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#FFECC0',
      emissive: '#F6C453',
      emissiveIntensity: 0.65,
      roughness: 0.3,
    });
    lampBulbMats.push(bulbMat);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.26, 16, 1, true), bulbMat);
    shade.position.set(0.16, 0.98, -0.04);
    shade.material.side = THREE.DoubleSide;
    nightstand.add(shade);
    const pt = new THREE.PointLight('#FFC76B', 0.45, 7, 1.8);
    pt.position.set(0.16, 0.98, 0.05);
    nightstand.add(pt);
    lampLights.push(pt);
    group.add(nightstand);
    addContactAO(group, 1.0, 0.85, -0.35, 0, -1.95, softAOTex, 0.58);

    // Tall wardrobe with plinth base, crown cornice & recessed door molding
    const wardrobe = new THREE.Group();
    wardrobe.position.set(0.92, 0, -2.14);
    addBox(wardrobe, 1.44, 0.12, 0.72, darkWoodMat, 0, 0.06, 0);
    addBox(wardrobe, 1.38, 2.16, 0.68, darkWoodMat, 0, 1.18, 0);
    addBox(wardrobe, 1.48, 0.12, 0.76, darkWoodMat, 0, 2.3, 0);
    addBox(wardrobe, 0.64, 2.02, 0.05, oakMat, -0.34, 1.18, 0.35);
    addBox(wardrobe, 0.64, 2.02, 0.05, oakMat, 0.34, 1.18, 0.35);
    addBox(wardrobe, 0.04, 0.3, 0.07, knobMat, -0.08, 1.1, 0.39);
    addBox(wardrobe, 0.04, 0.3, 0.07, knobMat, 0.08, 1.1, 0.39);
    group.add(wardrobe);
    addContactAO(group, 1.75, 1.0, 0.92, 0, -2.12, softAOTex, 0.62);

    // Windows with softer curtains
    addWindowWithCurtains(group, -2.1, 1.82, -2.54, 1.65, 1.25, 0, '#BFA992', windowGlowMats);
    addWindowWithCurtains(group, -3.14, 1.85, 0.55, 1.5, 1.2, Math.PI / 2, '#BFA992', windowGlowMats);
    if (!options?.omitStaticDoor) {
      addDoor(group, 2.45, -2.54, 0, '#6F4B2D');
    }

    // Woven rug
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.025, 1.9),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.96 })
    );
    rug.position.set(0.15, 0.0125, 0.4);
    rug.receiveShadow = true;
    group.add(rug);

    addFramedArt(group, 0.05, 1.95, -2.54, 0, 0.88, 0.62, '#D9CBB2', '#C77F40', maxAniso, textures);
    addPottedPlant(group, 2.65, -0.25, 0.9);
    addContactAO(group, 0.72, 0.72, 2.65, 0, -0.25, softAOTex, 0.55);

    const ceilShadeMat = new THREE.MeshStandardMaterial({
      color: '#F2E4C2',
      emissive: '#FFE099',
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    lampBulbMats.push(ceilShadeMat);
    const ceilFixture = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.14, 18), ceilShadeMat);
    ceilFixture.position.set(0, 3.06, -0.2);
    group.add(ceilFixture);

    stageAnchors = {
      maleSeat: [-1.18, 0.0, 0.05],
      maleStandStart: [-0.95, 0, 0.42],
      maleWalkEnd: [1.38, 0, -0.25],
      femaleStand: [2.25, 0, -1.65],
      seatHeight: 0.58,
    };
  } else if (envId === 'ruang_keluarga') {
    const floorTex = makeWoodTexture('#8D643F', '#52361D', true, maxAniso, 4, 3);
    const wallTex = makePlasterTexture('#C9BFA9', '#9E937D', maxAniso);
    const rugTex = makeRugTexture('#455966', '#C9BFA9', '#B87640', maxAniso);
    const tvTex = makeCanvasTexture(
      512,
      288,
      (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#2C5C8A');
        g.addColorStop(0.65, '#DB995E');
        g.addColorStop(1, '#222E3D');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,244,210,0.8)';
        ctx.beginPath();
        ctx.arc(w * 0.65, h * 0.42, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1E2836';
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(w * 0.25, h * 0.58);
        ctx.lineTo(w * 0.58, h * 0.78);
        ctx.lineTo(w * 0.85, h * 0.52);
        ctx.lineTo(w, h * 0.75);
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      },
      1,
      1,
      maxAniso
    );
    textures.push(floorTex, wallTex, rugTex, tvTex);

    addRoomShell(
      group,
      7.0,
      3.3,
      5.4,
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.94 }),
      new THREE.MeshStandardMaterial({ color: '#DCD4C6', roughness: 0.96 }),
      new THREE.MeshStandardMaterial({ color: '#A89B86', roughness: 0.65 }),
      aoVertTex,
      aoHorizTex
    );
    // Wainscot chair rail along back wall for realistic interior layering
    addBox(group, 7.0, 0.08, 0.06, new THREE.MeshStandardMaterial({ color: '#9C8B74', roughness: 0.62 }), 0, 0.95, -2.67, false, true);

    const sofaMat = new THREE.MeshStandardMaterial({ color: '#475953', roughness: 0.92 });
    const sofaDarkMat = new THREE.MeshStandardMaterial({ color: '#384641', roughness: 0.92 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: '#C2843C', roughness: 0.9 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#5A3B22', roughness: 0.55 });

    // Multi-cushion sofa with wooden legs & contact AO
    const sofa = new THREE.Group();
    sofa.position.set(-1.35, 0, -1.75);
    [[-1.12, -0.35], [1.12, -0.35], [-1.12, 0.35], [1.12, 0.35]].forEach(([lx, lz]) =>
      addBox(sofa, 0.09, 0.14, 0.09, woodMat, lx, 0.07, lz)
    );
    addBox(sofa, 2.65, 0.22, 0.96, sofaDarkMat, 0, 0.2, 0);
    // 3 distinct seat cushions
    [-0.78, 0, 0.78].forEach((cx) => addBox(sofa, 0.74, 0.16, 0.82, sofaMat, cx, 0.38, 0.04));
    // Backrest with seam divisions
    addBox(sofa, 2.65, 0.64, 0.22, sofaDarkMat, 0, 0.68, -0.37);
    [-0.78, 0, 0.78].forEach((cx) => addBox(sofa, 0.74, 0.48, 0.12, sofaMat, cx, 0.7, -0.22));
    addBox(sofa, 0.22, 0.54, 0.96, sofaDarkMat, -1.24, 0.45, 0);
    addBox(sofa, 0.22, 0.54, 0.96, sofaDarkMat, 1.24, 0.45, 0);
    [-0.86, 0.86].forEach((px, idx) => {
      const pil = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.36, 0.14),
        idx === 0 ? cushionMat : new THREE.MeshStandardMaterial({ color: '#CFC4B2', roughness: 0.9 })
      );
      pil.position.set(px, 0.62, -0.14);
      pil.rotation.z = idx === 0 ? 0.16 : -0.16;
      pil.castShadow = true;
      sofa.add(pil);
    });
    group.add(sofa);
    addContactAO(group, 3.05, 1.35, -1.35, 0, -1.75, softAOTex, 0.62);

    // Coffee table + lower shelf + teapot/mug + books + contact AO
    const table = new THREE.Group();
    table.position.set(-1.2, 0, -0.35);
    addBox(table, 1.38, 0.07, 0.74, woodMat, 0, 0.43, 0);
    addBox(table, 1.18, 0.04, 0.54, woodMat, 0, 0.16, 0);
    [[-0.58, -0.28], [0.58, -0.28], [-0.58, 0.28], [0.58, 0.28]].forEach(([lx, lz]) =>
      addBox(table, 0.07, 0.42, 0.07, woodMat, lx, 0.21, lz)
    );
    addBox(table, 0.34, 0.05, 0.24, new THREE.MeshStandardMaterial({ color: '#9E4D37', roughness: 0.75 }), -0.28, 0.49, 0.05);
    addBox(table, 0.28, 0.04, 0.2, new THREE.MeshStandardMaterial({ color: '#3F657E', roughness: 0.75 }), -0.26, 0.535, 0.04);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 12), new THREE.MeshStandardMaterial({ color: '#DCD4C8', roughness: 0.35 }));
    mug.position.set(0.32, 0.52, -0.05);
    table.add(mug);
    const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 12), woodMat);
    coaster.position.set(0.32, 0.468, -0.05);
    table.add(coaster);
    group.add(table);
    addContactAO(group, 1.65, 1.0, -1.2, 0, -0.35, softAOTex, 0.56);

    const rug = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.025, 2.3), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.96 }));
    rug.position.set(-0.9, 0.0125, -0.35);
    rug.receiveShadow = true;
    group.add(rug);

    // TV Credenza + Soundbar + Flat-Screen TV
    const tvGroup = new THREE.Group();
    tvGroup.position.set(2.35, 0, -0.85);
    tvGroup.rotation.y = -Math.PI / 2;
    addBox(tvGroup, 1.9, 0.54, 0.48, woodMat, 0, 0.27, 0);
    addBox(tvGroup, 0.85, 0.08, 0.12, new THREE.MeshStandardMaterial({ color: '#1B1F26', roughness: 0.4 }), 0, 0.58, 0.12);
    addBox(tvGroup, 0.4, 0.06, 0.28, new THREE.MeshStandardMaterial({ color: '#1E2228', roughness: 0.4 }), 0, 0.57, -0.06);
    addBox(tvGroup, 1.56, 0.92, 0.06, new THREE.MeshStandardMaterial({ color: '#181B22', roughness: 0.3, metalness: 0.4 }), 0, 1.12, -0.04);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.82), new THREE.MeshBasicMaterial({ map: tvTex }));
    screen.position.set(0, 1.12, -0.008);
    tvGroup.add(screen);
    group.add(tvGroup);
    addContactAO(group, 0.85, 2.25, 2.35, 0, -0.85, softAOTex, 0.58);

    // Bookshelf + contact AO
    const shelf = new THREE.Group();
    shelf.position.set(1.3, 0, -2.35);
    addBox(shelf, 1.45, 2.15, 0.4, woodMat, 0, 1.075, 0);
    const shelfInner = new THREE.MeshStandardMaterial({ color: '#3B2618', roughness: 0.72 });
    [0.42, 0.92, 1.42, 1.9].forEach((sy) => addBox(shelf, 1.32, 0.05, 0.38, shelfInner, 0, sy, 0.03));
    const bookColors = ['#9E4838', '#3B5E73', '#BA9040', '#4A6E50', '#704B62'];
    for (let row = 0; row < 3; row++) {
      for (let b = 0; b < 6; b++) {
        addBox(
          shelf,
          0.11,
          0.26 + (b % 3) * 0.05,
          0.22,
          new THREE.MeshStandardMaterial({ color: bookColors[(row + b) % bookColors.length], roughness: 0.82 }),
          -0.48 + b * 0.16,
          0.56 + row * 0.5,
          0.08
        );
      }
    }
    group.add(shelf);
    addContactAO(group, 1.75, 0.75, 1.3, 0, -2.3, softAOTex, 0.58);

    const fl = new THREE.Group();
    fl.position.set(-2.92, 0, -1.75);
    const metalMat = new THREE.MeshStandardMaterial({ color: '#2F2A28', metalness: 0.72, roughness: 0.3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.06, 16), metalMat);
    base.position.y = 0.03;
    fl.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.68, 10), metalMat);
    pole.position.y = 0.88;
    fl.add(pole);
    const shadeMat = new THREE.MeshStandardMaterial({ color: '#F2E0B0', emissive: '#F6C453', emissiveIntensity: 0.55, roughness: 0.4, side: THREE.DoubleSide });
    lampBulbMats.push(shadeMat);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.34, 16, 1, true), shadeMat);
    shade.position.y = 1.72;
    fl.add(shade);
    const pt = new THREE.PointLight('#FFC76B', 0.5, 7, 1.6);
    pt.position.y = 1.65;
    fl.add(pt);
    lampLights.push(pt);
    group.add(fl);

    addWindowWithCurtains(group, -3.44, 1.75, 0.15, 2.0, 1.5, Math.PI / 2, '#B6AB9B', windowGlowMats);
    addFramedArt(group, -1.35, 1.9, -2.64, 0, 1.15, 0.72, '#C8D3DC', '#BE7B3E', maxAniso, textures);
    addPottedPlant(group, 2.55, -2.05, 1.15);
    addContactAO(group, 0.85, 0.85, 2.55, 0, -2.05, softAOTex, 0.55);

    stageAnchors = {
      maleSeat: [-1.35, 0, -1.2],
      maleStandStart: [-1.05, 0, -0.8],
      maleWalkEnd: [0.85, 0, 0.45],
      femaleStand: [1.55, 0, 0.45],
      seatHeight: 0.48,
    };
  } else if (envId === 'sekolah') {
    const floorTex = makeTileTexture('#BFB8A8', '#857E70', maxAniso, 6, 5);
    const wallTex = makePlasterTexture('#C9C3B2', '#9C9481', maxAniso);
    const chalkTex = makeCanvasTexture(
      512,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#1E3F31';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        for (let i = 0; i < 45; i++) {
          ctx.beginPath();
          ctx.moveTo(0, Math.random() * h);
          ctx.lineTo(w, Math.random() * h);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(248,246,238,0.88)';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText('Matematika Dasar', 36, 62);
        ctx.font = '24px sans-serif';
        ctx.fillText('1. Persamaan Linear: ax + b = c', 36, 118);
        ctx.fillText('2. Latihan halaman 42', 36, 162);
        ctx.fillStyle = 'rgba(246,196,83,0.9)';
        ctx.fillText('Kumpulkan sebelum bel!', 36, 212);
      },
      1,
      1,
      maxAniso
    );
    const clockTex = makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#EBE6DC';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#221916';
        ctx.lineWidth = 10;
        ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(w / 2 + Math.cos(a) * 86, h / 2 + Math.sin(a) * 86);
          ctx.lineTo(w / 2 + Math.cos(a) * 102, h / 2 + Math.sin(a) * 102);
          ctx.stroke();
        }
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(w / 2, h / 2);
        ctx.lineTo(w / 2 - 42, h / 2 - 28);
        ctx.stroke();
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(w / 2, h / 2);
        ctx.lineTo(w / 2 + 52, h / 2 - 58);
        ctx.stroke();
      },
      1,
      1,
      maxAniso
    );
    textures.push(floorTex, wallTex, chalkTex, clockTex);

    addRoomShell(
      group,
      7.4,
      3.5,
      6.0,
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 }),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.94 }),
      new THREE.MeshStandardMaterial({ color: '#D8D4C9', roughness: 0.96 }),
      new THREE.MeshStandardMaterial({ color: '#7F674D', roughness: 0.72 }),
      aoVertTex,
      aoHorizTex
    );

    const deskWood = new THREE.MeshStandardMaterial({ color: '#9E7B4F', roughness: 0.62 });
    const steel = new THREE.MeshStandardMaterial({ color: '#39414C', metalness: 0.6, roughness: 0.4 });
    const darkWood = new THREE.MeshStandardMaterial({ color: '#543922', roughness: 0.6 });

    // Chalkboard with chalk tray, chalk sticks & eraser
    addBox(group, 3.6, 1.48, 0.08, darkWood, -0.2, 1.85, -2.92);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.42, 1.32), new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.9 }));
    board.position.set(-0.2, 1.85, -2.87);
    group.add(board);
    addBox(group, 3.4, 0.08, 0.14, darkWood, -0.2, 1.12, -2.84);
    addBox(group, 0.18, 0.05, 0.07, new THREE.MeshStandardMaterial({ color: '#3C3734', roughness: 0.9 }), 0.6, 1.18, -2.84);
    addBox(group, 0.09, 0.025, 0.025, new THREE.MeshStandardMaterial({ color: '#F2EFE8' }), 0.25, 1.17, -2.83);

    // Cork notice board with pinned notes on right side of back wall
    addBox(group, 0.98, 0.85, 0.05, darkWood, -2.65, 1.85, -2.92);
    addBox(group, 0.86, 0.73, 0.06, new THREE.MeshStandardMaterial({ color: '#A57C4F', roughness: 0.95 }), -2.65, 1.85, -2.9);
    addBox(group, 0.28, 0.34, 0.02, new THREE.MeshStandardMaterial({ color: '#EAE2C8' }), -2.82, 1.94, -2.86);
    addBox(group, 0.26, 0.28, 0.02, new THREE.MeshStandardMaterial({ color: '#DCE8F0' }), -2.48, 1.78, -2.86);

    const clk = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshBasicMaterial({ map: clockTex }));
    clk.position.set(2.15, 2.55, -2.88);
    group.add(clk);

    const tDesk = new THREE.Group();
    tDesk.position.set(-1.3, 0, -1.75);
    addBox(tDesk, 1.45, 0.07, 0.74, deskWood, 0, 0.76, 0);
    addBox(tDesk, 1.32, 0.72, 0.62, darkWood, 0, 0.36, 0);
    addBox(tDesk, 0.32, 0.08, 0.24, new THREE.MeshStandardMaterial({ color: '#9E3E33', roughness: 0.8 }), -0.35, 0.835, 0.05);
    addBox(tDesk, 0.28, 0.06, 0.2, new THREE.MeshStandardMaterial({ color: '#34587F', roughness: 0.8 }), -0.32, 0.905, 0.04);
    group.add(tDesk);
    addContactAO(group, 1.75, 1.05, -1.3, 0, -1.75, softAOTex, 0.62);

    addBox(group, 1.15, 2.0, 0.48, darkWood, 2.85, 1.0, -2.65);
    addContactAO(group, 1.45, 0.78, 2.85, 0, -2.62, softAOTex, 0.6);

    const bagColors = ['#2E4D73', '#9E4B35', '#426348', '#B0742F'];
    const deskPositions: [number, number][] = [
      [-1.55, 0.15],
      [0.35, 0.15],
      [2.1, 0.15],
      [-1.55, 1.65],
      [0.35, 1.65],
      [2.1, 1.65],
    ];
    deskPositions.forEach(([dx, dz], i) => {
      const d = new THREE.Group();
      d.position.set(dx, 0, dz);
      addBox(d, 0.92, 0.055, 0.56, deskWood, 0, 0.72, 0);
      addBox(d, 0.78, 0.04, 0.42, steel, 0, 0.56, 0); // under-desk book shelf
      addBox(d, 0.05, 0.7, 0.48, steel, -0.4, 0.35, 0);
      addBox(d, 0.05, 0.7, 0.48, steel, 0.4, 0.35, 0);
      addBox(d, 0.44, 0.045, 0.42, deskWood, 0, 0.43, 0.56);
      addBox(d, 0.44, 0.36, 0.045, deskWood, 0, 0.68, 0.76);
      addBox(d, 0.04, 0.42, 0.04, steel, -0.18, 0.21, 0.38);
      addBox(d, 0.04, 0.42, 0.04, steel, 0.18, 0.21, 0.38);
      addBox(d, 0.04, 0.68, 0.04, steel, -0.18, 0.34, 0.75);
      addBox(d, 0.04, 0.68, 0.04, steel, 0.18, 0.34, 0.75);
      addBox(d, 0.24, 0.05, 0.18, new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#3E6585' : '#AE7734', roughness: 0.7 }), -0.12, 0.77, -0.05);
      if (i < 4) {
        addBox(d, 0.28, 0.38, 0.16, new THREE.MeshStandardMaterial({ color: bagColors[i], roughness: 0.85 }), 0.34, 0.19, 0.62);
        addBox(d, 0.22, 0.16, 0.06, new THREE.MeshStandardMaterial({ color: '#22262E', roughness: 0.85 }), 0.34, 0.14, 0.72);
      }
      group.add(d);
      addContactAO(group, 1.25, 1.15, dx, 0, dz + 0.22, softAOTex, 0.5);
    });

    addWindowWithCurtains(group, -3.64, 1.9, -0.8, 1.8, 1.35, Math.PI / 2, '#B6C0C6', windowGlowMats);
    addWindowWithCurtains(group, -3.64, 1.9, 1.45, 1.8, 1.35, Math.PI / 2, '#B6C0C6', windowGlowMats);
    addDoor(group, 3.64, -1.65, -Math.PI / 2, '#735334');

    [-1.4, 1.4].forEach((lx) => {
      const m = new THREE.MeshStandardMaterial({ color: '#F5EFE0', emissive: '#FFF1C8', emissiveIntensity: 0.45, roughness: 0.3 });
      lampBulbMats.push(m);
      addBox(group, 1.6, 0.06, 0.22, m, lx, 3.15, -0.4, false, false);
      const pt = new THREE.PointLight('#FFF0C8', 0.42, 8.5, 1.5);
      pt.position.set(lx, 3.0, -0.4);
      group.add(pt);
      lampLights.push(pt);
    });

    stageAnchors = {
      maleSeat: [-1.55, 0, 0.75],
      maleStandStart: [-0.9, 0, -0.85],
      maleWalkEnd: [0.85, 0, -0.85],
      femaleStand: [1.55, 0, -0.85],
      seatHeight: 0.46,
    };
  } else if (envId === 'kantor') {
    const floorTex = makeTileTexture('#454A54', '#31363E', maxAniso, 6, 5);
    const wallTex = makePlasterTexture('#BFC6CE', '#949CA8', maxAniso);
    const monitorTex = makeCanvasTexture(
      512,
      288,
      (ctx, w, h) => {
        ctx.fillStyle = '#141D29';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#203044';
        ctx.fillRect(16, 16, 120, h - 32);
        ctx.fillStyle = '#334F70';
        ctx.fillRect(154, 16, w - 170, 56);
        ctx.fillStyle = '#D9AE47';
        ctx.fillRect(154, 92, 160, 120);
        ctx.fillStyle = '#3E7A94';
        ctx.fillRect(330, 92, 160, 120);
        ctx.fillStyle = '#5D6E82';
        ctx.fillRect(154, 226, w - 170, 42);
      },
      1,
      1,
      maxAniso
    );
    textures.push(floorTex, wallTex, monitorTex);

    addRoomShell(
      group,
      7.4,
      3.4,
      5.6,
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.84 }),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92 }),
      new THREE.MeshStandardMaterial({ color: '#CFD3D9', roughness: 0.94 }),
      new THREE.MeshStandardMaterial({ color: '#39404A', roughness: 0.55 }),
      aoVertTex,
      aoHorizTex
    );

    const deskTop = new THREE.MeshStandardMaterial({ color: '#A58B68', roughness: 0.54 });
    const metal = new THREE.MeshStandardMaterial({ color: '#2F3640', metalness: 0.68, roughness: 0.34 });
    const partMat = new THREE.MeshStandardMaterial({ color: '#4B5C6E', roughness: 0.88 });
    const trimAlum = new THREE.MeshStandardMaterial({ color: '#9DA6B2', metalness: 0.72, roughness: 0.28 });
    const chairMat = new THREE.MeshStandardMaterial({ color: '#262C35', roughness: 0.78 });

    addWindowWithCurtains(group, -1.1, 1.92, -2.74, 3.6, 1.75, 0, '#9DA7B0', windowGlowMats);

    const cab = new THREE.Group();
    cab.position.set(2.85, 0, -2.15);
    addBox(cab, 0.88, 1.55, 0.58, new THREE.MeshStandardMaterial({ color: '#6E7886', metalness: 0.45, roughness: 0.45 }), 0, 0.775, 0);
    for (let d = 0; d < 3; d++) {
      addBox(cab, 0.76, 0.38, 0.04, metal, 0, 0.3 + d * 0.46, 0.3);
      addBox(cab, 0.18, 0.04, 0.06, trimAlum, 0, 0.3 + d * 0.46, 0.33);
      addBox(cab, 0.16, 0.09, 0.02, new THREE.MeshStandardMaterial({ color: '#EAE6DD' }), 0, 0.39 + d * 0.46, 0.325);
    }
    group.add(cab);
    addContactAO(group, 1.15, 0.88, 2.85, 0, -2.15, softAOTex, 0.62);

    const wsCoords: [number, number][] = options?.omitFrontWorkstations
      ? [[-1.7, -0.95]]
      : [
          [-1.7, -0.95],
          [0.35, -0.95],
          [-0.65, 1.05],
        ];
    wsCoords.forEach(([wx, wz], i) => {
      const ws = new THREE.Group();
      ws.position.set(wx, 0, wz);
      addBox(ws, 1.65, 0.06, 0.78, deskTop, 0, 0.74, 0);
      addBox(ws, 0.06, 0.72, 0.68, metal, -0.76, 0.36, 0);
      addBox(ws, 0.06, 0.72, 0.68, metal, 0.76, 0.36, 0);
      addBox(ws, 1.68, 0.58, 0.06, partMat, 0, 1.02, -0.37);
      addBox(ws, 1.7, 0.04, 0.08, trimAlum, 0, 1.32, -0.37); // aluminum cap rail
      addBox(ws, 0.14, 0.18, 0.12, trimAlum, 0, 0.85, -0.18);
      addBox(ws, 0.68, 0.4, 0.04, new THREE.MeshStandardMaterial({ color: '#1B2028', roughness: 0.3 }), 0, 1.08, -0.16);
      const mon = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.34), new THREE.MeshBasicMaterial({ map: monitorTex }));
      mon.position.set(0, 1.08, -0.138);
      ws.add(mon);
      addBox(ws, 0.38, 0.025, 0.13, new THREE.MeshStandardMaterial({ color: '#242933', roughness: 0.4 }), -0.05, 0.78, 0.14);
      addBox(ws, 0.06, 0.025, 0.09, new THREE.MeshStandardMaterial({ color: '#242933', roughness: 0.4 }), 0.28, 0.78, 0.15);
      addBox(ws, 0.24, 0.08, 0.3, new THREE.MeshStandardMaterial({ color: '#DCD7CC', roughness: 0.9 }), -0.56, 0.81, -0.04);
      addBox(ws, 0.22, 0.03, 0.28, new THREE.MeshStandardMaterial({ color: i === 1 ? '#B88F3E' : '#406B8E', roughness: 0.75 }), -0.55, 0.865, -0.04);

      const ch = new THREE.Group();
      ch.position.set(0.05, 0, 0.68);
      for (let a = 0; a < 5; a++) {
        const ang = (a / 5) * Math.PI * 2;
        const spoke = addBox(ch, 0.28, 0.03, 0.04, metal, Math.cos(ang) * 0.12, 0.07, Math.sin(ang) * 0.12);
        spoke.rotation.y = -ang;
      }
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 10), metal);
      post.position.y = 0.26;
      ch.add(post);
      addBox(ch, 0.48, 0.08, 0.46, chairMat, 0, 0.48, 0);
      addBox(ch, 0.44, 0.5, 0.08, chairMat, 0, 0.78, 0.22);
      // Armrests
      [-0.26, 0.26].forEach((ax) => addBox(ch, 0.05, 0.22, 0.26, metal, ax, 0.62, 0.02));
      ws.add(ch);
      group.add(ws);
      addContactAO(group, 2.0, 1.45, wx, 0, wz + 0.16, softAOTex, 0.58);
    });

    addPottedPlant(group, -3.05, -2.05, 1.05);
    addContactAO(group, 0.8, 0.8, -3.05, 0, -2.05, softAOTex, 0.55);
    addFramedArt(group, 1.95, 1.95, -2.74, 0, 0.95, 0.68, '#C8D3DE', '#436482', maxAniso, textures);

    [-1.4, 1.2].forEach((lx) => {
      const m = new THREE.MeshStandardMaterial({ color: '#F5EFE2', emissive: '#FFE8B8', emissiveIntensity: 0.45 });
      lampBulbMats.push(m);
      addBox(group, 1.35, 0.07, 0.18, m, lx, 2.9, -0.2, false, false);
      const pt = new THREE.PointLight('#FFE8C4', 0.44, 8.5, 1.5);
      pt.position.set(lx, 2.75, -0.2);
      group.add(pt);
      lampLights.push(pt);
    });

    stageAnchors = {
      maleSeat: [-1.65, 0, -0.2],
      maleStandStart: [-1.05, 0, 0.15],
      maleWalkEnd: [1.15, 0, 0.15],
      femaleStand: [1.9, 0, 0.15],
      seatHeight: 0.5,
    };
  } else {
    // 05 Jalan Perkotaan — deep rich outdoor street with weathered asphalt, contact AO & detailed props
    const asphaltTex = makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#2B2F37';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 4200; i++) {
          ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.09)';
          ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
        }
        // Subtle curb grime darkening near edges
        const edgeGrad = ctx.createLinearGradient(0, 0, 0, h);
        edgeGrad.addColorStop(0, 'rgba(10,12,16,0.42)');
        edgeGrad.addColorStop(0.14, 'rgba(10,12,16,0)');
        edgeGrad.addColorStop(0.86, 'rgba(10,12,16,0)');
        edgeGrad.addColorStop(1, 'rgba(10,12,16,0.42)');
        ctx.fillStyle = edgeGrad;
        ctx.fillRect(0, 0, w, h);
        // Dashed lane markings
        ctx.fillStyle = '#DFD6C2';
        for (let x = 20; x < w; x += 128) {
          ctx.fillRect(x, h / 2 - 6, 72, 12);
        }
      },
      4,
      1,
      maxAniso
    );
    const walkTex = makeTileTexture('#9B9285', '#6B645A', maxAniso, 12, 2);
    const makeSignTex = (title: string, bg: string, fg: string) => {
      const t = makeCanvasTexture(
        512,
        128,
        (ctx, w, h) => {
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = fg;
          ctx.lineWidth = 8;
          ctx.strokeRect(8, 8, w - 16, h - 16);
          ctx.fillStyle = fg;
          ctx.font = 'bold 54px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(title, w / 2, h / 2 + 2);
        },
        1,
        1,
        maxAniso
      );
      textures.push(t);
      return t;
    };
    textures.push(asphaltTex, walkTex);

    const groundBase = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 60),
      new THREE.MeshStandardMaterial({ color: '#4E5D40', roughness: 0.96 })
    );
    groundBase.rotation.x = -Math.PI / 2;
    groundBase.position.y = -0.06;
    groundBase.receiveShadow = true;
    group.add(groundBase);

    const road = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.08, 6.2),
      new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.9 })
    );
    road.position.set(0, -0.02, 1.3);
    road.receiveShadow = true;
    group.add(road);

    const zebraMat = new THREE.MeshStandardMaterial({ color: '#DCD5C8', roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1 });
    for (let z = -1.2; z <= 3.6; z += 0.8) {
      addBox(group, 1.9, 0.02, 0.44, zebraMat, 0.4, 0.028, z, false, true);
    }

    const swMat = new THREE.MeshStandardMaterial({ map: walkTex, roughness: 0.86 });
    const curbMat = new THREE.MeshStandardMaterial({ color: '#6E685F', roughness: 0.9 });
    addBox(group, 36, 0.16, 3.6, swMat, 0, 0.08, -3.5, true, true);
    addBox(group, 36, 0.17, 0.18, curbMat, 0, 0.085, -1.7, true, true);
    addBox(group, 36, 0.16, 2.6, swMat, 0, 0.08, 5.7, true, true);
    addBox(group, 36, 0.17, 0.18, curbMat, 0, 0.085, 4.4, true, true);

    // Contact AO strip along sidewalk building bases & road curb
    const aoCurb = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 0.65),
      new THREE.MeshBasicMaterial({ map: aoVertTex, transparent: true, opacity: 0.68, depthWrite: false })
    );
    aoCurb.rotation.x = -Math.PI / 2;
    aoCurb.position.set(0, 0.024, -1.32);
    group.add(aoCurb);

    // Row of multi-story shopfront buildings with richer recessed facades, doors, banners & roof AC units
    const shops = [
      { x: -6.2, w: 3.4, h: 5.2, col: '#B59272', awning: '#8F3E2F', sign: 'TOKO ROTI', sbg: '#2E1E17', sfg: '#F6C453' },
      { x: -2.6, w: 3.6, h: 6.4, col: '#7D8E9C', awning: '#2C4961', sign: 'KOPI SORE', sbg: '#182633', sfg: '#F0DFBF' },
      { x: 1.2, w: 3.8, h: 4.8, col: '#B8A68C', awning: '#3B5E47', sign: 'MINIMARKET', sbg: '#1F3728', sfg: '#F5E9D2' },
      { x: 5.2, w: 4.0, h: 6.0, col: '#A87866', awning: '#64333A', sign: 'APOTEK', sbg: '#301A1F', sfg: '#EAE0D5' },
    ];
    shops.forEach((s) => {
      const b = new THREE.Group();
      b.position.set(s.x, 0.16, -6.9);
      addBox(b, s.w, s.h, 3.8, new THREE.MeshStandardMaterial({ color: s.col, roughness: 0.88 }), 0, s.h / 2, 0);
      addBox(b, s.w + 0.24, 0.28, 4.05, new THREE.MeshStandardMaterial({ color: '#3B3735', roughness: 0.72 }), 0, s.h + 0.12, 0);
      // Rooftop AC unit detail
      addBox(b, 0.75, 0.48, 0.65, new THREE.MeshStandardMaterial({ color: '#6E747E', metalness: 0.35, roughness: 0.6 }), s.w * 0.2, s.h + 0.48, -0.4);
      const gm = new THREE.MeshBasicMaterial({ color: '#F5DFAC' });
      windowGlowMats.push(gm);
      const sf = new THREE.Mesh(new THREE.PlaneGeometry(s.w - 0.75, 1.55), gm);
      sf.position.set(0, 1.05, 1.92);
      b.add(sf);
      // Recessed door trim
      addBox(b, 0.86, 1.95, 0.08, new THREE.MeshStandardMaterial({ color: '#3E2B1E', roughness: 0.6 }), -s.w * 0.26, 0.98, 1.91);
      const floors = Math.floor((s.h - 2.6) / 1.8);
      for (let f = 0; f < floors; f++) {
        [-s.w * 0.24, s.w * 0.24].forEach((wx) => {
          addBox(b, 0.86, 1.05, 0.08, new THREE.MeshStandardMaterial({ color: '#3E4754', roughness: 0.4 }), wx, 3.35 + f * 1.75, 1.89);
          const upPane = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.88), gm);
          upPane.position.set(wx, 3.35 + f * 1.75, 1.94);
          b.add(upPane);
        });
      }
      const aw = addBox(b, s.w - 0.3, 0.14, 0.95, new THREE.MeshStandardMaterial({ color: s.awning, roughness: 0.82 }), 0, 2.08, 2.28);
      aw.rotation.x = 0.28;
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(s.w - 0.55, 0.68, 0.18),
        new THREE.MeshStandardMaterial({ map: makeSignTex(s.sign, s.sbg, s.sfg), roughness: 0.42 })
      );
      sign.position.set(0, 2.62, 2.05);
      b.add(sign);
      // Sidewalk contact AO under building front
      addContactAO(group, s.w + 0.4, 1.2, s.x, 0.16, -4.85, softAOTex, 0.52);
      group.add(b);
    });

    // Street lamps with solid cast-iron base plinth
    [-4.8, 0.0, 4.8].forEach((lx) => {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.16, -2.05);
      const poleMat = new THREE.MeshStandardMaterial({ color: '#242930', metalness: 0.78, roughness: 0.32 });
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.38, 10), poleMat);
      plinth.position.y = 0.19;
      lp.add(plinth);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 3.6, 10), poleMat);
      pole.position.y = 1.8;
      pole.castShadow = true;
      lp.add(pole);
      addBox(lp, 0.65, 0.07, 0.07, poleMat, 0, 3.6, 0.28);
      const bm = new THREE.MeshStandardMaterial({ color: '#FFEEC0', emissive: '#F6C453', emissiveIntensity: 0.65 });
      lampBulbMats.push(bm);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), bm);
      bulb.position.set(0, 3.45, 0.56);
      lp.add(bulb);
      const pt = new THREE.PointLight('#FFC76B', 0.55, 11.5, 1.5);
      pt.position.set(0, 3.3, 0.75);
      lp.add(pt);
      lampLights.push(pt);
      addContactAO(group, 0.75, 0.75, lx, 0.16, -2.05, softAOTex, 0.6);
      group.add(lp);
    });

    // Stylized layered trees with deeper shaded under-canopy & bark tone
    const addTree = (tx: number, tz: number, sc = 1) => {
      const tr = new THREE.Group();
      tr.position.set(tx, 0.16, tz);
      tr.scale.setScalar(sc);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.19, 1.65, 8),
        new THREE.MeshStandardMaterial({ color: '#4B321D', roughness: 0.92 })
      );
      trunk.position.y = 0.82;
      trunk.castShadow = true;
      tr.add(trunk);
      const cDark = new THREE.MeshStandardMaterial({ color: '#2F572E', roughness: 0.88 });
      const cMid = new THREE.MeshStandardMaterial({ color: '#3E6F3A', roughness: 0.84 });
      const cLight = new THREE.MeshStandardMaterial({ color: '#568C48', roughness: 0.82 });
      [
        [0, 2.08, 0, 0.88, cDark],
        [-0.48, 1.98, 0.25, 0.62, cMid],
        [0.48, 2.02, -0.2, 0.64, cMid],
        [0.1, 2.68, 0.1, 0.58, cLight],
        [-0.28, 2.46, -0.22, 0.48, cLight],
      ].forEach(([cx, cy, cz, cr, cm]) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(cr as number, 12, 10), cm as THREE.Material);
        s.position.set(cx as number, cy as number, cz as number);
        s.castShadow = true;
        s.receiveShadow = true;
        tr.add(s);
      });
      addContactAO(group, 1.7 * sc, 1.7 * sc, tx, 0.16, tz, softAOTex, 0.58);
      group.add(tr);
    };
    addTree(-7.6, -2.6, 1.05);
    addTree(3.2, -2.75, 0.95);
    addTree(7.4, -2.6, 1.15);

    // Park bench with slatted wood & armrests + trash bin
    const bench = new THREE.Group();
    bench.position.set(-1.7, 0.16, -2.8);
    const bWood = new THREE.MeshStandardMaterial({ color: '#6E472A', roughness: 0.72 });
    const bIron = new THREE.MeshStandardMaterial({ color: '#242930', metalness: 0.72, roughness: 0.35 });
    addBox(bench, 1.5, 0.08, 0.44, bWood, 0, 0.46, 0);
    addBox(bench, 1.5, 0.38, 0.07, bWood, 0, 0.76, -0.2);
    [-0.62, 0.62].forEach((bx) => {
      addBox(bench, 0.08, 0.44, 0.42, bIron, bx, 0.22, 0);
      addBox(bench, 0.06, 0.22, 0.38, bIron, bx, 0.56, 0);
    });
    group.add(bench);
    addContactAO(group, 1.85, 0.78, -1.7, 0.16, -2.8, softAOTex, 0.6);

    const bin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.18, 0.64, 12),
      new THREE.MeshStandardMaterial({ color: '#374840', metalness: 0.45, roughness: 0.55 })
    );
    bin.position.set(-0.45, 0.48, -2.65);
    bin.castShadow = true;
    group.add(bin);
    addContactAO(group, 0.62, 0.62, -0.45, 0.16, -2.65, softAOTex, 0.6);

    // Detailed composite 3D vehicles with hubcaps, mirrors, bumpers & dark ground contact shadow skirt
    const addCar = (cx: number, cz: number, color: string, dir = 1) => {
      const car = new THREE.Group();
      car.position.set(cx, 0.02, cz);
      car.rotation.y = dir === 1 ? 0 : Math.PI;
      const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.3, clearcoat: 0.65 });
      const glass = new THREE.MeshStandardMaterial({ color: '#6E94B0', roughness: 0.12, metalness: 0.45 });
      const wheelMat = new THREE.MeshStandardMaterial({ color: '#181A1E', roughness: 0.88 });
      const rimMat = new THREE.MeshStandardMaterial({ color: '#B4BCC6', metalness: 0.8, roughness: 0.25 });
      const bumperMat = new THREE.MeshStandardMaterial({ color: '#242830', roughness: 0.5 });
      addBox(car, 3.3, 0.66, 1.5, paint, 0, 0.62, 0);
      addBox(car, 3.38, 0.16, 1.54, bumperMat, 0, 0.34, 0);
      addBox(car, 1.75, 0.56, 1.36, paint, -0.1, 1.2, 0);
      addBox(car, 1.56, 0.4, 1.4, glass, -0.1, 1.18, 0);
      // Side mirrors
      [-0.82, 0.82].forEach((mz) => addBox(car, 0.14, 0.12, 0.18, paint, 0.56, 0.98, mz));
      [[-1.05, 0.74], [1.05, 0.74], [-1.05, -0.74], [1.05, -0.74]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 16), wheelMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.32, wz);
        w.castShadow = true;
        car.add(w);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 12), rimMat);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(wx, 0.32, wz);
        car.add(hub);
      });
      const hl = new THREE.MeshBasicMaterial({ color: '#FFF0BA' });
      const tl = new THREE.MeshBasicMaterial({ color: '#CC3832' });
      addBox(car, 0.08, 0.16, 0.3, hl, 1.66, 0.66, -0.45, false, false);
      addBox(car, 0.08, 0.16, 0.3, hl, 1.66, 0.66, 0.45, false, false);
      addBox(car, 0.08, 0.16, 0.3, tl, -1.66, 0.66, -0.45, false, false);
      addBox(car, 0.08, 0.16, 0.3, tl, -1.66, 0.66, 0.45, false, false);
      addContactAO(group, 4.1, 2.25, cx, 0.02, cz, softAOTex, 0.74);
      group.add(car);
    };
    if (!options?.omitCars) {
      addCar(-4.0, 1.55, '#9E3E33', 1);
      addCar(4.6, 0.1, '#395C7E', -1);
    }

    stageAnchors = {
      maleSeat: [-1.7, 0.16, -2.6],
      maleStandStart: [-1.1, 0.16, -2.1],
      maleWalkEnd: [0.95, 0.16, -2.1],
      femaleStand: [1.75, 0.16, -2.1],
      seatHeight: 0.48,
    };
  }

  const getCameraPreset = (preset: CameraPresetId, vertical = false): CameraTarget => {
    const isStreet = envId === 'jalan_perkotaan';
    const baseDist = isStreet ? (vertical ? 10.5 : 8.5) : vertical ? 5.65 : 4.7;
    const lookY = isStreet ? 1.55 : 1.05;
    const lookZ = isStreet ? -1.8 : -0.45;
    const fov = vertical ? 54 : 46;

    switch (preset) {
      case 'tiga_perempat':
        return { pos: [baseDist * 0.56, lookY + (isStreet ? 1.35 : 0.72), baseDist * 0.88 + lookZ], look: [0.1, lookY, lookZ], fov };
      case 'wide':
        return { pos: [0.4, lookY + (isStreet ? 1.7 : 0.85), baseDist * 1.18 + lookZ], look: [0, lookY, lookZ - 0.5], fov: vertical ? 62 : 54 };
      case 'full_body':
        return { pos: [0.35, lookY + 0.18, baseDist * 0.78 + lookZ], look: [0.1, lookY - 0.05, lookZ], fov: vertical ? 48 : 44 };
      case 'medium':
        return { pos: [0.45, lookY + 0.35, baseDist * 0.58 + lookZ], look: [0.1, lookY + 0.18, lookZ], fov: vertical ? 44 : 40 };
      case 'depan':
        return { pos: [0, lookY + 0.35, baseDist * 0.96 + lookZ], look: [0, lookY, lookZ], fov };
      case 'samping':
        return { pos: [isStreet ? 7.8 : 2.95, lookY + 0.4, isStreet ? 0.5 : 1.2], look: [-0.2, lookY, lookZ], fov };
      case 'high_angle':
        return { pos: [baseDist * 0.45, lookY + (isStreet ? 4.2 : 2.05), baseDist * 0.78 + lookZ], look: [0, lookY - 0.25, lookZ], fov };
      case 'low_angle':
        return { pos: [baseDist * 0.45, isStreet ? 0.75 : 0.58, baseDist * 0.82 + lookZ], look: [0, lookY + 0.35, lookZ], fov };
    }
  };

  const dispose = () => {
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
    textures.forEach((t) => t.dispose());
  };

  return {
    group,
    windowGlowMats,
    lampLights,
    lampBulbMats,
    skyMat,
    textures,
    dispose,
    getCameraPreset,
    stageAnchors,
  };
}

export function applyLightingToScene(
  scene: THREE.Scene,
  env: BuiltEnvironment,
  keyLight: THREE.DirectionalLight,
  hemiLight: THREE.HemisphereLight,
  lightingId: LightingPresetId
): void {
  const L = getLighting(lightingId);
  keyLight.color.set(L.keyColor);
  keyLight.intensity = L.keyIntensity;
  keyLight.position.set(L.sunPos[0], L.sunPos[1], L.sunPos[2]);

  hemiLight.color.set(L.hemiSky);
  hemiLight.groundColor.set(L.hemiGround);
  hemiLight.intensity = L.hemiIntensity;

  scene.background = new THREE.Color(L.bgColor);
  scene.fog = new THREE.FogExp2(L.fogColor, L.fogDensity);

  if (env.skyMat) {
    env.skyMat.uniforms.topColor.value.set(L.skyTop);
    env.skyMat.uniforms.horizonColor.value.set(L.skyHorizon);
    env.skyMat.uniforms.cloudOpacity.value = lightingId === 'malam' ? 0.22 : 0.65;
  }

  env.windowGlowMats.forEach((m) => m.color.set(L.windowGlowColor));
  env.lampLights.forEach((pt) => {
    pt.intensity = L.lampIntensity;
  });
  env.lampBulbMats.forEach((m) => {
    m.emissiveIntensity = lightingId === 'malam' ? 2.1 : lightingId === 'sore' ? 1.2 : 0.35;
  });
}
