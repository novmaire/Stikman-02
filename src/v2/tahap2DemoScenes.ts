import * as THREE from 'three';
import { getLighting } from './catalog';
import {
  ActivePropState,
  AnimClipId,
  CharacterStageSnapshot,
  DemoSceneId,
  InteractionActionContract,
  InteractionPhase,
} from './tahap2Types';
import {
  BuiltEnvironment,
  addBox,
  addContactAO,
  addDoor,
  addFramedArt,
  addPottedPlant,
  addRoomShell,
  addWindowWithCurtains,
  applyLightingToScene,
  buildEnvironment,
  makeCanvasTexture,
  makeCornerAOTexture,
  makePlasterTexture,
  makeSoftAOTexture,
  makeTileTexture,
} from './threeEnvironments';
import { LightingPresetId } from './types';

export type D06FramingMode = 'exterior' | 'interior';

export interface DemoSceneHandles {
  hingedDoorPivot?: THREE.Group;
  nightstandPhone?: THREE.Mesh;
  tableCup?: THREE.Group;
  deskBook?: THREE.Mesh;
  screwdriver?: THREE.Group;
  cardboardBox?: THREE.Group;
  trolleyGroup?: THREE.Group;
  trolleyWheels?: THREE.Object3D[];
  carGroup?: THREE.Group;
  carDoorPivot?: THREE.Group;
  carWheels?: THREE.Object3D[];
}

export interface BuiltDemoScene {
  id: DemoSceneId;
  group: THREE.Group;
  handles: DemoSceneHandles;
  cameraPos: [number, number, number];
  cameraLook: [number, number, number];
  cameraFov: number;
  getFraming: (mode?: D06FramingMode, carX?: number) => {
    pos: [number, number, number];
    look: [number, number, number];
    fov: number;
  };
  applyLighting: (
    scene: THREE.Scene,
    keyLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    lightingId: LightingPresetId
  ) => void;
  dispose: () => void;
}

export interface DemoFrameState {
  actors: CharacterStageSnapshot[];
  beatLabel: string;
  activeContract: InteractionActionContract | null;
  propStates: ActivePropState[];
  doorAngle: number;
  phoneOnTable: boolean;
  cupOnTable: boolean;
  bookOnDesk: boolean;
  screwdriverOnBench: boolean;
  boxState: 'bench' | 'hand' | 'trolley';
  trolleyX: number;
  trolleyWheelSpin: number;
  carX: number;
  carDoorAngle: number;
  carWheelSpin: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function phaseFromProgress(p: number): InteractionPhase {
  if (p < 0.2) return 'pendekatan';
  if (p < 0.35) return 'kontak';
  if (p < 0.72) return 'aksi';
  if (p < 0.88) return 'lepas';
  return 'pemulihan';
}

function makeDetailedCarMesh(colorHex: string, withInterior: boolean): {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  doorPivot?: THREE.Group;
} {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.28,
    metalness: 0.36,
    clearcoat: 0.65,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: '#242830', roughness: 0.68, metalness: 0.18 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#181A1E', roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#C2C9D2', roughness: 0.25, metalness: 0.82 });
  // Transparent glass panes ONLY (body panels stay 100% solid!)
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#9EC6E0',
    roughness: 0.12,
    metalness: 0.22,
    transparent: true,
    opacity: withInterior ? 0.3 : 0.68,
    depthWrite: !withInterior,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: '#FFF4CE' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#CF3A32' });

  // Lower solid chassis skirt & fenders
  addBox(car, 3.9, 0.56, 1.72, bodyMat, 0, 0.58, 0);
  addBox(car, 3.96, 0.16, 1.76, darkTrimMat, 0, 0.34, 0);
  // Sculpted hood & trunk
  addBox(car, 1.15, 0.24, 1.66, bodyMat, 1.32, 0.94, 0);
  addBox(car, 0.82, 0.24, 1.66, bodyMat, -1.46, 0.94, 0);
  // Roof panel & structural A/B/C pillars
  addBox(car, 1.9, 0.1, 1.52, bodyMat, -0.06, 1.58, 0);
  [-0.71, 0.71].forEach((pz) => {
    addBox(car, 0.11, 0.62, 0.08, darkTrimMat, 0.78, 1.27, pz);
    addBox(car, 0.1, 0.62, 0.08, darkTrimMat, -0.96, 1.27, pz);
  });
  // Windshield & rear glass
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.64, 1.48), glassMat);
  windshield.position.set(0.88, 1.28, 0);
  windshield.rotation.z = 0.45;
  car.add(windshield);
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 1.48), glassMat);
  rearGlass.position.set(-1.08, 1.28, 0);
  rearGlass.rotation.z = -0.42;
  car.add(rearGlass);
  // Side mirrors & headlights/taillights
  [-0.92, 0.92].forEach((mz) => addBox(car, 0.16, 0.11, 0.18, bodyMat, 0.68, 1.0, mz));
  [-0.56, 0.56].forEach((lz) => {
    addBox(car, 0.08, 0.16, 0.34, headMat, 1.96, 0.68, lz, false, false);
    addBox(car, 0.08, 0.16, 0.34, tailMat, -1.96, 0.68, lz, false, false);
  });
  // License plates
  const plateMat = new THREE.MeshStandardMaterial({ color: '#EAE6DC', roughness: 0.5 });
  addBox(car, 0.04, 0.14, 0.42, plateMat, 1.97, 0.44, 0, false, false);
  addBox(car, 0.04, 0.14, 0.42, plateMat, -1.97, 0.44, 0, false, false);

  let doorPivot: THREE.Group | undefined;
  if (withInterior) {
    // Solid far-side door panel
    addBox(car, 1.54, 0.6, 0.08, bodyMat, 0.02, 0.88, -0.84);
    // Floor pan
    addBox(car, 1.92, 0.08, 1.48, darkTrimMat, -0.05, 0.36, 0);
    // Molded dashboard + cluster accent
    const dashMat = new THREE.MeshStandardMaterial({ color: '#2E333C', roughness: 0.7 });
    addBox(car, 0.42, 0.42, 1.44, dashMat, 0.72, 0.9, 0);
    addBox(car, 0.08, 0.14, 0.38, new THREE.MeshBasicMaterial({ color: '#4B8BB5' }), 0.5, 0.98, 0.34, false, false);
    // Steering column + wheel positioned right in front of driver seat
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.3, 10), darkTrimMat);
    col.rotation.z = Math.PI / 2 - 0.25;
    col.position.set(0.52, 0.96, 0.34);
    car.add(col);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.032, 10, 22), darkTrimMat);
    wheel.position.set(0.4, 1.0, 0.34);
    wheel.rotation.y = Math.PI / 2;
    wheel.rotation.x = -0.26;
    car.add(wheel);
    // Driver & passenger seats with headrests + seatbelt strap
    const seatMat = new THREE.MeshStandardMaterial({ color: '#4A5260', roughness: 0.88 });
    [0.34, -0.36].forEach((sz) => {
      addBox(car, 0.56, 0.14, 0.52, seatMat, -0.2, 0.54, sz);
      addBox(car, 0.14, 0.62, 0.5, seatMat, -0.46, 0.88, sz);
      addBox(car, 0.14, 0.18, 0.26, seatMat, -0.46, 1.28, sz);
    });
    const beltMat = new THREE.MeshStandardMaterial({ color: '#1A1D22', roughness: 0.65 });
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.06), beltMat);
    belt.position.set(-0.22, 0.86, 0.54);
    belt.rotation.z = 0.45;
    car.add(belt);
    // Hinged driver door on +Z side (pivots around front A-pillar edge!)
    doorPivot = new THREE.Group();
    doorPivot.position.set(0.76, 0.88, 0.84);
    addBox(doorPivot, 1.48, 0.58, 0.08, bodyMat, -0.74, 0, 0);
    addBox(doorPivot, 1.38, 0.46, 0.04, glassMat, -0.74, 0.46, 0);
    const handleMat = new THREE.MeshStandardMaterial({ color: '#D8DEE6', roughness: 0.22, metalness: 0.88 });
    addBox(doorPivot, 0.22, 0.06, 0.08, handleMat, -1.24, 0.1, 0.06);
    car.add(doorPivot);
  } else {
    addBox(car, 1.85, 0.54, 1.56, glassMat, -0.06, 1.24, 0);
  }

  // 4 rotating wheels wrapped in axle pivot Groups so rotation.z rolls cleanly along X!
  const wheels: THREE.Object3D[] = [];
  [
    [1.22, 0.86],
    [1.22, -0.86],
    [-1.22, 0.86],
    [-1.22, -0.86],
  ].forEach(([wx, wz]) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.34, wz);
    const wMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 18), tireMat);
    wMesh.rotation.x = Math.PI / 2;
    wMesh.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 12), rimMat);
    wMesh.add(rim);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.27, 0.06), darkTrimMat);
    wMesh.add(spoke);
    pivot.add(wMesh);
    car.add(pivot);
    wheels.push(pivot);
  });

  return { group: car, wheels, doorPivot };
}

export function buildDemoScene(demoId: DemoSceneId, maxAniso: number): BuiltDemoScene {
  const group = new THREE.Group();
  const handles: DemoSceneHandles = {};
  const textures: THREE.Texture[] = [];
  const windowGlowMats: THREE.MeshBasicMaterial[] = [];
  const lampLights: THREE.PointLight[] = [];
  let reusedEnv: BuiltEnvironment | null = null;

  let cameraPos: [number, number, number] = [2.4, 2.05, 4.6];
  let cameraLook: [number, number, number] = [0.0, 1.0, -0.4];
  let cameraFov = 50;

  if (demoId === 'D01') {
    // Directly REUSE Menu Lingkungan kamar_tidur with identical quality, only swapping static door for hinged door!
    reusedEnv = buildEnvironment('kamar_tidur', maxAniso, { omitStaticDoor: true });
    group.add(reusedEnv.group);

    // Interactive smartphone resting cleanly on nightstand top (y = 0.65)
    const phone = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.024, 0.19),
      new THREE.MeshStandardMaterial({ color: '#1A1F28', roughness: 0.24, metalness: 0.5 })
    );
    phone.position.set(-0.35, 0.665, -1.78);
    phone.castShadow = true;
    group.add(phone);
    handles.nightstandPhone = phone;

    // Articulated hinged door matching exact Menu Lingkungan doorway (2.45, 0, -2.54)
    const frameMat = new THREE.MeshStandardMaterial({ color: '#E8E0D1', roughness: 0.5 });
    const panelMat = new THREE.MeshStandardMaterial({ color: '#6F4B2D', roughness: 0.62 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#513726', roughness: 0.55 });
    const handleMat = new THREE.MeshStandardMaterial({ color: '#D4AF5A', roughness: 0.25, metalness: 0.9 });

    addBox(group, 1.08, 0.1, 0.14, frameMat, 2.45, 2.15, -2.54);
    addBox(group, 0.1, 2.15, 0.14, frameMat, 1.93, 1.075, -2.54);
    addBox(group, 0.1, 2.15, 0.14, frameMat, 2.97, 1.075, -2.54);
    const hall = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 2.1),
      new THREE.MeshStandardMaterial({ color: '#181E27', roughness: 0.96 })
    );
    hall.position.set(2.45, 1.05, -2.58);
    group.add(hall);

    // Hinge pivot at right edge of door opening (x = 2.92)
    const pivot = new THREE.Group();
    pivot.position.set(2.92, 0, -2.52);
    addBox(pivot, 0.94, 2.1, 0.07, panelMat, -0.47, 1.05, 0.02);
    addBox(pivot, 0.66, 0.72, 0.09, trimMat, -0.47, 1.5, 0.03);
    addBox(pivot, 0.66, 0.72, 0.09, trimMat, -0.47, 0.58, 0.03);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), handleMat);
    knob.position.set(-0.81, 0.98, 0.1);
    pivot.add(knob);
    group.add(pivot);
    handles.hingedDoorPivot = pivot;

    cameraPos = [1.95, 2.02, 4.45];
    cameraLook = [-0.15, 1.02, -0.85];
    cameraFov = 50;
  } else if (demoId === 'D02') {
    // D02 Kafe matching ruang_keluarga Menu Lingkungan material & geometry richness!
    const floorTex = makeTileTexture('#CBBAA2', '#8F7F6C', maxAniso, 6, 5);
    const wallTex = makePlasterTexture('#DFD2BF', '#B2A088', maxAniso);
    const aoTex = makeSoftAOTexture(maxAniso);
    const aoVert = makeCornerAOTexture(true, maxAniso);
    const aoHoriz = makeCornerAOTexture(false, maxAniso);
    textures.push(floorTex, wallTex, aoTex, aoVert, aoHoriz);

    addRoomShell(
      group,
      6.4,
      3.2,
      5.0,
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.68 }),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: '#EAE2D6', roughness: 0.94 }),
      new THREE.MeshStandardMaterial({ color: '#5A3D28', roughness: 0.58 }),
      aoVert,
      aoHoriz
    );
    // Wainscot rail matching ruang_keluarga
    addBox(group, 6.4, 0.08, 0.06, new THREE.MeshStandardMaterial({ color: '#8A735B', roughness: 0.6 }), 0, 0.95, -2.47, false, true);

    const woodMat = new THREE.MeshStandardMaterial({ color: '#6E462A', roughness: 0.55 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#4B2F1B', roughness: 0.52 });
    const legMat = new THREE.MeshStandardMaterial({ color: '#2C3037', roughness: 0.42, metalness: 0.68 });
    const ceramicMat = new THREE.MeshStandardMaterial({ color: '#F5EFE4', roughness: 0.3 });

    // 2 detailed café tables + 4 detailed chairs
    const tablePositions: [number, number][] = [
      [-0.22, 0.15],
      [1.95, -0.35],
    ];
    tablePositions.forEach(([tx, tz], idx) => {
      addBox(group, 1.18, 0.065, 0.78, woodMat, tx, 0.75, tz);
      addBox(group, 1.08, 0.04, 0.68, darkWoodMat, tx, 0.705, tz);
      addBox(group, 0.08, 0.7, 0.08, legMat, tx, 0.36, tz);
      addBox(group, 0.6, 0.04, 0.48, legMat, tx, 0.02, tz);
      addContactAO(group, 1.45, 1.0, tx, 0, tz, aoTex, 0.58);

      [-0.86, 0.86].forEach((cxOff) => {
        const cx = tx + cxOff;
        addBox(group, 0.44, 0.06, 0.44, woodMat, cx, 0.45, tz);
        addBox(group, 0.055, 0.44, 0.44, darkWoodMat, cx + Math.sign(cxOff) * 0.21, 0.72, tz);
        [
          [-0.18, -0.18],
          [0.18, -0.18],
          [-0.18, 0.18],
          [0.18, 0.18],
        ].forEach(([lx, lz]) => addBox(group, 0.04, 0.45, 0.04, legMat, cx + lx, 0.225, tz + lz));
      });

      // Saucer + Hollow-handle Mug (2 sets)
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.085, 0.022, 16), ceramicMat);
      saucer.position.set(tx - 0.32, 0.79, tz + 0.05);
      group.add(saucer);
      const cupGrp = new THREE.Group();
      cupGrp.position.set(tx - 0.32, 0.8, tz + 0.05);
      const cupOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.05, 0.11, 14), ceramicMat);
      cupOuter.position.y = 0.055;
      cupGrp.add(cupOuter);
      const cupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.01, 8, 12, Math.PI), ceramicMat);
      cupHandle.rotation.z = -Math.PI / 2;
      cupHandle.position.set(0.06, 0.055, 0);
      cupGrp.add(cupHandle);
      const coffeeTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.053, 0.053, 0.012, 12),
        new THREE.MeshStandardMaterial({ color: '#462A18', roughness: 0.28 })
      );
      coffeeTop.position.y = 0.106;
      cupGrp.add(coffeeTop);
      group.add(cupGrp);
      if (idx === 0) handles.tableCup = cupGrp;
    });

    // Rimmed plate + food + sculpted spoon on table 0
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.125, 0.026, 18), ceramicMat);
    plate.position.set(0.08, 0.792, 0.06);
    group.add(plate);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.014, 8, 20), ceramicMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0.08, 0.805, 0.06);
    group.add(rim);
    const food = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#CF833F', roughness: 0.74 })
    );
    food.scale.set(1.22, 0.52, 0.96);
    food.position.set(0.08, 0.835, 0.06);
    group.add(food);
    addBox(group, 0.022, 0.014, 0.19, new THREE.MeshStandardMaterial({ color: '#C5CBD3', metalness: 0.82, roughness: 0.22 }), 0.27, 0.79, 0.06);

    // Multi-cushion sofa matching ruang_keluarga style
    const sofaMat = new THREE.MeshStandardMaterial({ color: '#4E655A', roughness: 0.9 });
    const sofaDark = new THREE.MeshStandardMaterial({ color: '#394B42', roughness: 0.92 });
    const sofa = new THREE.Group();
    sofa.position.set(-2.5, 0, 0.55);
    [[-0.36, -0.64], [0.36, -0.64], [-0.36, 0.64], [0.36, 0.64]].forEach(([lx, lz]) =>
      addBox(sofa, 0.08, 0.14, 0.08, darkWoodMat, lx, 0.07, lz)
    );
    addBox(sofa, 0.86, 0.22, 1.48, sofaDark, 0, 0.2, 0);
    [-0.36, 0.36].forEach((cz) => addBox(sofa, 0.74, 0.14, 0.66, sofaMat, 0.04, 0.38, cz));
    addBox(sofa, 0.2, 0.62, 1.48, sofaDark, -0.34, 0.56, 0);
    addBox(sofa, 0.86, 0.44, 0.16, sofaDark, 0, 0.44, -0.72);
    addBox(sofa, 0.86, 0.44, 0.16, sofaDark, 0, 0.44, 0.72);
    group.add(sofa);
    addContactAO(group, 1.2, 1.85, -2.5, 0, 0.55, aoTex, 0.55);

    // Cashier counter + detailed espresso machine (body, portafilter, drip tray, hopper) + shelf + 3 cups + menu board
    addBox(group, 2.5, 0.96, 0.72, woodMat, -0.45, 0.48, -1.86);
    addBox(group, 2.58, 0.06, 0.8, darkWoodMat, -0.45, 0.97, -1.86);
    const machMat = new THREE.MeshStandardMaterial({ color: '#393E47', roughness: 0.32, metalness: 0.72 });
    addBox(group, 0.58, 0.48, 0.42, machMat, -1.15, 1.24, -1.86);
    addBox(group, 0.26, 0.18, 0.24, new THREE.MeshStandardMaterial({ color: '#24272D', roughness: 0.35 }), -1.15, 1.56, -1.88);
    addBox(group, 0.48, 0.04, 0.2, new THREE.MeshStandardMaterial({ color: '#B4BCC6', metalness: 0.85, roughness: 0.22 }), -1.15, 1.03, -1.68);
    addBox(group, 2.2, 0.07, 0.3, woodMat, -0.4, 1.66, -2.36);
    [-0.95, -0.4, 0.15].forEach((cx) => {
      const dc = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.14, 12), ceramicMat);
      dc.position.set(cx, 1.76, -2.34);
      group.add(dc);
    });
    const menuTex = makeCanvasTexture(
      256,
      160,
      (ctx, w, h) => {
        ctx.fillStyle = '#20252C';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#D6AE5A';
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.fillStyle = '#F6F2EA';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText('MENU KAFE', 52, 46);
        ctx.font = '18px sans-serif';
        ctx.fillStyle = '#C9CFD8';
        ctx.fillText('• Kopi Susu   18K', 28, 86);
        ctx.fillText('• Latte Hangat 22K', 28, 114);
        ctx.fillText('• Roti Bakar  20K', 28, 140);
      },
      1,
      1,
      maxAniso
    );
    textures.push(menuTex);
    addBox(group, 1.38, 0.84, 0.05, new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.7 }), -0.4, 2.28, -2.44);

    addDoor(group, -2.35, -2.44, 0, '#6F4A31');
    addWindowWithCurtains(group, 1.75, 1.7, -2.44, 1.25, 1.15, 0, '#D9C8AA', windowGlowMats);
    addWindowWithCurtains(group, -3.12, 1.7, -0.55, 1.25, 1.15, Math.PI / 2, '#D9C8AA', windowGlowMats);
    addPottedPlant(group, 2.55, -1.8, 1.08);
    addFramedArt(group, 1.75, 1.85, -2.44, 0, 0.65, 0.5, '#D9CBB2', '#B56B45', maxAniso, textures);

    [-0.3, 1.85].forEach((lx) => {
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.28, 0.14, 14),
        new THREE.MeshStandardMaterial({ color: '#EDE2CE', emissive: '#FFD080', emissiveIntensity: 0.35 })
      );
      shade.position.set(lx, 2.98, 0.1);
      group.add(shade);
      const pl = new THREE.PointLight('#FFDFAA', 0.9, 8.5, 1.6);
      pl.position.set(lx, 2.75, 0.1);
      group.add(pl);
      lampLights.push(pl);
    });

    cameraPos = [0.22, 1.68, 3.68];
    cameraLook = [-0.22, 0.88, 0.12];
    cameraFov = 48;
  } else if (demoId === 'D03') {
    // Directly REUSE Menu Lingkungan sekolah (chalkboard writing, cork board, clock, backpacks, tiled floor, windows, lights!)
    reusedEnv = buildEnvironment('sekolah', maxAniso);
    group.add(reusedEnv.group);

    // Interactive single-instance book resting above foreground clear desk (0.35, 0, 1.65)
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.048, 0.32),
      new THREE.MeshStandardMaterial({ color: '#2F5E88', roughness: 0.65 })
    );
    book.position.set(0.55, 0.77, 1.6);
    book.castShadow = true;
    group.add(book);
    handles.deskBook = book;

    // Frame foreground clear desk [0.35, 0, 1.65] cleanly with ZERO desks between camera and students!
    cameraPos = [1.88, 1.74, 4.32];
    cameraLook = [0.18, 0.96, 1.15];
    cameraFov = 48;
  } else if (demoId === 'D04') {
    // Directly REUSE Menu Lingkungan kantor shell, window, filing cabinet, PC workstation & lights!
    reusedEnv = buildEnvironment('kantor', maxAniso, { omitFrontWorkstations: true });
    group.add(reusedEnv.group);

    const benchWood = new THREE.MeshStandardMaterial({ color: '#9C7147', roughness: 0.65 });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#3E4550', roughness: 0.4, metalness: 0.72 });
    const redMat = new THREE.MeshStandardMaterial({ color: '#C24638', roughness: 0.46 });
    const aoTex = makeSoftAOTexture(maxAniso);
    textures.push(aoTex);

    // Detailed Workshop Workbench + Stool + Pegboard Work Panel + Compartmentalized Toolbox + Measuring Tool
    addBox(group, 2.25, 0.08, 0.86, benchWood, 0.55, 0.86, -1.05);
    [
      [-0.45, -1.38],
      [1.55, -1.38],
      [-0.45, -0.72],
      [1.55, -0.72],
    ].forEach(([lx, lz]) => addBox(group, 0.08, 0.84, 0.08, steelMat, lx, 0.42, lz));
    addBox(group, 2.0, 0.04, 0.68, steelMat, 0.55, 0.24, -1.05); // lower steel shelf
    addContactAO(group, 2.55, 1.15, 0.55, 0, -1.05, aoTex, 0.58);

    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 14), benchWood);
    stool.position.set(-0.25, 0.56, -0.2);
    group.add(stool);
    addBox(group, 0.06, 0.56, 0.06, steelMat, -0.25, 0.28, -0.2);

    // Work panel with tool silhouettes
    addBox(group, 1.1, 0.68, 0.07, new THREE.MeshStandardMaterial({ color: '#343B44', roughness: 0.62 }), 0.25, 1.24, -1.42);
    addBox(group, 0.28, 0.04, 0.03, new THREE.MeshStandardMaterial({ color: '#D0D5DC', metalness: 0.8 }), 0.08, 1.32, -1.36);
    // Compartmentalized toolbox
    addBox(group, 0.52, 0.24, 0.28, redMat, 1.05, 1.02, -1.16);
    addBox(group, 0.48, 0.05, 0.24, new THREE.MeshStandardMaterial({ color: '#9E382C', roughness: 0.5 }), 1.05, 1.15, -1.16);
    // Measuring tape
    addBox(group, 0.14, 0.1, 0.08, new THREE.MeshStandardMaterial({ color: '#E8B838', roughness: 0.4 }), 0.55, 0.95, -0.86);

    // Interactive Screwdriver (handle + chrome shaft)
    const sdGrp = new THREE.Group();
    sdGrp.position.set(0.82, 0.93, -0.84);
    addBox(sdGrp, 0.15, 0.045, 0.045, redMat, -0.06, 0, 0);
    addBox(sdGrp, 0.18, 0.02, 0.02, new THREE.MeshStandardMaterial({ color: '#D0D5DC', metalness: 0.88, roughness: 0.22 }), 0.1, 0, 0);
    group.add(sdGrp);
    handles.screwdriver = sdGrp;

    // Interactive Creased Cardboard Box with top tape flap seam!
    const boxGrp = new THREE.Group();
    boxGrp.position.set(1.22, 1.11, -0.82);
    const boxMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.4, 0.44),
      new THREE.MeshStandardMaterial({ color: '#C59A69', roughness: 0.88 })
    );
    boxMesh.castShadow = true;
    boxGrp.add(boxMesh);
    addBox(boxGrp, 0.51, 0.02, 0.1, new THREE.MeshStandardMaterial({ color: '#DFC496', roughness: 0.65 }), 0, 0.2, 0);
    group.add(boxGrp);
    handles.cardboardBox = boxGrp;

    // Detailed Wheeled Trolley + handle + 4 spoke-rim wheels in Z-axis pivots
    const trolley = new THREE.Group();
    trolley.position.set(0.95, 0, 0.48);
    addBox(trolley, 0.9, 0.065, 0.6, steelMat, 0, 0.24, 0);
    addBox(trolley, 0.86, 0.03, 0.56, new THREE.MeshStandardMaterial({ color: '#2F343D', roughness: 0.85 }), 0, 0.28, 0);
    addBox(trolley, 0.05, 0.84, 0.05, steelMat, -0.42, 0.66, -0.25);
    addBox(trolley, 0.05, 0.84, 0.05, steelMat, -0.42, 0.66, 0.25);
    addBox(trolley, 0.065, 0.065, 0.56, redMat, -0.42, 1.08, 0);
    const tWheels: THREE.Object3D[] = [];
    const twMat = new THREE.MeshStandardMaterial({ color: '#1F2227', roughness: 0.9 });
    [
      [-0.32, -0.22],
      [0.32, -0.22],
      [-0.32, 0.22],
      [0.32, 0.22],
    ].forEach(([wx, wz]) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.1, wz);
      const wm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 14), twMat);
      wm.rotation.x = Math.PI / 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.025), redMat);
      wm.add(spoke);
      pivot.add(wm);
      trolley.add(pivot);
      tWheels.push(pivot);
    });
    group.add(trolley);
    handles.trolleyGroup = trolley;
    handles.trolleyWheels = tWheels;

    cameraPos = [1.05, 1.98, 4.35];
    cameraLook = [0.65, 0.98, -0.15];
    cameraFov = 50;
  } else if (demoId === 'D05') {
    // Directly REUSE Menu Lingkungan jalan_perkotaan (TOKO ROTI, KOPI SORE, MINIMARKET, APOTEK, zebra cross, bench, bin, trees, lamps!)
    reusedEnv = buildEnvironment('jalan_perkotaan', maxAniso, { omitCars: true });
    group.add(reusedEnv.group);

    // Place 3 parked cars CLEANLY OFF TO THE OUTER FLANKS so ZERO cars obstruct characters in center sidewalk!
    [
      { x: -7.1, z: 1.55, col: '#9E3E33', rot: 0 },
      { x: 7.4, z: 1.55, col: '#395C7E', rot: Math.PI },
      { x: -12.2, z: 0.2, col: '#C8A03A', rot: 0 },
    ].forEach((c) => {
      const cm = makeDetailedCarMesh(c.col, false);
      cm.group.position.set(c.x, 0.02, c.z);
      cm.group.rotation.y = c.rot;
      group.add(cm.group);
    });

    cameraPos = [0.1, 2.02, 5.2];
    cameraLook = [0.0, 1.15, -2.5];
    cameraFov = 50;
  } else {
    // D06 Mobil & Area Parkir: Reuse Menu Lingkungan jalan_perkotaan + original unbranded solid-body interactive car!
    reusedEnv = buildEnvironment('jalan_perkotaan', maxAniso, { omitCars: true });
    group.add(reusedEnv.group);

    // Clear parking bay lines & blue (P) sign on open roadside bay
    const pMat = new THREE.MeshBasicMaterial({ color: '#ECEAE2' });
    addBox(group, 0.14, 0.02, 2.5, pMat, -2.55, 0.032, 1.0, false, false);
    addBox(group, 0.14, 0.02, 2.5, pMat, 2.55, 0.032, 1.0, false, false);
    addBox(group, 0.08, 2.6, 0.08, new THREE.MeshStandardMaterial({ color: '#58606B', metalness: 0.6 }), -3.35, 1.3, -1.35);
    const pSignTex = makeCanvasTexture(
      128,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = '#2B6CB0';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 8;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 78px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('P', w / 2, 92);
      },
      1,
      1,
      maxAniso
    );
    textures.push(pSignTex);
    addBox(group, 0.68, 0.68, 0.06, new THREE.MeshStandardMaterial({ map: pSignTex }), -3.35, 2.45, -1.3);

    // Original unbranded interactive car (solid painted panels, transparent glass, full interior, hinged door, 4 spoke wheels)
    const carBuilt = makeDetailedCarMesh('#2B6E7E', true);
    carBuilt.group.position.set(0.0, 0.02, 1.15);
    group.add(carBuilt.group);
    handles.carGroup = carBuilt.group;
    handles.carDoorPivot = carBuilt.doorPivot;
    handles.carWheels = carBuilt.wheels;

    cameraPos = [1.85, 1.92, 6.2];
    cameraLook = [0.6, 1.0, 0.6];
    cameraFov = 48;
  }

  const getFraming = (mode: D06FramingMode = 'exterior', carX = 0) => {
    if (demoId === 'D06' && mode === 'interior') {
      return {
        pos: [carX + 1.05, 1.48, 3.05] as [number, number, number],
        look: [carX + 0.05, 1.02, 1.25] as [number, number, number],
        fov: 42,
      };
    }
    if (demoId === 'D06') {
      return {
        pos: [carX * 0.45 + 1.85, 1.92, 6.2] as [number, number, number],
        look: [carX * 0.55 + 0.4, 0.98, 0.6] as [number, number, number],
        fov: 48,
      };
    }
    return { pos: cameraPos, look: cameraLook, fov: cameraFov };
  };

  const applyLighting = (
    scene: THREE.Scene,
    keyLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    lightingId: LightingPresetId
  ) => {
    if (reusedEnv) {
      applyLightingToScene(scene, reusedEnv, keyLight, hemiLight, lightingId);
      return;
    }
    const L = getLighting(lightingId);
    scene.background = new THREE.Color(L.bgColor);
    scene.fog = new THREE.FogExp2(L.fogColor, L.fogDensity * 0.35);
    keyLight.color.set(L.keyColor);
    keyLight.intensity = L.keyIntensity;
    keyLight.position.set(...L.sunPos);
    hemiLight.color.set(L.hemiSky);
    hemiLight.groundColor.set(L.hemiGround);
    hemiLight.intensity = L.hemiIntensity;
    windowGlowMats.forEach((m) => m.color.set(L.windowGlowColor));
    lampLights.forEach((pl) => {
      pl.intensity = lightingId === 'malam' ? 2.1 : lightingId === 'sore' ? 1.4 : L.lampIntensity;
    });
  };

  const dispose = () => {
    reusedEnv?.dispose();
    textures.forEach((t) => t.dispose());
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
  };

  return { id: demoId, group, handles, cameraPos, cameraLook, cameraFov, getFraming, applyLighting, dispose };
}

export function evaluateDemoFrame(demoId: DemoSceneId, t: number): DemoFrameState {
  const propStates: ActivePropState[] = [];
  let actors: CharacterStageSnapshot[] = [];
  let beatLabel = '';
  let activeContract: InteractionActionContract | null = null;
  let doorAngle = 0;
  let phoneOnTable = true;
  let cupOnTable = true;
  let bookOnDesk = true;
  let screwdriverOnBench = true;
  let boxState: 'bench' | 'hand' | 'trolley' = 'bench';
  let trolleyX = 0.95;
  let trolleyWheelSpin = 0;
  let carX = 0.0;
  let carDoorAngle = 0;
  let carWheelSpin = 0;

  if (demoId === 'D01') {
    // D01: Kamar tidur & pintu (EXACT mattress top y=0.64 -> character lies cleanly ON TOP, zero sink!)
    if (t < 2.0) {
      const p = smooth(t / 2.0);
      beatLabel = '0–2 dtk · Berbaring di atas kasur lalu bangun (A15 / A16)';
      actors = [
        {
          characterId: 'male_std',
          angle: 'three_quarter_right',
          clipId: p < 0.4 ? 'A15' : 'A16',
          expression: 'mengantuk',
          pos: [-1.42, 0.66, -0.58],
        },
      ];
    } else if (t < 4.0) {
      const p = smooth((t - 2.0) / 2.0);
      beatLabel = '2–4 dtk · Duduk di tepi ranjang (kaki di lantai) lalu berdiri (A10 / A11)';
      actors = [
        {
          characterId: 'male_std',
          angle: 'three_quarter_right',
          clipId: p < 0.45 ? 'A10' : 'A11',
          sitOverride: p < 0.45 ? 1 : 1 - (p - 0.45) / 0.55,
          expression: 'netral',
          pos: [lerp(-0.78, -0.62, p), 0.0, lerp(0.02, 0.14, p)],
        },
      ];
    } else if (t < 6.0) {
      const p = clamp01((t - 4.0) / 2.0);
      phoneOnTable = p < 0.35;
      beatLabel = '4–6 dtk · Berjalan & ambil ponsel dari nakas (A13 / I01)';
      actors = [
        {
          characterId: 'male_std',
          angle: 'three_quarter_right',
          clipId: p < 0.35 ? 'A13' : 'A01',
          expression: 'netral',
          pos: [-0.35, 0.0, -1.16],
          heldProp: !phoneOnTable ? { kind: 'ponsel', hand: 'right' } : undefined,
        },
      ];
      activeContract = {
        actorId: 'male_std',
        clipId: 'A13',
        targetId: 'ponsel_nakas_01',
        start: 4,
        end: 6,
        hand: 'right',
        anchor: 'grip_table_top',
        pose: 'reach_and_pick',
        contactStart: 4.7,
        contactEnd: 6.0,
        attachmentOwner: phoneOnTable ? 'nakas' : 'male_std.right_hand',
        stateBefore: 'di_atas_nakas',
        stateAfter: 'dipegang_male_std',
        currentPhase: phaseFromProgress(p),
      };
    } else if (t < 9.0) {
      const p = smooth((t - 6.0) / 3.0);
      phoneOnTable = false;
      beatLabel = '6–9 dtk · Berjalan menyusuri lantai menuju pintu (A03)';
      actors = [
        {
          characterId: 'male_std',
          angle: 'three_quarter_right',
          clipId: 'A03',
          expression: 'netral',
          pos: [lerp(-0.35, 2.08, p), 0.0, lerp(-1.16, -1.68, p)],
          heldProp: { kind: 'ponsel', hand: 'left' },
        },
      ];
    } else if (t < 11.0) {
      const p = clamp01((t - 9.0) / 2.0);
      phoneOnTable = false;
      doorAngle = -smooth(p) * 1.18;
      beatLabel = '9–11 dtk · Pegang gagang & buka pintu berengsel (I07)';
      actors = [
        {
          characterId: 'male_std',
          angle: 'three_quarter_right',
          clipId: 'A01',
          armPoseOverride: 'pull_door',
          expression: 'netral',
          pos: [2.08, 0.0, -1.68],
          heldProp: { kind: 'ponsel', hand: 'left' },
        },
      ];
      activeContract = {
        actorId: 'male_std',
        clipId: 'A01',
        targetId: 'pintu_kamar_01',
        start: 9,
        end: 11,
        hand: 'right',
        anchor: 'handle_hinge_anchor',
        pose: 'pull_door',
        contactStart: 9.2,
        contactEnd: 10.8,
        attachmentOwner: 'engsel_pintu_kanan',
        stateBefore: 'closed (0°)',
        stateAfter: `open (${Math.round(Math.abs(doorAngle) * 57.3)}°)`,
        currentPhase: phaseFromProgress(p),
      };
    } else {
      const p = smooth((t - 11.0) / 1.0);
      phoneOnTable = false;
      doorAngle = -1.18;
      beatLabel = '11–12 dtk · Melangkah melewati bukaan pintu (A02)';
      actors = [
        {
          characterId: 'male_std',
          angle: 'three_quarter_right',
          clipId: 'A02',
          expression: 'senang',
          pos: [lerp(2.08, 2.45, p), 0.0, lerp(-1.68, -2.28, p)],
          heldProp: { kind: 'ponsel', hand: 'left' },
        },
      ];
    }
    propStates.push({
      assetId: 'ponsel_01',
      instanceId: 'ponsel_nakas_01',
      anchor: phoneOnTable ? 'nakas_top' : 'male_std.hand',
      position: phoneOnTable ? [-0.35, 0.665, -1.78] : [0, 0, 0],
      orientation: [0, 0, 0],
      scale: 1,
      owner: phoneOnTable ? 'nakas' : 'male_std',
      state: phoneOnTable ? 'idle' : 'attached',
    });
  } else if (demoId === 'D02') {
    // D02 Kafe: Crystal-clear seated legs (thigh forward, knee bent, feet on floor) + mug/spoon to mouth!
    const aSeat: [number, number, number] = [-1.02, 0.0, 0.16];
    const bSeat: [number, number, number] = [0.64, 0.0, 0.16];
    if (t < 2.0) {
      const p = smooth(t / 2.0);
      beatLabel = '0–2 dtk · Pendekatan ke kursi meja kafe (A03)';
      actors = [
        { characterId: 'male_std', angle: 'three_quarter_right', clipId: 'A03', expression: 'netral', pos: [lerp(-1.85, aSeat[0], p), 0, aSeat[2]] },
        { characterId: 'female_std', angle: 'three_quarter_left', clipId: 'A10', sitOverride: 1, expression: 'senyum_tipis', pos: bSeat },
      ];
    } else if (t < 4.0) {
      const p = smooth((t - 2.0) / 2.0);
      beatLabel = '2–4 dtk · Duduk dengan paha ke depan & kaki menapak lantai (A09 / I06)';
      actors = [
        { characterId: 'male_std', angle: 'three_quarter_right', clipId: 'A09', sitOverride: p, expression: 'netral', pos: aSeat },
        { characterId: 'female_std', angle: 'three_quarter_left', clipId: 'A10', sitOverride: 1, expression: 'senang', pos: bSeat },
      ];
    } else if (t < 6.0) {
      const p = clamp01((t - 4.0) / 2.0);
      cupOnTable = p < 0.35;
      beatLabel = '4–6 dtk · Ambil cangkir dari tatakan (I01)';
      actors = [
        {
          characterId: 'male_std',
          angle: 'three_quarter_right',
          clipId: 'A10',
          sitOverride: 1,
          expression: 'netral',
          pos: aSeat,
          heldProp: !cupOnTable ? { kind: 'gelas', hand: 'right' } : undefined,
        },
        { characterId: 'female_std', angle: 'three_quarter_left', clipId: 'A10', sitOverride: 1, expression: 'senyum_tipis', pos: bSeat },
      ];
    } else if (t < 8.0) {
      const p = clamp01((t - 6.0) / 2.0);
      cupOnTable = p > 0.85;
      beatLabel = '6–8 dtk · Angkat cangkir ke mulut, miringkan, kembali (I02)';
      actors = [
        {
          characterId: 'male_std',
          angle: 'three_quarter_right',
          clipId: 'A10',
          sitOverride: 1,
          expression: 'senyum_tipis',
          pos: aSeat,
          heldProp: !cupOnTable ? { kind: 'gelas', hand: 'right', nearMouth: p < 0.65, tilt: p < 0.65 ? -0.46 : 0 } : undefined,
        },
        { characterId: 'female_std', angle: 'three_quarter_left', clipId: 'A10', sitOverride: 1, expression: 'senyum_tipis', pos: bSeat },
      ];
      activeContract = {
        actorId: 'male_std',
        clipId: 'A10',
        targetId: 'cangkir_kafe_01',
        start: 6,
        end: 8,
        hand: 'right',
        anchor: 'grip_cup_side',
        pose: 'drink_tilt',
        contactStart: 6.0,
        contactEnd: 7.7,
        attachmentOwner: cupOnTable ? 'meja_kafe_1' : 'male_std.right_hand',
        stateBefore: 'gelas_di_meja',
        stateAfter: 'selesai_minum (kembali)',
        currentPhase: phaseFromProgress(p),
      };
    } else if (t < 10.0) {
      const p = clamp01((t - 8.0) / 2.0);
      beatLabel = '8–10 dtk · Makan dengan sendok dari piring (I03)';
      actors = [
        {
          characterId: 'male_std',
          angle: 'three_quarter_right',
          clipId: 'A10',
          sitOverride: 1,
          expression: 'senang',
          pos: aSeat,
          heldProp: { kind: 'sendok', hand: 'right', nearMouth: Math.sin(p * Math.PI * 2) > 0 },
        },
        { characterId: 'female_std', angle: 'three_quarter_left', clipId: 'A10', sitOverride: 1, expression: 'senang', pos: bSeat },
      ];
    } else {
      beatLabel = '10–12 dtk · Berbicara & bereaksi bersama (A23 / E02)';
      actors = [
        { characterId: 'male_std', angle: 'three_quarter_right', clipId: 'A23', sitOverride: 1, expression: 'senang', pos: aSeat, isTalking: true },
        { characterId: 'female_std', angle: 'three_quarter_left', clipId: 'A23', sitOverride: 1, expression: 'senang', pos: bSeat, isTalking: true },
      ];
    }
  } else if (demoId === 'D03') {
    // D03 Sekolah: Foreground unobstructed desk [0.35, 0, 1.65]! Zero desks between camera and students!
    const seatPos: [number, number, number] = [0.35, 0.0, 2.22];
    const teacherPos: [number, number, number] = [-1.25, 0.0, -1.05];
    if (t < 2.0) {
      const p = smooth(t / 2.0);
      beatLabel = '0–2 dtk · Siswa A berjalan menuju meja depan (A03)';
      actors = [
        { characterId: 'boy', angle: 'three_quarter_right', clipId: 'A03', expression: 'netral', pos: [lerp(-0.95, seatPos[0], p), 0, seatPos[2]] },
        { characterId: 'girl', angle: 'three_quarter_left', clipId: 'A01', expression: 'netral', pos: [1.55, 0, 2.05], heldProp: { kind: 'buku', hand: 'left' } },
        { characterId: 'male_adult', angle: 'front', clipId: 'A23', expression: 'netral', pos: teacherPos },
      ];
      bookOnDesk = false;
    } else if (t < 4.0) {
      const p = smooth((t - 2.0) / 2.0);
      bookOnDesk = false;
      beatLabel = '2–4 dtk · Siswa A duduk jelas tanpa tertutup meja (A09 / I06)';
      actors = [
        { characterId: 'boy', angle: 'three_quarter_right', clipId: 'A09', sitOverride: p, expression: 'netral', pos: seatPos },
        { characterId: 'girl', angle: 'three_quarter_left', clipId: 'A01', expression: 'senyum_tipis', pos: [1.55, 0, 2.05], heldProp: { kind: 'buku', hand: 'left' } },
        { characterId: 'male_adult', angle: 'front', clipId: 'A01', expression: 'netral', pos: teacherPos },
      ];
    } else if (t < 6.0) {
      bookOnDesk = false;
      beatLabel = '4–6 dtk · Siswa A menulis dengan pena di atas buku (I04)';
      actors = [
        {
          characterId: 'boy',
          angle: 'three_quarter_right',
          clipId: 'A10',
          sitOverride: 1,
          armPoseOverride: 'write_desk',
          expression: 'sinis',
          pos: seatPos,
          lookY: 0.42,
          heldProp: { kind: 'pena', hand: 'right' },
        },
        { characterId: 'girl', angle: 'three_quarter_left', clipId: 'A01', expression: 'netral', pos: [1.55, 0, 2.05], heldProp: { kind: 'buku', hand: 'left' } },
        { characterId: 'male_adult', angle: 'front', clipId: 'A01', expression: 'netral', pos: teacherPos },
      ];
    } else if (t < 8.0) {
      const p = smooth((t - 6.0) / 2.0);
      bookOnDesk = false;
      beatLabel = '6–8 dtk · Siswa B mendekat & mengulurkan buku (I09)';
      actors = [
        { characterId: 'boy', angle: 'three_quarter_right', clipId: 'A10', sitOverride: 1, expression: 'netral', pos: seatPos },
        { characterId: 'girl', angle: 'three_quarter_left', clipId: 'A03', expression: 'senyum_tipis', pos: [lerp(1.55, 0.96, p), 0, 2.05], heldProp: { kind: 'buku', hand: 'left' } },
        { characterId: 'male_adult', angle: 'front', clipId: 'A01', expression: 'netral', pos: teacherPos },
      ];
    } else if (t < 10.0) {
      const p = clamp01((t - 8.0) / 2.0);
      bookOnDesk = false;
      const transferred = p >= 0.5;
      beatLabel = '8–10 dtk · Serah terima buku tunggal B → A (1 instance, zero duplikat)';
      actors = [
        {
          characterId: 'boy',
          angle: 'three_quarter_right',
          clipId: 'A10',
          sitOverride: 1,
          expression: 'senang',
          pos: seatPos,
          heldProp: transferred ? { kind: 'buku', hand: 'right' } : undefined,
        },
        {
          characterId: 'girl',
          angle: 'three_quarter_left',
          clipId: 'A13',
          expression: 'senang',
          pos: [0.96, 0, 2.05],
          heldProp: !transferred ? { kind: 'buku', hand: 'left' } : undefined,
        },
        { characterId: 'male_adult', angle: 'front', clipId: 'A01', expression: 'netral', pos: teacherPos },
      ];
      activeContract = {
        actorId: transferred ? 'boy' : 'girl',
        clipId: 'A13',
        targetId: 'buku_pelajaran_01',
        start: 8,
        end: 10,
        hand: transferred ? 'right' : 'left',
        anchor: 'handover_midpoint',
        pose: 'single_owner_transfer',
        contactStart: 8.8,
        contactEnd: 9.2,
        attachmentOwner: transferred ? 'boy.right_hand' : 'girl.left_hand',
        stateBefore: 'owner: girl',
        stateAfter: 'owner: boy (1 instance)',
        currentPhase: phaseFromProgress(p),
      };
    } else {
      bookOnDesk = false;
      beatLabel = '10–12 dtk · Siswa A membuka buku & bereaksi (I04 / E02)';
      actors = [
        {
          characterId: 'boy',
          angle: 'three_quarter_right',
          clipId: 'A10',
          sitOverride: 1,
          expression: 'senang',
          pos: seatPos,
          lookY: 0.35,
          heldProp: { kind: 'buku', hand: 'both', openBook: true },
        },
        { characterId: 'girl', angle: 'three_quarter_left', clipId: 'A01', expression: 'senyum_tipis', pos: [1.18, 0, 2.05] },
        { characterId: 'male_adult', angle: 'front', clipId: 'A18', expression: 'senang', pos: teacherPos },
      ];
    }
  } else if (demoId === 'D04') {
    // D04 Workshop: Both hands lock cleanly onto cardboard box sides AND trolley handle bar!
    const helperPos: [number, number, number] = [-1.68, 0, -0.35];
    if (t < 2.0) {
      beatLabel = '0–2 dtk · Pekerja menoleh ke meja kerja (A17)';
      actors = [
        { characterId: 'male_adult', angle: 'three_quarter_right', clipId: 'A17', expression: 'netral', pos: [0.35, 0, -0.25] },
        { characterId: 'female_adult', angle: 'front', clipId: 'A23', expression: 'sinis', pos: helperPos, heldProp: { kind: 'ponsel', hand: 'both' } },
      ];
    } else if (t < 4.0) {
      const p = clamp01((t - 2.0) / 2.0);
      screwdriverOnBench = p < 0.35;
      beatLabel = '2–4 dtk · Ambil obeng dari meja kerja (I01)';
      actors = [
        {
          characterId: 'male_adult',
          angle: 'three_quarter_right',
          clipId: 'A13',
          expression: 'sinis',
          pos: [0.35, 0, -0.25],
          heldProp: !screwdriverOnBench ? { kind: 'obeng', hand: 'right' } : undefined,
        },
        { characterId: 'female_adult', angle: 'front', clipId: 'A01', expression: 'netral', pos: helperPos },
      ];
    } else if (t < 6.0) {
      const p = clamp01((t - 4.0) / 2.0);
      screwdriverOnBench = false;
      beatLabel = '4–6 dtk · Gunakan obeng pada panel kerja (I11)';
      actors = [
        {
          characterId: 'male_adult',
          angle: 'three_quarter_right',
          clipId: 'A01',
          armPoseOverride: 'write_desk',
          expression: 'sinis',
          pos: [0.22, 0, -0.32],
          heldProp: { kind: 'obeng', hand: 'right', tilt: Math.sin(p * Math.PI * 6) * 0.32 },
        },
        { characterId: 'female_adult', angle: 'front', clipId: 'A01', expression: 'netral', pos: helperPos },
      ];
      activeContract = {
        actorId: 'male_adult',
        clipId: 'A01',
        targetId: 'panel_kerja_01',
        start: 4,
        end: 6,
        hand: 'right',
        anchor: 'panel_work_anchor',
        pose: 'use_screwdriver',
        contactStart: 4.2,
        contactEnd: 5.8,
        attachmentOwner: 'male_adult.right_hand',
        stateBefore: 'alat_di_kotak',
        stateAfter: 'panel_terpasang',
        currentPhase: phaseFromProgress(p),
      };
    } else if (t < 8.0) {
      const p = clamp01((t - 6.0) / 2.0);
      screwdriverOnBench = true;
      boxState = p < 0.3 ? 'bench' : 'hand';
      beatLabel = '6–8 dtk · Letakkan obeng & angkat kardus dengan dua tangan (I01)';
      actors = [
        {
          characterId: 'male_adult',
          angle: 'three_quarter_right',
          clipId: 'A01',
          armPoseOverride: boxState === 'hand' ? 'carry_box' : 'none',
          expression: 'netral',
          pos: [lerp(0.65, 0.35, smooth(p)), 0, lerp(-0.18, 0.42, smooth(p))],
          heldProp: boxState === 'hand' ? { kind: 'kardus', hand: 'both' } : undefined,
        },
        { characterId: 'female_adult', angle: 'front', clipId: 'A01', expression: 'netral', pos: helperPos },
      ];
    } else if (t < 10.0) {
      const p = clamp01((t - 8.0) / 2.0);
      boxState = p < 0.55 ? 'hand' : 'trolley';
      beatLabel = '8–10 dtk · Taruh kardus tepat di platform troli (I01)';
      actors = [
        {
          characterId: 'male_adult',
          angle: 'three_quarter_right',
          clipId: boxState === 'hand' ? 'A01' : 'A01',
          armPoseOverride: boxState === 'hand' ? 'carry_box' : 'push_trolley',
          expression: 'netral',
          pos: [0.22, 0, 0.48],
          heldProp: boxState === 'hand' ? { kind: 'kardus', hand: 'both' } : undefined,
        },
        { characterId: 'female_adult', angle: 'front', clipId: 'A01', expression: 'netral', pos: helperPos },
      ];
    } else {
      const p = smooth((t - 10.0) / 2.0);
      boxState = 'trolley';
      trolleyX = lerp(0.95, 2.05, p);
      trolleyWheelSpin = -(trolleyX - 0.95) / 0.1;
      beatLabel = '10–12 dtk · Dua tangan pegang gagang & dorong troli (I08 / A02)';
      actors = [
        {
          characterId: 'male_adult',
          angle: 'three_quarter_right',
          clipId: 'A02',
          armPoseOverride: 'push_trolley',
          expression: 'netral',
          pos: [trolleyX - 0.72, 0, 0.48],
        },
        { characterId: 'female_adult', angle: 'front', clipId: 'A01', expression: 'senyum_tipis', pos: helperPos },
      ];
      activeContract = {
        actorId: 'male_adult',
        clipId: 'A02',
        targetId: 'troli_01',
        start: 10,
        end: 12,
        hand: 'both',
        anchor: 'trolley_handle_anchor',
        pose: 'push_trolley',
        contactStart: 10.0,
        contactEnd: 12.0,
        attachmentOwner: 'troli_01.handle',
        stateBefore: 'x = 0.95m',
        stateAfter: `x = ${trolleyX.toFixed(2)}m (roda berputar)`,
        currentPhase: phaseFromProgress((t - 10) / 2),
      };
    }
  } else if (demoId === 'D05') {
    // D05 Trotoar perkotaan: UNOBSTRUCTED center sidewalk corridor (ZERO cars blocking actors!)
    const npcShift = (t * 0.45) % 4;
    const npcs: CharacterStageSnapshot[] = [
      { characterId: 'adult_neutral', angle: 'three_quarter_right', clipId: 'A02', expression: 'netral', pos: [-4.4 + npcShift, 0.16, -3.95] },
      { characterId: 'senior_male', angle: 'three_quarter_left', clipId: 'A01', expression: 'senyum_tipis', pos: [-2.1, 0.16, -3.85] },
      { characterId: 'senior_female', angle: 'three_quarter_left', clipId: 'A02', expression: 'netral', pos: [4.6 - npcShift * 0.8, 0.16, -4.0] },
      { characterId: 'boy', angle: 'front', clipId: 'A01', expression: 'senang', pos: [2.6, 0.16, -3.75] },
    ];
    let aPos: [number, number, number] = [-3.0, 0.16, -2.35];
    let aClip: AnimClipId = 'A02';
    let bPos: [number, number, number] = [2.4, 0.16, -2.35];
    let bClip: AnimClipId = 'A01';
    if (t < 1.0) {
      aPos = [lerp(-3.0, -2.5, t), 0.16, -2.35];
      aClip = 'A02';
      beatLabel = '0–1 dtk · Karakter A berjalan pelan di trotoar (A02)';
    } else if (t < 3.0) {
      aPos = [lerp(-2.5, -1.5, (t - 1) / 2), 0.16, -2.35];
      aClip = 'A03';
      beatLabel = '1–3 dtk · Karakter A berjalan normal (A03)';
    } else if (t < 5.0) {
      aPos = [lerp(-1.5, -0.65, (t - 3) / 2), 0.16, -2.35];
      aClip = 'A04';
      beatLabel = '3–5 dtk · Karakter A berjalan cepat (A04)';
    } else if (t < 7.0) {
      const p = clamp01((t - 5) / 2);
      aPos = [lerp(-0.65, -0.35, smooth(p)), 0.16, -2.35];
      aClip = p < 0.65 ? 'A05' : 'A06';
      beatLabel = '5–7 dtk · Berlari pendek lalu berhenti (A05 / A06)';
    } else if (t < 9.0) {
      const p = smooth((t - 7) / 2);
      aPos = [-0.35, 0.16, -2.35];
      aClip = 'A01';
      bPos = [lerp(2.4, 0.42, p), 0.16, -2.35];
      bClip = 'A03';
      beatLabel = '7–9 dtk · Karakter B mendekati A di trotoar terbuka (A03)';
    } else if (t < 11.0) {
      const p = clamp01((t - 9) / 2);
      aPos = [-0.35, 0.16, -2.35];
      aClip = 'A13';
      bPos = [0.42, 0.16, -2.35];
      bClip = 'A13';
      beatLabel = '9–11 dtk · Berjabat tangan di depan toko (I10)';
      activeContract = {
        actorId: 'male_std & female_std',
        clipId: 'A13',
        targetId: 'handshake_midpoint',
        start: 9,
        end: 11,
        hand: 'right',
        anchor: 'handshake_midpoint',
        pose: 'handshake',
        contactStart: 9.4,
        contactEnd: 10.6,
        attachmentOwner: 'shared_contact',
        stateBefore: 'terpisah',
        stateAfter: 'terpisah (selesai)',
        currentPhase: phaseFromProgress(p),
      };
    } else {
      aPos = [-0.35, 0.16, -2.35];
      aClip = 'A23';
      bPos = [0.42, 0.16, -2.35];
      bClip = 'A23';
      beatLabel = '11–14 dtk · Berbicara & bereaksi (4 NPC aktif di jalur belakang)';
    }
    actors = [
      { characterId: 'male_std', angle: 'three_quarter_right', clipId: aClip, expression: t >= 9 ? 'senang' : 'netral', pos: aPos, heldProp: { kind: 'tas_belanja', hand: 'left' }, isTalking: t >= 11 },
      { characterId: 'female_std', angle: 'three_quarter_left', clipId: bClip, expression: t >= 9 ? 'senang' : 'netral', pos: bPos, isTalking: t >= 11 },
      ...npcs,
    ];
  } else {
    // D06 Mobil & area parkir: Clear solid-body car, hands grip steering wheel, readable cabin interior!
    const npcPos: [number, number, number] = [2.85, 0.16, -2.35];
    if (t < 3.0) {
      const p = smooth(t / 3.0);
      beatLabel = '0–3 dtk · Pengemudi berjalan ke pintu mobil (A03)';
      actors = [
        { characterId: 'male_adult', angle: 'three_quarter_right', clipId: 'A03', expression: 'netral', pos: [lerp(-2.6, -0.35, p), 0.02, lerp(2.5, 2.15, p)] },
        { characterId: 'female_std', angle: 'three_quarter_left', clipId: 'A01', expression: 'netral', pos: npcPos },
      ];
    } else if (t < 5.0) {
      const p = smooth((t - 3.0) / 2.0);
      carDoorAngle = p * 1.12;
      beatLabel = '3–5 dtk · Pegang gagang & buka pintu berengsel (I07)';
      actors = [
        { characterId: 'male_adult', angle: 'three_quarter_right', clipId: 'A01', armPoseOverride: 'pull_door', expression: 'netral', pos: [-0.35, 0.02, 2.15] },
        { characterId: 'female_std', angle: 'three_quarter_left', clipId: 'A01', expression: 'netral', pos: npcPos },
      ];
      activeContract = {
        actorId: 'male_adult',
        clipId: 'A01',
        targetId: 'pintu_mobil_pengemudi',
        start: 3,
        end: 5,
        hand: 'right',
        anchor: 'handle_hinge_anchor',
        pose: 'open_car_door',
        contactStart: 3.3,
        contactEnd: 4.8,
        attachmentOwner: 'engsel_pintu_mobil',
        stateBefore: 'closed (0°)',
        stateAfter: `open (${Math.round(carDoorAngle * 57.3)}°)`,
        currentPhase: phaseFromProgress((t - 3) / 2),
      };
    } else if (t < 7.0) {
      const p = smooth((t - 5.0) / 2.0);
      carDoorAngle = 1.12;
      beatLabel = '5–7 dtk · Masuk & duduk di kursi pengemudi (A09 / I12)';
      actors = [
        {
          characterId: 'male_adult',
          angle: 'three_quarter_right',
          clipId: 'A09',
          sitOverride: p,
          armPoseOverride: p > 0.6 ? 'steer_wheel' : 'none',
          expression: 'netral',
          pos: [lerp(-0.35, -0.05, p), lerp(0.02, 0.34, p), lerp(2.15, 1.48, p)],
          scaleOverride: lerp(1.0, 0.78, p),
        },
        { characterId: 'female_std', angle: 'three_quarter_left', clipId: 'A01', expression: 'netral', pos: npcPos },
      ];
    } else if (t < 9.0) {
      const p = smooth((t - 7.0) / 2.0);
      carDoorAngle = (1 - p) * 1.12;
      beatLabel = '7–9 dtk · Tutup pintu & kedua tangan memegang kemudi (I07 / I12)';
      actors = [
        {
          characterId: 'male_adult',
          angle: 'three_quarter_right',
          clipId: 'A10',
          sitOverride: 1,
          armPoseOverride: 'steer_wheel',
          expression: 'sinis',
          pos: [-0.05, 0.34, 1.48],
          scaleOverride: 0.78,
        },
        { characterId: 'female_std', angle: 'three_quarter_left', clipId: 'A01', expression: 'netral', pos: npcPos },
      ];
    } else {
      const p = smooth((t - 9.0) / 5.0);
      carX = lerp(0.0, 4.2, p);
      carWheelSpin = -carX / 0.34;
      carDoorAngle = 0;
      beatLabel = '9–14 dtk · Mobil melaju perlahan & roda berputar (I12)';
      actors = [
        {
          characterId: 'male_adult',
          angle: 'three_quarter_right',
          clipId: 'A10',
          sitOverride: 1,
          armPoseOverride: 'steer_wheel',
          expression: 'sinis',
          pos: [carX - 0.05, 0.34, 1.48],
          scaleOverride: 0.78,
        },
        { characterId: 'female_std', angle: 'three_quarter_left', clipId: 'A17', expression: 'senyum_tipis', pos: npcPos },
      ];
      activeContract = {
        actorId: 'male_adult',
        clipId: 'A10',
        targetId: 'mobil_original_01',
        start: 9,
        end: 14,
        hand: 'both',
        anchor: 'car_driver_seat',
        pose: 'steer_wheel',
        contactStart: 9.0,
        contactEnd: 14.0,
        attachmentOwner: 'mobil_original_01.seat',
        stateBefore: 'x = 0.00m (parkir)',
        stateAfter: `x = ${carX.toFixed(2)}m (roda berputar)`,
        currentPhase: phaseFromProgress((t - 9) / 5),
      };
    }
  }

  return {
    actors,
    beatLabel,
    activeContract,
    propStates,
    doorAngle,
    phoneOnTable,
    cupOnTable,
    bookOnDesk,
    screwdriverOnBench,
    boxState,
    trolleyX,
    trolleyWheelSpin,
    carX,
    carDoorAngle,
    carWheelSpin,
  };
}
