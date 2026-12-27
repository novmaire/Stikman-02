import {
  CLOSING_MESSAGE,
  NarrativeBeat,
  STORYBOARD_SCENES,
  VIDEO_SPECS,
  getNarrativeBeatAtTime,
  getSceneAtTime,
} from '../data/storyboard';

export interface RenderOptions {
  showSpeechBubbles: boolean;
  showTopNarrative: boolean;
  narrativeFontScale?: number;
  showWatermark?: boolean;
  narrativeBeats?: NarrativeBeat[];
}

export type CoverVariant = 'snooze_0600' | 'panic_0715' | 'notif_0710';

export interface CoverRenderOptions {
  variant: CoverVariant;
  showTitle?: boolean;
  showSpeechBubble?: boolean;
  showWatermark?: boolean;
}

const W = VIDEO_SPECS.width; // 1080
const H = VIDEO_SPECS.height; // 1920
const OUTLINE = '#0C0E14';

// Palette strictly matching Storyboard_Lima_Menit_Lagi_2.pdf
const PALETTE = {
  // Naya character
  headCream: '#FFF7EA',
  hairBlack: '#161820',
  sageShirt: '#7C9E82',
  sageShirtShade: '#5C7C62',
  trousersGray: '#6E7480',
  trousersShade: '#505662',
  slippers: '#EAE4DA',
  shoesWhite: '#F5F6FA',

  // Bedroom
  wallNavy: '#1F2D4A',
  wallNavyDeep: '#162038',
  floorWood: '#75563E',
  floorWoodShade: '#5B412D',
  bedFrame: '#5C3D28',
  blanketBlue: '#4B78B8',
  blanketBlueShade: '#355A90',
  pillowWhite: '#F5F3EE',
  wardrobeBrown: '#6E4A30',
  wardrobeDark: '#4D3320',
  basketCream: '#C8B08E',
  lampShade: '#F6E0A8',
  lampGlow: '#F6C453',

  // Lighting skies
  skyMorningTop: '#7FBBE9',
  skyMorningBot: '#F6EBD4',
  skyNoonTop: '#56A4E6',
  skyNoonBot: '#E6F2FC',
  skyAfternoonTop: '#5C6C9E',
  skyAfternoonMid: '#E39162',
  skyAfternoonBot: '#F7C988',
  skyNightTop: '#0E1428',
  skyNightBot: '#1E2A48',

  // Bathroom
  tileLight: '#DDE8EC',
  tileLine: '#BACCD3',
  bathroomFloor: '#C4D2D8',
  toothbrushBlue: '#4FA3E0',
  towelWhite: '#FAF8F4',

  // Props
  phoneBlack: '#141720',
  backpackBlack: '#1F232E',
  walletBrown: '#5A3A24',
  busOrange: '#E07A48',
  busCream: '#F7EFE0',
  woodDoor: '#7A5134',
  roadGray: '#3B3F4C',
  sidewalk: '#A9ABB2',
};

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t);
}

function easeInOut(t: number): number {
  const c = clamp(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function easeOutCubic(t: number): number {
  const c = clamp(t);
  return 1 - Math.pow(1 - c, 3);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

// ============================================================================
// EXPRESSIVE FACE & STICKMAN RIG (19 Expressions · 16 Arm Gestures)
// ============================================================================

export type CharacterExpression =
  | 'sleepy'
  | 'drowsy'
  | 'yawning'
  | 'groggy'
  | 'shocked'
  | 'panicked'
  | 'flustered'
  | 'annoyed'
  | 'exhausted'
  | 'teary'
  | 'thinking'
  | 'determined'
  | 'relieved'
  | 'hopeful'
  | 'proud'
  | 'warmSmile'
  | 'joyful'
  | 'smug'
  | 'neutral';

export type ArmMode =
  | 'swing'
  | 'phone'
  | 'reach'
  | 'raiseCall'
  | 'brush'
  | 'wallet'
  | 'droop'
  | 'stretch'
  | 'rubEyes'
  | 'facepalm'
  | 'fistPump'
  | 'hip'
  | 'clasp'
  | 'chest'
  | 'headScratch'
  | 'wave';

interface FaceConfig {
  expression: CharacterExpression;
  time: number;
  headColor?: string;
  talking?: boolean;
  lookX?: number;
  lookY?: number;
  blush?: number;
  sweat?: boolean;
  seedOffset?: number;
}

function drawCharacterFace(ctx: CanvasRenderingContext2D, cfg: FaceConfig): void {
  const {
    expression,
    time,
    headColor = PALETTE.headCream,
    talking = false,
    lookX = 0.2,
    lookY = 0,
    blush = 0,
    sweat = false,
    seedOffset = 0,
  } = cfg;

  const blinkCycle = (time + seedOffset) % 3.4;
  const isBlinking =
    expression !== 'sleepy' &&
    expression !== 'yawning' &&
    expression !== 'shocked' &&
    expression !== 'warmSmile' &&
    expression !== 'joyful' &&
    expression !== 'proud' &&
    blinkCycle > 3.24 &&
    blinkCycle < 3.37;

  const eyeX1 = 10;
  const eyeX2 = 28;
  const eyeY = -4;

  const effectiveBlush = Math.max(
    blush,
    expression === 'warmSmile'
      ? 0.85
      : expression === 'joyful'
        ? 0.9
        : expression === 'proud'
          ? 0.65
          : expression === 'flustered'
            ? 0.72
            : expression === 'hopeful'
              ? 0.45
              : 0
  );

  if (effectiveBlush > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(244, 146, 146, ${0.52 * clamp(effectiveBlush)})`;
    ctx.beginPath();
    ctx.ellipse(2, 10, 9.5, 5.2, 0, 0, Math.PI * 2);
    ctx.ellipse(35, 10, 9.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Graphic expression symbols (sweat drops, ?, !, Z) permanently removed.
  // Emotions are conveyed strictly via eyes, lids, brows, mouth, and posture.
  void sweat;

  const drawOpenEye = (cx: number, cy: number, rx: number, ry: number, lidDrop = 0) => {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.clip();
    const px = cx + clamp(lookX, -1, 1) * (rx * 0.35);
    const py = cy + clamp(lookY, -1, 1) * (ry * 0.35);
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(px, py, Math.min(rx, ry) * 0.54, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(px - 1.4, py - 1.6, 1.4, 0, Math.PI * 2);
    ctx.fill();

    if (lidDrop > 0) {
      ctx.fillStyle = headColor;
      ctx.fillRect(cx - rx - 2, cy - ry - 2, rx * 2 + 4, ry * 2 * lidDrop);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - rx - 1, cy - ry + ry * 2 * lidDrop);
      ctx.lineTo(cx + rx + 1, cy - ry + ry * 2 * lidDrop);
      ctx.stroke();
    }
    ctx.restore();
  };

  ctx.strokeStyle = OUTLINE;
  ctx.fillStyle = OUTLINE;
  ctx.lineWidth = 4.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // EYES
  if (expression === 'sleepy' || isBlinking) {
    ctx.beginPath();
    ctx.moveTo(eyeX1 - 6.5, eyeY + 2);
    ctx.quadraticCurveTo(eyeX1, eyeY + 6, eyeX1 + 6.5, eyeY + 2);
    ctx.moveTo(eyeX2 - 6.5, eyeY + 2);
    ctx.quadraticCurveTo(eyeX2, eyeY + 6, eyeX2 + 6.5, eyeY + 2);
    ctx.stroke();
  } else if (expression === 'yawning') {
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(eyeX1 - 6, eyeY - 2);
    ctx.lineTo(eyeX1 + 5, eyeY + 2);
    ctx.lineTo(eyeX1 - 6, eyeY + 5);
    ctx.moveTo(eyeX2 + 6, eyeY - 2);
    ctx.lineTo(eyeX2 - 5, eyeY + 2);
    ctx.lineTo(eyeX2 + 6, eyeY + 5);
    ctx.stroke();
  } else if (expression === 'warmSmile' || expression === 'joyful' || expression === 'proud') {
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(eyeX1 - 7.5, eyeY + 3);
    ctx.quadraticCurveTo(eyeX1, eyeY - 6.5, eyeX1 + 7.5, eyeY + 3);
    ctx.moveTo(eyeX2 - 7.5, eyeY + 3);
    ctx.quadraticCurveTo(eyeX2, eyeY - 6.5, eyeX2 + 7.5, eyeY + 3);
    ctx.stroke();
  } else if (expression === 'shocked') {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.ellipse(eyeX1, eyeY - 1, 8.2, 9.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(eyeX2, eyeY - 1, 8.2, 9.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(eyeX1 + lookX * 2, eyeY - 1 + lookY * 2, 2.8, 0, Math.PI * 2);
    ctx.arc(eyeX2 + lookX * 2, eyeY - 1 + lookY * 2, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (expression === 'teary') {
    drawOpenEye(eyeX1, eyeY + 1, 6.2, 6.6, 0.28);
    drawOpenEye(eyeX2, eyeY + 1, 6.2, 6.6, 0.28);
    // Natural glassy lower tear sheen and gentle cheek tear stream
    ctx.save();
    const tearDrift = (time * 18 + seedOffset * 7) % 14;
    ctx.fillStyle = 'rgba(135, 206, 245, 0.72)';
    [eyeX1, eyeX2].forEach((ex, i) => {
      const side = i === 0 ? -1 : 1;
      // Watery lower meniscus
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 5.2, 4.8, 1.5, 0, 0, Math.PI);
      ctx.fill();
      // Subtle flowing tear track down cheek
      const trailY = eyeY + 6 + tearDrift * 0.65;
      ctx.strokeStyle = 'rgba(135, 206, 245, 0.68)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ex + side * 2.2, eyeY + 5.5);
      ctx.quadraticCurveTo(ex + side * 3.0, trailY - 3, ex + side * 2.6, trailY + 3.5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(198, 236, 255, 0.88)';
      ctx.beginPath();
      ctx.ellipse(ex + side * 2.6, trailY + 4, 1.8, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  } else if (
    expression === 'drowsy' ||
    expression === 'exhausted' ||
    expression === 'groggy' ||
    expression === 'smug'
  ) {
    drawOpenEye(eyeX1, eyeY + 1, 6.0, 6.0, expression === 'smug' ? 0.42 : 0.58);
    drawOpenEye(eyeX2, eyeY + 1, 6.0, 6.0, expression === 'smug' ? 0.42 : 0.58);
  } else {
    drawOpenEye(eyeX1, eyeY, 6.2, 7.0, expression === 'determined' ? 0.16 : 0);
    drawOpenEye(eyeX2, eyeY, 6.2, 7.0, expression === 'determined' ? 0.16 : 0);
  }

  // EYEBROWS
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.8;
  if (expression === 'shocked' || expression === 'flustered') {
    ctx.beginPath();
    ctx.moveTo(eyeX1 - 7, eyeY - 15);
    ctx.quadraticCurveTo(eyeX1, eyeY - 22, eyeX1 + 7, eyeY - 15);
    ctx.moveTo(eyeX2 - 7, eyeY - 15);
    ctx.quadraticCurveTo(eyeX2, eyeY - 22, eyeX2 + 7, eyeY - 15);
    ctx.stroke();
  } else if (expression === 'panicked' || expression === 'annoyed' || expression === 'determined') {
    ctx.beginPath();
    ctx.moveTo(eyeX1 - 6.5, eyeY - 14);
    ctx.lineTo(eyeX1 + 6, eyeY - 9.5);
    ctx.moveTo(eyeX2 - 6, eyeY - 9.5);
    ctx.lineTo(eyeX2 + 6.5, eyeY - 14);
    ctx.stroke();
  } else if (expression === 'teary') {
    // Raised furrowed inner brows for natural crying sorrow
    ctx.beginPath();
    ctx.moveTo(eyeX1 - 7.5, eyeY - 9.0);
    ctx.quadraticCurveTo(eyeX1 - 1.5, eyeY - 12.0, eyeX1 + 5.5, eyeY - 15.8);
    ctx.moveTo(eyeX2 - 5.5, eyeY - 15.8);
    ctx.quadraticCurveTo(eyeX2 + 1.5, eyeY - 12.0, eyeX2 + 7.5, eyeY - 9.0);
    ctx.stroke();
  } else if (expression === 'exhausted') {
    ctx.beginPath();
    ctx.moveTo(eyeX1 - 6.5, eyeY - 9.5);
    ctx.lineTo(eyeX1 + 5.5, eyeY - 13.5);
    ctx.moveTo(eyeX2 - 5.5, eyeY - 13.5);
    ctx.lineTo(eyeX2 + 6.5, eyeY - 9.5);
    ctx.stroke();
  } else if (
    expression === 'warmSmile' ||
    expression === 'joyful' ||
    expression === 'proud' ||
    expression === 'relieved' ||
    expression === 'hopeful'
  ) {
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(eyeX1 - 7.5, eyeY - 9);
    ctx.quadraticCurveTo(eyeX1, eyeY - 17, eyeX1 + 7.5, eyeY - 9);
    ctx.moveTo(eyeX2 - 7.5, eyeY - 9);
    ctx.quadraticCurveTo(eyeX2, eyeY - 17, eyeX2 + 7.5, eyeY - 9);
    ctx.stroke();
  }

  // MOUTH
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4.0;
  const mouthCX = 19;
  const mouthCY = 15;

  if (talking) {
    const openAmt = 2.6 + Math.abs(Math.sin(time * 16 + seedOffset)) * 5.8;
    ctx.fillStyle = '#C95A5A';
    ctx.beginPath();
    ctx.ellipse(mouthCX, mouthCY + 1, 7.0, openAmt, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'shocked' || expression === 'yawning') {
    ctx.fillStyle = '#C95A5A';
    ctx.beginPath();
    ctx.ellipse(
      mouthCX + 1,
      mouthCY + 2,
      expression === 'yawning' ? 6.4 : 7.2,
      expression === 'yawning' ? 8.2 : 9.2,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'panicked' || expression === 'flustered' || expression === 'groggy') {
    ctx.beginPath();
    ctx.moveTo(mouthCX - 9, mouthCY + 3);
    ctx.quadraticCurveTo(mouthCX - 3, mouthCY - 3, mouthCX + 2, mouthCY + 2);
    ctx.quadraticCurveTo(mouthCX + 7, mouthCY + 5, mouthCX + 10, mouthCY);
    ctx.stroke();
  } else if (expression === 'teary') {
    const tremor = Math.sin(time * 24 + seedOffset) * 0.9;
    ctx.beginPath();
    ctx.moveTo(mouthCX - 8.5, mouthCY + 4.8 + tremor * 0.4);
    ctx.quadraticCurveTo(mouthCX - 2.5, mouthCY - 0.8 - tremor, mouthCX + 2.5, mouthCY + 1.2 + tremor * 0.6);
    ctx.quadraticCurveTo(mouthCX + 6.0, mouthCY + 0.5 - tremor * 0.5, mouthCX + 8.5, mouthCY + 4.8 + tremor * 0.4);
    ctx.stroke();
  } else if (expression === 'annoyed' || expression === 'exhausted') {
    ctx.beginPath();
    ctx.moveTo(mouthCX - 8, mouthCY + 4);
    ctx.quadraticCurveTo(mouthCX, mouthCY - 1.5, mouthCX + 8, mouthCY + 4);
    ctx.stroke();
  } else if (expression === 'sleepy' || expression === 'drowsy') {
    ctx.beginPath();
    ctx.ellipse(mouthCX, mouthCY + 2, 4.2, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (expression === 'joyful') {
    ctx.fillStyle = '#C95A5A';
    ctx.beginPath();
    ctx.moveTo(mouthCX - 10, mouthCY - 1);
    ctx.lineTo(mouthCX + 11, mouthCY - 1);
    ctx.quadraticCurveTo(mouthCX + 1, mouthCY + 14, mouthCX - 10, mouthCY - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (
    expression === 'warmSmile' ||
    expression === 'proud' ||
    expression === 'relieved' ||
    expression === 'hopeful'
  ) {
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(mouthCX - 10.5, mouthCY - 1.5);
    ctx.quadraticCurveTo(mouthCX + 0.5, mouthCY + 11.5, mouthCX + 11.5, mouthCY - 1.5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(mouthCX - 7, mouthCY + 1);
    ctx.quadraticCurveTo(mouthCX, mouthCY + 3.5, mouthCX + 7, mouthCY + 1);
    ctx.stroke();
  }
}

interface NayaPose {
  x: number;
  y: number;
  scale?: number;
  facing?: 1 | -1;
  walkPhase?: number;
  strideAmp?: number;
  lean?: number;
  bend?: number;
  headTilt?: number;
  expression?: CharacterExpression;
  time?: number;
  talking?: boolean;
  lookX?: number;
  lookY?: number;
  blush?: number;
  sweat?: boolean;
  leftArmMode?: ArmMode;
  rightArmMode?: ArmMode;
  wearingBackpack?: boolean;
  wearingSneakers?: boolean;
  holdingPhone?: boolean;
  holdingWallet?: boolean;
  holdingToothbrush?: boolean;
}

function drawNaya(ctx: CanvasRenderingContext2D, pose: NayaPose): void {
  const {
    x,
    y,
    scale = 1,
    facing = 1,
    walkPhase = 0,
    strideAmp = 0,
    lean = 0,
    bend = 0,
    headTilt = 0,
    expression = 'neutral',
    time = 0,
    talking = false,
    lookX = 0.2,
    lookY = 0,
    blush = 0,
    sweat = false,
    leftArmMode = 'swing',
    rightArmMode = 'swing',
    wearingBackpack = false,
    wearingSneakers = false,
    holdingPhone = false,
    holdingWallet = false,
    holdingToothbrush = false,
  } = pose;

  const lineW = 7.5;
  const headR = 46;
  const torsoLen = 112;
  const legLen = 118;
  const breathY = Math.sin(time * 2.8) * 3;
  const bobY = Math.abs(Math.sin(walkPhase)) * strideAmp * 9;
  const hipX = 0;
  const hipY = -legLen - bobY + breathY;
  const shoeColor = wearingSneakers ? PALETTE.shoesWhite : PALETTE.slippers;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ground shadow
  ctx.fillStyle = 'rgba(10, 12, 20, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 46, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  const backLegAngle = Math.sin(walkPhase) * 0.56 * strideAmp;
  const frontLegAngle = -Math.sin(walkPhase) * 0.56 * strideAmp;

  const drawLeg = (angle: number, isFront: boolean) => {
    const kneeLen = legLen * 0.52;
    const shinLen = legLen * 0.5;
    const kx = hipX + Math.sin(angle) * kneeLen;
    const ky = hipY + Math.cos(angle) * kneeLen;
    const footLift = Math.max(0, Math.sin(angle * 1.4)) * strideAmp * 16;
    const ax = kx + Math.sin(angle * 0.65) * shinLen;
    const ay = Math.min(0, ky + Math.cos(angle * 0.65) * shinLen - footLift);

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(hipX + (isFront ? 4 : -4), hipY + 2);
    ctx.lineTo(kx, ky);
    ctx.lineTo(ax, ay - 6);
    ctx.stroke();

    ctx.strokeStyle = isFront ? PALETTE.trousersGray : PALETTE.trousersShade;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(hipX + (isFront ? 4 : -4), hipY + 2);
    ctx.lineTo(kx, ky);
    ctx.lineTo(ax, ay - 6);
    ctx.stroke();

    ctx.fillStyle = shoeColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(ax - 12, ay - 10);
    ctx.lineTo(ax + 24, ay - 6);
    ctx.quadraticCurveTo(ax + 32, ay + 4, ax + 22, ay + 6);
    ctx.lineTo(ax - 14, ay + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  drawLeg(backLegAngle, false);

  const torsoAngle = lean + bend * 0.6;
  const shoulderX = hipX + Math.sin(torsoAngle) * torsoLen;
  const shoulderY = hipY - Math.cos(torsoAngle) * torsoLen + breathY * 0.5;
  const headX = shoulderX + Math.sin(torsoAngle) * (headR + 6);
  const headY = shoulderY - Math.cos(torsoAngle) * (headR + 6);

  // Optional Black Backpack behind torso
  if (wearingBackpack) {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(torsoAngle);
    ctx.fillStyle = PALETTE.backpackBlack;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 7;
    drawRoundedRect(ctx, -56, -torsoLen + 20, 34, 86, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#313646';
    drawRoundedRect(ctx, -50, -torsoLen + 56, 20, 34, 6);
    ctx.fill();
    ctx.restore();
  }

  const resolveArm = (mode: ArmMode, isLeft: boolean) => {
    const sign = isLeft ? -1 : 1;
    const swingAng = isLeft
      ? -Math.sin(walkPhase) * 0.48 * strideAmp + 0.1
      : Math.sin(walkPhase) * 0.48 * strideAmp;
    let elbowX = shoulderX + sign * 9;
    let elbowY = shoulderY + 48;
    let handX = shoulderX + Math.sin(swingAng) * 88;
    let handY = shoulderY + Math.cos(swingAng) * 88;

    if (mode === 'phone') {
      elbowX = shoulderX + 26;
      elbowY = shoulderY + 44;
      handX = shoulderX + 60;
      handY = shoulderY + 10;
    } else if (mode === 'brush') {
      const scrub = Math.sin(time * 22) * 8;
      elbowX = shoulderX + 34;
      elbowY = shoulderY + 18;
      handX = headX + 34 + scrub;
      handY = headY + 12;
    } else if (mode === 'raiseCall') {
      elbowX = shoulderX + 34;
      elbowY = shoulderY - 24;
      handX = shoulderX + 66;
      handY = shoulderY - 68 + Math.sin(time * 10) * 6;
    } else if (mode === 'reach') {
      elbowX = shoulderX + 34;
      elbowY = shoulderY + 26;
      handX = shoulderX + 80;
      handY = shoulderY + 14;
    } else if (mode === 'wallet') {
      elbowX = shoulderX + 24;
      elbowY = shoulderY + 42;
      handX = shoulderX + 56;
      handY = shoulderY + 18;
    } else if (mode === 'droop') {
      elbowX = shoulderX + 6;
      elbowY = shoulderY + 52;
      handX = shoulderX + 12;
      handY = shoulderY + 96;
    } else if (mode === 'stretch') {
      elbowX = shoulderX + sign * 24;
      elbowY = shoulderY - 38;
      handX = shoulderX + sign * 18 + 6;
      handY = shoulderY - 96;
    } else if (mode === 'rubEyes') {
      elbowX = shoulderX + 34;
      elbowY = shoulderY + 6;
      handX = headX + 16;
      handY = headY + 4;
    } else if (mode === 'facepalm') {
      elbowX = shoulderX + 34;
      elbowY = shoulderY + 8;
      handX = headX + 12;
      handY = headY - 4;
    } else if (mode === 'fistPump') {
      elbowX = shoulderX + 38;
      elbowY = shoulderY + 4;
      handX = shoulderX + 54;
      handY = shoulderY - 42;
    } else if (mode === 'hip') {
      elbowX = shoulderX - 28;
      elbowY = shoulderY + 42;
      handX = hipX - 18;
      handY = hipY - 8;
    } else if (mode === 'clasp') {
      elbowX = shoulderX + (isLeft ? 10 : -4);
      elbowY = shoulderY + 54;
      handX = shoulderX + 12;
      handY = shoulderY + 84;
    } else if (mode === 'chest') {
      elbowX = shoulderX + 24;
      elbowY = shoulderY + 46;
      handX = shoulderX + 8;
      handY = shoulderY + 34;
    } else if (mode === 'headScratch') {
      elbowX = shoulderX - 32;
      elbowY = shoulderY - 8;
      handX = headX - 18;
      handY = headY - 12;
    } else if (mode === 'wave') {
      elbowX = shoulderX + 36;
      elbowY = shoulderY - 18;
      handX = shoulderX + 62 + Math.sin(time * 10) * 14;
      handY = shoulderY - 66;
    }

    return { elbowX, elbowY, handX, handY };
  };

  // Back arm
  const backArm = resolveArm(leftArmMode, true);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY + 14);
  ctx.lineTo(backArm.elbowX, backArm.elbowY);
  ctx.lineTo(backArm.handX, backArm.handY);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.sageShirtShade;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY + 14);
  ctx.lineTo(backArm.elbowX, backArm.elbowY);
  ctx.lineTo(backArm.handX, backArm.handY);
  ctx.stroke();

  ctx.fillStyle = PALETTE.headCream;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(backArm.handX, backArm.handY, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawLeg(frontLegAngle, true);

  // Oversized Sage Green T-shirt torso
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(torsoAngle);
  ctx.fillStyle = PALETTE.sageShirt;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.moveTo(-36, 20);
  ctx.lineTo(-32, -torsoLen + 14);
  ctx.quadraticCurveTo(0, -torsoLen - 6, 32, -torsoLen + 14);
  ctx.lineTo(36, 20);
  ctx.quadraticCurveTo(0, 26, -36, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Collar detail
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(4, -torsoLen + 14, 13, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Backpack straps
  if (wearingBackpack) {
    ctx.strokeStyle = PALETTE.backpackBlack;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-22, -torsoLen + 10);
    ctx.lineTo(-14, 14);
    ctx.stroke();
  }
  ctx.restore();

  // Head with shoulder-length black hair
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headTilt + torsoAngle * 0.25);

  // Hair back
  ctx.fillStyle = PALETTE.hairBlack;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(-headR + 4, -8);
  ctx.quadraticCurveTo(-headR - 14, 24, -headR - 8, 56);
  ctx.quadraticCurveTo(-22, 62, -6, 50);
  ctx.lineTo(12, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Round cream-white head
  ctx.fillStyle = PALETTE.headCream;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bangs & side hair cap
  ctx.fillStyle = PALETTE.hairBlack;
  ctx.beginPath();
  ctx.moveTo(-headR - 2, 10);
  ctx.arc(0, -2, headR + 2, Math.PI * 1.05, Math.PI * 1.98);
  ctx.quadraticCurveTo(headR - 6, -24, 20, -28);
  ctx.quadraticCurveTo(4, -22, -10, -26);
  ctx.quadraticCurveTo(-28, -20, -headR + 2, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawCharacterFace(ctx, {
    expression,
    time,
    talking,
    lookX,
    lookY,
    blush,
    sweat,
    seedOffset: 0.4,
  });
  ctx.restore();

  // Foreground right arm (oversized short sleeve)
  const frontArm = resolveArm(rightArmMode, false);
  const sleeveX = lerp(shoulderX, frontArm.elbowX, 0.72);
  const sleeveY = lerp(shoulderY + 14, frontArm.elbowY, 0.72);

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(sleeveX, sleeveY);
  ctx.lineTo(frontArm.elbowX, frontArm.elbowY);
  ctx.lineTo(frontArm.handX, frontArm.handY);
  ctx.stroke();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY + 14);
  ctx.lineTo(sleeveX, sleeveY);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.sageShirt;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY + 14);
  ctx.lineTo(sleeveX, sleeveY);
  ctx.stroke();

  ctx.fillStyle = PALETTE.headCream;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(frontArm.handX, frontArm.handY, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (holdingPhone) {
    ctx.save();
    ctx.translate(frontArm.handX + 10, frontArm.handY - 12);
    ctx.rotate(0.22);
    ctx.fillStyle = PALETTE.phoneBlack;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, -16, -28, 32, 56, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D7E8FF';
    drawRoundedRect(ctx, -12, -22, 24, 44, 3);
    ctx.fill();
    ctx.restore();
  } else if (holdingWallet) {
    ctx.save();
    ctx.translate(frontArm.handX + 14, frontArm.handY - 2);
    ctx.rotate(-0.15);
    ctx.fillStyle = PALETTE.walletBrown;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, -20, -14, 40, 28, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F6C453';
    ctx.beginPath();
    ctx.arc(8, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (holdingToothbrush) {
    ctx.save();
    ctx.translate(frontArm.handX + 12, frontArm.handY - 4);
    ctx.rotate(-0.35);
    ctx.fillStyle = PALETTE.toothbrushBlue;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    drawRoundedRect(ctx, -28, -5, 56, 10, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-30, -12, 16, 8);
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// DETAILED 2D ILLUSTRATED BACKGROUNDS
// ============================================================================

function drawSmartphoneClockInsert(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  clockText: string,
  options: {
    ringing?: boolean;
    alarmLabel?: string;
    showNotif?: boolean;
    urgent?: boolean;
    time?: number;
  } = {}
): void {
  const { ringing = false, alarmLabel = 'ALARM PAGI', showNotif = false, urgent = false, time = 0 } = options;
  ctx.save();
  const shake = ringing ? Math.sin(time * 42) * 8 : 0;
  ctx.translate(x + shake, y);
  ctx.scale(scale, scale);

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  drawRoundedRect(ctx, -205, -335, 420, 690, 48);
  ctx.fill();

  // Phone body
  ctx.fillStyle = PALETTE.phoneBlack;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, -210, -350, 420, 700, 46);
  ctx.fill();
  ctx.stroke();

  // Screen
  const scrGrad = ctx.createLinearGradient(0, -320, 0, 320);
  if (urgent) {
    scrGrad.addColorStop(0, '#3D151B');
    scrGrad.addColorStop(1, '#1A0B10');
  } else {
    scrGrad.addColorStop(0, '#1D2C4D');
    scrGrad.addColorStop(1, '#111829');
  }
  ctx.fillStyle = scrGrad;
  drawRoundedRect(ctx, -186, -322, 372, 644, 32);
  ctx.fill();

  // Notch
  ctx.fillStyle = '#0A0C12';
  drawRoundedRect(ctx, -64, -310, 128, 26, 13);
  ctx.fill();

  // Clock digits
  ctx.fillStyle = urgent ? '#FF6B5B' : '#FFFFFF';
  ctx.font = '700 104px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clockText, 0, -90);

  // Alarm badge
  ctx.fillStyle = urgent ? 'rgba(255, 107, 91, 0.2)' : 'rgba(246, 196, 83, 0.16)';
  ctx.strokeStyle = urgent ? '#FF6B5B' : '#F6C453';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -135, -18, 270, 52, 26);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = urgent ? '#FFC4BC' : '#F6C453';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(alarmLabel, 0, 9);

  // Notification popup card
  if (showNotif) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    drawRoundedRect(ctx, -156, 76, 312, 118, 20);
    ctx.fill();
    ctx.fillStyle = '#1B2234';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('3 Pesan Baru · Grup', -132, 114);
    ctx.fillStyle = '#535B70';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('“Cek sebentar yuk...”', -132, 152);
  } else if (ringing) {
    // Snooze button
    ctx.fillStyle = '#F6C453';
    drawRoundedRect(ctx, -125, 118, 250, 74, 37);
    ctx.fill();
    ctx.fillStyle = '#0B0D14';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TUNDA 5 MENIT', 0, 156);
  }

  // Ring waves outside phone
  if (ringing) {
    const pulse = (time * 3.5) % 1;
    ctx.strokeStyle = `rgba(246, 196, 83, ${1 - pulse})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(-215, -240, 26 + pulse * 44, Math.PI * 0.7, Math.PI * 1.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(215, -240, 26 + pulse * 44, -Math.PI * 0.3, Math.PI * 0.3);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBedroomBackground(
  ctx: CanvasRenderingContext2D,
  groundY: number,
  options: {
    mode: 'morning' | 'timelapse' | 'bright' | 'night';
    sunProgress?: number; // 0..1
    lampOn?: boolean;
    phoneClock?: string;
    blanketState?: 'covered' | 'thrown' | 'neat';
    showBackpackReady?: boolean;
  }
): void {
  const {
    mode,
    sunProgress = 0.25,
    lampOn = false,
    phoneClock = '06:00',
    blanketState = 'covered',
    showBackpackReady = false,
  } = options;

  // Navy wall (consistent across Scenes 01, 02, 03, 07, 08)
  ctx.fillStyle = mode === 'night' ? PALETTE.wallNavyDeep : PALETTE.wallNavy;
  ctx.fillRect(0, 0, W, groundY);

  // Wooden baseboard & floor
  ctx.fillStyle = '#3C2A1E';
  ctx.fillRect(0, groundY - 26, W, 26);
  ctx.fillStyle = mode === 'night' ? '#463324' : PALETTE.floorWood;
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.strokeStyle = PALETTE.floorWoodShade;
  ctx.lineWidth = 4;
  for (let fx = 0; fx < W; fx += 140) {
    ctx.beginPath();
    ctx.moveTo(fx, groundY);
    ctx.lineTo(fx - 70, H);
    ctx.stroke();
  }

  // Curtained Window showing sky progression
  const wx = 120;
  const wy = 470;
  const ww = 340;
  const wh = 400;
  ctx.save();
  drawRoundedRect(ctx, wx, wy, ww, wh, 12);
  ctx.clip();

  const skyGrad = ctx.createLinearGradient(0, wy, 0, wy + wh);
  if (mode === 'night') {
    skyGrad.addColorStop(0, PALETTE.skyNightTop);
    skyGrad.addColorStop(1, PALETTE.skyNightBot);
  } else if (mode === 'bright') {
    skyGrad.addColorStop(0, PALETTE.skyNoonTop);
    skyGrad.addColorStop(1, PALETTE.skyNoonBot);
  } else {
    skyGrad.addColorStop(0, PALETTE.skyMorningTop);
    skyGrad.addColorStop(1, PALETTE.skyMorningBot);
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(wx, wy, ww, wh);

  if (mode === 'night') {
    // Crescent moon & stars
    ctx.fillStyle = '#FFF7D6';
    ctx.beginPath();
    ctx.arc(wx + 240, wy + 110, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.skyNightTop;
    ctx.beginPath();
    ctx.arc(wx + 252, wy + 102, 28, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const sunY = lerp(wy + 310, wy + 90, sunProgress);
    const sunX = lerp(wx + 110, wx + 225, sunProgress);
    ctx.fillStyle = 'rgba(255, 224, 120, 0.35)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE484';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Window frame & curtains
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 8;
  ctx.strokeRect(wx, wy, ww, wh);
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh / 2);
  ctx.lineTo(wx + ww, wy + wh / 2);
  ctx.stroke();

  ctx.fillStyle = '#E6E1D6';
  ctx.fillRect(wx - 22, wy - 10, 48, wh + 22);
  ctx.strokeRect(wx - 22, wy - 10, 48, wh + 22);
  ctx.fillRect(wx + ww - 26, wy - 10, 48, wh + 22);
  ctx.strokeRect(wx + ww - 26, wy - 10, 48, wh + 22);

  // Soft sunbeam wash into room
  if (mode !== 'night') {
    const beamAlpha = mode === 'bright' ? 0.16 : 0.1;
    ctx.fillStyle = `rgba(255, 240, 190, ${beamAlpha})`;
    ctx.beginPath();
    ctx.moveTo(wx, wy + wh);
    ctx.lineTo(wx + ww, wy + wh);
    ctx.lineTo(wx + ww + 320, groundY + 180);
    ctx.lineTo(wx + 60, groundY + 180);
    ctx.closePath();
    ctx.fill();
  }

  // Brown wooden wardrobe on right
  ctx.fillStyle = PALETTE.wardrobeBrown;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 8;
  ctx.fillRect(720, groundY - 620, 260, 620);
  ctx.strokeRect(720, groundY - 620, 260, 620);
  ctx.beginPath();
  ctx.moveTo(850, groundY - 620);
  ctx.lineTo(850, groundY);
  ctx.stroke();
  ctx.fillStyle = '#E6B85C';
  ctx.beginPath();
  ctx.arc(828, groundY - 310, 8, 0, Math.PI * 2);
  ctx.arc(872, groundY - 310, 8, 0, Math.PI * 2);
  ctx.fill();

  // Laundry basket
  ctx.fillStyle = PALETTE.basketCream;
  drawRoundedRect(ctx, 620, groundY - 115, 86, 115, 14);
  ctx.fill();
  ctx.stroke();

  // Nightstand table beside bed
  const nx = 66;
  const ny = groundY - 185;
  ctx.fillStyle = PALETTE.wardrobeDark;
  ctx.fillRect(nx, ny, 148, 185);
  ctx.strokeRect(nx, ny, 148, 185);

  // Night Lamp on nightstand
  if (lampOn) {
    const glow = ctx.createRadialGradient(nx + 72, ny - 90, 12, nx + 72, ny - 90, 280);
    glow.addColorStop(0, 'rgba(246, 196, 83, 0.5)');
    glow.addColorStop(1, 'rgba(246, 196, 83, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(nx - 210, ny - 370, 560, 560);
  }
  ctx.fillStyle = '#333A48';
  ctx.fillRect(nx + 58, ny - 54, 14, 54);
  ctx.fillStyle = lampOn ? '#FFE694' : '#9B9486';
  ctx.beginPath();
  ctx.moveTo(nx + 32, ny - 50);
  ctx.lineTo(nx + 98, ny - 50);
  ctx.lineTo(nx + 82, ny - 102);
  ctx.lineTo(nx + 48, ny - 102);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Black smartphone on nightstand with mini readable clock
  ctx.fillStyle = PALETTE.phoneBlack;
  drawRoundedRect(ctx, nx + 102, ny - 46, 38, 46, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#DCEEFF';
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(phoneClock, nx + 121, ny - 21);

  // Single bed with blue blanket & white pillow
  const bx = 220;
  const by = groundY - 220;
  const bw = 420;
  // Headboard
  ctx.fillStyle = PALETTE.bedFrame;
  ctx.fillRect(bx - 12, by - 95, 34, 295);
  ctx.strokeRect(bx - 12, by - 95, 34, 295);
  // Mattress
  ctx.fillStyle = PALETTE.pillowWhite;
  ctx.fillRect(bx + 18, by + 58, bw - 18, 86);
  ctx.strokeRect(bx + 18, by + 58, bw - 18, 86);
  // White pillow
  ctx.fillStyle = PALETTE.pillowWhite;
  drawRoundedRect(ctx, bx + 28, by + 18, 120, 52, 20);
  ctx.fill();
  ctx.stroke();
  // Blue blanket
  ctx.fillStyle = PALETTE.blanketBlue;
  if (blanketState === 'covered') {
    drawRoundedRect(ctx, bx + 115, by + 26, bw - 110, 120, 26);
    ctx.fill();
    ctx.stroke();
  } else if (blanketState === 'thrown') {
    ctx.beginPath();
    ctx.moveTo(bx + 260, by + 120);
    ctx.quadraticCurveTo(bx + 360, by - 12, bx + 440, by + 68);
    ctx.lineTo(bx + 445, by + 148);
    ctx.lineTo(bx + 250, by + 148);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    drawRoundedRect(ctx, bx + 145, by + 48, bw - 140, 96, 18);
    ctx.fill();
    ctx.stroke();
  }
  // Wooden base
  ctx.fillStyle = PALETTE.bedFrame;
  ctx.fillRect(bx, by + 144, bw, 76);
  ctx.strokeRect(bx, by + 144, bw, 76);

  // Ready black backpack near wardrobe for Scene 07
  if (showBackpackReady) {
    ctx.fillStyle = PALETTE.backpackBlack;
    drawRoundedRect(ctx, 900, groundY - 125, 86, 125, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#313748';
    drawRoundedRect(ctx, 916, groundY - 72, 54, 48, 10);
    ctx.fill();
  }
}

function drawBathroomBackground(ctx: CanvasRenderingContext2D, groundY: number, time: number): void {
  ctx.fillStyle = PALETTE.tileLight;
  ctx.fillRect(0, 0, W, groundY);
  ctx.strokeStyle = PALETTE.tileLine;
  ctx.lineWidth = 3;
  for (let gx = 0; gx < W; gx += 120) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, groundY);
    ctx.stroke();
  }
  for (let gy = 0; gy < groundY; gy += 120) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  ctx.fillStyle = PALETTE.bathroomFloor;
  ctx.fillRect(0, groundY, W, H - groundY);

  // Mirror
  ctx.fillStyle = '#B8E0F0';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 8;
  drawRoundedRect(ctx, 520, 620, 320, 390, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.moveTo(548, 860);
  ctx.lineTo(740, 636);
  ctx.lineTo(790, 636);
  ctx.lineTo(598, 860);
  ctx.closePath();
  ctx.fill();

  // Sink & faucet
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, 510, groundY - 260, 340, 90, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(640, groundY - 170, 80, 170);
  ctx.strokeRect(640, groundY - 170, 80, 170);
  // Water stream
  const splashW = 10 + Math.sin(time * 24) * 3;
  ctx.fillStyle = '#7FD0FF';
  ctx.fillRect(675 - splashW / 2, groundY - 310, splashW, 65);

  // White towel rack on left
  ctx.fillStyle = PALETTE.towelWhite;
  drawRoundedRect(ctx, 130, 880, 120, 240, 10);
  ctx.fill();
  ctx.stroke();
}

function drawEntrywayBackground(ctx: CanvasRenderingContext2D, groundY: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, PALETTE.skyMorningTop);
  sky.addColorStop(1, PALETTE.skyMorningBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, groundY);

  // House facade
  ctx.fillStyle = '#F2EBDC';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 8;
  ctx.fillRect(0, 560, 480, groundY - 560);
  ctx.strokeRect(0, 560, 480, groundY - 560);

  // Wooden front door
  ctx.fillStyle = PALETTE.woodDoor;
  ctx.fillRect(140, groundY - 490, 220, 490);
  ctx.strokeRect(140, groundY - 490, 220, 490);
  ctx.fillStyle = '#E6B85C';
  ctx.beginPath();
  ctx.arc(325, groundY - 245, 11, 0, Math.PI * 2);
  ctx.fill();

  // Small table inside/by doorway with dark brown wallet prop when visible
  ctx.fillStyle = PALETTE.wardrobeDark;
  ctx.fillRect(420, groundY - 170, 150, 28);
  ctx.strokeRect(420, groundY - 170, 150, 28);
  ctx.fillRect(435, groundY - 142, 20, 142);
  ctx.fillRect(535, groundY - 142, 20, 142);

  // Sidewalk
  ctx.fillStyle = PALETTE.sidewalk;
  ctx.fillRect(0, groundY, W, H - groundY);
}

function drawBusStopBackground(ctx: CanvasRenderingContext2D, groundY: number): void {
  // Warm sore sunset gradient (pagi -> sore -> malam harmony!)
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, PALETTE.skyAfternoonTop);
  sky.addColorStop(0.55, PALETTE.skyAfternoonMid);
  sky.addColorStop(1, PALETTE.skyAfternoonBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, groundY);

  // Low warm sun
  ctx.fillStyle = 'rgba(255, 222, 160, 0.35)';
  ctx.beginPath();
  ctx.arc(780, 940, 140, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFE8B0';
  ctx.beginPath();
  ctx.arc(780, 940, 74, 0, Math.PI * 2);
  ctx.fill();

  // City skyline silhouettes
  ctx.fillStyle = '#4B506B';
  const buildings = [
    [40, 920, 130, 490],
    [190, 820, 150, 590],
    [380, 980, 110, 430],
    [600, 860, 140, 550],
    [820, 940, 180, 470],
  ];
  for (const [bx, by, bw, bh] of buildings) {
    ctx.fillRect(bx, by, bw, bh);
  }

  // Sidewalk & road
  ctx.fillStyle = PALETTE.sidewalk;
  ctx.fillRect(0, groundY - 40, W, 64);
  ctx.fillStyle = PALETTE.roadGray;
  ctx.fillRect(0, groundY + 24, W, H - groundY - 24);
  ctx.fillStyle = '#E8DFC8';
  for (let dx = 40; dx < W; dx += 180) {
    ctx.fillRect(dx, groundY + 130, 95, 14);
  }

  // Bus Stop Shelter & Bench
  ctx.fillStyle = '#334059';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 7;
  ctx.fillRect(105, groundY - 420, 320, 26);
  ctx.strokeRect(105, groundY - 420, 320, 26);
  ctx.fillRect(128, groundY - 394, 18, 354);
  ctx.fillRect(382, groundY - 394, 18, 354);
  // Bench
  ctx.fillStyle = PALETTE.wardrobeBrown;
  drawRoundedRect(ctx, 165, groundY - 115, 200, 28, 8);
  ctx.fill();
  ctx.stroke();

  // Bus stop pole sign
  ctx.fillStyle = '#4B5568';
  ctx.fillRect(490, groundY - 450, 16, 410);
  ctx.fillStyle = '#F6C453';
  ctx.beginPath();
  ctx.arc(498, groundY - 465, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = OUTLINE;
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BUS', 498, groundY - 465);
}

function drawCityBus(ctx: CanvasRenderingContext2D, x: number, groundY: number): void {
  ctx.save();
  ctx.translate(x, groundY + 12);
  ctx.fillStyle = PALETTE.busCream;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 8;
  drawRoundedRect(ctx, 0, -255, 420, 210, 24);
  ctx.fill();
  ctx.stroke();

  // Orange stripe
  ctx.fillStyle = PALETTE.busOrange;
  ctx.fillRect(6, -125, 408, 60);
  ctx.strokeRect(6, -125, 408, 60);

  // Windows
  ctx.fillStyle = '#9CD1EB';
  for (let wx = 26; wx < 360; wx += 90) {
    drawRoundedRect(ctx, wx, -222, 68, 76, 8);
    ctx.fill();
    ctx.stroke();
  }

  // Wheels
  ctx.fillStyle = '#1E222B';
  for (const cx of [90, 330]) {
    ctx.beginPath();
    ctx.arc(cx, -40, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C9CDD8';
    ctx.beginPath();
    ctx.arc(cx, -40, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E222B';
  }
  ctx.restore();
}

// ============================================================================
// OVERLAYS: SPEECH BUBBLE, TOP NARRATIVE BADGE & WATERMARK
// ============================================================================

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  text: string,
  alpha = 1
): void {
  ctx.save();
  ctx.globalAlpha = clamp(alpha);
  ctx.font = '600 31px "Plus Jakarta Sans", sans-serif';
  const paddingX = 28;
  const paddingY = 18;
  const lines = wrapTextLines(ctx, text, 500);
  const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 190);
  const lineH = 40;
  const boxW = Math.max(maxLineW + paddingX * 2, 240);
  const boxH = lines.length * lineH + paddingY * 2;

  const bx = clamp(anchorX - boxW / 2, 46, W - boxW - 46);
  const by = clamp(anchorY - boxH - 28, 120, H - boxH - 260);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  drawRoundedRect(ctx, bx + 6, by + 8, boxW, boxH, 26);
  ctx.fill();

  ctx.fillStyle = '#FFFDF8';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, bx, by, boxW, boxH, 26);
  ctx.fill();
  ctx.stroke();

  const tailX = clamp(anchorX, bx + 42, bx + boxW - 42);
  ctx.beginPath();
  ctx.moveTo(tailX - 16, by + boxH - 3);
  ctx.lineTo(tailX, by + boxH + 24);
  ctx.lineTo(tailX + 18, by + boxH - 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(tailX - 18, by + boxH - 8, 38, 10);

  ctx.fillStyle = OUTLINE;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, bx + boxW / 2, by + paddingY + lineH * (idx + 0.5));
  });

  ctx.restore();
}

function drawTopNarrativeCaption(
  ctx: CanvasRenderingContext2D,
  condition: string,
  segments: { text: string; highlight?: boolean }[],
  t: number,
  start: number,
  end: number,
  isLightBackdrop: boolean,
  fontScale = 1.0
): void {
  const fadeIn = easeOutCubic(clamp((t - start) / 0.08));
  const fadeOut = clamp((end - t) / 0.1);
  const alpha = Math.min(fadeIn, fadeOut);
  if (alpha <= 0.02) return;

  const scale = clamp(fontScale, 0.72, 1.32);

  ctx.save();
  ctx.globalAlpha = alpha;

  const scrimH = 530;
  const scrim = ctx.createLinearGradient(0, 0, 0, scrimH);
  scrim.addColorStop(0, isLightBackdrop ? 'rgba(14, 12, 10, 0.56)' : 'rgba(4, 6, 12, 0.64)');
  scrim.addColorStop(0.68, isLightBackdrop ? 'rgba(14, 12, 10, 0.34)' : 'rgba(4, 6, 12, 0.36)');
  scrim.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, scrimH);

  const pillFontSize = Math.round(20 * (0.85 + 0.15 * scale));
  ctx.font = `700 ${pillFontSize}px "Plus Jakarta Sans", sans-serif`;
  const spacedLabel = condition.toUpperCase().split('').join(' ').replace(/\s{3}/g, '   ');
  const labelW = ctx.measureText(spacedLabel).width;
  const pillW = Math.min(W - 120, labelW + 52);
  const pillH = Math.round(44 * (0.88 + 0.12 * scale));
  const pillX = (W - pillW) / 2;
  const pillY = 262 + (1 - fadeIn) * 4;

  ctx.fillStyle = 'rgba(20, 15, 7, 0.90)';
  ctx.strokeStyle = '#E5B454';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F2BA59';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spacedLabel, W / 2, pillY + pillH / 2 + 1);

  const mainFontSize = Math.round(40 * scale);
  ctx.font = `600 ${mainFontSize}px "Fraunces", Georgia, serif`;
  const maxLineW = W - 136;

  const tokens: { word: string; highlight: boolean }[] = [];
  for (const seg of segments) {
    const parts = seg.text.split(/(\s+)/);
    for (const p of parts) {
      if (p.length > 0 && !/^\s+$/.test(p)) {
        tokens.push({ word: p, highlight: Boolean(seg.highlight) });
      }
    }
  }

  const lines: { word: string; highlight: boolean }[][] = [];
  let curLine: { word: string; highlight: boolean }[] = [];
  let curW = 0;
  const spaceW = ctx.measureText(' ').width;

  for (const tok of tokens) {
    const w = ctx.measureText(tok.word).width;
    const nextW = curLine.length === 0 ? w : curW + spaceW + w;
    if (nextW > maxLineW && curLine.length > 0) {
      lines.push(curLine);
      curLine = [tok];
      curW = w;
    } else {
      curLine.push(tok);
      curW = nextW;
    }
  }
  if (curLine.length > 0) lines.push(curLine);

  const lineHeight = Math.round(mainFontSize * 1.32);
  const startTextY = pillY + pillH + Math.round(44 * (0.85 + 0.15 * scale));

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;

  lines.forEach((lineTokens, li) => {
    const widths = lineTokens.map((tk) => ctx.measureText(tk.word).width);
    const totalLineW =
      widths.reduce((acc, v) => acc + v, 0) + spaceW * Math.max(0, lineTokens.length - 1);
    let drawX = (W - totalLineW) / 2;
    const drawY = startTextY + li * lineHeight;

    lineTokens.forEach((tk, wi) => {
      ctx.fillStyle = tk.highlight ? '#F2BA59' : '#FFFFFF';
      ctx.fillText(tk.word, drawX, drawY);
      drawX += widths[wi] + spaceW;
    });
  });

  ctx.restore();
}

function drawCornerWatermark(
  ctx: CanvasRenderingContext2D,
  t: number,
  isLightBackdrop: boolean
): void {
  let endFade = 1;
  if (t > 61.3) {
    endFade = 1 - easeInOut(clamp((t - 61.3) / 1.55));
  }
  if (endFade <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = 0.78 * endFade;
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = isLightBackdrop ? '#FFFDF8' : '#F2F3F7';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('@serasaanim', W - 64, H - 295);
  ctx.restore();
}

// ============================================================================
// SCENE RENDERERS (Scenes 01 - 08 · 00:00 - 01:03)
// ============================================================================

function renderScene01(ctx: CanvasRenderingContext2D, t: number, showBubbles: boolean): void {
  const groundY = 1410;
  const dlg = STORYBOARD_SCENES[0].dialogs[0];
  const showDlg = showBubbles && t >= dlg.start && t <= dlg.end;

  drawBedroomBackground(ctx, groundY, {
    mode: 'morning',
    sunProgress: 0.12,
    phoneClock: '06:00',
    blanketState: 'covered',
  });

  if (t >= 1.6 && t < 3.6) {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.65)';
    ctx.fillRect(0, 0, W, H);
    drawSmartphoneClockInsert(ctx, W / 2, 1040, 1.05, '06:00', {
      ringing: true,
      alarmLabel: 'ALARM PAGI',
      time: t,
    });
  } else {
    drawNaya(ctx, {
      x: 420,
      y: groundY + 12,
      scale: 1.56,
      facing: -1,
      expression: t < 4.2 ? 'drowsy' : 'sleepy',
      time: t,
      talking: showDlg,
      leftArmMode: 'droop',
      rightArmMode: t < 4.4 ? 'reach' : 'rubEyes',
    });
    if (showDlg) {
      drawSpeechBubble(ctx, 495, 895, dlg.text, clamp((t - dlg.start) / 0.16));
    }
  }
}

function renderScene02(ctx: CanvasRenderingContext2D, t: number, showBubbles: boolean): void {
  const localT = t - 7;
  const groundY = 1410;
  const dlg = STORYBOARD_SCENES[1].dialogs[0];
  const showDlg = showBubbles && t >= dlg.start && t <= dlg.end;
  const sunP = clamp(localT / 5.5);

  drawBedroomBackground(ctx, groundY, {
    mode: localT > 3.2 ? 'bright' : 'timelapse',
    sunProgress: lerp(0.18, 0.92, sunP),
    phoneClock: localT < 2.2 ? '06:05' : '07:10',
    blanketState: 'covered',
  });

  if (localT < 1.9) {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.65)';
    ctx.fillRect(0, 0, W, H);
    drawSmartphoneClockInsert(ctx, W / 2, 1040, 1.02, '06:05', {
      ringing: true,
      alarmLabel: 'SNOOZE #2',
      time: t,
    });
  } else {
    drawNaya(ctx, {
      x: 410,
      y: groundY + 18,
      scale: 1.54,
      facing: 1,
      expression: 'sleepy',
      time: t,
      talking: showDlg,
      leftArmMode: 'droop',
      rightArmMode: 'droop',
    });
    if (showDlg) {
      drawSpeechBubble(ctx, 495, 890, dlg.text, clamp((t - dlg.start) / 0.16));
    }
  }
}

function renderScene03(ctx: CanvasRenderingContext2D, t: number, showBubbles: boolean): void {
  const localT = t - 13;
  const groundY = 1410;
  const dlg = STORYBOARD_SCENES[2].dialogs[0];
  const showDlg = showBubbles && t >= dlg.start && t <= dlg.end;

  drawBedroomBackground(ctx, groundY, {
    mode: 'bright',
    sunProgress: 0.95,
    phoneClock: '07:15',
    blanketState: localT < 1.4 ? 'covered' : 'thrown',
  });

  if (localT < 2.2) {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.68)';
    ctx.fillRect(0, 0, W, H);
    drawSmartphoneClockInsert(ctx, W / 2, 1040, 1.12, '07:15', {
      urgent: true,
      alarmLabel: 'TERLAMBAT!',
      time: t,
    });
  } else {
    const jumpArc = Math.sin(clamp((localT - 2.6) / 1.4) * Math.PI) * 95;
    drawNaya(ctx, {
      x: lerp(420, 560, easeOutCubic(clamp((localT - 2.2) / 1.8))),
      y: groundY + 16 - jumpArc,
      scale: 1.66,
      facing: 1,
      expression: 'shocked',
      time: t,
      talking: showDlg,
      sweat: true,
      leftArmMode: 'raiseCall',
      rightArmMode: 'phone',
      holdingPhone: true,
    });
    if (showDlg) {
      drawSpeechBubble(ctx, 540, 810, dlg.text, clamp((t - dlg.start) / 0.14));
    }
  }
}

function renderScene04(ctx: CanvasRenderingContext2D, t: number, showBubbles: boolean): void {
  const localT = t - 20;
  const groundY = 1410;
  const dlg = STORYBOARD_SCENES[3].dialogs[0];
  const showDlg = showBubbles && t >= dlg.start && t <= dlg.end;

  if (localT < 4.6) {
    // Quick cut 1: Bathroom brushing teeth frantically
    drawBathroomBackground(ctx, groundY, t);
    drawNaya(ctx, {
      x: 425,
      y: groundY + 24,
      scale: 1.62,
      facing: 1,
      walkPhase: localT * 12,
      strideAmp: 0.25,
      expression: 'panicked',
      time: t,
      talking: showDlg,
      sweat: true,
      rightArmMode: 'brush',
      holdingToothbrush: true,
    });
  } else {
    // Quick cut 2: Entryway rushing out with sneakers & backpack
    drawEntrywayBackground(ctx, groundY);
    drawNaya(ctx, {
      x: lerp(260, 740, easeInOut(clamp((localT - 4.6) / 4.2))),
      y: groundY + 28,
      scale: 1.56,
      facing: 1,
      walkPhase: localT * 15,
      strideAmp: 0.95,
      lean: 0.18,
      expression: 'panicked',
      time: t,
      talking: showDlg,
      sweat: true,
      wearingBackpack: true,
      wearingSneakers: true,
    });
  }

  if (showDlg) {
    drawSpeechBubble(ctx, 520, 820, dlg.text, clamp((t - dlg.start) / 0.15));
  }
}

function renderScene05(ctx: CanvasRenderingContext2D, t: number, showBubbles: boolean): void {
  const localT = t - 29;
  const groundY = 1410;
  const dlg = STORYBOARD_SCENES[4].dialogs[0];
  const showDlg = showBubbles && t >= dlg.start && t <= dlg.end;

  drawEntrywayBackground(ctx, groundY);

  // Dark brown wallet sitting on small wooden table until Naya grabs it
  const grabbed = localT >= 4.4;
  if (!grabbed) {
    ctx.fillStyle = PALETTE.walletBrown;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, 470, groundY - 198, 44, 28, 5);
    ctx.fill();
    ctx.stroke();
  }

  if (localT < 2.4) {
    drawNaya(ctx, {
      x: lerp(420, 760, easeOutCubic(localT / 2.2)),
      y: groundY + 28,
      scale: 1.56,
      facing: 1,
      walkPhase: localT < 1.8 ? localT * 14 : 0,
      strideAmp: localT < 1.8 ? 0.9 : 0,
      expression: localT < 1.8 ? 'panicked' : 'shocked',
      time: t,
      wearingBackpack: true,
      wearingSneakers: true,
      rightArmMode: 'facepalm',
    });
  } else {
    const runBack = localT < 4.4;
    const nx = runBack
      ? lerp(760, 495, easeInOut((localT - 2.4) / 2.0))
      : lerp(495, 920, easeInOut((localT - 4.4) / 2.4));
    drawNaya(ctx, {
      x: nx,
      y: groundY + 28,
      scale: 1.56,
      facing: runBack ? -1 : 1,
      walkPhase: localT * 15,
      strideAmp: 0.95,
      lean: 0.16,
      expression: 'flustered',
      time: t,
      talking: showDlg,
      sweat: true,
      wearingBackpack: true,
      wearingSneakers: true,
      holdingWallet: grabbed,
      rightArmMode: grabbed ? 'wallet' : 'reach',
    });
  }

  if (showDlg) {
    drawSpeechBubble(ctx, 560, 825, dlg.text, clamp((t - dlg.start) / 0.14));
  }
}

function renderScene06(ctx: CanvasRenderingContext2D, t: number, showBubbles: boolean): void {
  const localT = t - 36;
  const groundY = 1410;
  const dlg = STORYBOARD_SCENES[5].dialogs[0];
  const showDlg = showBubbles && t >= dlg.start && t <= dlg.end;

  drawBusStopBackground(ctx, groundY);

  // City bus pulling away to right edge
  const busX = lerp(420, 1180, easeInOut(clamp(localT / 5.2)));
  drawCityBus(ctx, busX, groundY);

  const stopped = localT >= 4.0;
  drawNaya(ctx, {
    x: lerp(120, 390, easeOutCubic(clamp(localT / 3.8))),
    y: groundY + 24,
    scale: 1.54,
    facing: 1,
    walkPhase: stopped ? 0 : localT * 13,
    strideAmp: stopped ? 0 : 0.9,
    lean: stopped ? -0.05 : 0.16,
    expression: stopped ? 'exhausted' : 'panicked',
    time: t,
    talking: showDlg,
    sweat: !stopped,
    wearingBackpack: true,
    wearingSneakers: true,
    leftArmMode: stopped ? 'droop' : 'raiseCall',
    rightArmMode: stopped ? 'droop' : 'swing',
  });

  if (showDlg) {
    drawSpeechBubble(ctx, 430, 855, dlg.text, clamp((t - dlg.start) / 0.16));
  }
}

function renderScene07(ctx: CanvasRenderingContext2D, t: number, showBubbles: boolean): void {
  const localT = t - 44;
  const groundY = 1410;
  const dlg = STORYBOARD_SCENES[6].dialogs[0];
  const showDlg = showBubbles && t >= dlg.start && t <= dlg.end;

  drawBedroomBackground(ctx, groundY, {
    mode: 'night',
    lampOn: localT < 6.4,
    phoneClock: '05:45',
    blanketState: 'neat',
    showBackpackReady: true,
  });

  if (localT >= 2.2 && localT < 4.4) {
    ctx.fillStyle = 'rgba(6, 8, 16, 0.72)';
    ctx.fillRect(0, 0, W, H);
    drawSmartphoneClockInsert(ctx, W / 2, 1040, 1.05, '05:45', {
      alarmLabel: 'ALARM DISIAPKAN',
      time: t,
    });
  } else {
    drawNaya(ctx, {
      x: 420,
      y: groundY + 12,
      scale: 1.56,
      facing: 1,
      expression: localT < 6.2 ? 'determined' : 'relieved',
      time: t,
      talking: showDlg,
      leftArmMode: 'chest',
      rightArmMode: localT < 6.2 ? 'phone' : 'droop',
      holdingPhone: localT < 6.2,
    });

    if (showDlg) {
      drawSpeechBubble(ctx, 485, 835, dlg.text, clamp((t - dlg.start) / 0.16));
    }

    if (localT >= 6.4) {
      const darkP = easeInOut(clamp((localT - 6.4) / 1.4));
      ctx.fillStyle = `rgba(6, 8, 16, ${0.58 * darkP})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
}

function renderScene08(ctx: CanvasRenderingContext2D, t: number, showBubbles: boolean): void {
  const localT = t - 52;
  const groundY = 1410;
  const dlg1 = STORYBOARD_SCENES[7].dialogs[0];
  const dlg2 = STORYBOARD_SCENES[7].dialogs[1];
  const showDlg1 = showBubbles && t >= dlg1.start && t <= dlg1.end;
  const showDlg2 = showBubbles && t >= dlg2.start && t <= dlg2.end;

  if (localT < 4.2) {
    // 05:45 Proud wake-up -> "cek notifikasi dulu..."
    drawBedroomBackground(ctx, groundY, {
      mode: 'morning',
      sunProgress: 0.15,
      phoneClock: '05:45',
      blanketState: 'neat',
      showBackpackReady: true,
    });
    if (localT >= 2.2) {
      ctx.fillStyle = 'rgba(8, 10, 18, 0.65)';
      ctx.fillRect(0, 0, W, H);
      drawSmartphoneClockInsert(ctx, W / 2, 1040, 1.04, '05:45', {
        showNotif: true,
        alarmLabel: 'NOTIFIKASI BARU',
        time: t,
      });
    } else {
      drawNaya(ctx, {
        x: 455,
        y: groundY + 12,
        scale: 1.58,
        facing: 1,
        expression: 'proud',
        time: t,
        talking: showDlg1,
        blush: 0.7,
        leftArmMode: 'hip',
        rightArmMode: 'fistPump',
      });
    }
    if (showDlg1) {
      drawSpeechBubble(ctx, 510, 825, dlg1.text, clamp((t - dlg1.start) / 0.15));
    }
  } else if (localT < 8.2) {
    // 07:10 Jump scare panic punchline!
    drawBedroomBackground(ctx, groundY, {
      mode: 'bright',
      sunProgress: 0.96,
      phoneClock: '07:10',
      blanketState: 'thrown',
      showBackpackReady: true,
    });
    if (localT < 5.3) {
      ctx.fillStyle = 'rgba(8, 10, 18, 0.68)';
      ctx.fillRect(0, 0, W, H);
      drawSmartphoneClockInsert(ctx, W / 2, 1040, 1.12, '07:10', {
        urgent: true,
        alarmLabel: 'KOK BALIK LAGI?!',
        time: t,
      });
    } else {
      drawNaya(ctx, {
        x: 500,
        y: groundY + 12,
        scale: 1.72,
        facing: 1,
        expression: 'shocked',
        time: t,
        talking: showDlg2,
        sweat: true,
        leftArmMode: 'facepalm',
        rightArmMode: 'phone',
        holdingPhone: true,
      });
    }
    if (showDlg2) {
      drawSpeechBubble(ctx, 540, 795, dlg2.text, clamp((t - dlg2.start) / 0.14));
    }
  } else {
    // Closing quote card (01:00.2 - 01:03)
    const fadeIn = easeOutCubic(clamp((localT - 8.2) / 0.55));
    drawBedroomBackground(ctx, groundY, {
      mode: 'bright',
      sunProgress: 0.95,
      phoneClock: '07:10',
      blanketState: 'thrown',
    });

    ctx.fillStyle = `rgba(9, 10, 15, ${0.9 * fadeIn})`;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = fadeIn;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#F6C453';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(CLOSING_MESSAGE.headline, W / 2, 810);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 46px "Fraunces", Georgia, serif';
    const quoteLines = wrapTextLines(ctx, CLOSING_MESSAGE.quote, 820);
    quoteLines.forEach((ln, idx) => {
      ctx.fillText(ln, W / 2, 910 + idx * 64);
    });

    ctx.fillStyle = '#C6CAD6';
    ctx.font = '400 27px "Plus Jakarta Sans", sans-serif';
    const subLines = wrapTextLines(ctx, CLOSING_MESSAGE.subtext, 780);
    subLines.forEach((ln, idx) => {
      ctx.fillText(ln, W / 2, 1085 + idx * 42);
    });
    ctx.restore();
  }
}

// ============================================================================
// MAIN FRAME, THUMBNAIL & 9:16 COVER RENDERERS
// ============================================================================

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  time: number,
  options: RenderOptions
): void {
  const t = clamp(time, 0, VIDEO_SPECS.duration);
  ctx.clearRect(0, 0, W, H);

  const scene = getSceneAtTime(t);

  switch (scene.id) {
    case 1:
      renderScene01(ctx, t, options.showSpeechBubbles);
      break;
    case 2:
      renderScene02(ctx, t, options.showSpeechBubbles);
      break;
    case 3:
      renderScene03(ctx, t, options.showSpeechBubbles);
      break;
    case 4:
      renderScene04(ctx, t, options.showSpeechBubbles);
      break;
    case 5:
      renderScene05(ctx, t, options.showSpeechBubbles);
      break;
    case 6:
      renderScene06(ctx, t, options.showSpeechBubbles);
      break;
    case 7:
      renderScene07(ctx, t, options.showSpeechBubbles);
      break;
    case 8:
    default:
      renderScene08(ctx, t, options.showSpeechBubbles);
      break;
  }

  const isLightBackdrop = scene.lighting === 'Pagi Cerah';

  if (options.showTopNarrative && t < 60.2) {
    const beat = getNarrativeBeatAtTime(t, options.narrativeBeats);
    if (beat) {
      drawTopNarrativeCaption(
        ctx,
        beat.condition,
        beat.segments,
        t,
        beat.start,
        beat.end,
        isLightBackdrop,
        options.narrativeFontScale ?? 1.0
      );
    }
  }

  if (options.showWatermark !== false) {
    drawCornerWatermark(ctx, t, isLightBackdrop);
  }
}

export function renderSceneThumbnail(
  canvas: HTMLCanvasElement,
  sceneId: number
): void {
  const scene = STORYBOARD_SCENES.find((s) => s.id === sceneId);
  if (!scene) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(canvas.width / W, canvas.height / H);

  const sampleTimes: Record<number, number> = {
    1: 5.0,
    2: 10.6,
    3: 16.5,
    4: 26.2,
    5: 33.4,
    6: 41.2,
    7: 48.0,
    8: 58.2,
  };

  renderFrame(ctx, sampleTimes[sceneId] ?? scene.start + 1, {
    showSpeechBubbles: true,
    showTopNarrative: false,
    showWatermark: false,
  });
  ctx.restore();
}

export function renderCoverImage(
  ctx: CanvasRenderingContext2D,
  options: CoverRenderOptions
): void {
  const {
    variant,
    showTitle = true,
    showSpeechBubble = true,
    showWatermark = true,
  } = options;

  ctx.clearRect(0, 0, W, H);
  const groundY = 1480;

  if (variant === 'snooze_0600') {
    drawBedroomBackground(ctx, groundY, {
      mode: 'morning',
      sunProgress: 0.16,
      phoneClock: '06:00',
      blanketState: 'covered',
    });
    drawNaya(ctx, {
      x: 520,
      y: groundY + 40,
      scale: 2.02,
      facing: -1,
      expression: 'sleepy',
      time: 1.5,
      leftArmMode: 'droop',
      rightArmMode: 'rubEyes',
    });
    if (showSpeechBubble) {
      drawSpeechBubble(ctx, 520, 810, 'Lima menit lagi deh...', 1);
    }
  } else if (variant === 'panic_0715') {
    drawBedroomBackground(ctx, groundY, {
      mode: 'bright',
      sunProgress: 0.95,
      phoneClock: '07:15',
      blanketState: 'thrown',
    });
    drawNaya(ctx, {
      x: 520,
      y: groundY + 40,
      scale: 2.02,
      facing: 1,
      expression: 'shocked',
      time: 16.5,
      sweat: true,
      holdingPhone: true,
      leftArmMode: 'raiseCall',
      rightArmMode: 'phone',
    });
    if (showSpeechBubble) {
      drawSpeechBubble(ctx, 540, 795, 'HAH?! JAM TUJUH LEWAT?!', 1);
    }
  } else {
    drawBusStopBackground(ctx, groundY);
    drawCityBus(ctx, 640, groundY);
    drawNaya(ctx, {
      x: 360,
      y: groundY + 45,
      scale: 1.98,
      facing: 1,
      expression: 'exhausted',
      time: 41.0,
      sweat: true,
      wearingBackpack: true,
      wearingSneakers: true,
      leftArmMode: 'droop',
      rightArmMode: 'droop',
    });
    if (showSpeechBubble) {
      drawSpeechBubble(ctx, 415, 815, 'Yah... ketinggalan!', 1);
    }
  }

  // Top & bottom vignette so poster typography reads cleanly
  const topVignette = ctx.createLinearGradient(0, 0, 0, 640);
  topVignette.addColorStop(0, 'rgba(6, 8, 16, 0.82)');
  topVignette.addColorStop(0.65, 'rgba(6, 8, 16, 0.34)');
  topVignette.addColorStop(1, 'rgba(6, 8, 16, 0)');
  ctx.fillStyle = topVignette;
  ctx.fillRect(0, 0, W, 640);

  const botVignette = ctx.createLinearGradient(0, H - 420, 0, H);
  botVignette.addColorStop(0, 'rgba(6, 8, 14, 0)');
  botVignette.addColorStop(1, 'rgba(6, 8, 14, 0.72)');
  ctx.fillStyle = botVignette;
  ctx.fillRect(0, H - 420, W, 420);

  if (showTitle) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#F6C453';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    const metaLabel = 'SERASAANIM · COMEDY SLICE OF LIFE';
    ctx.fillText(metaLabel.split('').join(' '), W / 2, 178);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 94px "Fraunces", Georgia, serif';
    ctx.fillText('Lima Menit', W / 2, 282);

    ctx.fillStyle = '#F6C453';
    ctx.font = 'italic 600 84px "Fraunces", Georgia, serif';
    ctx.fillText('Lagi', W / 2, 384);

    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#E6E9F2';
    ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      variant === 'snooze_0600'
        ? '“Katanya cuma lima menit — tahu-tahu sudah satu jam.”'
        : variant === 'panic_0715'
          ? '“Waktu tidak pernah menunggu orang yang masih ingin tidur.”'
          : '“Ternyata, mengubah kebiasaan tak semudah mengatur alarm.”',
      W / 2,
      476
    );
    ctx.restore();
  }

  if (showWatermark) {
    drawCornerWatermark(ctx, 1, variant === 'panic_0715');
  }
}
