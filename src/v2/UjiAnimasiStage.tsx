import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ALL_HAIR_STYLES,
  CHARACTER_ARCHETYPES,
  LIGHTING_PRESETS,
  OUTFIT_COLLECTION,
  getArchetype,
  getLighting,
  isOutfitCompatible,
} from './catalog';
import { CharacterRenderParams, drawV2Character } from './characterRenderer';
import {
  ANIM_CLIPS_24,
  DEMO_SCENES_6,
  EXPRESSION_CODES_10,
  INTERACTIONS_12,
  MOUTH_SHAPE_OPTIONS,
  getClipDef,
  getDemoDef,
  getExpressionCodeDef,
  getInteractionDef,
} from './tahap2Catalog';
import { BuiltDemoScene, D06FramingMode, buildDemoScene, evaluateDemoFrame } from './tahap2DemoScenes';
import {
  AnimClipId,
  DEFAULT_EXPRESSION_EFFECTS,
  DemoSceneId,
  ExpressionCodeId,
  ExpressionEffects,
  InteractionActionContract,
  InteractionId,
  InteractionPropKind,
  MouthShapeId,
  StageTabId,
} from './tahap2Types';
import { detectSoftwareWebGL } from './threeEnvironments';
import {
  CharacterAngle,
  CharacterTypeId,
  HairStyleId,
  LightingPresetId,
  OutfitId,
} from './types';

const CHAR_TEX_W = 512;
const CHAR_TEX_H = 640;
const MAX_ACTORS = 6;
const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;

const ORIENTATION_OPTIONS: { id: CharacterAngle; label: string }[] = [
  { id: 'three_quarter_left', label: '3/4 Kiri' },
  { id: 'front', label: 'Depan' },
  { id: 'three_quarter_right', label: '3/4 Kanan' },
];

const STAGE_TABS: { id: StageTabId; label: string }[] = [
  { id: 'clips', label: 'Gerakan Dasar' },
  { id: 'expressions', label: 'Ekspresi' },
  { id: 'interactions', label: 'Interaksi' },
  { id: 'demos', label: 'Uji Adegan' },
  { id: 'qc', label: 'QC Checklist' },
];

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

function updateActorTexture(
  rig: ActorRig,
  params: Omit<CharacterRenderParams, 'cx' | 'groundY' | 'baseHeight' | 'drawShadow'>
) {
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

function buildInteractionPreviewState(
  interactionId: InteractionId,
  propKind: InteractionPropKind,
  progress: number
): {
  clipA: AnimClipId;
  clipB: AnimClipId;
  heldA?: CharacterRenderParams['heldProp'];
  heldB?: CharacterRenderParams['heldProp'];
  contract: InteractionActionContract;
  lookY: number;
} {
  const def = getInteractionDef(interactionId);
  const p = Math.max(0, Math.min(1, progress));
  const phase =
    p < 0.2 ? 'pendekatan' : p < 0.35 ? 'kontak' : p < 0.72 ? 'aksi' : p < 0.88 ? 'lepas' : 'pemulihan';

  let clipA: AnimClipId = 'A01';
  let clipB: AnimClipId = 'A01';
  let heldA: CharacterRenderParams['heldProp'] = undefined;
  let heldB: CharacterRenderParams['heldProp'] = undefined;
  let lookY = 0;
  let owner = 'none';

  switch (interactionId) {
    case 'I01':
      clipA = p < 0.28 || p > 0.82 ? 'A13' : 'A01';
      if (p >= 0.28 && p <= 0.82 && propKind !== 'none') {
        heldA = { kind: propKind, hand: 'right' };
        owner = 'actor_a.right_hand';
      } else {
        owner = 'surface_table';
      }
      break;
    case 'I02':
      clipA = 'A10';
      if (propKind !== 'none') {
        const drinking = p >= 0.25 && p <= 0.76;
        heldA = { kind: propKind, hand: 'right', nearMouth: drinking, tilt: drinking ? -0.46 : 0 };
        owner = 'actor_a.right_hand';
      }
      break;
    case 'I03':
      clipA = 'A10';
      if (propKind !== 'none') {
        const bite = p >= 0.32 && p <= 0.72 && Math.sin(p * Math.PI * 3) > 0;
        heldA = { kind: propKind, hand: 'right', nearMouth: bite };
        owner = 'actor_a.right_hand';
      }
      break;
    case 'I04':
      clipA = 'A10';
      lookY = 0.42;
      heldA =
        propKind === 'buku'
          ? { kind: 'buku', hand: 'both', openBook: true }
          : { kind: 'pena', hand: 'right', tilt: Math.sin(p * Math.PI * 8) * 0.14 };
      owner = 'actor_a.hand';
      break;
    case 'I05':
      clipA = 'A23';
      lookY = 0.36;
      heldA = { kind: propKind === 'none' ? 'ponsel' : propKind, hand: 'both' };
      owner = 'actor_a.both_hands';
      break;
    case 'I06':
      clipA = p < 0.35 ? 'A09' : p < 0.7 ? 'A10' : 'A11';
      owner = p >= 0.35 && p < 0.7 ? 'seat_anchor' : 'floor';
      break;
    case 'I07':
      clipA = p >= 0.18 && p <= 0.85 ? 'A13' : 'A01';
      owner = 'hinge_pivot_door';
      break;
    case 'I08':
      clipA = p >= 0.2 && p <= 0.85 ? 'A02' : 'A01';
      heldA = { kind: propKind === 'none' ? 'kardus' : propKind, hand: 'both' };
      owner = 'actor_a.both_hands';
      break;
    case 'I09': {
      const transferred = p >= 0.5;
      clipA = p >= 0.3 && p <= 0.75 ? 'A13' : 'A01';
      clipB = p >= 0.2 && p <= 0.65 ? 'A13' : 'A01';
      const item = propKind === 'none' ? 'buku' : propKind;
      heldA = transferred ? { kind: item, hand: 'right' } : undefined;
      heldB = !transferred ? { kind: item, hand: 'left' } : undefined;
      owner = transferred ? 'actor_a.right_hand (1 instance)' : 'actor_b.left_hand (1 instance)';
      break;
    }
    case 'I10':
      clipA = p >= 0.2 && p <= 0.8 ? 'A13' : 'A01';
      clipB = p >= 0.2 && p <= 0.8 ? 'A13' : 'A01';
      owner = p >= 0.35 && p <= 0.72 ? 'shared_handshake' : 'none';
      break;
    case 'I11':
      clipA = 'A23';
      heldA = { kind: propKind === 'none' ? 'obeng' : propKind, hand: 'right', tilt: Math.sin(p * Math.PI * 6) * 0.32 };
      owner = 'actor_a.right_hand';
      break;
    case 'I12':
      clipA = p < 0.25 ? 'A03' : p < 0.45 ? 'A13' : p < 0.7 ? 'A09' : 'A10';
      owner = p >= 0.7 ? 'car_driver_seat' : 'car_exterior';
      break;
  }

  return {
    clipA,
    clipB,
    heldA,
    heldB,
    lookY,
    contract: {
      actorId: def.requiresSecondActor ? 'actor_a & actor_b' : 'actor_a',
      clipId: clipA,
      targetId: propKind === 'none' ? def.props[0] : `${propKind}_01`,
      start: 0,
      end: def.duration,
      hand: def.hand,
      anchor: def.anchor,
      pose: def.name,
      contactStart: +(def.duration * 0.25).toFixed(2),
      contactEnd: +(def.duration * 0.8).toFixed(2),
      attachmentOwner: owner,
      stateBefore: def.stateBefore,
      stateAfter: def.stateAfter,
      currentPhase: phase,
    },
  };
}

export const UjiAnimasiStage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<StageTabId>('clips');
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [time, setTime] = useState(0);
  const [angle, setAngle] = useState<CharacterAngle>('three_quarter_right');
  const [lightingId, setLightingId] = useState<LightingPresetId>('pagi');

  // Shared test character & outfit (allows testing male/female & short/long sleeve!)
  const [charId, setCharId] = useState<CharacterTypeId>('male_std');
  const [outfitId, setOutfitId] = useState<OutfitId>('kaus');
  const [hairId, setHairId] = useState<HairStyleId>('m_pendek_natural');
  const [hairColor, setHairColor] = useState<string>('#29272B');

  // Tab 1: 24 clips
  const [selectedClipId, setSelectedClipId] = useState<AnimClipId>('A03');

  // Tab 2: 10 expressions + intensity + 6 optional FX (ALL OFF by default!) + mouth shape
  const [selectedExpCode, setSelectedExpCode] = useState<ExpressionCodeId>('E01');
  const [expIntensity, setExpIntensity] = useState<number>(100);
  const [fx, setFx] = useState<ExpressionEffects>({ ...DEFAULT_EXPRESSION_EFFECTS });
  const [mouthShape, setMouthShape] = useState<MouthShapeId | 'auto'>('auto');
  const [isTalking, setIsTalking] = useState(false);
  const [forceBlink, setForceBlink] = useState(false);

  // Tab 3: 12 interactions
  const [selectedInteractionId, setSelectedInteractionId] = useState<InteractionId>('I01');
  const [selectedPropKind, setSelectedPropKind] = useState<InteractionPropKind>('ponsel');

  // Tab 4: 6 3D Demos
  const [selectedDemoId, setSelectedDemoId] = useState<DemoSceneId>('D01');
  const [d06Framing, setD06Framing] = useState<D06FramingMode>('exterior');
  const [demoBeatLabel, setDemoBeatLabel] = useState('');
  const [demoContract, setDemoContract] = useState<InteractionActionContract | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Refs for 2D canvas (Tabs 1-3) and Three.js WebGL stage (Tab 4)
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const mount3dRef = useRef<HTMLDivElement | null>(null);
  const timeRef = useRef(0);

  const currentDuration = useMemo(() => {
    if (activeTab === 'clips') return getClipDef(selectedClipId).duration;
    if (activeTab === 'expressions') return 2.4;
    if (activeTab === 'interactions') return getInteractionDef(selectedInteractionId).duration;
    if (activeTab === 'demos') return getDemoDef(selectedDemoId).duration;
    return 1;
  }, [activeTab, selectedClipId, selectedInteractionId, selectedDemoId]);

  const currentClipDef = getClipDef(selectedClipId);
  const currentExpDef = getExpressionCodeDef(selectedExpCode);
  const currentInteractionDef = getInteractionDef(selectedInteractionId);
  const currentDemoDef = getDemoDef(selectedDemoId);

  // Keep selectedPropKind compatible when switching interaction
  useEffect(() => {
    const def = getInteractionDef(selectedInteractionId);
    if (!def.compatibleProps.includes(selectedPropKind)) {
      setSelectedPropKind(def.defaultProp);
    }
  }, [selectedInteractionId, selectedPropKind]);

  // Reset timeline smoothly on tab/clip/interaction/demo switch
  const handleReset = () => {
    timeRef.current = 0;
    setTime(0);
    setIsPlaying(true);
  };

  useEffect(() => {
    timeRef.current = 0;
    setTime(0);
  }, [activeTab, selectedClipId, selectedInteractionId, selectedDemoId]);

  // High-DPI 2D animation loop for Tabs 1–3 (`clips`, `expressions`, `interactions`)
  useEffect(() => {
    if (activeTab === 'demos' || activeTab === 'qc') return;
    let rafId = 0;
    let lastTs = performance.now();
    let lastUi = 0;

    const render2d = (now: number) => {
      const dt = Math.min(0.06, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const dur = currentDuration;
      if (isPlaying) {
        const next = timeRef.current + dt * speed;
        const loop = activeTab === 'expressions' || (activeTab === 'clips' && currentClipDef.loop) || activeTab === 'interactions';
        timeRef.current = loop ? next % dur : Math.min(dur, next);
        if (now - lastUi > 60) {
          lastUi = now;
          setTime(timeRef.current);
        }
      }

      const canvas = canvas2dRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const cw = canvas.clientWidth || 360;
          const ch = canvas.clientHeight || 480;
          if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
            canvas.width = Math.round(cw * dpr);
            canvas.height = Math.round(ch * dpr);
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const L = getLighting(lightingId);
          // Clean subtle studio gradient backdrop
          const bg = ctx.createLinearGradient(0, 0, 0, ch);
          bg.addColorStop(0, '#1D222D');
          bg.addColorStop(0.76, '#282E3A');
          bg.addColorStop(1, '#191C24');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, cw, ch);

          // Floor line & subtle grid
          const groundY = activeTab === 'expressions' ? ch * 1.48 : ch * 0.87;
          if (activeTab !== 'expressions') {
            ctx.strokeStyle = 'rgba(246, 196, 83, 0.22)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(24, groundY);
            ctx.lineTo(cw - 24, groundY);
            ctx.stroke();
          }

          const p = dur > 0 ? timeRef.current / dur : 0;

          if (activeTab === 'clips') {
            // Subtle root-motion horizontal travel indicator for locomotion clips
            const travel = currentClipDef.hasRootMotion ? (Math.sin(p * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5 - 0.5) * cw * 0.22 : 0;
            drawV2Character(ctx, {
              characterId: charId,
              outfitId,
              expression: 'netral',
              pose: 'standing',
              angle,
              facing: 1,
              hairId,
              hairColor,
              animTime: timeRef.current,
              animClipId: selectedClipId,
              animProgress: p,
              cx: cw * 0.5 + travel,
              groundY,
              baseHeight: ch * 0.66,
              lightDir: L.characterLightDir,
              shadowTint: L.characterShadowTint,
              rimColor: L.characterRimColor,
              envTint: L.characterTint,
              envTintAlpha: L.characterTintAlpha * 0.5,
              drawShadow: true,
            });
          } else if (activeTab === 'expressions') {
            // Clean close-up framing of head + shoulders for expression & FX inspection
            drawV2Character(ctx, {
              characterId: charId,
              outfitId,
              expression: currentExpDef.expression,
              expressionIntensity: expIntensity / 100,
              mouthShape: mouthShape === 'auto' ? undefined : mouthShape,
              fx,
              pose: 'standing',
              angle,
              facing: 1,
              hairId,
              hairColor,
              isTalking,
              forceBlink,
              animTime: timeRef.current,
              animClipId: 'A01',
              animProgress: p,
              cx: cw * 0.5,
              groundY: ch * 1.56,
              baseHeight: ch * 1.38,
              lightDir: L.characterLightDir,
              shadowTint: L.characterShadowTint,
              rimColor: L.characterRimColor,
              drawShadow: false,
            });
          } else if (activeTab === 'interactions') {
            const sim = buildInteractionPreviewState(selectedInteractionId, selectedPropKind, p);
            const isDual = Boolean(currentInteractionDef.requiresSecondActor);

            // Simple grounded prop table hint for I01/I04/I11
            if (selectedInteractionId === 'I01' || selectedInteractionId === 'I04' || selectedInteractionId === 'I11') {
              ctx.fillStyle = '#5D402C';
              ctx.strokeStyle = '#302522';
              ctx.lineWidth = 2;
              const tx = cw * 0.64;
              const ty = groundY - ch * 0.25;
              ctx.fillRect(tx - 34, ty, 68, 12);
              ctx.strokeRect(tx - 34, ty, 68, 12);
              ctx.fillRect(tx - 26, ty + 12, 8, groundY - ty - 12);
              ctx.fillRect(tx + 18, ty + 12, 8, groundY - ty - 12);
            }

            if (isDual) {
              drawV2Character(ctx, {
                characterId: charId,
                outfitId,
                expression: 'senang',
                pose: 'standing',
                angle: 'three_quarter_right',
                facing: 1,
                hairId,
                hairColor,
                animTime: timeRef.current,
                animClipId: sim.clipA,
                animProgress: p,
                heldProp: sim.heldA,
                headLookY: sim.lookY,
                cx: cw * 0.34,
                groundY,
                baseHeight: ch * 0.58,
                lightDir: L.characterLightDir,
                shadowTint: L.characterShadowTint,
                rimColor: L.characterRimColor,
                drawShadow: true,
              });
              drawV2Character(ctx, {
                characterId: charId === 'female_std' ? 'male_std' : 'female_std',
                outfitId: charId === 'female_std' ? 'kemeja' : 'blus',
                expression: 'senang',
                pose: 'standing',
                angle: 'three_quarter_left',
                facing: 1,
                animTime: timeRef.current + 0.3,
                animClipId: sim.clipB,
                animProgress: p,
                heldProp: sim.heldB,
                cx: cw * 0.66,
                groundY,
                baseHeight: ch * 0.58,
                lightDir: L.characterLightDir,
                shadowTint: L.characterShadowTint,
                rimColor: L.characterRimColor,
                drawShadow: true,
              });
            } else {
              drawV2Character(ctx, {
                characterId: charId,
                outfitId,
                expression: 'netral',
                pose: 'standing',
                angle,
                facing: 1,
                hairId,
                hairColor,
                animTime: timeRef.current,
                animClipId: sim.clipA,
                animProgress: p,
                heldProp: sim.heldA,
                headLookY: sim.lookY,
                cx: cw * 0.48,
                groundY,
                baseHeight: ch * 0.64,
                lightDir: L.characterLightDir,
                shadowTint: L.characterShadowTint,
                rimColor: L.characterRimColor,
                drawShadow: true,
              });
            }
          }
        }
      }
      rafId = requestAnimationFrame(render2d);
    };

    rafId = requestAnimationFrame(render2d);
    return () => cancelAnimationFrame(rafId);
  }, [
    activeTab,
    isPlaying,
    speed,
    currentDuration,
    currentClipDef,
    currentExpDef,
    currentInteractionDef,
    selectedClipId,
    selectedInteractionId,
    selectedPropKind,
    charId,
    outfitId,
    hairId,
    hairColor,
    angle,
    lightingId,
    expIntensity,
    fx,
    mouthShape,
    isTalking,
    forceBlink,
  ]);

  // WebGL 3D stage state refs (Tab 4: `demos`)
  const demoStateRef = useRef({
    isPlaying,
    speed,
    lightingId,
    selectedDemoId,
    d06Framing,
    charId,
    outfitId,
    hairId,
    hairColor,
  });
  demoStateRef.current = {
    isPlaying,
    speed,
    lightingId,
    selectedDemoId,
    d06Framing,
    charId,
    outfitId,
    hairId,
    hairColor,
  };

  const threeRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    keyLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    currentDemo: BuiltDemoScene | null;
    rigs: ActorRig[];
    maxAniso: number;
    dispose: () => void;
  } | null>(null);

  useEffect(() => {
    if (activeTab !== 'demos') return;
    const container = mount3dRef.current;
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
    setWebglError(null);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = container.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(380, Math.round(rect.height));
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

    const camera = new THREE.PerspectiveCamera(54, w / h, 0.1, 140);
    const keyLight = new THREE.DirectionalLight('#FFD9A8', 1.55);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#8ABCE6', '#5F4B3B', 0.65);
    scene.add(hemiLight);

    const rigs: ActorRig[] = [];
    for (let i = 0; i < MAX_ACTORS; i++) {
      const r = createActorRig();
      r.mesh.visible = false;
      r.shadowMesh.visible = false;
      scene.add(r.mesh, r.shadowMesh);
      rigs.push(r);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const initial = buildDemoScene(demoStateRef.current.selectedDemoId, maxAniso);
    scene.add(initial.group);
    initial.applyLighting(scene, keyLight, hemiLight, demoStateRef.current.lightingId);
    camera.position.set(...initial.cameraPos);
    camera.fov = initial.cameraFov;
    camera.updateProjectionMatrix();
    camera.lookAt(...initial.cameraLook);

    const _lookTarget = new THREE.Vector3();
    let frameId = 0;
    let lastTs = performance.now();
    let lastUi = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter?.(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = (now: number) => {
      if (disposed) return;
      const inst = threeRef.current;
      if (!inst || !inst.currentDemo) return;
      const st = demoStateRef.current;
      const demo = inst.currentDemo;
      const def = getDemoDef(demo.id);
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (st.isPlaying) {
        timeRef.current = (timeRef.current + dt * st.speed) % def.duration;
      }

      const t = timeRef.current;
      const frame = evaluateDemoFrame(demo.id, t);

      if (now - lastUi > 110) {
        lastUi = now;
        setTime(t);
        setDemoBeatLabel(frame.beatLabel);
        setDemoContract(frame.activeContract);
      }

      // Smooth preset camera framing (tracks D06 carX & supports Eksterior / Interior toggle)
      const framing = demo.getFraming(st.d06Framing, frame.carX);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, framing.pos[0], 5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, framing.pos[1], 5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, framing.pos[2], 5, dt);
      camera.fov = THREE.MathUtils.damp(camera.fov, framing.fov, 5, dt);
      camera.updateProjectionMatrix();
      _lookTarget.set(framing.look[0], framing.look[1], framing.look[2]);
      camera.lookAt(_lookTarget);

      // Apply live interactive 3D prop transforms
      if (demo.handles.hingedDoorPivot) demo.handles.hingedDoorPivot.rotation.y = frame.doorAngle;
      if (demo.handles.nightstandPhone) demo.handles.nightstandPhone.visible = frame.phoneOnTable;
      if (demo.handles.tableCup) demo.handles.tableCup.visible = frame.cupOnTable;
      if (demo.handles.deskBook) demo.handles.deskBook.visible = frame.bookOnDesk;
      if (demo.handles.screwdriver) demo.handles.screwdriver.visible = frame.screwdriverOnBench;
      if (demo.handles.cardboardBox) {
        demo.handles.cardboardBox.visible = frame.boxState !== 'hand';
        if (frame.boxState === 'trolley') {
          demo.handles.cardboardBox.position.set(frame.trolleyX + 0.14, 0.5, 0.48);
        } else {
          demo.handles.cardboardBox.position.set(1.22, 1.11, -0.82);
        }
      }
      if (demo.handles.trolleyGroup) demo.handles.trolleyGroup.position.x = frame.trolleyX;
      if (demo.handles.trolleyWheels) {
        demo.handles.trolleyWheels.forEach((w) => {
          w.rotation.z = frame.trolleyWheelSpin;
        });
      }
      if (demo.handles.carGroup) demo.handles.carGroup.position.x = frame.carX;
      if (demo.handles.carDoorPivot) demo.handles.carDoorPivot.rotation.y = frame.carDoorAngle;
      if (demo.handles.carWheels) {
        demo.handles.carWheels.forEach((w) => {
          w.rotation.z = frame.carWheelSpin;
        });
      }

      const L = getLighting(st.lightingId);
      const localClipP = ((t % 1.0) + 1.0) % 1.0;

      for (let i = 0; i < MAX_ACTORS; i++) {
        const rig = inst.rigs[i];
        const snap = frame.actors[i];
        if (!snap || snap.visible === false) {
          rig.mesh.visible = false;
          rig.shadowMesh.visible = false;
          continue;
        }
        rig.mesh.visible = true;
        rig.shadowMesh.visible = true;
        const arch = getArchetype(snap.characterId);
        const outfitPick: OutfitId =
          i === 0 && isOutfitCompatible(st.outfitId, snap.characterId) ? st.outfitId : arch.defaultOutfit;

        updateActorTexture(rig, {
          characterId: snap.characterId,
          outfitId: outfitPick,
          expression: snap.expression,
          pose: 'standing',
          angle: snap.angle,
          facing: 1,
          hairId: i === 0 ? st.hairId : arch.defaultHairId,
          hairColor: i === 0 ? st.hairColor : arch.defaultHairColor,
          animTime: t + i * 0.4,
          animClipId: snap.clipId,
          animProgress: localClipP,
          heldProp: snap.heldProp,
          armPoseOverride: snap.armPoseOverride,
          sitOverride: snap.sitOverride,
          headLookX: snap.lookX,
          headLookY: snap.lookY,
          isTalking: snap.isTalking,
          lightDir: L.characterLightDir,
          shadowTint: L.characterShadowTint,
          rimColor: L.characterRimColor,
          envTint: L.characterTint,
          envTintAlpha: L.characterTintAlpha,
        });

        const s = snap.scaleOverride ?? 1;
        rig.mesh.scale.setScalar(s);
        rig.mesh.position.set(snap.pos[0], snap.pos[1], snap.pos[2]);
        rig.mesh.renderOrder = snap.renderOrderOverride ?? 2;
        rig.shadowMesh.position.set(snap.pos[0], snap.pos[1] + 0.028, snap.pos[2]);
        rig.shadowMesh.visible = s > 0.85;
        rig.mesh.lookAt(camera.position.x, rig.mesh.position.y, camera.position.z);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(() => tick(performance.now()));
      else frameId = requestAnimationFrame(tick);
    };

    const onResize = () => {
      const r = container.getBoundingClientRect();
      const nw = Math.max(220, Math.round(r.width));
      const nh = Math.max(360, Math.round(r.height));
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    threeRef.current = {
      renderer,
      scene,
      camera,
      keyLight,
      hemiLight,
      currentDemo: initial,
      rigs,
      maxAniso,
      dispose: () => {
        disposed = true;
        window.removeEventListener('resize', onResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        rigs.forEach((r) => r.dispose());
        threeRef.current?.currentDemo?.dispose();
        renderer.dispose();
      },
    };

    frameId = requestAnimationFrame(tick);
    return () => {
      threeRef.current?.dispose();
      threeRef.current = null;
    };
  }, [activeTab]);

  // Swap 3D demo scene cleanly
  useEffect(() => {
    const inst = threeRef.current;
    if (!inst || activeTab !== 'demos') return;
    if (inst.currentDemo) {
      inst.scene.remove(inst.currentDemo.group);
      inst.currentDemo.dispose();
    }
    const nextDemo = buildDemoScene(selectedDemoId, inst.maxAniso);
    inst.scene.add(nextDemo.group);
    inst.currentDemo = nextDemo;
    nextDemo.applyLighting(inst.scene, inst.keyLight, inst.hemiLight, lightingId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDemoId, activeTab]);

  // Update lighting live in 3D demo stage
  useEffect(() => {
    const inst = threeRef.current;
    if (!inst || !inst.currentDemo || activeTab !== 'demos') return;
    inst.currentDemo.applyLighting(inst.scene, inst.keyLight, inst.hemiLight, lightingId);
  }, [lightingId, activeTab]);

  const interactionLive =
    activeTab === 'interactions'
      ? buildInteractionPreviewState(selectedInteractionId, selectedPropKind, currentDuration > 0 ? time / currentDuration : 0)
      : null;

  const displayedContract = activeTab === 'demos' ? demoContract : interactionLive?.contract ?? null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
      {/* Top 5 clear Tahap 02 tabs */}
      <div className="mb-4 flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
        {STAGE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-[#F6C453] text-[#090A0F]'
                : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'qc' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#11131A] p-5">
            <h3 className="text-sm font-semibold text-[#F6C453]">Checklist Implementasi Tahap 02 & 02.1</h3>
            <ul className="space-y-2 text-xs text-[#D7DAE2]">
              {[
                'Anti-clipping D01: A15/A16 berbaring di atas permukaan kasur (y = 0.66), bangun → duduk tepi ranjang → berdiri → ambil ponsel → buka pintu berengsel.',
                'D02 Kafe ditingkatkan ke standar detail Ruang Keluarga (wainscot, sofa berbantal, mesin kopi, cangkir berongga, piring berbibir & sendok) dengan paha/lutut/kaki duduk terbaca jelas.',
                'D01/D03/D04/D05/D06 langsung memakai ulang builder asli Menu Lingkungan (threeEnvironments.ts) tanpa duplikasi sederhana.',
                'D03 Sekolah memakai meja depan tanpa halangan dengan pena menulis & serah terima buku tunggal (tanpa duplikasi).',
                'D04 Workshop mengunci kedua tangan pada sisi kardus (carry_box) & gagang troli merah (push_trolley) saat berpindah bersama roda poros Z.',
                'D05 Trotoar kota memarkir 3 mobil di sisi luar agar jalur pejalan kaki tengah bersih dari halangan.',
                'D06 Mobil bodi solid (kaca saja transparan) dengan tombol Framing Uji: Eksterior 3/4 & Interior / Kabin 3/4 untuk memeriksa grip kemudi.',
                '24 klip (A01–A24), 10 ekspresi (E01–E10), 12 interaksi (I01–I12), FX opsional default OFF, tanpa telinga/simbol, dan seluruh Tahap 01 + episode Lima Menit Lagi tetap utuh.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5CC98A]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 rounded-xl border border-white/10 bg-[#11131A] p-5">
            <div>
              <h3 className="text-sm font-semibold text-[#F6C453]">Ringkasan Reused vs Aset Baru (D01–D06)</h3>
              <div className="mt-2 space-y-2">
                {DEMO_SCENES_6.map((d) => {
                  const reusedCount = d.requiredProps.filter((p) => p.reused).length;
                  const newCount = d.requiredProps.filter((p) => !p.reused).length;
                  return (
                    <div key={d.id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs">
                      <span className="font-medium text-[#F4F3EE]">
                        {d.id} · {d.title} ({d.duration} dtk)
                      </span>
                      <span className="font-mono-tabular text-[#9EA3B3]">
                        {reusedCount} existing · {newCount} baru
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="rounded-lg border border-[#F6C453]/30 bg-[#F6C453]/10 p-3 text-xs text-[#EED597]">
              Status Tahap 02.1 siap diuji langsung di Preview. Implementasi berhenti pada Tahap 02.1 dan menunggu persetujuan sebelum lanjut ke Tahap 03.
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:items-start">
          {/* Clean Unobstructed Viewport */}
          <div className="mx-auto w-full max-w-[360px] space-y-3 sm:max-w-[390px] lg:mx-0">
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-white/10 bg-[#0D1018]">
              {activeTab === 'demos' ? (
                webglError ? (
                  <div className="flex h-full items-center justify-center p-6 text-center text-sm text-[#C7CBD6]">
                    {webglError}
                  </div>
                ) : (
                  <div ref={mount3dRef} className="h-full w-full" />
                )
              ) : (
                <canvas ref={canvas2dRef} className="block h-full w-full" />
              )}
            </div>

            {/* Universal Playback Bar */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#11131A] p-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg bg-[#F6C453] text-[#090A0F] transition-colors hover:bg-[#FFD36E]"
                  aria-label={isPlaying ? 'Jeda' : 'Putar'}
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg bg-white/5 text-[#F4F3EE] transition-colors hover:bg-white/10"
                  aria-label="Ulangi"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <div className="flex-1 px-1">
                  <input
                    type="range"
                    min={0}
                    max={currentDuration}
                    step={0.02}
                    value={Math.min(time, currentDuration)}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      timeRef.current = v;
                      setTime(v);
                    }}
                    aria-label="Scrub garis waktu"
                    className="h-1.5 w-full cursor-pointer accent-[#F6C453]"
                  />
                  <div className="mt-1 flex items-center justify-between text-[11px] font-mono-tabular text-[#9EA3B3]">
                    <span>{time.toFixed(1)} dtk</span>
                    <span>{currentDuration.toFixed(1)} dtk</span>
                  </div>
                </div>
              </div>

              {/* Speed selector */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-[#9EA3B3]">Kecepatan</span>
                <div className="flex gap-1">
                  {SPEED_OPTIONS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeed(sp)}
                      className={`rounded px-2 py-1 text-[11px] font-mono-tabular font-semibold ${
                        speed === sp ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>

              {activeTab === 'demos' && demoBeatLabel && (
                <p className="text-[11px] text-[#D6AE5A]">{demoBeatLabel}</p>
              )}
              {activeTab === 'clips' && (
                <p className="text-[11px] text-[#D6AE5A]">
                  {currentClipDef.id} · {currentClipDef.name} — {currentClipDef.description}
                </p>
              )}
              {activeTab === 'expressions' && (
                <p className="text-[11px] text-[#D6AE5A]">
                  {currentExpDef.id} · {currentExpDef.label} — {currentExpDef.description}
                </p>
              )}
              {activeTab === 'interactions' && (
                <p className="text-[11px] text-[#D6AE5A]">
                  {currentInteractionDef.id} · {currentInteractionDef.name} — {currentInteractionDef.description}
                </p>
              )}
            </div>
          </div>

          {/* Right Controls Column */}
          <div className="space-y-4 rounded-xl border border-white/10 bg-[#11131A] p-4 sm:p-5">
            {/* Tab-specific library grid */}
            {activeTab === 'clips' && (
              <div>
                <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">
                  24 Animasi Tubuh Reusable (A01–A24)
                </span>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4">
                  {ANIM_CLIPS_24.map((clip) => (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => setSelectedClipId(clip.id)}
                      className={`rounded-lg px-2.5 py-2 text-left text-[11px] transition-colors ${
                        selectedClipId === clip.id
                          ? 'bg-[#F6C453] text-[#090A0F]'
                          : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                      }`}
                    >
                      <span className="block font-mono-tabular font-bold">{clip.id}</span>
                      <span className="block truncate">{clip.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'expressions' && (
              <div className="space-y-4">
                <div>
                  <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">10 Ekspresi Wajah (E01–E10)</span>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {EXPRESSION_CODES_10.map((exp) => (
                      <button
                        key={exp.id}
                        type="button"
                        onClick={() => setSelectedExpCode(exp.id)}
                        className={`rounded-lg px-2.5 py-2 text-left text-[11px] transition-colors ${
                          selectedExpCode === exp.id
                            ? 'bg-[#F6C453] text-[#090A0F]'
                            : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                        }`}
                      >
                        <span className="block font-mono-tabular font-bold">{exp.id}</span>
                        <span className="block truncate">{exp.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Intensity & Mouth Shapes */}
                <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs text-[#F4F3EE]">
                      <span className="font-semibold">Intensitas Ekspresi</span>
                      <span className="font-mono-tabular text-[#F6C453]">{expIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={expIntensity}
                      onChange={(e) => setExpIntensity(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer accent-[#F6C453]"
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setIsTalking((v) => !v)}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-medium ${
                          isTalking ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                        }`}
                      >
                        Bicara Live: {isTalking ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setForceBlink((v) => !v)}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-medium ${
                          forceBlink ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                        }`}
                      >
                        Kedip: {forceBlink ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">Bentuk Mulut</span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setMouthShape('auto')}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                          mouthShape === 'auto' ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/5 text-[#C7CBD6]'
                        }`}
                      >
                        Auto
                      </button>
                      {MOUTH_SHAPE_OPTIONS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMouthShape(m.id)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                            mouthShape === m.id ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/5 text-[#C7CBD6]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 6 Optional FX toggles (ALL OFF by default!) */}
                <div className="border-t border-white/10 pt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F4F3EE]">Efek Ekspresi Opsional (Default OFF)</span>
                    <button
                      type="button"
                      onClick={() => setFx({ ...DEFAULT_EXPRESSION_EFFECTS })}
                      className="text-[11px] text-[#9EA3B3] hover:text-[#F4F3EE]"
                    >
                      Matikan semua
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {(
                      [
                        { key: 'sweat', label: 'Tetesan keringat' },
                        { key: 'tears', label: 'Air mata' },
                        { key: 'blush', label: 'Pipi merah' },
                        { key: 'tremor', label: 'Garis getaran' },
                        { key: 'eyesX', label: 'Mata X' },
                        { key: 'dizzy', label: 'Efek pusing' },
                      ] as { key: keyof ExpressionEffects; label: string }[]
                    ).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setFx((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                        className={`rounded-lg px-2.5 py-2 text-[11px] font-medium transition-colors ${
                          fx[item.key] ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                        }`}
                      >
                        {item.label}: {fx[item.key] ? 'ON' : 'OFF'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'interactions' && (
              <div className="space-y-4">
                <div>
                  <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">12 Aksi Interaksi Benda (I01–I12)</span>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4">
                    {INTERACTIONS_12.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedInteractionId(item.id)}
                        className={`rounded-lg px-2.5 py-2 text-left text-[11px] transition-colors ${
                          selectedInteractionId === item.id
                            ? 'bg-[#F6C453] text-[#090A0F]'
                            : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                        }`}
                      >
                        <span className="block font-mono-tabular font-bold">{item.id}</span>
                        <span className="block truncate">{item.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {currentInteractionDef.compatibleProps.length > 1 && (
                  <div className="border-t border-white/10 pt-3">
                    <span className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">Properti Kompatibel</span>
                    <div className="flex flex-wrap gap-1.5">
                      {currentInteractionDef.compatibleProps.map((pk) => (
                        <button
                          key={pk}
                          type="button"
                          onClick={() => setSelectedPropKind(pk)}
                          className={`rounded-lg px-3 py-1.5 text-[11px] font-medium capitalize ${
                            selectedPropKind === pk ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/5 text-[#C7CBD6]'
                          }`}
                        >
                          {pk.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'demos' && (
              <div className="space-y-4">
                <div>
                  <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">6 Adegan Uji 3D (D01–D06)</span>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {DEMO_SCENES_6.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setSelectedDemoId(d.id);
                          if (d.id !== 'D06') setD06Framing('exterior');
                        }}
                        className={`rounded-lg px-2.5 py-2 text-left text-[11px] transition-colors ${
                          selectedDemoId === d.id
                            ? 'bg-[#F6C453] text-[#090A0F]'
                            : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                        }`}
                      >
                        <span className="block font-mono-tabular font-bold">
                          {d.id} · {d.duration} dtk
                        </span>
                        <span className="block truncate">{d.title}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {selectedDemoId === 'D06' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F6C453]/30 bg-[#F6C453]/10 px-3 py-2">
                    <span className="text-[11px] font-semibold text-[#F6C453]">Framing Uji D06</span>
                    <div className="flex gap-1.5">
                      {(
                        [
                          { id: 'exterior', label: 'Eksterior 3/4' },
                          { id: 'interior', label: 'Interior / Kabin 3/4' },
                        ] as { id: D06FramingMode; label: string }[]
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setD06Framing(mode.id)}
                          className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                            d06Framing === mode.id
                              ? 'bg-[#F6C453] text-[#090A0F]'
                              : 'bg-black/30 text-[#EED597] hover:bg-black/45'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Required props checklist */}
                <div className="border-t border-white/10 pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F4F3EE]">
                      Properti Wajib ({currentDemoDef.locationLabel})
                    </span>
                    <span className="text-[11px] text-[#9EA3B3]">{currentDemoDef.actorsSummary}</span>
                  </div>
                  <div className="grid max-h-[140px] grid-cols-1 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
                    {currentDemoDef.requiredProps.map((prop) => (
                      <div
                        key={prop.name}
                        className="flex items-center justify-between rounded bg-white/5 px-2.5 py-1 text-[11px] text-[#C7CBD6]"
                      >
                        <span className="truncate">
                          {prop.count}× {prop.name}
                        </span>
                        <span className={`ml-2 shrink-0 text-[10px] font-semibold ${prop.reused ? 'text-[#5CC98A]' : 'text-[#F6C453]'}`}>
                          {prop.reused ? 'reused' : 'baru'}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-[11px] text-[#9EA3B3]">{currentDemoDef.passCriteria}</p>
                </div>
              </div>
            )}

            {/* Live Minimal Data Contract readout (for Interaksi & Uji Adegan) */}
            {displayedContract && (
              <div className="rounded-lg border border-white/10 bg-[#191C26] p-3 text-[11px]">
                <span className="mb-1.5 block font-semibold text-[#F6C453]">Kontrak Data & State Aktif</span>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono-tabular text-[#D7DAE2] sm:grid-cols-3">
                  <div>
                    <span className="text-[#8E95A5]">phase:</span> {displayedContract.currentPhase}
                  </div>
                  <div>
                    <span className="text-[#8E95A5]">hand:</span> {displayedContract.hand}
                  </div>
                  <div>
                    <span className="text-[#8E95A5]">target:</span> {displayedContract.targetId}
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <span className="text-[#8E95A5]">owner:</span> {displayedContract.attachmentOwner}
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <span className="text-[#8E95A5]">state:</span> {displayedContract.stateBefore} → {displayedContract.stateAfter}
                  </div>
                </div>
              </div>
            )}

            {/* Shared Character / Outfit / Orientation / Lighting Controls */}
            <div className="grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
              <div>
                <label htmlFor="t2-char" className="mb-1 block text-xs font-semibold text-[#F4F3EE]">
                  Karakter Uji
                </label>
                <select
                  id="t2-char"
                  value={charId}
                  onChange={(e) => {
                    const id = e.target.value as CharacterTypeId;
                    const a = getArchetype(id);
                    setCharId(id);
                    setHairId(a.defaultHairId);
                    setHairColor(a.defaultHairColor);
                    if (!isOutfitCompatible(outfitId, id)) setOutfitId(a.defaultOutfit);
                  }}
                  className="min-h-[38px] w-full rounded-lg border border-white/10 bg-[#191C26] px-2.5 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
                >
                  {CHARACTER_ARCHETYPES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="t2-outfit" className="mb-1 block text-xs font-semibold text-[#F4F3EE]">
                  Pakaian (Pendek / Panjang)
                </label>
                <select
                  id="t2-outfit"
                  value={outfitId}
                  onChange={(e) => setOutfitId(e.target.value as OutfitId)}
                  className="min-h-[38px] w-full rounded-lg border border-white/10 bg-[#191C26] px-2.5 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
                >
                  {OUTFIT_COLLECTION.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label} ({o.sleeveLength})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="mb-1 block text-xs font-semibold text-[#F4F3EE]">Orientasi (3 Arah)</span>
                <div className="grid grid-cols-3 gap-1">
                  {ORIENTATION_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAngle(opt.id)}
                      className={`min-h-[38px] rounded-lg text-[11px] font-medium ${
                        angle === opt.id ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mb-1 block text-xs font-semibold text-[#F4F3EE]">Pencahayaan</span>
                <div className="grid grid-cols-4 gap-1">
                  {LIGHTING_PRESETS.map((lp) => (
                    <button
                      key={lp.id}
                      type="button"
                      onClick={() => setLightingId(lp.id)}
                      className={`min-h-[38px] rounded-lg text-[11px] font-medium ${
                        lightingId === lp.id ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                      }`}
                    >
                      {lp.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Compact hair selector so hairstyles stay verifiable on animations */}
            <div className="border-t border-white/10 pt-3">
              <label htmlFor="t2-hair" className="mb-1 block text-xs font-semibold text-[#F4F3EE]">
                Model Rambut
              </label>
              <select
                id="t2-hair"
                value={hairId}
                onChange={(e) => setHairId(e.target.value as HairStyleId)}
                className="min-h-[36px] w-full rounded-lg border border-white/10 bg-[#191C26] px-2.5 text-xs text-[#F4F3EE] outline-none focus:border-[#F6C453]"
              >
                {ALL_HAIR_STYLES.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
