import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ALL_HAIR_STYLES,
  CAMERA_PRESETS,
  CHARACTER_ARCHETYPES,
  ENVIRONMENT_COLLECTION,
  EXPRESSION_OPTIONS,
  HAIR_COLORS,
  HEADWEAR_OPTIONS,
  LIGHTING_PRESETS,
  OUTFIT_COLLECTION,
  getArchetype,
  getLighting,
  isOutfitCompatible,
} from './catalog';
import { CharacterRenderParams, drawV2Character } from './characterRenderer';
import {
  BuiltEnvironment,
  applyLightingToScene,
  buildEnvironment,
  detectSoftwareWebGL,
} from './threeEnvironments';
import {
  CameraPresetId,
  CharacterAngle,
  CharacterExpression,
  CharacterPose,
  CharacterTypeId,
  EnvironmentId,
  HairStyleId,
  HeadwearId,
  LightingPresetId,
  OutfitId,
} from './types';

type AnimModeId = 'test_01' | CharacterPose;

const DURATION = 8.0;
const CHAR_TEX_W = 512;
const CHAR_TEX_H = 640;

interface ActorRig {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  mesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  dispose: () => void;
}

function createActorRig(): ActorRig {
  const canvas = document.createElement('canvas');
  canvas.width = CHAR_TEX_W;
  canvas.height = CHAR_TEX_H;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const worldH = 1.92;
  const worldW = worldH * (CHAR_TEX_W / CHAR_TEX_H);
  // Bottom-center pivot so position.y = 0 sits flush on the 3D floor!
  const geo = new THREE.PlaneGeometry(worldW, worldH);
  geo.translate(0, worldH / 2, 0);

  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.06,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;

  // Soft 3D contact shadow disc grounded just above floor (prevents Z-fighting)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(20, 14, 12, 0.45)');
  grad.addColorStop(0.6, 'rgba(20, 14, 12, 0.16)');
  grad.addColorStop(1, 'rgba(20, 14, 12, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);

  const shadowGeo = new THREE.PlaneGeometry(0.92, 0.62);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.028;

  const dispose = () => {
    geo.dispose();
    mat.dispose();
    texture.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    shadowTex.dispose();
  };

  return { canvas, ctx, texture, mesh, shadowMesh, dispose };
}

function updateActorTexture(rig: ActorRig, params: Omit<CharacterRenderParams, 'cx' | 'groundY' | 'baseHeight' | 'drawShadow'>) {
  rig.ctx.clearRect(0, 0, CHAR_TEX_W, CHAR_TEX_H);
  drawV2Character(rig.ctx, {
    ...params,
    cx: CHAR_TEX_W / 2,
    groundY: CHAR_TEX_H - 18,
    baseHeight: CHAR_TEX_H * 0.78,
    drawShadow: false,
  });
  rig.texture.needsUpdate = true;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOut(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function getBeatLabel(t: number, mode: AnimModeId): string {
  if (mode !== 'test_01') {
    const map: Record<CharacterPose, string> = {
      standing: 'Pose Berdiri',
      sitting: 'Pose Duduk',
      walking: 'Pose Berjalan',
      running: 'Pose Berlari',
      elbow_bend: 'Pose Tekuk Siku',
      raise_hand: 'Pose Angkat Tangan',
      wave: 'Pose Melambaikan Tangan',
      hold_item: 'Pose Memegang Benda',
    };
    return map[mode];
  }
  if (t < 2) return '0–2 dtk · Establishing kamar & dua karakter';
  if (t < 4) return '2–4 dtk · Karakter laki-laki berdiri dari tepi kasur';
  if (t < 7) return '4–7 dtk · Berjalan menuju karakter perempuan';
  return '7–8 dtk · Keduanya saling menoleh';
}

export const UjiAnimasiStage: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const [animMode, setAnimMode] = useState<AnimModeId>('test_01');
  const [envId, setEnvId] = useState<EnvironmentId>('kamar_tidur');
  const [lightingId, setLightingId] = useState<LightingPresetId>('pagi');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('tiga_perempat');

  const [maleCharId, setMaleCharId] = useState<CharacterTypeId>('male_std');
  const [maleOutfitId, setMaleOutfitId] = useState<OutfitId>('piyama');
  const [maleHairId, setMaleHairId] = useState<HairStyleId>('m_pendek_natural');
  const [maleHairColor, setMaleHairColor] = useState<string>('#29272B');
  const [femaleCharId, setFemaleCharId] = useState<CharacterTypeId>('female_std');
  const [femaleOutfitId, setFemaleOutfitId] = useState<OutfitId>('sweater');
  const [femaleHairId, setFemaleHairId] = useState<HairStyleId>('f_panjang_lurus');
  const [femaleHairColor, setFemaleHairColor] = useState<string>('#49352D');
  const [headwear, setHeadwear] = useState<HeadwearId>('none');
  const [expression, setExpression] = useState<CharacterExpression>('netral');
  const [webglError, setWebglError] = useState<string | null>(null);

  // Refs for stable animation loop without tearing down WebGL context
  const stateRef = useRef({
    isPlaying,
    time,
    animMode,
    lightingId,
    cameraPreset,
    maleCharId,
    maleOutfitId,
    maleHairId,
    maleHairColor,
    femaleCharId,
    femaleOutfitId,
    femaleHairId,
    femaleHairColor,
    headwear,
    expression,
  });
  stateRef.current = {
    isPlaying,
    time,
    animMode,
    lightingId,
    cameraPreset,
    maleCharId,
    maleOutfitId,
    maleHairId,
    maleHairColor,
    femaleCharId,
    femaleOutfitId,
    femaleHairId,
    femaleHairColor,
    headwear,
    expression,
  };

  const threeRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    keyLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    currentEnv: BuiltEnvironment | null;
    maleRig: ActorRig;
    femaleRig: ActorRig;
    maxAniso: number;
    timeAccum: number;
    lastUiSync: number;
    dispose: () => void;
  } | null>(null);

  // Initialize WebGL vertical 9:16 stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL tidak tersedia di perangkat ini.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = container.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(420, Math.round(rect.height));
    renderer.setSize(w, h);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.42;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(54, 9 / 16, 0.1, 140);

    const keyLight = new THREE.DirectionalLight('#FFD9A8', 1.55);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    keyLight.shadow.radius = 3.5;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#8ABCE6', '#5F4B3B', 0.65);
    scene.add(hemiLight);

    const maleRig = createActorRig();
    const femaleRig = createActorRig();
    scene.add(maleRig.mesh, maleRig.shadowMesh, femaleRig.mesh, femaleRig.shadowMesh);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const built = buildEnvironment('kamar_tidur', maxAniso);
    scene.add(built.group);
    applyLightingToScene(scene, built, keyLight, hemiLight, 'pagi');

    let frameId = 0;
    let lastTs = performance.now();
    const _lookTarget = new THREE.Vector3();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter?.(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = (now: number) => {
      const inst = threeRef.current;
      if (!inst) return;
      const st = stateRef.current;
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (st.isPlaying) {
        inst.timeAccum = (inst.timeAccum + dt) % DURATION;
        if (now - inst.lastUiSync > 90) {
          inst.lastUiSync = now;
          setTime(inst.timeAccum);
        }
      } else {
        inst.timeAccum = st.time;
      }

      const t = inst.timeAccum;
      const env = inst.currentEnv;
      if (env) {
        // Smooth camera tracking
        const preset = env.getCameraPreset(st.cameraPreset, true);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, preset.pos[0], 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, preset.pos[1], 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, preset.pos[2], 6, dt);
        camera.fov = THREE.MathUtils.damp(camera.fov, preset.fov, 6, dt);
        camera.updateProjectionMatrix();
        _lookTarget.set(preset.look[0], preset.look[1], preset.look[2]);
        camera.lookAt(_lookTarget);

        const L = getLighting(st.lightingId);
        const anchors = env.stageAnchors;

        // Compute Pengujian 01 exact 8-second choreography
        let malePos: [number, number, number] = [...anchors.maleSeat];
        let malePose: CharacterPose = 'sitting';
        let maleAngle: CharacterAngle = 'three_quarter';
        let maleFacing: 1 | -1 = 1;
        let maleStandUp: number | undefined = undefined;
        let maleLookX = 0;

        let femalePos: [number, number, number] = [...anchors.femaleStand];
        let femalePose: CharacterPose = 'standing';
        let femaleAngle: CharacterAngle = 'three_quarter';
        let femaleFacing: 1 | -1 = -1;
        let femaleLookX = 0;

        let maleExp = st.expression;
        let femaleExp = st.expression;

        if (st.animMode === 'test_01') {
          if (t < 2.0) {
            // 0-2s: Both characters & room establishing shot
            malePos = [...anchors.maleSeat];
            malePose = 'sitting';
            maleStandUp = 0;
            maleAngle = 'three_quarter';
            maleFacing = 1;
            femaleAngle = 'three_quarter';
            femaleFacing = -1;
            if (st.expression === 'netral') {
              maleExp = 'mengantuk';
              femaleExp = 'netral';
            }
          } else if (t < 4.0) {
            // 2-4s: Male character stands up naturally from bed edge
            const p = clamp01((t - 2.0) / 2.0);
            const e = easeInOut(p);
            malePos = [
              lerp(anchors.maleSeat[0], anchors.maleStandStart[0], e),
              0,
              lerp(anchors.maleSeat[2], anchors.maleStandStart[2], e),
            ];
            malePose = 'standing';
            maleStandUp = p;
            maleAngle = 'three_quarter';
            maleFacing = 1;
            if (st.expression === 'netral') {
              maleExp = p < 0.5 ? 'mengantuk' : 'netral';
            }
          } else if (t < 7.0) {
            // 4-7s: Male character walks naturally toward female character
            const p = easeInOut((t - 4.0) / 3.0);
            malePos = [
              lerp(anchors.maleStandStart[0], anchors.maleWalkEnd[0], p),
              0,
              lerp(anchors.maleStandStart[2], anchors.maleWalkEnd[2], p),
            ];
            malePose = 'walking';
            maleAngle = 'side';
            maleFacing = 1;
            femaleAngle = 'three_quarter';
            femaleFacing = -1;
          } else {
            // 7-8s: Both stop and turn to look at each other
            malePos = [...anchors.maleWalkEnd];
            malePose = 'standing';
            maleAngle = 'three_quarter';
            maleFacing = 1;
            maleLookX = 0.55;
            femaleAngle = 'three_quarter';
            femaleFacing = -1;
            femaleLookX = -0.55;
            if (st.expression === 'netral') {
              maleExp = 'senang';
              femaleExp = 'senang';
            }
          }
        } else {
          // Direct pose testing mode
          malePose = st.animMode;
          femalePose = st.animMode;
          if (st.animMode === 'sitting') {
            malePos = [...anchors.maleSeat];
            femalePos = [anchors.femaleStand[0], anchors.femaleStand[1], anchors.femaleStand[2]];
          } else {
            malePos = [anchors.maleStandStart[0] + 0.5, anchors.maleStandStart[1], anchors.maleStandStart[2]];
            femalePos = [anchors.femaleStand[0] - 0.3, anchors.femaleStand[1], anchors.femaleStand[2] + 0.4];
          }
          maleAngle = st.animMode === 'walking' || st.animMode === 'running' ? 'side' : 'three_quarter';
          femaleAngle = maleAngle;
        }

        // Update 2D textures onto depth-tested 3D billboard meshes
        updateActorTexture(inst.maleRig, {
          characterId: st.maleCharId,
          outfitId: st.maleOutfitId,
          expression: maleExp,
          pose: malePose,
          angle: maleAngle,
          facing: maleFacing,
          hairId: st.maleHairId,
          hairColor: st.maleHairColor,
          headwear: st.headwear,
          animTime: t,
          lightDir: L.characterLightDir,
          shadowTint: L.characterShadowTint,
          rimColor: L.characterRimColor,
          envTint: L.characterTint,
          envTintAlpha: L.characterTintAlpha,
          standUpProgress: maleStandUp,
          headLookX: maleLookX,
        });
        updateActorTexture(inst.femaleRig, {
          characterId: st.femaleCharId,
          outfitId: st.femaleOutfitId,
          expression: femaleExp,
          pose: femalePose,
          angle: femaleAngle,
          facing: femaleFacing,
          hairId: st.femaleHairId,
          hairColor: st.femaleHairColor,
          headwear: 'none',
          animTime: t + 0.65,
          lightDir: L.characterLightDir,
          shadowTint: L.characterShadowTint,
          rimColor: L.characterRimColor,
          envTint: L.characterTint,
          envTintAlpha: L.characterTintAlpha,
          headLookX: femaleLookX,
        });

        // Position characters & billboard horizontally toward camera
        const maleYOffset = malePose === 'sitting' && st.animMode === 'test_01' ? 0.0 : 0.0;
        inst.maleRig.mesh.position.set(malePos[0], malePos[1] + maleYOffset, malePos[2]);
        inst.maleRig.shadowMesh.position.set(malePos[0], malePos[1] + 0.028, malePos[2]);
        inst.maleRig.mesh.lookAt(camera.position.x, inst.maleRig.mesh.position.y, camera.position.z);

        inst.femaleRig.mesh.position.set(femalePos[0], femalePos[1], femalePos[2]);
        inst.femaleRig.shadowMesh.position.set(femalePos[0], femalePos[1] + 0.028, femalePos[2]);
        inst.femaleRig.mesh.lookAt(camera.position.x, inst.femaleRig.mesh.position.y, camera.position.z);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(() => tick(performance.now()));
      else frameId = requestAnimationFrame(tick);
    };

    const onResize = () => {
      const r = container.getBoundingClientRect();
      const nw = Math.max(220, Math.round(r.width));
      const nh = Math.max(380, Math.round(r.height));
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const preset = built.getCameraPreset('tiga_perempat', true);
    camera.position.set(...preset.pos);
    camera.fov = preset.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(...preset.look);

    threeRef.current = {
      renderer,
      scene,
      camera,
      keyLight,
      hemiLight,
      currentEnv: built,
      maleRig,
      femaleRig,
      maxAniso,
      timeAccum: 0,
      lastUiSync: 0,
      dispose: () => {
        window.removeEventListener('resize', onResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        maleRig.dispose();
        femaleRig.dispose();
        threeRef.current?.currentEnv?.dispose();
        renderer.dispose();
      },
    };

    frameId = requestAnimationFrame(tick);
    return () => {
      threeRef.current?.dispose();
      threeRef.current = null;
    };
  }, []);

  // Swap environment live
  useEffect(() => {
    const inst = threeRef.current;
    if (!inst) return;
    if (inst.currentEnv) {
      inst.scene.remove(inst.currentEnv.group);
      inst.currentEnv.dispose();
    }
    const built = buildEnvironment(envId, inst.maxAniso);
    inst.scene.add(built.group);
    inst.currentEnv = built;
    applyLightingToScene(inst.scene, built, inst.keyLight, inst.hemiLight, lightingId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [envId]);

  // Update lighting live
  useEffect(() => {
    const inst = threeRef.current;
    if (!inst || !inst.currentEnv) return;
    applyLightingToScene(inst.scene, inst.currentEnv, inst.keyLight, inst.hemiLight, lightingId);
  }, [lightingId]);

  const handleRestart = () => {
    setTime(0);
    if (threeRef.current) threeRef.current.timeAccum = 0;
    setIsPlaying(true);
  };

  const handleScrub = (val: number) => {
    setTime(val);
    if (threeRef.current) threeRef.current.timeAccum = val;
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-start">
        {/* Clean 9:16 Vertical Stage — ZERO text, subtitles, title, or watermark inside frame */}
        <div className="mx-auto w-full max-w-[360px] space-y-3 sm:max-w-[390px] lg:mx-0">
          <div className="relative aspect-[9/16] w-full overflow-hidden rounded-xl border border-white/10 bg-[#0D1018]">
            {webglError ? (
              <div className="flex h-full items-center justify-center p-6 text-center text-sm text-[#C7CBD6]">
                {webglError}
              </div>
            ) : (
              <div ref={mountRef} className="h-full w-full" />
            )}
          </div>

          {/* Playback Bar */}
          <div className="space-y-2 rounded-xl border border-white/10 bg-[#11131A] p-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg bg-[#F6C453] text-[#090A0F] transition-colors hover:bg-[#FFD36E]"
                aria-label={isPlaying ? 'Jeda' : 'Putar'}
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg bg-white/5 text-[#F4F3EE] transition-colors hover:bg-white/10"
                aria-label="Ulangi"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <div className="flex-1 px-1">
                <input
                  type="range"
                  min={0}
                  max={DURATION}
                  step={0.05}
                  value={time}
                  onChange={(e) => handleScrub(parseFloat(e.target.value))}
                  aria-label="Garis waktu uji animasi"
                  className="h-1.5 w-full cursor-pointer accent-[#F6C453]"
                />
                <div className="mt-1 flex items-center justify-between text-[11px] font-mono-tabular text-[#9EA3B3]">
                  <span>{time.toFixed(1)} dtk</span>
                  <span>8.0 dtk · 30 FPS</span>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[#D6AE5A]">{getBeatLabel(time, animMode)}</p>
          </div>
        </div>

        {/* All Interactive Controls (every control updates the live 9:16 scene!) */}
        <div className="space-y-5 rounded-xl border border-white/10 bg-[#11131A] p-4 sm:p-5">
          {/* Animation Mode */}
          <div>
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Mode Animasi</span>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'test_01', label: 'Uji 01 (8 dtk)' },
                  { id: 'standing', label: 'Berdiri' },
                  { id: 'sitting', label: 'Duduk' },
                  { id: 'walking', label: 'Berjalan' },
                  { id: 'running', label: 'Berlari' },
                  { id: 'elbow_bend', label: 'Tekuk Siku' },
                  { id: 'raise_hand', label: 'Angkat' },
                  { id: 'wave', label: 'Lambaikan' },
                  { id: 'hold_item', label: 'Pegang' },
                ] as { id: AnimModeId; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setAnimMode(m.id);
                    if (m.id === 'test_01') handleRestart();
                  }}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                    animMode === m.id
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Environment & Lighting */}
          <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
            <div>
              <label htmlFor="uji-env" className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">
                Lingkungan 3D
              </label>
              <select
                id="uji-env"
                value={envId}
                onChange={(e) => setEnvId(e.target.value as EnvironmentId)}
                className="min-h-[42px] w-full rounded-lg border border-white/10 bg-[#191C26] px-3 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
              >
                {ENVIRONMENT_COLLECTION.map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.code}. {env.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">Pencahayaan</span>
              <div className="grid grid-cols-4 gap-1">
                {LIGHTING_PRESETS.map((lp) => (
                  <button
                    key={lp.id}
                    type="button"
                    onClick={() => setLightingId(lp.id)}
                    className={`min-h-[42px] rounded-lg text-[11px] font-medium transition-colors ${
                      lightingId === lp.id
                        ? 'bg-[#F6C453] text-[#090A0F]'
                        : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                    }`}
                  >
                    {lp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Camera & Expression */}
          <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
            <div>
              <label htmlFor="uji-cam" className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">
                Sudut Kamera
              </label>
              <select
                id="uji-cam"
                value={cameraPreset}
                onChange={(e) => setCameraPreset(e.target.value as CameraPresetId)}
                className="min-h-[42px] w-full rounded-lg border border-white/10 bg-[#191C26] px-3 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
              >
                {CAMERA_PRESETS.map((cp) => (
                  <option key={cp.id} value={cp.id}>
                    {cp.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="uji-exp" className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">
                Ekspresi
              </label>
              <select
                id="uji-exp"
                value={expression}
                onChange={(e) => setExpression(e.target.value as CharacterExpression)}
                className="min-h-[42px] w-full rounded-lg border border-white/10 bg-[#191C26] px-3 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
              >
                {EXPRESSION_OPTIONS.map((exp) => (
                  <option key={exp.id} value={exp.id}>
                    {exp.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Character 1 (Male / Bed) */}
          <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
            <div>
              <label htmlFor="uji-male-char" className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">
                Karakter 1 (Tempat Tidur)
              </label>
              <select
                id="uji-male-char"
                value={maleCharId}
                onChange={(e) => {
                  const id = e.target.value as CharacterTypeId;
                  const a = getArchetype(id);
                  setMaleCharId(id);
                  setMaleHairId(a.defaultHairId);
                  setMaleHairColor(a.defaultHairColor);
                  if (!isOutfitCompatible(maleOutfitId, id)) {
                    setMaleOutfitId(a.defaultOutfit);
                  }
                }}
                className="min-h-[40px] w-full rounded-lg border border-white/10 bg-[#191C26] px-3 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
              >
                {CHARACTER_ARCHETYPES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="uji-male-out" className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">
                Pakaian Karakter 1
              </label>
              <select
                id="uji-male-out"
                value={maleOutfitId}
                onChange={(e) => setMaleOutfitId(e.target.value as OutfitId)}
                className="min-h-[40px] w-full rounded-lg border border-white/10 bg-[#191C26] px-3 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
              >
                {OUTFIT_COLLECTION.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="uji-male-hair" className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">
                Rambut Karakter 1
              </label>
              <select
                id="uji-male-hair"
                value={maleHairId}
                onChange={(e) => setMaleHairId(e.target.value as HairStyleId)}
                className="min-h-[38px] w-full rounded-lg border border-white/10 bg-[#191C26] px-3 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
              >
                {ALL_HAIR_STYLES.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="uji-male-hcol" className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">
                Warna Rambut & Aksesori
              </label>
              <div className="flex gap-1.5">
                <select
                  id="uji-male-hcol"
                  value={maleHairColor}
                  onChange={(e) => setMaleHairColor(e.target.value)}
                  className="min-h-[38px] flex-1 rounded-lg border border-white/10 bg-[#191C26] px-2 text-[11px] text-[#F4F3EE] outline-none focus:border-[#F6C453]"
                >
                  {HAIR_COLORS.map((hc) => (
                    <option key={hc.id} value={hc.hex}>
                      {hc.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Aksesori kepala karakter 1"
                  value={headwear}
                  onChange={(e) => setHeadwear(e.target.value as HeadwearId)}
                  className="min-h-[38px] w-[108px] rounded-lg border border-white/10 bg-[#191C26] px-2 text-[11px] text-[#F4F3EE] outline-none focus:border-[#F6C453]"
                >
                  {HEADWEAR_OPTIONS.map((hw) => (
                    <option key={hw.id} value={hw.id}>
                      {hw.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Character 2 (Female / Door) */}
          <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
            <div>
              <label htmlFor="uji-fem-char" className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">
                Karakter 2 (Dekat Pintu)
              </label>
              <select
                id="uji-fem-char"
                value={femaleCharId}
                onChange={(e) => {
                  const id = e.target.value as CharacterTypeId;
                  const a = getArchetype(id);
                  setFemaleCharId(id);
                  setFemaleHairId(a.defaultHairId);
                  setFemaleHairColor(a.defaultHairColor);
                  if (!isOutfitCompatible(femaleOutfitId, id)) {
                    setFemaleOutfitId(a.defaultOutfit);
                  }
                }}
                className="min-h-[40px] w-full rounded-lg border border-white/10 bg-[#191C26] px-3 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
              >
                {CHARACTER_ARCHETYPES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="uji-fem-out" className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">
                Pakaian Karakter 2
              </label>
              <select
                id="uji-fem-out"
                value={femaleOutfitId}
                onChange={(e) => setFemaleOutfitId(e.target.value as OutfitId)}
                className="min-h-[40px] w-full rounded-lg border border-white/10 bg-[#191C26] px-3 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
              >
                {OUTFIT_COLLECTION.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="uji-fem-hair" className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">
                Rambut Karakter 2
              </label>
              <select
                id="uji-fem-hair"
                value={femaleHairId}
                onChange={(e) => setFemaleHairId(e.target.value as HairStyleId)}
                className="min-h-[38px] w-full rounded-lg border border-white/10 bg-[#191C26] px-3 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
              >
                {ALL_HAIR_STYLES.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="uji-fem-hcol" className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">
                Warna Rambut Karakter 2
              </label>
              <select
                id="uji-fem-hcol"
                value={femaleHairColor}
                onChange={(e) => setFemaleHairColor(e.target.value)}
                className="min-h-[38px] w-full rounded-lg border border-white/10 bg-[#191C26] px-2 text-[11px] text-[#F4F3EE] outline-none focus:border-[#F6C453]"
              >
                {HAIR_COLORS.map((hc) => (
                  <option key={hc.id} value={hc.hex}>
                    {hc.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Brief timeline guide matching PDF Section 06 */}
          <div className="border-t border-white/10 pt-4 text-xs text-[#9EA3B3]">
            <p className="font-semibold text-[#F4F3EE]">Alur Pengujian 01 — 1080 × 1920 · 9:16</p>
            <p className="mt-1 leading-relaxed">
              0–2 dtk seluruh kamar · 2–4 dtk berdiri dari tepi kasur · 4–7 dtk berjalan mendekat · 7–8 dtk saling menoleh. Tanpa teks, subtitle, atau watermark di dalam frame.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
