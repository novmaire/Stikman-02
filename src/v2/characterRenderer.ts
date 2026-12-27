import { V2_PALETTE, getArchetype, getOutfit } from './catalog';
import {
  drawHairBack,
  drawHairFront,
  drawHeadwear,
  getHeadwearCoverage,
} from './hairRenderer';
import {
  AnimClipId,
  ArmPoseOverride,
  CharacterHeldProp,
  ExpressionEffects,
  MouthShapeId,
} from './tahap2Types';
import {
  CharacterAngle,
  CharacterArchetype,
  CharacterExpression,
  CharacterPose,
  CharacterTypeId,
  HairStyleId,
  HeadwearId,
  OutfitDefinition,
  OutfitId,
  SkinToneKey,
} from './types';

export interface CharacterRenderParams {
  characterId: CharacterTypeId;
  outfitId: OutfitId;
  expression: CharacterExpression;
  pose: CharacterPose;
  angle: CharacterAngle;
  /** Facing horizontal direction: 1 = right, -1 = left */
  facing?: 1 | -1;
  /** Override skin tone if user inspects different skin tones */
  skinToneOverride?: SkinToneKey;
  /** Optional hair style override (undefined = archetype default, 'botak' = bald) */
  hairId?: HairStyleId;
  /** Optional hair color HEX override (undefined = archetype default) */
  hairColor?: string;
  /** Optional standalone headwear accessory (cap, helm, tudung, mahkota, beanie, headband) */
  headwear?: HeadwearId;
  /** Optional outfit color overrides from Smart Character Variation System */
  outfitColorOverride?: {
    topColor: string;
    topShade: string;
    topHighlight: string;
    bottomColor?: string;
    accentColor?: string;
  };
  shoeColorOverride?: string;
  /** Optional bottom override (e.g., switch female school uniform between pleated_skirt and trousers) */
  bottomOverride?: OutfitDefinition['bottomType'];
  heightVariance?: number;
  torsoWidthVariance?: number;
  eyeSizeScale?: number;
  browThicknessScale?: number;
  /** Animation phase in radians for walk/run/idle breathing */
  animTime?: number;
  /** Total height of a standard 1.0x character in pixels */
  baseHeight: number;
  /** Anchor X on canvas */
  cx: number;
  /** Ground Y on canvas where feet plant (or seat floor when sitting) */
  groundY: number;
  /** Normalized 2D light direction (from scene toward light source) */
  lightDir?: [number, number];
  /** Soft shadow & rim colors from lighting preset */
  shadowTint?: string;
  rimColor?: string;
  /** Subtle ambient tint matching environment lighting */
  envTint?: string;
  envTintAlpha?: number;
  /** Draw contact shadow beneath feet */
  drawShadow?: boolean;
  /** Optional smooth transition 0 = sitting on edge, 1 = standing */
  standUpProgress?: number;
  /** Head gaze offset (-1..1 horizontal, -1..1 vertical) */
  headLookX?: number;
  headLookY?: number;
  /** Override seat height relative to baseHeight (default ~0.27) */
  seatHeightRatio?: number;
  /** Live talking mouth animation toggle (preserves active expression!) */
  isTalking?: boolean;
  /** Force eyes closed for blink testing */
  forceBlink?: boolean;
  /** Tahap 02: optional 24 reusable body animation clip (overrides pose when set) */
  animClipId?: AnimClipId;
  /** Tahap 02: normalized progress 0..1 within clip duration */
  animProgress?: number;
  /** Tahap 02: explicit mouth shape override */
  mouthShape?: MouthShapeId;
  /** Tahap 02: expression intensity 0..1 (default 1) */
  expressionIntensity?: number;
  /** Tahap 02: optional facial FX toggles (ALL OFF by default; never ?/!) */
  fx?: Partial<ExpressionEffects>;
  /** Tahap 02: interactive prop anchored directly to character hand(s) */
  heldProp?: CharacterHeldProp;
  /** Tahap 02.1: explicit contact arm pose override (wins over walk/idle swing) */
  armPoseOverride?: ArmPoseOverride;
  /** Tahap 02.1: explicit 0..1 sit amount override for smooth bed/chair transitions */
  sitOverride?: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function drawHeadPath(
  ctx: CanvasRenderingContext2D,
  _shape: CharacterArchetype['headShape'],
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  // Unified soft round-slightly-oval silhouette across all 9 characters
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
}

function drawTorsoPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  bottomY: number,
  topW: number,
  bottomW: number,
  coatLong?: boolean,
  dressFlare?: boolean
): void {
  const h = bottomY - topY;
  const extendedBottom = coatLong ? bottomY + h * 0.22 : dressFlare ? bottomY + h * 0.08 : bottomY;
  const halfT = topW / 2;
  const halfB = (dressFlare ? bottomW * 1.18 : coatLong ? bottomW * 1.1 : bottomW) / 2;
  ctx.beginPath();
  ctx.moveTo(cx - halfT * 0.65, topY);
  ctx.quadraticCurveTo(cx, topY - h * 0.08, cx + halfT * 0.65, topY);
  ctx.bezierCurveTo(
    cx + halfT * 1.06,
    topY + h * 0.05,
    cx + (dressFlare ? halfB * 0.86 : halfB * 1.1),
    extendedBottom - h * 0.22,
    cx + halfB * 0.94,
    extendedBottom - h * 0.08
  );
  ctx.quadraticCurveTo(cx + halfB * 0.72, extendedBottom + h * 0.06, cx, extendedBottom + h * 0.06);
  ctx.quadraticCurveTo(cx - halfB * 0.72, extendedBottom + h * 0.06, cx - halfB * 0.94, extendedBottom - h * 0.08);
  ctx.bezierCurveTo(
    cx - (dressFlare ? halfB * 0.86 : halfB * 1.1),
    extendedBottom - h * 0.22,
    cx - halfT * 1.06,
    topY + h * 0.05,
    cx - halfT * 0.65,
    topY
  );
  ctx.closePath();
}

function drawLimbCurve(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  mx: number,
  my: number,
  x1: number,
  y1: number,
  width: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx, my, x1, y1);
  ctx.stroke();
  ctx.restore();
}

function drawShoe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  dir: number,
  color: string,
  outlineWidth: number,
  isBack: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = V2_PALETTE.outline;
  ctx.lineWidth = outlineWidth * 0.85;
  ctx.beginPath();
  if (isBack) {
    ctx.ellipse(0, size * 0.06, size * 0.42, size * 0.26, 0, 0, Math.PI * 2);
  } else {
    const toeX = dir * size * 0.62;
    ctx.moveTo(-dir * size * 0.3, -size * 0.16);
    ctx.lineTo(dir * size * 0.18, -size * 0.16);
    ctx.quadraticCurveTo(toeX + dir * size * 0.26, -size * 0.08, toeX, size * 0.16);
    ctx.lineTo(-dir * size * 0.3, size * 0.16);
    ctx.quadraticCurveTo(-dir * size * 0.44, 0, -dir * size * 0.3, -size * 0.16);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  // Subtle sole stripe
  ctx.beginPath();
  ctx.moveTo(-size * 0.26 * (isBack ? 1 : dir), size * 0.11);
  ctx.lineTo(size * (isBack ? 0.26 : 0.48) * (isBack ? 1 : dir), size * 0.11);
  ctx.strokeStyle = 'rgba(255,248,236,0.28)';
  ctx.lineWidth = outlineWidth * 0.45;
  ctx.stroke();
  ctx.restore();
}

function drawOutfitTexture(
  ctx: CanvasRenderingContext2D,
  outfit: OutfitDefinition,
  cx: number,
  topY: number,
  bottomY: number,
  torsoW: number,
  lineW: number
): void {
  const h = bottomY - topY;
  ctx.save();
  if (outfit.texture === 'stripe') {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1.2, lineW * 0.6);
    const step = torsoW * 0.17;
    for (let x = cx - torsoW * 0.55; x <= cx + torsoW * 0.55; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, topY - h * 0.1);
      ctx.lineTo(x, bottomY + h * 0.3);
      ctx.stroke();
    }
  } else if (outfit.texture === 'knit') {
    ctx.strokeStyle = 'rgba(48,37,34,0.14)';
    ctx.lineWidth = Math.max(1, lineW * 0.42);
    const rows = 7;
    for (let r = 1; r < rows; r++) {
      const y = topY + (h * r) / rows;
      ctx.beginPath();
      for (let x = cx - torsoW * 0.52; x <= cx + torsoW * 0.52; x += torsoW * 0.12) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + torsoW * 0.06, y + h * 0.045);
        ctx.lineTo(x + torsoW * 0.12, y);
      }
      ctx.stroke();
    }
  } else if (outfit.texture === 'quilt') {
    ctx.strokeStyle = 'rgba(48,37,34,0.28)';
    ctx.lineWidth = Math.max(1.1, lineW * 0.55);
    for (let r = 1; r <= 4; r++) {
      const y = topY + (h * r) / 4.4;
      ctx.beginPath();
      ctx.moveTo(cx - torsoW * 0.6, y - h * 0.01);
      ctx.quadraticCurveTo(cx, y + h * 0.035, cx + torsoW * 0.6, y - h * 0.01);
      ctx.stroke();
    }
  } else if (outfit.texture === 'gloss') {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx - torsoW * 0.24, topY + h * 0.34, torsoW * 0.08, h * 0.24, 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfit.texture === 'floral') {
    // Subtle natural leaf/petal motif for senior female cardigan/blouse
    const pts = [
      [-0.28, 0.28], [0.24, 0.22], [-0.14, 0.54], [0.28, 0.52], [-0.26, 0.78], [0.18, 0.78],
    ];
    pts.forEach(([px, py]) => {
      const fx = cx + torsoW * px;
      const fy = topY + h * py;
      ctx.fillStyle = 'rgba(245, 239, 229, 0.36)';
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + 0.4;
        ctx.beginPath();
        ctx.ellipse(fx + Math.cos(a) * torsoW * 0.036, fy + Math.sin(a) * torsoW * 0.036, torsoW * 0.032, torsoW * 0.02, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(232, 206, 148, 0.52)';
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(1.2, torsoW * 0.022), 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (outfit.texture === 'plaid') {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1, lineW * 0.45);
    const stepX = torsoW * 0.22;
    const stepY = h * 0.22;
    for (let x = cx - torsoW * 0.6; x <= cx + torsoW * 0.6; x += stepX) {
      ctx.beginPath();
      ctx.moveTo(x, topY - h * 0.1);
      ctx.lineTo(x, bottomY + h * 0.35);
      ctx.stroke();
    }
    for (let y = topY; y <= bottomY + h * 0.25; y += stepY) {
      ctx.beginPath();
      ctx.moveTo(cx - torsoW * 0.65, y);
      ctx.lineTo(cx + torsoW * 0.65, y);
      ctx.stroke();
    }
  } else if (outfit.texture === 'batik') {
    // Classic soft geometric parang/kawung-inspired Indonesian batik pattern
    ctx.strokeStyle = 'rgba(242, 229, 198, 0.34)';
    ctx.lineWidth = Math.max(0.9, lineW * 0.4);
    for (let r = 0; r < 5; r++) {
      const y = topY + h * (0.14 + r * 0.22);
      const xOff = r % 2 === 0 ? 0 : torsoW * 0.14;
      for (let x = cx - torsoW * 0.55 + xOff; x <= cx + torsoW * 0.55; x += torsoW * 0.28) {
        ctx.beginPath();
        ctx.moveTo(x, y - h * 0.07);
        ctx.lineTo(x + torsoW * 0.075, y);
        ctx.lineTo(x, y + h * 0.07);
        ctx.lineTo(x - torsoW * 0.075, y);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = 'rgba(242, 229, 198, 0.24)';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.1, torsoW * 0.022), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (outfit.texture === 'polka') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    const cols = 4;
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const y = topY + h * (0.16 + r * 0.22);
      const shift = r % 2 === 0 ? 0 : torsoW * 0.12;
      for (let c = -2; c <= 2; c++) {
        const x = cx + c * torsoW * 0.24 + shift;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.5, torsoW * 0.03), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawOutfitDetails(
  ctx: CanvasRenderingContext2D,
  outfit: OutfitDefinition,
  angle: CharacterAngle,
  cx: number,
  topY: number,
  bottomY: number,
  torsoW: number,
  lineW: number,
  skinBase: string
): void {
  const h = bottomY - topY;
  const turnDir = angle === 'three_quarter_left' ? -1 : angle === 'three_quarter_right' ? 1 : 0;
  const isBack = false;
  const shiftX = turnDir * torsoW * 0.08;

  ctx.save();
  ctx.strokeStyle = V2_PALETTE.outline;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Collar details
  if (outfit.collar === 'crew' || outfit.collar === 'vneck') {
    ctx.beginPath();
    if (outfit.collar === 'crew') {
      ctx.ellipse(cx + shiftX * 0.6, topY + h * 0.02, torsoW * 0.24, h * 0.09, 0, 0, isBack ? Math.PI * 2 : Math.PI);
    } else {
      ctx.moveTo(cx - torsoW * 0.2 + shiftX * 0.5, topY + h * 0.01);
      ctx.lineTo(cx + shiftX * 0.7, topY + h * (isBack ? 0.08 : 0.22));
      ctx.lineTo(cx + torsoW * 0.2 + shiftX * 0.5, topY + h * 0.01);
    }
    ctx.fillStyle = isBack ? outfit.topShade : skinBase;
    if (!isBack && outfit.cardiganLayered) {
      ctx.fillStyle = outfit.accentColor;
    }
    ctx.fill();
    ctx.lineWidth = lineW * 0.7;
    ctx.stroke();
  } else if (outfit.collar === 'shirt' || outfit.collar === 'peter_pan') {
    if (!isBack) {
      // Left & right folded collar wings
      ctx.fillStyle = outfit.topHighlight;
      ctx.lineWidth = lineW * 0.65;
      // Left flap
      ctx.beginPath();
      ctx.moveTo(cx + shiftX * 0.6, topY + h * 0.04);
      ctx.lineTo(cx - torsoW * 0.26 + shiftX * 0.5, topY + h * 0.01);
      ctx.lineTo(cx - torsoW * 0.16 + shiftX * 0.6, topY + h * 0.17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right flap
      ctx.beginPath();
      ctx.moveTo(cx + shiftX * 0.6, topY + h * 0.04);
      ctx.lineTo(cx + torsoW * 0.26 + shiftX * 0.5, topY + h * 0.01);
      ctx.lineTo(cx + torsoW * 0.16 + shiftX * 0.6, topY + h * 0.17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = outfit.topShade;
      ctx.lineWidth = lineW * 0.65;
      ctx.beginPath();
      ctx.roundRect(cx - torsoW * 0.28, topY - h * 0.01, torsoW * 0.56, h * 0.1, h * 0.04);
      ctx.fill();
      ctx.stroke();
    }
  } else if (outfit.collar === 'lapel' || outfit.collar === 'double_breast') {
    if (!isBack) {
      // Inner shirt V
      ctx.fillStyle = outfit.id === 'dokter' ? outfit.accentColor : '#F2EFEA';
      ctx.beginPath();
      ctx.moveTo(cx - torsoW * 0.18 + shiftX * 0.6, topY);
      ctx.lineTo(cx + shiftX * 0.7, topY + h * 0.36);
      ctx.lineTo(cx + torsoW * 0.18 + shiftX * 0.6, topY);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = lineW * 0.6;
      ctx.stroke();

      // Lapel edges
      ctx.fillStyle = outfit.topHighlight;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(cx + shiftX * 0.6, topY + h * 0.34);
        ctx.lineTo(cx + side * torsoW * 0.31 + shiftX * 0.55, topY + h * 0.12);
        ctx.lineTo(cx + side * torsoW * 0.18 + shiftX * 0.6, topY + h * 0.01);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    }
  } else if (outfit.collar === 'hood') {
    // Hood rim behind neck + drawstrings in front
    ctx.fillStyle = outfit.topShade;
    ctx.lineWidth = lineW * 0.72;
    ctx.beginPath();
    ctx.ellipse(cx - shiftX * 0.2, topY + h * 0.03, torsoW * 0.38, h * (isBack ? 0.22 : 0.12), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!isBack && outfit.id === 'hoodie') {
      ctx.strokeStyle = outfit.accentColor;
      ctx.lineWidth = lineW * 0.85;
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(cx + s * torsoW * 0.1 + shiftX * 0.6, topY + h * 0.09);
        ctx.quadraticCurveTo(
          cx + s * torsoW * 0.12 + shiftX * 0.6,
          topY + h * 0.24,
          cx + s * torsoW * 0.09 + shiftX * 0.6,
          topY + h * 0.34
        );
        ctx.stroke();
      });
      ctx.strokeStyle = V2_PALETTE.outline;
    }
  } else if (outfit.collar === 'scarf') {
    // Chunky knit scarf wrap & hanging tail
    ctx.fillStyle = outfit.accentColor;
    ctx.lineWidth = lineW * 0.72;
    ctx.beginPath();
    ctx.roundRect(cx - torsoW * 0.42, topY - h * 0.02, torsoW * 0.84, h * 0.16, h * 0.07);
    ctx.fill();
    ctx.stroke();
    if (!isBack) {
      ctx.beginPath();
      ctx.roundRect(cx + torsoW * 0.1 + shiftX * 0.4, topY + h * 0.09, torsoW * 0.2, h * 0.34, h * 0.04);
      ctx.fill();
      ctx.stroke();
      // Fringe tips
      for (let i = 0; i < 3; i++) {
        const fx = cx + torsoW * (0.13 + i * 0.065) + shiftX * 0.4;
        ctx.beginPath();
        ctx.moveTo(fx, topY + h * 0.43);
        ctx.lineTo(fx, topY + h * 0.49);
        ctx.stroke();
      }
    }
  } else if (outfit.collar === 'mandarin') {
    ctx.fillStyle = outfit.topHighlight;
    ctx.lineWidth = lineW * 0.65;
    ctx.beginPath();
    ctx.roundRect(cx - torsoW * 0.24 + shiftX * 0.4, topY - h * 0.03, torsoW * 0.48, h * 0.1, h * 0.03);
    ctx.fill();
    ctx.stroke();
  } else if (outfit.collar === 'turtleneck') {
    ctx.fillStyle = outfit.topShade;
    ctx.lineWidth = lineW * 0.7;
    ctx.beginPath();
    ctx.roundRect(cx - torsoW * 0.25 + shiftX * 0.45, topY - h * 0.08, torsoW * 0.5, h * 0.18, h * 0.05);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(48,37,34,0.22)';
    ctx.lineWidth = Math.max(0.9, lineW * 0.45);
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.1 + shiftX * 0.45, topY - h * 0.06);
    ctx.lineTo(cx - torsoW * 0.1 + shiftX * 0.45, topY + h * 0.08);
    ctx.moveTo(cx + torsoW * 0.1 + shiftX * 0.45, topY - h * 0.06);
    ctx.lineTo(cx + torsoW * 0.1 + shiftX * 0.45, topY + h * 0.08);
    ctx.stroke();
  } else if (outfit.collar === 'sweetheart') {
    ctx.fillStyle = skinBase;
    ctx.lineWidth = lineW * 0.65;
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.26 + shiftX * 0.55, topY - h * 0.01);
    ctx.quadraticCurveTo(cx - torsoW * 0.1 + shiftX * 0.6, topY + h * 0.19, cx + shiftX * 0.65, topY + h * 0.12);
    ctx.quadraticCurveTo(cx + torsoW * 0.1 + shiftX * 0.6, topY + h * 0.19, cx + torsoW * 0.26 + shiftX * 0.55, topY - h * 0.01);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (outfit.collar === 'boat') {
    ctx.fillStyle = skinBase;
    ctx.lineWidth = lineW * 0.65;
    ctx.beginPath();
    ctx.ellipse(cx + shiftX * 0.55, topY + h * 0.01, torsoW * 0.3, h * 0.09, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (outfit.collar === 'polo') {
    ctx.fillStyle = outfit.accentColor;
    ctx.lineWidth = lineW * 0.65;
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.25 + shiftX * 0.55, topY);
    ctx.lineTo(cx + shiftX * 0.6, topY + h * 0.14);
    ctx.lineTo(cx + torsoW * 0.25 + shiftX * 0.55, topY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(cx - torsoW * 0.06 + shiftX * 0.6, topY + h * 0.1, torsoW * 0.12, h * 0.2, 2);
    ctx.fillStyle = outfit.accentColor;
    ctx.fill();
    ctx.stroke();
  } else if (outfit.collar === 'wrap_kebaya') {
    ctx.fillStyle = outfit.accentColor;
    ctx.lineWidth = lineW * 0.65;
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.16 + shiftX * 0.55, topY);
    ctx.lineTo(cx + shiftX * 0.6, topY + h * 0.26);
    ctx.lineTo(cx + torsoW * 0.16 + shiftX * 0.55, topY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = outfit.topHighlight;
    ctx.lineWidth = Math.max(1.8, lineW * 0.9);
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.16 + shiftX * 0.55, topY + h * 0.02);
    ctx.lineTo(cx + shiftX * 0.6, topY + h * 0.34);
    ctx.lineTo(cx + torsoW * 0.16 + shiftX * 0.55, topY + h * 0.02);
    ctx.stroke();
    ctx.strokeStyle = V2_PALETTE.outline;
  }

  // Scout neckerchief (Pramuka)
  if (outfit.neckScarf) {
    ctx.fillStyle = '#B83C36';
    ctx.strokeStyle = '#F5EFE6';
    ctx.lineWidth = Math.max(1.5, lineW * 0.72);
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.34 + shiftX * 0.5, topY + h * 0.02);
    ctx.lineTo(cx + torsoW * 0.34 + shiftX * 0.5, topY + h * 0.02);
    ctx.lineTo(cx + shiftX * 0.6, topY + h * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = V2_PALETTE.outline;
  }

  // Layered knit vest panel for campus casual outfit
  if (outfit.vestLayered) {
    ctx.fillStyle = outfit.accentColor;
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = Math.max(1, lineW * 0.55);
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.2 + shiftX * 0.55, topY + h * 0.01);
    ctx.lineTo(cx + torsoW * 0.2 + shiftX * 0.55, topY + h * 0.01);
    ctx.lineTo(cx + shiftX * 0.6, topY + h * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crisp shirt hem poking under vest
    ctx.fillRect(cx - torsoW * 0.44, bottomY - h * 0.12, torsoW * 0.88, h * 0.11);
    ctx.strokeRect(cx - torsoW * 0.44, bottomY - h * 0.12, torsoW * 0.88, h * 0.11);
  }

  // Zip front line for track/jogging jacket
  if (outfit.zipFront) {
    ctx.strokeStyle = outfit.accentColor;
    ctx.lineWidth = Math.max(1.5, lineW * 0.75);
    ctx.beginPath();
    ctx.moveTo(cx + shiftX * 0.65, topY + h * 0.08);
    ctx.lineTo(cx + shiftX * 0.65, bottomY + h * 0.02);
    ctx.stroke();
    ctx.fillStyle = '#EAE4D8';
    ctx.fillRect(cx + shiftX * 0.65 - 2, topY + h * 0.14, 4, 8);
    ctx.strokeStyle = V2_PALETTE.outline;
  }

  // Elegant waist ribbon sash / bow for dresses & kebaya
  if (outfit.sashBow) {
    const sy = bottomY - h * 0.26;
    ctx.fillStyle = outfit.accentColor;
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = Math.max(1, lineW * 0.55);
    ctx.beginPath();
    ctx.roundRect(cx - torsoW * 0.45, sy, torsoW * 0.9, h * 0.1, 3);
    ctx.fill();
    ctx.stroke();
    // Small bow knot
    ctx.beginPath();
    ctx.ellipse(cx - torsoW * 0.09 + shiftX * 0.55, sy + h * 0.05, torsoW * 0.09, h * 0.055, -0.2, 0, Math.PI * 2);
    ctx.ellipse(cx + torsoW * 0.09 + shiftX * 0.55, sy + h * 0.05, torsoW * 0.09, h * 0.055, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Tie
  if (!isBack && outfit.accessory === 'tie') {
    ctx.fillStyle = outfit.accentColor;
    ctx.lineWidth = lineW * 0.55;
    ctx.beginPath();
    ctx.moveTo(cx + shiftX * 0.65, topY + h * 0.08);
    ctx.lineTo(cx - torsoW * 0.06 + shiftX * 0.65, topY + h * 0.16);
    ctx.lineTo(cx - torsoW * 0.075 + shiftX * 0.65, topY + h * 0.44);
    ctx.lineTo(cx + shiftX * 0.65, topY + h * 0.52);
    ctx.lineTo(cx + torsoW * 0.075 + shiftX * 0.65, topY + h * 0.44);
    ctx.lineTo(cx + torsoW * 0.06 + shiftX * 0.65, topY + h * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Apron for chef
  if (outfit.accessory === 'apron') {
    ctx.fillStyle = outfit.accentColor;
    ctx.lineWidth = lineW * 0.68;
    if (!isBack) {
      ctx.beginPath();
      ctx.roundRect(cx - torsoW * 0.44, topY + h * 0.46, torsoW * 0.88, h * 0.62, h * 0.05);
      ctx.fill();
      ctx.stroke();
      // Apron waist tie
      ctx.fillStyle = outfit.topShade;
      ctx.fillRect(cx - torsoW * 0.48, topY + h * 0.46, torsoW * 0.96, h * 0.07);
      ctx.strokeRect(cx - torsoW * 0.48, topY + h * 0.46, torsoW * 0.96, h * 0.07);
    } else {
      // Tie bow on back
      ctx.strokeStyle = outfit.accentColor;
      ctx.lineWidth = lineW * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - torsoW * 0.45, topY + h * 0.5);
      ctx.lineTo(cx + torsoW * 0.45, topY + h * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, topY + h * 0.5);
      ctx.lineTo(cx - torsoW * 0.12, topY + h * 0.68);
      ctx.moveTo(cx, topY + h * 0.5);
      ctx.lineTo(cx + torsoW * 0.12, topY + h * 0.68);
      ctx.stroke();
      ctx.strokeStyle = V2_PALETTE.outline;
    }
  }

  // Layered open-front cardigan panel showing inner simple shirt/blouse
  if (!isBack && outfit.cardiganLayered) {
    ctx.fillStyle = outfit.accentColor;
    ctx.strokeStyle = 'rgba(48,37,34,0.34)';
    ctx.lineWidth = Math.max(1, lineW * 0.52);
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.17 + shiftX * 0.6, topY + h * 0.02);
    ctx.lineTo(cx + torsoW * 0.17 + shiftX * 0.6, topY + h * 0.02);
    ctx.lineTo(cx + torsoW * 0.11 + shiftX * 0.6, bottomY + h * 0.04);
    ctx.lineTo(cx - torsoW * 0.11 + shiftX * 0.6, bottomY + h * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft ribbed placket edges along cardigan opening
    ctx.strokeStyle = outfit.topShade;
    ctx.lineWidth = Math.max(2, torsoW * 0.052);
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.moveTo(cx + side * torsoW * 0.18 + shiftX * 0.6, topY + h * 0.04);
      ctx.lineTo(cx + side * torsoW * 0.13 + shiftX * 0.6, bottomY + h * 0.02);
      ctx.stroke();
    });
  }

  // Center seam & buttons
  if (!isBack && outfit.buttons > 0) {
    const isDouble = outfit.collar === 'double_breast' || outfit.id === 'koki';
    ctx.strokeStyle = 'rgba(48,37,34,0.38)';
    ctx.lineWidth = Math.max(1, lineW * 0.45);
    ctx.beginPath();
    ctx.moveTo(cx + shiftX * 0.65, topY + h * 0.14);
    ctx.lineTo(cx + shiftX * 0.65, bottomY - h * 0.06);
    ctx.stroke();

    const rows = isDouble ? Math.ceil(outfit.buttons / 2) : outfit.buttons;
    for (let i = 0; i < rows; i++) {
      const by = topY + h * (0.24 + (i * 0.52) / Math.max(1, rows - 0.5));
      const drawDot = (bx: number) => {
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(1.8, torsoW * 0.032), 0, Math.PI * 2);
        ctx.fillStyle = outfit.id === 'formal' ? outfit.accentColor : outfit.id === 'koki' ? '#302522' : outfit.accentColor;
        ctx.fill();
        ctx.strokeStyle = V2_PALETTE.outline;
        ctx.lineWidth = Math.max(0.8, lineW * 0.35);
        ctx.stroke();
      };
      if (isDouble) {
        drawDot(cx - torsoW * 0.11 + shiftX * 0.6);
        drawDot(cx + torsoW * 0.11 + shiftX * 0.6);
      } else if (outfit.cardiganLayered) {
        drawDot(cx - torsoW * 0.145 + shiftX * 0.6);
      } else {
        drawDot(cx + shiftX * 0.65);
      }
    }
  }

  // Pockets
  if (!isBack && outfit.hasPockets) {
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = Math.max(1, lineW * 0.55);
    if (outfit.id === 'hoodie') {
      // Kangaroo pocket
      ctx.fillStyle = outfit.topShade;
      ctx.beginPath();
      ctx.moveTo(cx - torsoW * 0.34 + shiftX * 0.4, bottomY - h * 0.32);
      ctx.lineTo(cx + torsoW * 0.34 + shiftX * 0.4, bottomY - h * 0.32);
      ctx.lineTo(cx + torsoW * 0.28 + shiftX * 0.4, bottomY - h * 0.1);
      ctx.lineTo(cx - torsoW * 0.28 + shiftX * 0.4, bottomY - h * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      const px = cx - torsoW * 0.26 + shiftX * 0.5;
      const py = topY + h * (outfit.coatLong ? 0.62 : 0.32);
      ctx.beginPath();
      ctx.roundRect(px - torsoW * 0.09, py, torsoW * 0.18, h * 0.15, h * 0.025);
      ctx.stroke();
      if (outfit.id === 'dokter' || outfit.id === 'f_dokter_wanita' || outfit.id === 'kemeja') {
        // Little pocket pen
        ctx.strokeStyle = '#3D7EA6';
        ctx.lineWidth = lineW * 0.7;
        ctx.beginPath();
        ctx.moveTo(px + torsoW * 0.04, py - h * 0.06);
        ctx.lineTo(px + torsoW * 0.04, py + h * 0.06);
        ctx.stroke();
      }
    }
  }

  // Police badge
  if (!isBack && outfit.accessory === 'badge') {
    const bx = cx + torsoW * 0.23 + shiftX * 0.45;
    const by = topY + h * 0.31;
    ctx.fillStyle = '#E6BD5A';
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = Math.max(0.8, lineW * 0.42);
    ctx.beginPath();
    ctx.moveTo(bx, by - h * 0.06);
    ctx.lineTo(bx + torsoW * 0.065, by - h * 0.02);
    ctx.lineTo(bx + torsoW * 0.045, by + h * 0.06);
    ctx.lineTo(bx, by + h * 0.08);
    ctx.lineTo(bx - torsoW * 0.045, by + h * 0.06);
    ctx.lineTo(bx - torsoW * 0.065, by - h * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Stethoscope
  if (!isBack && outfit.accessory === 'stethoscope') {
    ctx.strokeStyle = '#2B313B';
    ctx.lineWidth = Math.max(2, lineW * 0.9);
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.18 + shiftX * 0.5, topY + h * 0.02);
    ctx.bezierCurveTo(
      cx - torsoW * 0.28 + shiftX * 0.5,
      topY + h * 0.3,
      cx + torsoW * 0.28 + shiftX * 0.5,
      topY + h * 0.3,
      cx + torsoW * 0.18 + shiftX * 0.5,
      topY + h * 0.02
    );
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + torsoW * 0.2 + shiftX * 0.5, topY + h * 0.42, Math.max(3, torsoW * 0.06), 0, Math.PI * 2);
    ctx.fillStyle = '#AEB9C4';
    ctx.fill();
    ctx.lineWidth = lineW * 0.5;
    ctx.stroke();
    ctx.strokeStyle = '#2B313B';
    ctx.lineWidth = lineW * 0.7;
    ctx.beginPath();
    ctx.moveTo(cx + torsoW * 0.04 + shiftX * 0.5, topY + h * 0.23);
    ctx.quadraticCurveTo(
      cx + torsoW * 0.22 + shiftX * 0.5,
      topY + h * 0.27,
      cx + torsoW * 0.2 + shiftX * 0.5,
      topY + h * 0.39
    );
    ctx.stroke();
  }

  // Lanyard ID card
  if (!isBack && outfit.accessory === 'lanyard') {
    ctx.strokeStyle = '#2C4975';
    ctx.lineWidth = Math.max(1.2, lineW * 0.55);
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.14 + shiftX * 0.6, topY + h * 0.02);
    ctx.lineTo(cx + shiftX * 0.6, topY + h * 0.4);
    ctx.lineTo(cx + torsoW * 0.14 + shiftX * 0.6, topY + h * 0.02);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = lineW * 0.45;
    ctx.beginPath();
    ctx.roundRect(cx - torsoW * 0.075 + shiftX * 0.6, topY + h * 0.4, torsoW * 0.15, h * 0.16, 2);
    ctx.fill();
    ctx.stroke();
  }

  // Belt with buckle
  if (outfit.hasBelt) {
    const beltY = bottomY - h * 0.19;
    ctx.fillStyle = outfit.id === 'polisi' ? '#231D1A' : '#3B281E';
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = lineW * 0.62;
    ctx.beginPath();
    ctx.roundRect(cx - torsoW * 0.47, beltY, torsoW * 0.94, h * 0.11, 2);
    ctx.fill();
    ctx.stroke();
    if (!isBack) {
      ctx.fillStyle = outfit.id === 'polisi' || outfit.id === 'formal' ? '#DFB85B' : '#BCC2C9';
      ctx.beginPath();
      ctx.roundRect(cx - torsoW * 0.09 + shiftX * 0.6, beltY - h * 0.01, torsoW * 0.18, h * 0.13, 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Bottom hem stitching
  if (outfit.hasStitching) {
    ctx.save();
    ctx.setLineDash([Math.max(2, lineW * 1.1), Math.max(2, lineW * 1.0)]);
    ctx.strokeStyle = 'rgba(48,37,34,0.34)';
    ctx.lineWidth = Math.max(0.8, lineW * 0.4);
    ctx.beginPath();
    ctx.moveTo(cx - torsoW * 0.36, bottomY - h * 0.04);
    ctx.quadraticCurveTo(cx, bottomY + h * 0.01, cx + torsoW * 0.36, bottomY - h * 0.04);
    ctx.stroke();
    ctx.restore();
  }

  // Back center seam on coat/shirt so back angle still reads as tailored garment
  if (isBack) {
    ctx.strokeStyle = 'rgba(48,37,34,0.28)';
    ctx.lineWidth = Math.max(1, lineW * 0.45);
    ctx.beginPath();
    ctx.moveTo(cx, topY + h * 0.1);
    ctx.lineTo(cx, bottomY - h * 0.05);
    ctx.stroke();
  }

  ctx.restore();
}

function drawHat(
  ctx: CanvasRenderingContext2D,
  outfit: OutfitDefinition,
  angle: CharacterAngle,
  headCx: number,
  headCy: number,
  headRx: number,
  headRy: number,
  lineW: number
): void {
  const hat = outfit.hat ?? 'none';
  if (hat === 'none') return;
  const turnDir = angle === 'three_quarter_left' ? -1 : angle === 'three_quarter_right' ? 1 : 0;
  const isBack = false;
  const shift = turnDir * headRx * 0.11;

  ctx.save();
  ctx.strokeStyle = V2_PALETTE.outline;
  ctx.lineWidth = lineW * 0.9;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (hat === 'police_cap') {
    ctx.fillStyle = outfit.topColor;
    ctx.beginPath();
    ctx.ellipse(headCx, headCy - headRy * 0.68, headRx * 1.02, headRy * 0.46, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cap band
    ctx.fillStyle = '#2A231E';
    ctx.beginPath();
    ctx.roundRect(headCx - headRx * 0.95, headCy - headRy * 0.72, headRx * 1.9, headRy * 0.2, 4);
    ctx.fill();
    ctx.stroke();
    // Visor
    if (!isBack) {
      ctx.fillStyle = '#1E1916';
      ctx.beginPath();
      ctx.ellipse(headCx + shift * 0.6, headCy - headRy * 0.54, headRx * 0.78, headRy * 0.16, 0, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
      // Gold badge emblem
      ctx.fillStyle = '#DFB85B';
      ctx.beginPath();
      ctx.arc(headCx + shift * 0.5, headCy - headRy * 0.85, headRx * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (hat === 'chef_toque') {
    ctx.fillStyle = '#F7F5F0';
    ctx.beginPath();
    ctx.arc(headCx - headRx * 0.34, headCy - headRy * 1.18, headRx * 0.44, 0, Math.PI * 2);
    ctx.arc(headCx + headRx * 0.34, headCy - headRy * 1.18, headRx * 0.44, 0, Math.PI * 2);
    ctx.arc(headCx, headCy - headRy * 1.32, headRx * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ECE9E2';
    ctx.beginPath();
    ctx.roundRect(headCx - headRx * 0.72, headCy - headRy * 1.05, headRx * 1.44, headRy * 0.38, 6);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'nurse_cap') {
    ctx.fillStyle = '#F8F9F7';
    ctx.beginPath();
    ctx.moveTo(headCx - headRx * 0.62, headCy - headRy * 0.82);
    ctx.lineTo(headCx - headRx * 0.48, headCy - headRy * 1.24);
    ctx.lineTo(headCx + headRx * 0.48, headCy - headRy * 1.24);
    ctx.lineTo(headCx + headRx * 0.62, headCy - headRy * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!isBack) {
      ctx.strokeStyle = '#C94440';
      ctx.lineWidth = Math.max(2, lineW * 1.1);
      ctx.beginPath();
      ctx.moveTo(headCx + shift * 0.4, headCy - headRy * 1.1);
      ctx.lineTo(headCx + shift * 0.4, headCy - headRy * 0.9);
      ctx.moveTo(headCx - headRx * 0.12 + shift * 0.4, headCy - headRy * 1.0);
      ctx.lineTo(headCx + headRx * 0.12 + shift * 0.4, headCy - headRy * 1.0);
      ctx.stroke();
    }
  } else if (hat === 'beanie') {
    ctx.fillStyle = outfit.accentColor;
    ctx.beginPath();
    ctx.ellipse(headCx, headCy - headRy * 0.68, headRx * 0.98, headRy * 0.56, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cuff fold
    ctx.fillStyle = '#A84734';
    ctx.beginPath();
    ctx.roundRect(headCx - headRx * 1.0, headCy - headRy * 0.72, headRx * 2.0, headRy * 0.25, 6);
    ctx.fill();
    ctx.stroke();
    // Pom-pom
    ctx.fillStyle = '#EFE9DD';
    ctx.beginPath();
    ctx.arc(headCx, headCy - headRy * 1.26, headRx * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'rain_hood') {
    // Yellow hood arching softly around head without hiding face
    ctx.fillStyle = outfit.topColor;
    ctx.beginPath();
    ctx.ellipse(headCx, headCy - headRy * 0.12, headRx * 1.18, headRy * 1.12, 0, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(headCx + headRx * 1.05, headCy + headRy * 0.55);
    if (isBack) {
      ctx.lineTo(headCx - headRx * 1.05, headCy + headRy * 0.55);
      ctx.closePath();
    } else {
      ctx.arc(headCx, headCy - headRy * 0.05, headRx * 0.98, 0.22, Math.PI - 0.22, true);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'flat_cap') {
    ctx.fillStyle = '#6A5B4D';
    ctx.beginPath();
    ctx.ellipse(headCx + shift * 0.3, headCy - headRy * 0.74, headRx * 1.02, headRy * 0.34, -0.05, Math.PI * 0.95, Math.PI * 2.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!isBack) {
      ctx.beginPath();
      ctx.ellipse(headCx + shift * 0.75 + headRx * 0.15, headCy - headRy * 0.68, headRx * 0.62, headRy * 0.12, 0.08, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTaperedLash(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  tx: number,
  ty: number,
  cx: number,
  cy: number,
  baseWidth: number,
  color: string
): void {
  const dx = tx - bx;
  const dy = ty - by;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(bx + nx * baseWidth * 0.5, by + ny * baseWidth * 0.5);
  ctx.quadraticCurveTo(cx + nx * baseWidth * 0.2, cy + ny * baseWidth * 0.2, tx, ty);
  ctx.quadraticCurveTo(cx - nx * baseWidth * 0.2, cy - ny * baseWidth * 0.2, bx - nx * baseWidth * 0.5, by - ny * baseWidth * 0.5);
  ctx.closePath();
  ctx.fill();
}

function splitQuadBezier(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number
): {
  mx: number;
  my: number;
  ex: number;
  ey: number;
  tx: number;
  ty: number;
} {
  const x01 = lerp(x0, cx, t);
  const y01 = lerp(y0, cy, t);
  const x12 = lerp(cx, x1, t);
  const y12 = lerp(cy, y1, t);
  const ex = lerp(x01, x12, t);
  const ey = lerp(y01, y12, t);
  const dx = x12 - x01;
  const dy = y12 - y01;
  const len = Math.hypot(dx, dy) || 1;
  return { mx: x01, my: y01, ex, ey, tx: dx / len, ty: dy / len };
}

function drawCuffBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tx: number,
  ty: number,
  halfWidth: number,
  thickness: number,
  fillColor: string,
  outlineColor: string,
  outlineWidth: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(ty, tx));
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = outlineWidth;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(-thickness * 0.5, -halfWidth, thickness, halfWidth * 2, Math.min(2.5, thickness * 0.35));
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  arch: CharacterArchetype,
  expression: CharacterExpression,
  angle: CharacterAngle,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  lineW: number,
  headOutlineW: number,
  lookX: number,
  lookY: number,
  blinkAmt: number,
  isTalking: boolean,
  animTime: number,
  eyeSizeScale: number,
  browThicknessScale: number,
  layer: 'full' | 'base' | 'brows' = 'full',
  expressionIntensity = 1,
  mouthShape?: MouthShapeId,
  fx?: Partial<ExpressionEffects>
): void {
  const drawBase = layer === 'full' || layer === 'base';
  const drawBrows = layer === 'full' || layer === 'brows';
  const effIntensity = clamp(expressionIntensity, 0, 1);

  // Normalize legacy aliases cleanly
  const exp: CharacterExpression =
    expression === 'bahagia'
      ? 'senang'
      : expression === 'panik'
      ? 'takut'
      : expression === 'tertawa'
      ? 'senang'
      : expression;

  const turnDir = angle === 'three_quarter_left' ? -1 : angle === 'three_quarter_right' ? 1 : 0;
  const is3Q = turnDir !== 0;
  // Subtle gentle 3/4 shift so BOTH eyes stay cleanly visible with natural perspective
  const shiftX = turnDir * rx * 0.14;
  const faceX = cx + shiftX + lookX * rx * 0.08;
  const faceY = cy + ry * 0.04 + lookY * ry * 0.06;

  const isFemaleLid = arch.lidStyle === 'curved_female';
  const isChildOpen = arch.lidStyle === 'open_child';
  const isNeutralSoft = arch.lidStyle === 'soft_neutral';
  const isMaleLid = arch.lidStyle === 'flat_male';
  const isSweepingLash = arch.eyelashes === 'sweeping_female';
  const isShortLash = arch.eyelashes === 'short_soft';

  const eyeSpread =
    rx * (isFemaleLid ? 0.325 : 0.335) * (arch.eyeSpacing / 0.31) * (is3Q ? 0.89 : 1);
  const eyeY = faceY - ry * 0.01;

  // Base eye width scaled cleanly from head rx
  const eyeW = rx * (isFemaleLid ? 0.19 : isChildOpen ? 0.20 : 0.195) * arch.eyeSize * eyeSizeScale;
  const lidSpan = eyeW * (isFemaleLid ? 1.15 : 1.24);
  // Female upper eyelid ~15% thinner than previous (0.88 -> 0.75) for cleaner awake look
  const lidThick = Math.max(1.75, headOutlineW * (isFemaleLid ? 0.75 : isMaleLid ? 0.94 : 0.82));

  ctx.save();
  ctx.strokeStyle = V2_PALETTE.eye;
  ctx.fillStyle = V2_PALETTE.eye;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Per-expression dynamic parameters for integrated lids, dynamic eyebrows, and emotion fx
  let leftLidTilt = arch.browTilt;
  let rightLidTilt = -arch.browTilt;
  let lidDrop = 0;
  let eyeDepthScale = 1.0;
  let browLift = 0;
  let leftBrowTilt = 0;
  let rightBrowTilt = 0;
  let browAlpha = arch.hasSeparateBrows ? 1.0 : 0.0; // Male dynamic brows appear/hide per expression!
  let browArch = isFemaleLid ? 0.095 : 0.04;
  let leftBrowExtraLift = 0;
  let rightBrowExtraLift = 0;
  let wideRing = false;
  let mildWide = false;
  let happyArc = false;
  let sleepyArc = false;
  let glassyCry = false;
  let sobbingCry = false;
  let showTears: 'none' | 'light' | 'heavy' = 'none';
  let pupilScale = 0.44;
  let showBlush = false;
  let eyeGazeShiftX = 0;

  switch (exp) {
    case 'netral':
      browAlpha = arch.hasSeparateBrows ? 1.0 : 0.0;
      break;
    case 'senyum_tipis':
      browAlpha = arch.hasSeparateBrows ? 1.0 : 0.55;
      browLift = -ry * 0.035;
      browArch = isFemaleLid ? 0.1 : 0.06;
      lidDrop = -ry * 0.015;
      eyeDepthScale = 0.98;
      break;
    case 'senang':
      happyArc = true;
      browAlpha = arch.hasSeparateBrows ? 1.0 : 0.95;
      browLift = -ry * 0.075;
      browArch = 0.095;
      leftBrowTilt = -0.1;
      rightBrowTilt = 0.1;
      showBlush = true;
      break;
    case 'marah':
      browAlpha = 1.0;
      browLift = ry * 0.06;
      browArch = -0.025;
      leftBrowTilt = 0.48;
      rightBrowTilt = -0.48;
      lidDrop = ry * 0.045;
      leftLidTilt = 0.36;
      rightLidTilt = -0.36;
      eyeDepthScale = 0.76;
      break;
    case 'sedih':
      // Clear somber sadness WITHOUT tears (distinct from menangis_ringan & menangis)
      browAlpha = 1.0;
      browLift = -ry * 0.03;
      browArch = 0.025;
      leftBrowTilt = -0.42;
      rightBrowTilt = 0.42;
      lidDrop = ry * 0.035;
      leftLidTilt = -0.28;
      rightLidTilt = 0.28;
      eyeDepthScale = 0.84;
      break;
    case 'terkejut':
      wideRing = true;
      pupilScale = 0.32;
      browAlpha = 1.0;
      browLift = -ry * 0.19;
      browArch = 0.12;
      leftBrowTilt = -0.08;
      rightBrowTilt = 0.08;
      break;
    case 'kaget_ringan':
      mildWide = true;
      pupilScale = 0.42;
      browAlpha = 1.0;
      browLift = -ry * 0.12;
      browArch = 0.085;
      leftBrowTilt = -0.09;
      rightBrowTilt = 0.09;
      break;
    case 'berbicara':
      browAlpha = arch.hasSeparateBrows ? 1.0 : 0.75;
      browLift = -ry * 0.055;
      browArch = 0.065;
      eyeDepthScale = 1.0;
      break;
    case 'takut':
      wideRing = true;
      pupilScale = 0.28;
      browAlpha = 1.0;
      browLift = -ry * 0.13;
      browArch = 0.045;
      leftBrowTilt = -0.42;
      rightBrowTilt = 0.42;
      break;
    case 'kesal':
      browAlpha = 1.0;
      browLift = ry * 0.045;
      browArch = 0.0;
      leftBrowTilt = 0.24;
      rightBrowTilt = -0.18;
      lidDrop = ry * 0.095;
      leftLidTilt = 0.14;
      rightLidTilt = -0.08;
      eyeDepthScale = 0.56;
      eyeGazeShiftX = rx * 0.03;
      break;
    case 'mengantuk':
      sleepyArc = true;
      browAlpha = arch.hasSeparateBrows ? 0.9 : 0.6;
      browLift = ry * 0.045;
      browArch = 0.015;
      leftBrowTilt = -0.16;
      rightBrowTilt = 0.16;
      break;
    case 'malu':
      browAlpha = 1.0;
      browLift = -ry * 0.025;
      browArch = 0.05;
      leftBrowTilt = -0.32;
      rightBrowTilt = 0.32;
      lidDrop = ry * 0.035;
      eyeDepthScale = 0.86;
      eyeGazeShiftX = rx * 0.06;
      showBlush = true;
      break;
    case 'bingung':
      browAlpha = 1.0;
      browLift = -ry * 0.05;
      leftBrowExtraLift = -ry * 0.11;
      rightBrowExtraLift = ry * 0.05;
      leftBrowTilt = -0.36;
      rightBrowTilt = 0.24;
      leftLidTilt = -0.18;
      rightLidTilt = 0.18;
      break;
    case 'sinis':
      browAlpha = 1.0;
      browLift = ry * 0.03;
      leftBrowExtraLift = ry * 0.025;
      rightBrowExtraLift = -ry * 0.06;
      leftBrowTilt = 0.26;
      rightBrowTilt = -0.24;
      lidDrop = ry * 0.08;
      leftLidTilt = 0.22;
      rightLidTilt = -0.12;
      eyeDepthScale = 0.6;
      eyeGazeShiftX = rx * 0.04;
      break;
    case 'menangis_ringan':
      // Light crying: glassy teary drooping eyes, raised furrowed inner brows, gentle rolling tears, trembling sad mouth
      glassyCry = true;
      showTears = 'light';
      browAlpha = 1.0;
      browLift = -ry * 0.05;
      browArch = 0.015;
      leftBrowTilt = -0.48;
      rightBrowTilt = 0.48;
      lidDrop = ry * 0.04;
      leftLidTilt = -0.34;
      rightLidTilt = 0.34;
      eyeDepthScale = 0.82;
      break;
    case 'menangis':
      // Heavy sobbing: naturally curved tightly closed eyelids (NO angle-bracket > < eyes!),
      // strongly raised/furrowed inner brows, continuous natural flowing cheek tears, trembling sobbing mouth
      sobbingCry = true;
      showTears = 'heavy';
      browAlpha = 1.0;
      browLift = -ry * 0.065;
      browArch = -0.02;
      leftBrowTilt = -0.56;
      rightBrowTilt = 0.56;
      break;
  }

  // Blend expression deltas smoothly by expressionIntensity (0..1)
  if (effIntensity < 0.999) {
    const baseTilt = arch.browTilt;
    const baseArch = isFemaleLid ? 0.095 : 0.04;
    leftLidTilt = lerp(baseTilt, leftLidTilt, effIntensity);
    rightLidTilt = lerp(-baseTilt, rightLidTilt, effIntensity);
    lidDrop *= effIntensity;
    eyeDepthScale = lerp(1.0, eyeDepthScale, effIntensity);
    browLift *= effIntensity;
    leftBrowTilt *= effIntensity;
    rightBrowTilt *= effIntensity;
    browArch = lerp(baseArch, browArch, effIntensity);
    leftBrowExtraLift *= effIntensity;
    rightBrowExtraLift *= effIntensity;
    if (effIntensity < 0.45) {
      wideRing = false;
      mildWide = false;
      happyArc = false;
      sobbingCry = false;
    }
  }

  // Optional FX overrides (ALL OFF unless explicitly enabled in Tahap 02 controls!)
  if (fx?.blush) showBlush = true;
  if (fx?.tears && showTears === 'none') showTears = 'light';
  const showSweat = Boolean(fx?.sweat);
  const showTremor = Boolean(fx?.tremor);
  const showEyesX = Boolean(fx?.eyesX);
  const showDizzy = Boolean(fx?.dizzy);

  // Subtle organic talk animation preserves active emotion!
  const effectiveTalking = isTalking || exp === 'berbicara';
  const talkWave = effectiveTalking
    ? clamp(Math.sin(animTime * 11.5) * 0.58 + Math.sin(animTime * 19.3) * 0.42, 0.05, 1)
    : 0;

  // Natural facial tremble motion when crying
  const cryTremble =
    exp === 'menangis'
      ? Math.sin(animTime * 28) * ry * 0.008
      : exp === 'menangis_ringan'
      ? Math.sin(animTime * 18) * ry * 0.004
      : 0;

  const eyePositions: number[] = [faceX - eyeSpread, faceX + eyeSpread];

  const browBaseY = eyeY - ry * (isFemaleLid ? 0.275 : 0.24) + browLift + cryTremble * 0.6;

  if (drawBase) {
  // Subtle natural warm cheek tone for senang/malu (no graphic hash lines)
  if (showBlush) {
    ctx.fillStyle = 'rgba(232, 134, 118, 0.28)';
    eyePositions.forEach((ex, idx) => {
      const sideDir = idx === 0 ? -1 : 1;
      const bx = ex + sideDir * rx * 0.11;
      const by = eyeY + ry * 0.24;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx * 0.12, ry * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = V2_PALETTE.eye;
    ctx.strokeStyle = V2_PALETTE.eye;
  }

  // Natural tears flowing softly along the cheeks (NEVER floating graphic icons!)
  if (showTears !== 'none') {
    const isHeavy = showTears === 'heavy';
    eyePositions.forEach((ex, idx) => {
      const sideDir = idx === 0 ? -1 : 1;
      const perspScale = is3Q ? (sideDir === turnDir ? 1.0 : 0.88) : 1.0;
      const tx = ex + sideDir * eyeW * 0.14;
      const startY = eyeY + ry * (isHeavy ? 0.09 : 0.12);
      const maxLen = ry * (isHeavy ? 0.56 : 0.34);
      const flowShift = ((animTime * (isHeavy ? 0.9 : 0.45) + idx * 0.37) % 1);

      ctx.save();
      // Soft translucent tear trail clinging to the cheek contour
      const trailGrad = ctx.createLinearGradient(tx, startY, tx + sideDir * rx * 0.04, startY + maxLen);
      trailGrad.addColorStop(0, isHeavy ? 'rgba(176, 224, 248, 0.88)' : 'rgba(186, 228, 250, 0.72)');
      trailGrad.addColorStop(0.7, isHeavy ? 'rgba(146, 206, 242, 0.68)' : 'rgba(156, 214, 245, 0.45)');
      trailGrad.addColorStop(1, 'rgba(156, 214, 245, 0.0)');

      ctx.fillStyle = trailGrad;
      const wTop = eyeW * (isHeavy ? 0.22 : 0.13) * perspScale;
      const wBot = eyeW * (isHeavy ? 0.30 : 0.17) * perspScale;
      ctx.beginPath();
      ctx.moveTo(tx - wTop, startY);
      ctx.bezierCurveTo(
        tx - wTop * 1.1,
        startY + maxLen * 0.45,
        tx - wBot * 0.9 + sideDir * rx * 0.03,
        startY + maxLen * 0.82,
        tx + sideDir * rx * 0.03,
        startY + maxLen
      );
      ctx.bezierCurveTo(
        tx + wBot * 0.9 + sideDir * rx * 0.03,
        startY + maxLen * 0.82,
        tx + wTop * 1.1,
        startY + maxLen * 0.45,
        tx + wTop,
        startY
      );
      ctx.closePath();
      ctx.fill();

      // Delicate rolling sheen highlight along cheek tear stream
      const dropY = startY + flowShift * maxLen * 0.82;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.ellipse(
        tx + sideDir * flowShift * rx * 0.025,
        dropY,
        Math.max(1.1, wTop * 0.56),
        Math.max(1.8, ry * (isHeavy ? 0.055 : 0.042)),
        sideDir * 0.08,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Extra tiny secondary tear bead for heavy sobbing
      if (isHeavy) {
        const dropY2 = startY + ((flowShift + 0.52) % 1) * maxLen * 0.76;
        ctx.fillStyle = 'rgba(220, 242, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(tx - sideDir * wTop * 0.35, dropY2, Math.max(1.0, wTop * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  // Draw eyes with integrated upper eyelids (refined female openness & slightly shorter lashes)
  const isBlinking = blinkAmt > 0.65;
  eyePositions.forEach((exBase, idx) => {
    const ex = exBase + eyeGazeShiftX;
    const outerDir = idx === 0 ? -1 : 1;
    // Gentle perspective foreshortening on the far eye during 3/4 Left/Right
    const perspX = is3Q ? (outerDir === turnDir ? 1.0 : 0.89) : 1.0;
    const localEyeW = eyeW * perspX;
    const localLidSpan = lidSpan * perspX;
    const lidTilt = idx === 0 ? leftLidTilt : rightLidTilt;

    const drawOuterLashes = (tipX: number, tipY: number, closed: boolean) => {
      if (!isSweepingLash && !isShortLash) return;
      // Slightly shorter delicate feminine lashes (~24% shorter than before)
      const scale = (isSweepingLash ? 0.76 : 0.56) * perspX;
      const lw = Math.max(1.2, lidThick * (isSweepingLash ? 0.64 : 0.54));
      if (closed) {
        drawTaperedLash(
          ctx,
          tipX - outerDir * eyeW * 0.12,
          tipY + ry * 0.01,
          tipX + outerDir * eyeW * 0.56 * scale,
          tipY - ry * 0.05 * scale,
          tipX + outerDir * eyeW * 0.28 * scale,
          tipY - ry * 0.005,
          lw,
          V2_PALETTE.eye
        );
        drawTaperedLash(
          ctx,
          tipX - outerDir * eyeW * 0.28,
          tipY + ry * 0.015,
          tipX + outerDir * eyeW * 0.34 * scale,
          tipY - ry * 0.095 * scale,
          tipX + outerDir * eyeW * 0.08 * scale,
          tipY - ry * 0.025,
          lw * 0.78,
          V2_PALETTE.eye
        );
      } else {
        drawTaperedLash(
          ctx,
          tipX - outerDir * eyeW * 0.22,
          tipY - ry * 0.012,
          tipX + outerDir * eyeW * 0.58 * scale,
          tipY - ry * 0.115 * scale,
          tipX + outerDir * eyeW * 0.26 * scale,
          tipY - ry * 0.025 * scale,
          lw * 1.05,
          V2_PALETTE.eye
        );
        drawTaperedLash(
          ctx,
          tipX - outerDir * eyeW * 0.34,
          tipY - ry * 0.032,
          tipX + outerDir * eyeW * 0.38 * scale,
          tipY - ry * 0.155 * scale,
          tipX + outerDir * eyeW * 0.12 * scale,
          tipY - ry * 0.068 * scale,
          lw * 0.85,
          V2_PALETTE.eye
        );
      }
    };

    if (showEyesX) {
      // Optional stylized X eyes (OFF by default)
      const xr = localEyeW * 0.62;
      const yr = ry * 0.095;
      ctx.strokeStyle = V2_PALETTE.eye;
      ctx.lineWidth = Math.max(2, lidThick * 0.95);
      ctx.beginPath();
      ctx.moveTo(ex - xr, eyeY - yr);
      ctx.lineTo(ex + xr, eyeY + yr);
      ctx.moveTo(ex + xr, eyeY - yr);
      ctx.lineTo(ex - xr, eyeY + yr);
      ctx.stroke();
    } else if (sobbingCry) {
      // Natural curved closed crying eyelids with delicate crease lines — NO sharp `> <` angles!
      const ey = eyeY + ry * 0.03 + cryTremble;
      ctx.strokeStyle = V2_PALETTE.eye;
      ctx.lineWidth = lidThick * 0.96;
      ctx.beginPath();
      ctx.moveTo(ex - localLidSpan * 0.88, ey - ry * 0.02);
      ctx.quadraticCurveTo(ex, ey + ry * 0.11, ex + localLidSpan * 0.88, ey - ry * 0.015);
      ctx.stroke();

      // Subtle pinched inner emotion crease (gentle curved line)
      ctx.strokeStyle = 'rgba(48, 37, 34, 0.38)';
      ctx.lineWidth = Math.max(0.9, lidThick * 0.42);
      ctx.beginPath();
      ctx.moveTo(ex - outerDir * localLidSpan * 0.56, ey - ry * 0.06);
      ctx.quadraticCurveTo(ex, ey + ry * 0.015, ex + outerDir * localLidSpan * 0.42, ey - ry * 0.045);
      ctx.stroke();

      // Tiny glossy tear film along bottom of squeezed lid
      ctx.strokeStyle = 'rgba(182, 228, 250, 0.85)';
      ctx.lineWidth = Math.max(1.3, lidThick * 0.55);
      ctx.beginPath();
      ctx.moveTo(ex - localLidSpan * 0.52, ey + ry * 0.065);
      ctx.quadraticCurveTo(ex, ey + ry * 0.125, ex + localLidSpan * 0.52, ey + ry * 0.065);
      ctx.stroke();

      if (isFemaleLid) {
        drawOuterLashes(ex + outerDir * localLidSpan * 0.86, ey - ry * 0.015, true);
      }
      return;
    }

    if (isBlinking || happyArc || sleepyArc) {
      ctx.strokeStyle = V2_PALETTE.eye;
      ctx.lineWidth = lidThick;
      ctx.beginPath();
      if (happyArc) {
        ctx.moveTo(ex - localLidSpan * 0.88, eyeY + ry * 0.04);
        ctx.quadraticCurveTo(ex, eyeY - ry * 0.12, ex + localLidSpan * 0.88, eyeY + ry * 0.04);
        ctx.stroke();
        drawOuterLashes(ex + outerDir * localLidSpan * 0.86, eyeY + ry * 0.03, true);
      } else if (sleepyArc) {
        ctx.moveTo(ex - localLidSpan * 0.88, eyeY + ry * 0.01);
        ctx.quadraticCurveTo(ex, eyeY + ry * 0.13, ex + localLidSpan * 0.88, eyeY + ry * 0.01);
        ctx.stroke();
        drawOuterLashes(ex + outerDir * localLidSpan * 0.86, eyeY + ry * 0.01, true);
      } else {
        ctx.moveTo(ex - localLidSpan * 0.95, eyeY + ry * 0.035);
        ctx.quadraticCurveTo(ex, eyeY + ry * (isFemaleLid ? 0.085 : 0.065), ex + localLidSpan * 0.95, eyeY + ry * 0.035);
        ctx.stroke();
        drawOuterLashes(ex + outerDir * localLidSpan * 0.92, eyeY + ry * 0.032, true);
      }
      return;
    }

    if (wideRing || mildWide) {
      const wrx = localEyeW * (mildWide ? 0.84 : 0.94);
      const wry = ry * (mildWide ? 0.145 : 0.175);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = V2_PALETTE.eye;
      ctx.lineWidth = Math.max(1.8, headOutlineW * 0.68);
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, wrx, wry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = V2_PALETTE.eye;
      ctx.beginPath();
      ctx.arc(
        ex + lookX * wrx * 0.25,
        eyeY + lookY * wry * 0.25,
        Math.max(1.8, wrx * pupilScale),
        0,
        Math.PI * 2
      );
      ctx.fill();

      if (isFemaleLid) {
        ctx.strokeStyle = V2_PALETTE.eye;
        ctx.lineWidth = lidThick * 0.92;
        ctx.beginPath();
        ctx.moveTo(ex - localLidSpan * 0.95, eyeY - wry * 0.72);
        ctx.quadraticCurveTo(ex, eyeY - wry * 1.24, ex + localLidSpan * 0.95, eyeY - wry * 0.72);
        ctx.stroke();
        drawOuterLashes(ex + outerDir * localLidSpan * 0.92, eyeY - wry * 0.76, false);
      }
    } else {
      const eyeHalfW = localEyeW * (isFemaleLid ? 0.64 : isChildOpen ? 0.68 : isNeutralSoft ? 0.62 : 0.64);
      // Slightly more open female normal eye so it looks bright and alert (not sleepy!)
      const eyeDepth =
        ry *
        (isFemaleLid ? 0.205 : isChildOpen ? 0.195 : isNeutralSoft ? 0.155 : 0.135) *
        eyeDepthScale;

      const lidCenterY = eyeY - ry * (isFemaleLid ? 0.068 : isChildOpen ? 0.075 : 0.048) + lidDrop + cryTremble * 0.4;
      const dyTilt = Math.sin(lidTilt) * localLidSpan * 0.55;
      const leftTipX = ex - localLidSpan;
      const rightTipX = ex + localLidSpan;
      const leftTipY = lidCenterY + (isFemaleLid ? ry * 0.042 : ry * 0.036) - dyTilt;
      const rightTipY = lidCenterY + (isFemaleLid ? ry * 0.042 : ry * 0.036) + dyTilt;
      const peakY = lidCenterY - (isFemaleLid ? ry * 0.064 : isChildOpen ? ry * 0.068 : ry * 0.032);

      // 1. Clipped solid rounded-bottom dark eye
      ctx.save();
      ctx.beginPath();
      if (isFemaleLid) {
        const innerShift = outerDir * -1;
        const innerX = ex + innerShift * localLidSpan * 0.96;
        const outerX = ex + outerDir * localLidSpan * 0.98;
        const innerY = innerShift < 0 ? leftTipY : rightTipY;
        const outerY = outerDir < 0 ? leftTipY : rightTipY;
        const ctrlX = ex + outerDir * localLidSpan * 0.05;
        ctx.moveTo(innerX, innerY + ry * 0.008);
        ctx.quadraticCurveTo(ctrlX, peakY - ry * 0.02, outerX, outerY);
        ctx.lineTo(outerX + outerDir * localEyeW * 0.4, lidCenterY + eyeDepth * 1.6);
        ctx.lineTo(innerX - outerDir * localEyeW * 0.4, lidCenterY + eyeDepth * 1.6);
      } else {
        ctx.moveTo(leftTipX, leftTipY);
        ctx.quadraticCurveTo(ex, peakY, rightTipX, rightTipY);
        ctx.lineTo(rightTipX + localEyeW * 0.4, lidCenterY + eyeDepth * 1.6);
        ctx.lineTo(leftTipX - localEyeW * 0.4, lidCenterY + eyeDepth * 1.6);
      }
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = V2_PALETTE.eye;
      ctx.beginPath();
      ctx.moveTo(ex - eyeHalfW, peakY - ry * 0.08);
      ctx.lineTo(ex + eyeHalfW, peakY - ry * 0.08);
      ctx.bezierCurveTo(
        ex + eyeHalfW * 1.04,
        lidCenterY + eyeDepth * 0.78,
        ex + eyeHalfW * 0.58,
        lidCenterY + eyeDepth * 1.12,
        ex,
        lidCenterY + eyeDepth * 1.12
      );
      ctx.bezierCurveTo(
        ex - eyeHalfW * 0.58,
        lidCenterY + eyeDepth * 1.12,
        ex - eyeHalfW * 1.04,
        lidCenterY + eyeDepth * 0.78,
        ex - eyeHalfW,
        peakY - ry * 0.08
      );
      ctx.closePath();
      ctx.fill();

      // Subtle glossy watery highlight for light crying (berkaca-kaca)
      if (glassyCry) {
        ctx.fillStyle = 'rgba(218, 242, 255, 0.88)';
        ctx.beginPath();
        ctx.ellipse(ex - eyeHalfW * 0.24, lidCenterY + eyeDepth * 0.46, Math.max(1.4, eyeHalfW * 0.28), Math.max(1.2, eyeDepth * 0.2), -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(176, 224, 248, 0.72)';
        ctx.beginPath();
        ctx.ellipse(ex, lidCenterY + eyeDepth * 0.96, eyeHalfW * 0.78, Math.max(1.2, eyeDepth * 0.2), 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (isChildOpen && eyeDepth > 3.2) {
        ctx.fillStyle = 'rgba(255, 250, 240, 0.78)';
        ctx.beginPath();
        ctx.arc(ex - eyeHalfW * 0.25, lidCenterY + eyeDepth * 0.45, Math.max(1.0, eyeHalfW * 0.22), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Lower watery lid sheen when glassyCry is active
      if (glassyCry) {
        ctx.strokeStyle = 'rgba(182, 228, 250, 0.88)';
        ctx.lineWidth = Math.max(1.2, lidThick * 0.5);
        ctx.beginPath();
        ctx.moveTo(ex - eyeHalfW * 0.78, lidCenterY + eyeDepth * 1.06);
        ctx.quadraticCurveTo(ex, lidCenterY + eyeDepth * 1.24, ex + eyeHalfW * 0.78, lidCenterY + eyeDepth * 1.06);
        ctx.stroke();
      }

      // 2. Integrated upper eyelid arc (15% thinner on female)
      ctx.strokeStyle = V2_PALETTE.eye;
      ctx.lineWidth = lidThick;
      ctx.beginPath();
      if (isFemaleLid) {
        const innerShift = outerDir * -1;
        const innerY = innerShift < 0 ? leftTipY : rightTipY;
        const outerY = outerDir < 0 ? leftTipY : rightTipY;
        const ctrlX = ex + outerDir * localLidSpan * 0.05;
        ctx.moveTo(ex + innerShift * localLidSpan * 0.96, innerY + ry * 0.008);
        ctx.quadraticCurveTo(ctrlX, peakY - ry * 0.02, ex + outerDir * localLidSpan * 0.98, outerY);
      } else {
        ctx.moveTo(leftTipX, leftTipY);
        ctx.quadraticCurveTo(ex, peakY, rightTipX, rightTipY);
      }
      ctx.stroke();

      // 3. Tapered slightly shortened lashes for female archetypes only
      if (isFemaleLid) {
        const tipX = outerDir < 0 ? leftTipX + localLidSpan * 0.04 : rightTipX - localLidSpan * 0.04;
        const tipY = outerDir < 0 ? leftTipY : rightTipY;
        drawOuterLashes(tipX, tipY, false);
      }
    }
  });

  // Senior wire glasses
  if (arch.glasses) {
    ctx.strokeStyle = '#5D4C3E';
    ctx.lineWidth = Math.max(1.2, lineW * 0.65);
    const lensR = eyeW * 1.15;
    eyePositions.forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, eyeY + ry * 0.01, lensR, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(faceX - eyeSpread + lensR, eyeY + ry * 0.01);
    ctx.lineTo(faceX + eyeSpread - lensR, eyeY + ry * 0.01);
    ctx.stroke();
  }

  // Optional FX (OFF by default, carefully placed away from eyes/hair center, zero ?/!)
  if (showSweat) {
    const swSide = turnDir < 0 ? -1 : 1;
    const swX = faceX + swSide * rx * 0.62;
    const swShift = ((animTime * 0.42) % 1) * ry * 0.08;
    const swY = eyeY - ry * 0.24 + swShift;
    const swR = Math.max(2.6, rx * 0.085);
    ctx.save();
    ctx.fillStyle = '#B8E5FA';
    ctx.strokeStyle = '#3B6D88';
    ctx.lineWidth = Math.max(0.9, lineW * 0.45);
    ctx.beginPath();
    ctx.moveTo(swX, swY - swR * 1.45);
    ctx.quadraticCurveTo(swX + swR * 1.15, swY + swR * 0.3, swX, swY + swR * 1.05);
    ctx.quadraticCurveTo(swX - swR * 1.15, swY + swR * 0.3, swX, swY - swR * 1.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(swX - swR * 0.24, swY + swR * 0.15, swR * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (showTremor) {
    ctx.save();
    ctx.strokeStyle = 'rgba(48, 37, 34, 0.45)';
    ctx.lineWidth = Math.max(1.0, lineW * 0.5);
    const vib = Math.sin(animTime * 36) * rx * 0.02;
    [-1, 1].forEach((side) => {
      const tx = cx + side * rx * 1.08 + vib;
      ctx.beginPath();
      ctx.moveTo(tx, cy - ry * 0.34);
      ctx.quadraticCurveTo(tx + side * rx * 0.09, cy, tx, cy + ry * 0.34);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tx + side * rx * 0.1, cy - ry * 0.22);
      ctx.quadraticCurveTo(tx + side * rx * 0.18, cy, tx + side * rx * 0.1, cy + ry * 0.22);
      ctx.stroke();
    });
    ctx.restore();
  }

  if (showDizzy) {
    ctx.save();
    const spin = animTime * 2.8;
    const orbitY = cy - ry * 1.08;
    ctx.strokeStyle = 'rgba(218, 178, 86, 0.88)';
    ctx.lineWidth = Math.max(1.4, lineW * 0.65);
    ctx.beginPath();
    ctx.ellipse(cx, orbitY, rx * 0.52, ry * 0.13, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * Math.PI * 2) / 3;
      const sx = cx + Math.cos(a) * rx * 0.52;
      const sy = orbitY + Math.sin(a) * ry * 0.13;
      ctx.fillStyle = '#F6C453';
      ctx.strokeStyle = '#302522';
      ctx.lineWidth = Math.max(0.8, lineW * 0.38);
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(2.2, rx * 0.065), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  } // end if (drawBase) pre-brow block

  // DYNAMIC EYEBROWS:
  // - Female: always visible, thin graceful arches (100% preserved!)
  // - Male: dynamically appear, hide, lift, drop, furrow & slant per expression!
  if (drawBrows && browAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = browAlpha;
    const browSpan = eyeW * (isFemaleLid ? 1.05 : 1.08);
    const baseThick = isFemaleLid
      ? headOutlineW * 0.48 * (arch.browThickness / 0.6)
      : headOutlineW * 0.72 * (arch.browThickness / 1.0);
    const browThick = Math.max(1.2, baseThick * browThicknessScale);
    ctx.strokeStyle = V2_PALETTE.eye;
    ctx.lineWidth = browThick;
    ctx.lineCap = 'round';
    eyePositions.forEach((ex, idx) => {
      const tilt = idx === 0 ? leftBrowTilt : rightBrowTilt;
      const extraY = idx === 0 ? leftBrowExtraLift : rightBrowExtraLift;
      const by = browBaseY + extraY;
      const archH = ry * browArch;
      ctx.beginPath();
      ctx.moveTo(ex - browSpan, by + Math.sin(tilt) * browSpan * 0.48 + archH * 0.25);
      ctx.quadraticCurveTo(ex, by - archH, ex + browSpan, by - Math.sin(tilt) * browSpan * 0.48 + archH * 0.25);
      ctx.stroke();
    });
    ctx.restore();
  }

  // Mouth — synced with emotion AND talking wave (talking NEVER erases emotion!)
  if (drawBase) {
  const mouthY = faceY + ry * 0.37 + cryTremble * 1.1;
  const mouthW = rx * 0.21 * arch.mouthWidth;
  const isFeminineMouth = arch.mouthStyle === 'feminine';
  const isChildMouth = arch.mouthStyle === 'child_innocent';

  ctx.strokeStyle = V2_PALETTE.eye;
  ctx.lineWidth = Math.max(1.6, headOutlineW * (isFeminineMouth ? 0.56 : 0.72));
  ctx.fillStyle = V2_PALETTE.eye;

  if (talkWave > 0.14) {
    // Emotion-preserving live speech mouth!
    const openH = ry * (0.045 + talkWave * (exp === 'marah' || exp === 'menangis' ? 0.145 : 0.115));
    const openW = mouthW * (0.58 + talkWave * 0.24);
    ctx.beginPath();
    if (exp === 'marah') {
      ctx.moveTo(faceX - openW * 1.1, mouthY + openH * 0.4);
      ctx.quadraticCurveTo(faceX, mouthY - openH * 0.8, faceX + openW * 1.1, mouthY + openH * 0.4);
      ctx.quadraticCurveTo(faceX, mouthY + openH * 1.15, faceX - openW * 1.1, mouthY + openH * 0.4);
      ctx.closePath();
      ctx.fillStyle = '#3C1E1C';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(faceX - openW * 0.55, mouthY - openH * 0.16, openW * 1.1, openH * 0.26);
    } else if (exp === 'sedih' || exp === 'menangis_ringan' || exp === 'menangis' || exp === 'takut') {
      ctx.ellipse(faceX + cryTremble * 0.4, mouthY + ry * 0.04, openW * 0.86, openH * 0.85, 0, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(faceX, mouthY + openH * 0.9, faceX - openW * 0.86, mouthY + ry * 0.04);
      ctx.fillStyle = '#3C1E1C';
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.ellipse(faceX, mouthY + ry * 0.02, openW, openH, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#3C1E1C';
      ctx.fill();
      ctx.stroke();
      if (talkWave > 0.36) {
        ctx.fillStyle = '#CF6B67';
        ctx.beginPath();
        ctx.ellipse(faceX, mouthY + ry * 0.02 + openH * 0.42, openW * 0.54, openH * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (mouthShape) {
    // Explicit Tahap 02 mouth shape override (diam, terbuka, sempit, bulat, gigi, senyum)
    ctx.beginPath();
    switch (mouthShape) {
      case 'diam':
        ctx.moveTo(faceX - mouthW * 0.56, mouthY + ry * 0.015);
        ctx.quadraticCurveTo(faceX, mouthY + ry * 0.025, faceX + mouthW * 0.56, mouthY + ry * 0.015);
        ctx.stroke();
        break;
      case 'terbuka':
        ctx.fillStyle = '#3C1E1C';
        ctx.ellipse(faceX, mouthY + ry * 0.05, mouthW * 0.62, ry * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#CF6B67';
        ctx.beginPath();
        ctx.ellipse(faceX, mouthY + ry * 0.11, mouthW * 0.36, ry * 0.055, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'sempit':
        ctx.fillStyle = '#3C1E1C';
        ctx.ellipse(faceX, mouthY + ry * 0.02, mouthW * 0.52, ry * 0.048, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      case 'bulat':
        ctx.fillStyle = '#3C1E1C';
        ctx.ellipse(faceX, mouthY + ry * 0.04, mouthW * 0.3, ry * 0.105, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      case 'gigi':
        ctx.fillStyle = '#FFFFFF';
        ctx.roundRect(faceX - mouthW * 0.68, mouthY - ry * 0.05, mouthW * 1.36, ry * 0.16, 4);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(faceX - mouthW * 0.66, mouthY + ry * 0.03);
        ctx.lineTo(faceX + mouthW * 0.66, mouthY + ry * 0.03);
        ctx.stroke();
        break;
      case 'senyum':
        ctx.moveTo(faceX - mouthW * 0.72, mouthY - ry * 0.015);
        ctx.quadraticCurveTo(faceX, mouthY + ry * 0.14, faceX + mouthW * 0.72, mouthY - ry * 0.015);
        ctx.stroke();
        break;
    }
  } else {
    ctx.beginPath();
    switch (exp) {
      case 'netral':
        if (isFeminineMouth) {
          ctx.moveTo(faceX - mouthW * 0.56, mouthY - ry * 0.012);
          ctx.quadraticCurveTo(faceX, mouthY + ry * 0.056, faceX + mouthW * 0.56, mouthY - ry * 0.012);
          ctx.stroke();
        } else if (isChildMouth) {
          ctx.moveTo(faceX - mouthW * 0.48, mouthY);
          ctx.quadraticCurveTo(faceX, mouthY + ry * 0.052, faceX + mouthW * 0.48, mouthY);
          ctx.stroke();
        } else if (arch.mouthStyle === 'neutral_balanced') {
          ctx.moveTo(faceX - mouthW * 0.56, mouthY + ry * 0.01);
          ctx.quadraticCurveTo(faceX, mouthY + ry * 0.024, faceX + mouthW * 0.56, mouthY + ry * 0.01);
          ctx.stroke();
        } else {
          // Reference 1 / A: crisp compact neutral line/half-moon
          ctx.fillStyle = V2_PALETTE.eye;
          ctx.moveTo(faceX - mouthW * 0.58, mouthY + ry * 0.032);
          ctx.quadraticCurveTo(faceX, mouthY - ry * 0.068, faceX + mouthW * 0.58, mouthY + ry * 0.032);
          ctx.closePath();
          ctx.fill();
        }
        break;
      case 'senyum_tipis':
        ctx.moveTo(faceX - mouthW * 0.6, mouthY - ry * 0.01);
        ctx.quadraticCurveTo(faceX, mouthY + ry * 0.072, faceX + mouthW * 0.6, mouthY - ry * 0.01);
        ctx.stroke();
        break;
      case 'senang':
        ctx.fillStyle = '#3C1E1C';
        ctx.moveTo(faceX - mouthW * 0.92, mouthY - ry * 0.03);
        ctx.lineTo(faceX + mouthW * 0.92, mouthY - ry * 0.03);
        ctx.quadraticCurveTo(faceX + mouthW * 0.72, mouthY + ry * 0.25, faceX, mouthY + ry * 0.25);
        ctx.quadraticCurveTo(faceX - mouthW * 0.72, mouthY + ry * 0.25, faceX - mouthW * 0.92, mouthY - ry * 0.03);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#CF6B67';
        ctx.beginPath();
        ctx.ellipse(faceX, mouthY + ry * 0.16, mouthW * 0.44, ry * 0.075, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'sedih':
        ctx.moveTo(faceX - mouthW * 0.78, mouthY + ry * 0.09);
        ctx.quadraticCurveTo(faceX, mouthY - ry * 0.1, faceX + mouthW * 0.78, mouthY + ry * 0.09);
        ctx.stroke();
        break;
      case 'marah':
        ctx.moveTo(faceX - mouthW * 0.88, mouthY + ry * 0.11);
        ctx.quadraticCurveTo(faceX, mouthY - ry * 0.14, faceX + mouthW * 0.88, mouthY + ry * 0.11);
        ctx.closePath();
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.stroke();
        break;
      case 'kesal':
        ctx.moveTo(faceX - mouthW * 0.56, mouthY + ry * 0.03);
        ctx.lineTo(faceX + mouthW * 0.56, mouthY - ry * 0.015);
        ctx.stroke();
        break;
      case 'takut':
        ctx.moveTo(faceX - mouthW * 0.74, mouthY + ry * 0.045);
        ctx.bezierCurveTo(
          faceX - mouthW * 0.28,
          mouthY - ry * 0.08,
          faceX + mouthW * 0.28,
          mouthY + ry * 0.15,
          faceX + mouthW * 0.74,
          mouthY + ry * 0.02
        );
        ctx.stroke();
        break;
      case 'terkejut':
        ctx.fillStyle = '#3C1E1C';
        ctx.ellipse(faceX, mouthY + ry * 0.04, mouthW * 0.44, ry * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      case 'kaget_ringan':
        ctx.fillStyle = '#3C1E1C';
        ctx.ellipse(faceX, mouthY + ry * 0.03, mouthW * 0.28, ry * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      case 'malu':
        ctx.moveTo(faceX - mouthW * 0.28, mouthY + ry * 0.02);
        ctx.quadraticCurveTo(faceX, mouthY + ry * 0.055, faceX + mouthW * 0.28, mouthY + ry * 0.02);
        ctx.stroke();
        break;
      case 'bingung':
        ctx.moveTo(faceX - mouthW * 0.62, mouthY + ry * 0.045);
        ctx.quadraticCurveTo(faceX - mouthW * 0.1, mouthY - ry * 0.055, faceX + mouthW * 0.56, mouthY + ry * 0.025);
        ctx.stroke();
        break;
      case 'mengantuk':
        ctx.fillStyle = '#3C1E1C';
        ctx.ellipse(faceX, mouthY + ry * 0.045, mouthW * 0.28, ry * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      case 'sinis':
        // Sly asymmetric half-smirk
        ctx.moveTo(faceX - mouthW * 0.52, mouthY + ry * 0.03);
        ctx.quadraticCurveTo(faceX + mouthW * 0.22, mouthY + ry * 0.06, faceX + mouthW * 0.72, mouthY - ry * 0.08);
        ctx.stroke();
        break;
      case 'menangis_ringan': {
        // Soft trembling sad lip quiver (distinct from dry sedih and wide sobbing menangis)
        const wob = Math.sin(animTime * 19) * ry * 0.015;
        ctx.moveTo(faceX - mouthW * 0.72, mouthY + ry * 0.1 + wob);
        ctx.bezierCurveTo(
          faceX - mouthW * 0.26,
          mouthY - ry * 0.08 - wob,
          faceX + mouthW * 0.26,
          mouthY - ry * 0.04 + wob,
          faceX + mouthW * 0.72,
          mouthY + ry * 0.1 - wob
        );
        ctx.stroke();
        break;
      }
      case 'menangis': {
        // Deep trembling open sobbing mouth
        const sobH = ry * (0.14 + Math.abs(Math.sin(animTime * 14)) * 0.075);
        const sobW = mouthW * (0.76 + Math.sin(animTime * 22) * 0.05);
        ctx.fillStyle = '#3C1E1C';
        ctx.moveTo(faceX - sobW, mouthY + ry * 0.14 + cryTremble);
        ctx.quadraticCurveTo(faceX, mouthY - ry * 0.1, faceX + sobW, mouthY + ry * 0.14 - cryTremble);
        ctx.quadraticCurveTo(faceX, mouthY + ry * 0.12 + sobH, faceX - sobW, mouthY + ry * 0.14 + cryTremble);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Subtle lower tongue/inner warmth hint
        ctx.fillStyle = '#BF6462';
        ctx.beginPath();
        ctx.ellipse(faceX, mouthY + ry * 0.12 + sobH * 0.42, sobW * 0.42, sobH * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'berbicara':
        // Handled by talkWave above
        break;
    }
  }

  // Natural restrained facial wrinkles for seniors
  if (arch.wrinkles) {
    ctx.strokeStyle = 'rgba(48, 37, 34, 0.36)';
    ctx.lineWidth = Math.max(0.9, lineW * 0.44);
    for (let i = 0; i < 2; i++) {
      const wy = browBaseY - ry * (0.14 + i * 0.1);
      ctx.beginPath();
      ctx.moveTo(faceX - rx * 0.26, wy);
      ctx.quadraticCurveTo(faceX, wy - ry * 0.03, faceX + rx * 0.26, wy);
      ctx.stroke();
    }
    eyePositions.forEach((ex, idx) => {
      const side = idx === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(ex - eyeW * 0.56, eyeY + ry * 0.18);
      ctx.quadraticCurveTo(ex, eyeY + ry * 0.22, ex + eyeW * 0.56, eyeY + ry * 0.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ex + side * lidSpan * 0.92, eyeY + ry * 0.02);
      ctx.lineTo(ex + side * lidSpan * 1.24, eyeY - ry * 0.03);
      ctx.moveTo(ex + side * lidSpan * 0.92, eyeY + ry * 0.08);
      ctx.lineTo(ex + side * lidSpan * 1.22, eyeY + ry * 0.12);
      ctx.stroke();
    });
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.moveTo(faceX + side * mouthW * 1.05, mouthY - ry * 0.05);
      ctx.quadraticCurveTo(faceX + side * mouthW * 1.26, mouthY + ry * 0.09, faceX + side * mouthW * 1.05, mouthY + ry * 0.21);
      ctx.stroke();
    });
  }

  } // end if (drawBase) mouth/wrinkles block

  ctx.restore();
}

export function drawV2Character(ctx: CanvasRenderingContext2D, params: CharacterRenderParams): void {
  const arch = getArchetype(params.characterId);
  const baseOutfit = getOutfit(params.outfitId);
  const isFemaleArch =
    params.characterId === 'female_std' ||
    params.characterId === 'female_adult' ||
    params.characterId === 'girl' ||
    params.characterId === 'senior_female';
  // Enforce smart outfit compatibility: male school uniform uses trousers, never skirt!
  let resolvedBottom = params.bottomOverride ?? baseOutfit.bottomType;
  if (
    (baseOutfit.id === 'seragam_sekolah' ||
      baseOutfit.id === 'seragam_sekolah_laki' ||
      baseOutfit.id === 'seragam_sekolah_perempuan') &&
    !params.bottomOverride
  ) {
    resolvedBottom = isFemaleArch ? 'pleated_skirt' : 'trousers';
  } else if (!isFemaleArch && (resolvedBottom === 'skirt' || resolvedBottom === 'pleated_skirt' || resolvedBottom === 'long_skirt')) {
    resolvedBottom = 'trousers';
  }

  const outfit: OutfitDefinition = {
    ...baseOutfit,
    bottomType: resolvedBottom,
    ...(params.outfitColorOverride
      ? {
          topColor: params.outfitColorOverride.topColor,
          topShade: params.outfitColorOverride.topShade,
          topHighlight: params.outfitColorOverride.topHighlight,
          bottomColor: params.outfitColorOverride.bottomColor ?? baseOutfit.bottomColor,
          accentColor: params.outfitColorOverride.accentColor ?? baseOutfit.accentColor,
        }
      : {}),
    shoeColor: params.shoeColorOverride ?? baseOutfit.shoeColor,
  };

  const skinKey = params.skinToneOverride ?? arch.defaultSkin;
  const skin = V2_PALETTE.skin[skinKey];
  const facing = params.facing ?? 1;
  const animTime = params.animTime ?? 0;
  const [lx, ly] = params.lightDir ?? [0.7, -0.58];
  const shadowTint = params.shadowTint ?? 'rgba(54, 42, 38, 0.22)';
  const rimColor = params.rimColor ?? 'rgba(255, 244, 215, 0.56)';
  const drawShadow = params.drawShadow ?? true;
  const seatRatio = params.seatHeightRatio ?? 0.26;
  const activeHairId = params.hairId ?? arch.defaultHairId;
  const activeHairColor = params.hairColor ?? arch.defaultHairColor;
  const activeHeadwear: HeadwearId = params.headwear ?? 'none';
  const coverage = getHeadwearCoverage(activeHeadwear, outfit.hat);

  // Dimensions strictly honoring PDF Section 03C proportions
  const totalH = params.baseHeight * arch.heightScale * (params.heightVariance ?? 1);
  const headH = totalH * arch.headRatio;
  const torsoH = totalH * arch.torsoRatio;
  const legH = totalH * arch.legRatio;
  const headW = headH * arch.headWidthRatio;
  const headRx = headW / 2;
  const headRy = headH / 2;
  const turnDir =
    params.angle === 'three_quarter_left' ? -1 : params.angle === 'three_quarter_right' ? 1 : 0;
  const is3Q = turnDir !== 0;
  const angleWidthFactor = is3Q ? 0.94 : 1.0;
  const torsoW = headW * arch.torsoWidthRatio * (params.torsoWidthVariance ?? 1) * angleWidthFactor;
  const limbW = clamp(headW * arch.limbWidthRatio * 1.45, 2.8, Math.max(4, totalH * 0.025));
  const handR = clamp(headW * (arch.handDiameterRatio / 2) * 1.15, 3.2, headW * 0.09);
  const outlineW = clamp(totalH * 0.0125, 1.9, 3.8);
  const headOutlineW = clamp(headW * 0.042, 2.2, 5.2);
  const shoeSize = clamp(headW * 0.2, 6, 18);

  // Subtle idle breathing / natural blinking (plus manual forceBlink trigger)
  const breath = Math.sin(animTime * 2.2) * totalH * 0.004;
  const blinkWave = Math.sin(animTime * 1.05 + arch.heightScale * 4.3);
  const blinkAmt = params.forceBlink ? 1 : blinkWave > 0.978 ? 1 : 0;

  // Dynamic hair secondary sway motion (stronger when walking/running/waving)
  const moveFactor =
    params.pose === 'running' ? 1.85 : params.pose === 'walking' ? 1.15 : params.pose === 'wave' ? 0.72 : 0.35;
  const hairSway = Math.sin(animTime * (params.pose === 'running' ? 9.5 : 3.2) + arch.heightScale) * moveFactor;
  const hairBob = Math.cos(animTime * (params.pose === 'running' ? 11.5 : 2.2)) * moveFactor * 0.65;

  // Compute kinematics for all poses + Tahap 02 reusable 24-clip library (A01–A24)
  const clipId = params.animClipId;
  const clipP = clamp(params.animProgress ?? ((animTime % 1) + 1) % 1, 0, 1);
  const clipEase = clipP * clipP * (3 - 2 * clipP);
  const clipPulse = Math.sin(clipP * Math.PI); // 0 -> 1 -> 0
  const clipLoop = clipP * Math.PI * 2;

  let hipDrop = 0;
  let bodyLean = arch.postureLean * 0.38;
  let leftLegSwing = 0;
  let rightLegSwing = 0;
  let leftKneeBend = 0;
  let rightKneeBend = 0;
  let leftArmSwing = 0;
  let rightArmSwing = 0;
  let bobY = 0;
  let jumpY = 0;
  let wholeBodyRot = 0;
  let shoulderLift = 0;
  let clipHeadLookX = 0;
  let clipHeadLookY = 0;
  let sitAmount = params.pose === 'sitting' ? 1 : 0;

  if (typeof params.standUpProgress === 'number') {
    const t = clamp(params.standUpProgress, 0, 1);
    sitAmount = 1 - (t * t * (3 - 2 * t));
    bodyLean += Math.sin(t * Math.PI) * 0.22;
  }

  if (clipId) {
    sitAmount = 0;
    switch (clipId) {
      case 'A01': // Idle loop
        bobY = Math.sin(clipLoop) * totalH * 0.004;
        break;
      case 'A02': // Walk slow
        leftLegSwing = Math.sin(clipLoop) * 0.34;
        rightLegSwing = Math.sin(clipLoop + Math.PI) * 0.34;
        leftKneeBend = Math.max(0, Math.cos(clipLoop)) * 0.22;
        rightKneeBend = Math.max(0, Math.cos(clipLoop + Math.PI)) * 0.22;
        leftArmSwing = -Math.sin(clipLoop) * 0.28;
        rightArmSwing = -Math.sin(clipLoop + Math.PI) * 0.28;
        bobY = -Math.abs(Math.sin(clipLoop)) * totalH * 0.011;
        break;
      case 'A03': // Walk normal
        leftLegSwing = Math.sin(clipLoop) * 0.56;
        rightLegSwing = Math.sin(clipLoop + Math.PI) * 0.56;
        leftKneeBend = Math.max(0, Math.cos(clipLoop)) * 0.36;
        rightKneeBend = Math.max(0, Math.cos(clipLoop + Math.PI)) * 0.36;
        leftArmSwing = -Math.sin(clipLoop) * 0.52;
        rightArmSwing = -Math.sin(clipLoop + Math.PI) * 0.52;
        bobY = -Math.abs(Math.sin(clipLoop)) * totalH * 0.018;
        break;
      case 'A04': // Walk fast
        leftLegSwing = Math.sin(clipLoop) * 0.72;
        rightLegSwing = Math.sin(clipLoop + Math.PI) * 0.72;
        leftKneeBend = Math.max(0, Math.cos(clipLoop)) * 0.5;
        rightKneeBend = Math.max(0, Math.cos(clipLoop + Math.PI)) * 0.5;
        leftArmSwing = -Math.sin(clipLoop) * 0.74;
        rightArmSwing = -Math.sin(clipLoop + Math.PI) * 0.74;
        bobY = -Math.abs(Math.sin(clipLoop)) * totalH * 0.026;
        bodyLean += 0.12;
        break;
      case 'A05': // Run
        leftLegSwing = Math.sin(clipLoop) * 0.96;
        rightLegSwing = Math.sin(clipLoop + Math.PI) * 0.96;
        leftKneeBend = Math.max(0, Math.cos(clipLoop)) * 0.78;
        rightKneeBend = Math.max(0, Math.cos(clipLoop + Math.PI)) * 0.78;
        leftArmSwing = -Math.sin(clipLoop) * 1.08;
        rightArmSwing = -Math.sin(clipLoop + Math.PI) * 1.08;
        bobY = -Math.abs(Math.sin(clipLoop)) * totalH * 0.044;
        bodyLean += 0.28;
        break;
      case 'A06': { // Start / stop
        const env = Math.sin(clipP * Math.PI);
        const w = clipP * Math.PI * 2;
        leftLegSwing = Math.sin(w) * 0.48 * env;
        rightLegSwing = -Math.sin(w) * 0.48 * env;
        leftKneeBend = Math.max(0, Math.cos(w)) * 0.28 * env;
        rightKneeBend = Math.max(0, -Math.cos(w)) * 0.28 * env;
        leftArmSwing = -Math.sin(w) * 0.4 * env;
        rightArmSwing = Math.sin(w) * 0.4 * env;
        bodyLean += env * 0.15;
        break;
      }
      case 'A07': { // Jump: crouch -> rise -> apex -> descend -> land
        if (clipP < 0.2) {
          const k = clipP / 0.2;
          hipDrop = legH * 0.22 * k;
          leftKneeBend = 0.55 * k;
          rightKneeBend = 0.55 * k;
          bodyLean += 0.2 * k;
        } else if (clipP < 0.8) {
          const u = (clipP - 0.2) / 0.6;
          jumpY = Math.sin(u * Math.PI) * totalH * 0.19;
          leftKneeBend = 0.35 * Math.sin(u * Math.PI);
          rightKneeBend = 0.2 * Math.sin(u * Math.PI);
          leftArmSwing = -0.85 * Math.sin(u * Math.PI);
          rightArmSwing = -0.85 * Math.sin(u * Math.PI);
        } else {
          const k = 1 - (clipP - 0.8) / 0.2;
          hipDrop = legH * 0.16 * k;
          leftKneeBend = 0.42 * k;
          rightKneeBend = 0.42 * k;
        }
        break;
      }
      case 'A08': { // Fall / recover
        if (clipP < 0.35) {
          const k = clipP / 0.35;
          wholeBodyRot = k * k * 1.18 * (turnDir >= 0 ? 1 : -1);
          hipDrop = legH * 0.45 * k * k;
        } else if (clipP < 0.62) {
          wholeBodyRot = 1.18 * (turnDir >= 0 ? 1 : -1);
          hipDrop = legH * 0.45;
        } else {
          const k = 1 - (clipP - 0.62) / 0.38;
          const e = k * k * (3 - 2 * k);
          wholeBodyRot = e * 1.18 * (turnDir >= 0 ? 1 : -1);
          hipDrop = legH * 0.45 * e;
          bodyLean += Math.sin((1 - e) * Math.PI) * 0.24;
        }
        break;
      }
      case 'A09': // Sit down
        sitAmount = clipEase;
        bodyLean += Math.sin(clipP * Math.PI) * 0.22;
        break;
      case 'A10': // Sit idle
        sitAmount = 1;
        bobY = Math.sin(clipLoop) * totalH * 0.004;
        break;
      case 'A11': // Stand up
        sitAmount = 1 - clipEase;
        bodyLean += Math.sin(clipP * Math.PI) * 0.24;
        break;
      case 'A12': // Crouch
        hipDrop = legH * 0.34 * clipPulse;
        leftKneeBend = 0.78 * clipPulse;
        rightKneeBend = 0.78 * clipPulse;
        leftLegSwing = 0.38 * clipPulse;
        rightLegSwing = 0.38 * clipPulse;
        bodyLean += 0.34 * clipPulse;
        break;
      case 'A13': // Bend / reach
        bodyLean += 0.52 * clipPulse;
        hipDrop = legH * 0.08 * clipPulse;
        break;
      case 'A14': // Lean
        bodyLean -= 0.28 * clipPulse;
        leftLegSwing = 0.14 * clipPulse;
        break;
      case 'A15': { // Lie down cleanly resting ON TOP of mattress/surface (zero sink below groundY!)
        wholeBodyRot = -clipEase * 1.48;
        hipDrop = 0;
        break;
      }
      case 'A16': { // Get up from lying on top of mattress/surface
        const k = 1 - clipEase;
        wholeBodyRot = -k * 1.48;
        hipDrop = 0;
        bodyLean += Math.sin(clipP * Math.PI) * 0.2;
        break;
      }
      case 'A17': // Head look
        clipHeadLookX = Math.sin(clipP * Math.PI) * 0.85 * (turnDir >= 0 ? 1 : -1);
        clipHeadLookY = Math.sin(clipP * Math.PI * 2) * 0.12;
        break;
      case 'A18': // Nod / shake
        clipHeadLookY = Math.sin(clipP * Math.PI * 4) * 0.42 * Math.sin(clipP * Math.PI);
        clipHeadLookX = Math.sin(clipP * Math.PI * 2) * 0.25 * (clipP > 0.5 ? 1 : 0);
        break;
      case 'A22': // Shrug
        shoulderLift = -totalH * 0.028 * clipPulse;
        break;
      case 'A23': // Talk gesture
        bobY = Math.sin(clipLoop) * totalH * 0.005;
        clipHeadLookY = Math.sin(clipLoop * 2) * 0.12;
        break;
      case 'A24': // React / recoil
        bodyLean -= 0.34 * clipPulse;
        hipDrop = legH * 0.06 * clipPulse;
        clipHeadLookY = -0.18 * clipPulse;
        break;
    }
    if (typeof params.sitOverride === 'number') {
      sitAmount = clamp(params.sitOverride, 0, 1);
    }
    if (sitAmount > 0.01) {
      hipDrop += legH * (1 - seatRatio / arch.legRatio) * 0.68 * sitAmount;
    }
  } else if (params.pose === 'walking' || params.pose === 'running') {
    const isRun = params.pose === 'running';
    const speed = isRun ? 11.5 : 5.4;
    const stride = isRun ? 0.92 : 0.56;
    const p = animTime * speed;
    leftLegSwing = Math.sin(p) * stride;
    rightLegSwing = Math.sin(p + Math.PI) * stride;
    leftKneeBend = Math.max(0, Math.cos(p)) * (isRun ? 0.72 : 0.34);
    rightKneeBend = Math.max(0, Math.cos(p + Math.PI)) * (isRun ? 0.72 : 0.34);
    leftArmSwing = -Math.sin(p) * (isRun ? 1.05 : 0.52);
    rightArmSwing = -Math.sin(p + Math.PI) * (isRun ? 1.05 : 0.52);
    bobY = -Math.abs(Math.sin(p)) * totalH * (isRun ? 0.042 : 0.018);
    if (isRun) bodyLean += 0.2;
  } else if (sitAmount > 0.01) {
    hipDrop = legH * (1 - seatRatio / arch.legRatio) * 0.68 * sitAmount;
  }

  // Foot anchor in world-2D
  const cx = params.cx;
  const groundY = params.groundY;
  const hipY = groundY - legH + hipDrop + bobY - jumpY;
  const torsoTopY = hipY - torsoH + breath + shoulderLift;
  const neckY = torsoTopY - headH * 0.05;
  const headCenterY = neckY - headRy * 0.92;

  ctx.save();
  ctx.translate(cx, 0);
  if (facing === -1) {
    ctx.scale(-1, 1);
  }

  // Contact shadow on ground beneath character (softens when jumping)
  if (drawShadow) {
    ctx.save();
    const shadowOffsetX = -lx * totalH * 0.06;
    const airScale = clamp(1 - jumpY / (totalH * 0.4), 0.52, 1);
    const shadowScale = (sitAmount > 0.5 ? 1.15 : 1.0) * airScale;
    const grad = ctx.createRadialGradient(shadowOffsetX, groundY, 2, shadowOffsetX, groundY, headW * 0.68 * shadowScale);
    grad.addColorStop(0, `rgba(26, 20, 18, ${(0.42 * airScale).toFixed(2)})`);
    grad.addColorStop(0.55, `rgba(26, 20, 18, ${(0.16 * airScale).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(26, 20, 18, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(shadowOffsetX, groundY + 1, headW * 0.7 * shadowScale, totalH * 0.036, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Whole-body transform around mattress/surface pivot (A15/A16 stay strictly ABOVE groundY!)
  if (Math.abs(wholeBodyRot) > 0.005) {
    const rotAmt = clamp(Math.abs(wholeBodyRot) / 1.48, 0, 1);
    const pivotY = groundY - totalH * 0.1;
    // Lift body slightly as it lays flat so rounded head & torso rest squarely ON TOP of mattress
    ctx.translate(0, -headRx * 0.42 * rotAmt);
    ctx.translate(0, pivotY);
    ctx.rotate(wholeBodyRot);
    ctx.translate(0, -pivotY);
  }

  // Lean transform around hips (+ gentle sob shake when crying heavily)
  const bodySobShake =
    params.expression === 'menangis'
      ? Math.sin(animTime * 16) * headRx * 0.028
      : params.expression === 'menangis_ringan'
      ? Math.sin(animTime * 12) * headRx * 0.012
      : 0;
  ctx.save();
  ctx.translate(bodySobShake, hipY);
  ctx.rotate(bodyLean * 0.48 + (is3Q ? turnDir * 0.018 : 0));
  ctx.translate(0, -hipY);

  const legSpacing = torsoW * 0.25;
  const isBack = false;
  const dir = turnDir !== 0 ? turnDir : 1;

  // Compute leg endpoints (hip -> knee -> ankle)
  const makeLeg = (side: -1 | 1, swing: number, kneeBend: number) => {
    const hipX = side * legSpacing;
    if (sitAmount > 0.01) {
      const standKneeX = hipX + side * torsoW * 0.02;
      const standKneeY = hipY + legH * 0.52;
      const standFootX = hipX + side * torsoW * 0.03;
      const standFootY = groundY;

      // Clear readable seated thigh -> bent knee -> vertical shin -> planted foot (zero leg collapse!)
      const sitKneeX = hipX + (is3Q ? turnDir * legH * 0.31 : side * torsoW * 0.18);
      const sitKneeY = hipY + legH * 0.04;
      const sitFootX = sitKneeX + (is3Q ? turnDir * legH * 0.05 : side * torsoW * 0.02);
      const sitFootY = groundY;

      return {
        hipX,
        hipY,
        kneeX: lerp(standKneeX, sitKneeX, sitAmount),
        kneeY: lerp(standKneeY, sitKneeY, sitAmount),
        footX: lerp(standFootX, sitFootX, sitAmount),
        footY: lerp(standFootY, sitFootY, sitAmount),
      };
    }

    const thigh = legH * 0.5;
    const shin = legH * 0.5;
    const sFactor = is3Q ? 0.72 : 0.35;
    const kneeX = hipX + Math.sin(swing) * thigh * sFactor;
    const kneeY = hipY + Math.cos(swing) * thigh;
    const footX = kneeX + Math.sin(swing - kneeBend) * shin * sFactor;
    const footY = Math.min(groundY, kneeY + Math.cos(swing - kneeBend) * shin);
    return { hipX, hipY, kneeX, kneeY, footX, footY };
  };

  const legL = makeLeg(-1, leftLegSwing, leftKneeBend);
  const legR = makeLeg(1, rightLegSwing, rightKneeBend);

  // Compute arm endpoints (shoulder -> elbow -> hand)
  const shoulderY = torsoTopY + torsoH * 0.12;
  const shoulderHalf = torsoW * 0.44;
  const armLen = torsoH * 0.96;

  const makeArm = (side: -1 | 1, swing: number) => {
    const sx = side * shoulderHalf;
    const reachDir = turnDir < 0 ? -1 : turnDir > 0 ? 1 : side;

    // Tahap 02.1 explicit contact arm pose overrides (guarantee grip locks cleanly onto target!)
    if (params.armPoseOverride === 'push_trolley') {
      return {
        sx,
        sy: shoulderY,
        ex: sx + reachDir * torsoW * 0.44,
        ey: shoulderY + armLen * 0.22,
        hx: sx + reachDir * torsoW * 0.88,
        hy: shoulderY + armLen * 0.16,
      };
    }

    if (params.armPoseOverride === 'steer_wheel') {
      const steerOffset = side === 1 ? -0.06 : 0.06;
      return {
        sx,
        sy: shoulderY,
        ex: sx + reachDir * torsoW * 0.38,
        ey: shoulderY + armLen * 0.32,
        hx: sx + reachDir * torsoW * 0.72,
        hy: shoulderY + armLen * (0.14 + steerOffset),
      };
    }

    if (params.armPoseOverride === 'carry_box') {
      return {
        sx,
        sy: shoulderY,
        ex: sx + side * torsoW * 0.26 + reachDir * torsoW * 0.16,
        ey: shoulderY + armLen * 0.42,
        hx: reachDir * torsoW * 0.36 + side * torsoW * 0.34,
        hy: shoulderY + armLen * 0.34,
      };
    }

    if (params.armPoseOverride === 'pull_door' && ((turnDir >= 0 && side === 1) || (turnDir < 0 && side === -1))) {
      return {
        sx,
        sy: shoulderY,
        ex: sx + reachDir * torsoW * 0.42,
        ey: shoulderY + armLen * 0.28,
        hx: sx + reachDir * torsoW * 0.94,
        hy: shoulderY + armLen * 0.22,
      };
    }

    if (params.armPoseOverride === 'write_desk' && side === 1) {
      const scribble = Math.sin(animTime * 9.5) * torsoW * 0.07;
      return {
        sx,
        sy: shoulderY,
        ex: sx + reachDir * torsoW * 0.36,
        ey: shoulderY + armLen * 0.36,
        hx: sx + reachDir * torsoW * 0.62 + scribble,
        hy: shoulderY + armLen * 0.48,
      };
    }

    // Tahap 02 clip-driven arm choreography (A13, A19, A20, A21, A22, A23, A24)
    if (clipId === 'A13' && side === 1) {
      const k = clipPulse;
      return {
        sx,
        sy: shoulderY,
        ex: sx + torsoW * (0.28 + 0.24 * k),
        ey: shoulderY + armLen * (0.48 - 0.12 * k),
        hx: sx + torsoW * (0.22 + 0.68 * k),
        hy: shoulderY + armLen * (0.86 - 0.46 * k),
      };
    }

    if (clipId === 'A19' && side === 1) {
      const k = Math.sin(Math.min(1, clipP) * Math.PI);
      const waveOsc = Math.sin(clipP * Math.PI * 6) * torsoW * 0.22 * k;
      return {
        sx,
        sy: shoulderY,
        ex: sx + torsoW * (0.2 + 0.24 * k),
        ey: lerp(shoulderY + armLen * 0.48, shoulderY - armLen * 0.18, k),
        hx: sx + torsoW * (0.2 + 0.36 * k) + waveOsc,
        hy: lerp(shoulderY + armLen * 0.9, shoulderY - armLen * 0.7, k),
      };
    }

    if (clipId === 'A20' && side === 1) {
      const k = Math.sin(clipP * Math.PI);
      const pDir = turnDir < 0 ? -1 : 1;
      return {
        sx,
        sy: shoulderY,
        ex: sx + pDir * torsoW * (0.24 + 0.34 * k),
        ey: lerp(shoulderY + armLen * 0.48, shoulderY + armLen * 0.04, k),
        hx: sx + pDir * torsoW * (0.22 + 0.92 * k),
        hy: lerp(shoulderY + armLen * 0.88, shoulderY - armLen * 0.08, k),
      };
    }

    if (clipId === 'A21') {
      const k = clipEase;
      return {
        sx,
        sy: shoulderY,
        ex: sx + side * torsoW * lerp(0.24, 0.32, k),
        ey: shoulderY + armLen * lerp(0.48, 0.42, k),
        hx: lerp(sx + side * torsoW * 0.2, -side * torsoW * 0.28, k),
        hy: shoulderY + armLen * lerp(0.88, side === 1 ? 0.36 : 0.44, k),
      };
    }

    if (clipId === 'A22') {
      const k = clipPulse;
      return {
        sx,
        sy: shoulderY,
        ex: sx + side * torsoW * (0.24 + 0.32 * k),
        ey: shoulderY + armLen * (0.48 - 0.14 * k),
        hx: sx + side * torsoW * (0.2 + 0.56 * k),
        hy: shoulderY + armLen * (0.88 - 0.54 * k),
      };
    }

    if (clipId === 'A23') {
      const wave = Math.sin(clipLoop + (side === 1 ? 0 : Math.PI));
      return {
        sx,
        sy: shoulderY,
        ex: sx + side * torsoW * (0.26 + Math.abs(wave) * 0.12),
        ey: shoulderY + armLen * (0.42 - Math.max(0, wave) * 0.08),
        hx: sx + side * torsoW * (0.34 + wave * 0.16),
        hy: shoulderY + armLen * (0.34 - Math.max(0, wave) * 0.22),
      };
    }

    if (clipId === 'A24') {
      const k = clipPulse;
      return {
        sx,
        sy: shoulderY,
        ex: sx + side * torsoW * (0.24 + 0.22 * k),
        ey: shoulderY + armLen * (0.48 - 0.2 * k),
        hx: sx + side * torsoW * (0.2 + 0.26 * k),
        hy: shoulderY + armLen * (0.86 - 0.62 * k),
      };
    }

    // Tahap 02 held-prop contact override (when holding prop, constraint wins over idle swing!)
    if (params.heldProp && params.heldProp.kind !== 'none') {
      const hp = params.heldProp;
      const activeHand = hp.hand === 'both' || (hp.hand === 'right' && side === 1) || (hp.hand === 'left' && side === -1);
      if (activeHand) {
        const reachDir = turnDir < 0 ? -1 : turnDir > 0 ? 1 : side;
        if (hp.nearMouth) {
          return {
            sx,
            sy: shoulderY,
            ex: sx + side * torsoW * 0.36,
            ey: shoulderY + armLen * 0.24,
            hx: reachDir * torsoW * 0.14,
            hy: headCenterY + headRy * 0.38,
          };
        }
        return {
          sx,
          sy: shoulderY,
          ex: sx + side * torsoW * (hp.hand === 'both' ? 0.28 : 0.34),
          ey: shoulderY + armLen * 0.42,
          hx: hp.hand === 'both' ? side * torsoW * 0.22 : sx + reachDir * torsoW * 0.46,
          hy: shoulderY + armLen * (hp.kind === 'tas_belanja' ? 0.72 : 0.28),
        };
      }
    }

    // Specialized arm/wrist joint test poses
    if (!clipId && params.pose === 'elbow_bend') {
      if (side === 1) {
        return {
          sx,
          sy: shoulderY,
          ex: sx + torsoW * 0.36,
          ey: shoulderY + armLen * 0.38,
          hx: sx + torsoW * 0.14,
          hy: shoulderY + armLen * 0.08,
        };
      }
      return {
        sx,
        sy: shoulderY,
        ex: sx - torsoW * 0.42,
        ey: shoulderY + armLen * 0.44,
        hx: sx - torsoW * 0.14,
        hy: shoulderY + armLen * 0.62,
      };
    }

    if (!clipId && params.pose === 'raise_hand') {
      if (side === 1) {
        return {
          sx,
          sy: shoulderY,
          ex: sx + torsoW * 0.24,
          ey: shoulderY - armLen * 0.42,
          hx: sx + torsoW * 0.28,
          hy: shoulderY - armLen * 0.88,
        };
      }
    }

    if (!clipId && params.pose === 'wave') {
      if (side === 1) {
        const waveOsc = Math.sin(animTime * 8.5) * torsoW * 0.22;
        return {
          sx,
          sy: shoulderY,
          ex: sx + torsoW * 0.42,
          ey: shoulderY - armLen * 0.16,
          hx: sx + torsoW * 0.56 + waveOsc,
          hy: shoulderY - armLen * 0.68,
        };
      }
    }

    if (!clipId && params.pose === 'hold_item') {
      if (side === 1) {
        return {
          sx,
          sy: shoulderY,
          ex: sx + torsoW * 0.34,
          ey: shoulderY + armLen * 0.4,
          hx: sx + torsoW * 0.52,
          hy: shoulderY + armLen * 0.22,
        };
      }
    }

    if (sitAmount > 0.01) {
      const restEx = sx + side * torsoW * 0.22;
      const restEy = shoulderY + armLen * 0.48;
      const restHx = sx + side * torsoW * 0.18;
      const restHy = hipY + torsoH * 0.08;
      const standEx = sx + side * torsoW * 0.26;
      const standEy = shoulderY + armLen * 0.5;
      const standHx = sx + side * torsoW * 0.2;
      const standHy = hipY + torsoH * 0.08;
      return {
        sx,
        sy: shoulderY,
        ex: lerp(standEx, restEx, sitAmount),
        ey: lerp(standEy, restEy, sitAmount),
        hx: lerp(standHx, restHx, sitAmount),
        hy: lerp(standHy, restHy, sitAmount),
      };
    }

    const sFactor = is3Q ? 0.65 : 0.3;
    const spread = side * (0.28 + arch.shoulderSlope * 0.3);
    const ex = sx + Math.sin(swing + spread) * armLen * 0.48 * sFactor + side * torsoW * 0.16;
    const ey = shoulderY + Math.cos(swing * 0.7) * armLen * 0.48;
    const hx = ex + Math.sin(swing + 0.28) * armLen * 0.48 * sFactor + side * torsoW * 0.05;
    const hy = ey + Math.cos(swing + 0.25) * armLen * 0.46;
    return { sx, sy: shoulderY, ex, ey, hx, hy };
  };

  const armL = makeArm(-1, leftArmSwing);
  const armR = makeArm(1, rightArmSwing);

  const legOrder = [legL, legR];
  const backArm = turnDir > 0 ? armL : turnDir < 0 ? armR : null;
  const frontArms = turnDir > 0 ? [armR] : turnDir < 0 ? [armL] : [armL, armR];

  // Draw optional walking cane behind front arm for senior outfit
  const drawCane = () => {
    if (outfit.accessory !== 'cane' || sitAmount > 0.6) return;
    ctx.save();
    ctx.strokeStyle = '#5C3A21';
    ctx.lineWidth = Math.max(2.6, outlineW * 1.4);
    ctx.lineCap = 'round';
    const caneX = armR.hx;
    const caneY = armR.hy;
    ctx.beginPath();
    ctx.arc(caneX - handR * 0.4, caneY + handR * 0.2, handR * 1.1, Math.PI, 0);
    ctx.lineTo(caneX + handR * 0.85, groundY);
    ctx.stroke();
    ctx.restore();
  };

  // Draw optional held prop for wrist joint testing (`hold_item` pose) + Tahap 02 interaction props
  const drawHeldItem = () => {
    const hp = params.heldProp;
    if (hp && hp.kind !== 'none') {
      const px = hp.hand === 'both' ? (armL.hx + armR.hx) * 0.5 : hp.hand === 'left' ? armL.hx : armR.hx;
      const py = hp.hand === 'both' ? (armL.hy + armR.hy) * 0.5 : hp.hand === 'left' ? armL.hy : armR.hy;
      ctx.save();
      ctx.translate(px, py);
      if (hp.tilt) ctx.rotate(hp.tilt);
      ctx.strokeStyle = V2_PALETTE.outline;
      ctx.lineWidth = Math.max(1.3, outlineW * 0.72);
      const u = handR;
      switch (hp.kind) {
        case 'ponsel':
          ctx.fillStyle = '#252932';
          ctx.beginPath();
          ctx.roundRect(-u * 0.9, -u * 2.2, u * 1.8, u * 3.1, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#7EC8F2';
          ctx.fillRect(-u * 0.66, -u * 1.82, u * 1.32, u * 2.2);
          break;
        case 'buku':
          ctx.fillStyle = hp.openBook ? '#F6F1E4' : '#355D82';
          ctx.beginPath();
          if (hp.openBook) {
            ctx.roundRect(-u * 2.8, -u * 1.9, u * 5.6, u * 3.2, 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, -u * 1.9);
            ctx.lineTo(0, u * 1.3);
            ctx.stroke();
          } else {
            ctx.roundRect(-u * 1.6, -u * 2.2, u * 3.2, u * 4.0, 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#F6C453';
            ctx.fillRect(-u * 1.15, -u * 1.4, u * 2.3, u * 0.5);
          }
          break;
        case 'gelas':
          ctx.fillStyle = '#EFE6D5';
          ctx.beginPath();
          ctx.roundRect(-u * 0.3, -u * 2.0, u * 1.9, u * 2.2, 3);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(u * 1.6, -u * 0.9, u * 0.56, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.stroke();
          ctx.fillStyle = '#8F5936';
          ctx.fillRect(-u * 0.15, -u * 1.25, u * 1.6, u * 0.55);
          break;
        case 'botol':
          ctx.fillStyle = '#88C9E8';
          ctx.beginPath();
          ctx.roundRect(-u * 0.85, -u * 2.8, u * 1.7, u * 3.6, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#2A5570';
          ctx.fillRect(-u * 0.5, -u * 3.4, u * 1.0, u * 0.65);
          break;
        case 'sendok':
          ctx.strokeStyle = '#B8BEC8';
          ctx.lineWidth = Math.max(2.0, outlineW * 0.95);
          ctx.beginPath();
          ctx.moveTo(0, u * 0.9);
          ctx.lineTo(0, -u * 2.1);
          ctx.stroke();
          ctx.fillStyle = '#D6DBE4';
          ctx.strokeStyle = V2_PALETTE.outline;
          ctx.lineWidth = Math.max(1.1, outlineW * 0.6);
          ctx.beginPath();
          ctx.ellipse(0, -u * 2.55, u * 0.72, u * 0.95, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        case 'piring':
          ctx.fillStyle = '#F7F3EA';
          ctx.beginPath();
          ctx.ellipse(0, -u * 0.3, u * 3.0, u * 0.88, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#E09A4F';
          ctx.beginPath();
          ctx.ellipse(0, -u * 0.62, u * 1.4, u * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'pena':
          ctx.rotate(-0.45);
          ctx.fillStyle = '#285A9E';
          ctx.fillRect(-u * 0.3, -u * 2.9, u * 0.6, u * 3.4);
          ctx.strokeRect(-u * 0.3, -u * 2.9, u * 0.6, u * 3.4);
          ctx.fillStyle = '#D9B66C';
          ctx.beginPath();
          ctx.moveTo(-u * 0.3, u * 0.5);
          ctx.lineTo(u * 0.3, u * 0.5);
          ctx.lineTo(0, u * 1.25);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        case 'laptop':
          ctx.fillStyle = '#747D8C';
          ctx.beginPath();
          ctx.roundRect(-u * 3.0, -u * 2.6, u * 6.0, u * 3.5, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#4A5568';
          ctx.fillRect(-u * 3.4, u * 0.6, u * 6.8, u * 0.55);
          ctx.strokeRect(-u * 3.4, u * 0.6, u * 6.8, u * 0.55);
          break;
        case 'obeng':
          ctx.rotate(0.5);
          ctx.fillStyle = '#D95338';
          ctx.beginPath();
          ctx.roundRect(-u * 0.5, -u * 0.9, u * 1.0, u * 2.0, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#CBD0D8';
          ctx.fillRect(-u * 0.16, -u * 3.6, u * 0.32, u * 2.8);
          ctx.strokeRect(-u * 0.16, -u * 3.6, u * 0.32, u * 2.8);
          break;
        case 'alat_ukur':
          ctx.fillStyle = '#E8B838';
          ctx.beginPath();
          ctx.roundRect(-u * 1.2, -u * 1.1, u * 2.4, u * 2.2, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F2F4F7';
          ctx.fillRect(u * 1.1, -u * 0.35, u * 2.4, u * 0.7);
          ctx.strokeRect(u * 1.1, -u * 0.35, u * 2.4, u * 0.7);
          break;
        case 'kardus':
          ctx.fillStyle = '#C79B68';
          ctx.beginPath();
          ctx.roundRect(-u * 3.4, -u * 2.7, u * 6.8, u * 5.0, 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#DFC092';
          ctx.fillRect(-u * 3.4, -u * 0.6, u * 6.8, u * 0.6);
          break;
        case 'tas_belanja':
          ctx.fillStyle = '#D66B4F';
          ctx.beginPath();
          ctx.roundRect(-u * 1.9, u * 0.3, u * 3.8, u * 4.2, 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, u * 0.3, u * 1.0, Math.PI, 0);
          ctx.stroke();
          break;
      }
      ctx.restore();
      return;
    }

    if (params.pose !== 'hold_item') return;
    ctx.save();
    const px = armR.hx;
    const py = armR.hy;
    ctx.translate(px, py);
    ctx.fillStyle = '#E8DFCF';
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = Math.max(1.4, outlineW * 0.72);
    // Clean mug body
    ctx.beginPath();
    ctx.roundRect(-handR * 0.2, -handR * 1.9, handR * 1.8, handR * 2.1, 3);
    ctx.fill();
    ctx.stroke();
    // Handle
    ctx.beginPath();
    ctx.arc(handR * 1.6, -handR * 0.85, handR * 0.55, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    // Coffee band accent
    ctx.fillStyle = '#B56B45';
    ctx.fillRect(-handR * 0.1, -handR * 1.15, handR * 1.6, handR * 0.55);
    ctx.restore();
  };

  // 1. Legs & Shoes
  legOrder.forEach((leg) => {
    drawLimbCurve(ctx, leg.hipX, leg.hipY, leg.kneeX, leg.kneeY, leg.footX, leg.footY - shoeSize * 0.14, limbW, V2_PALETTE.outline);

    if (outfit.bottomType === 'pajama_pants' || outfit.bottomType === 'trousers' || outfit.bottomType === 'slacks') {
      drawLimbCurve(
        ctx,
        leg.hipX,
        leg.hipY,
        leg.kneeX,
        leg.kneeY,
        leg.footX,
        leg.footY - shoeSize * 0.24,
        limbW * 1.9,
        V2_PALETTE.outline
      );
      drawLimbCurve(
        ctx,
        leg.hipX,
        leg.hipY,
        leg.kneeX,
        leg.kneeY,
        leg.footX,
        leg.footY - shoeSize * 0.24,
        limbW * 1.25,
        outfit.bottomColor
      );
    } else if (outfit.bottomType === 'shorts') {
      drawLimbCurve(
        ctx,
        leg.hipX,
        leg.hipY,
        lerp(leg.hipX, leg.kneeX, 0.55),
        lerp(leg.hipY, leg.kneeY, 0.55),
        lerp(leg.hipX, leg.kneeX, 0.8),
        lerp(leg.hipY, leg.kneeY, 0.8),
        limbW * 2.1,
        V2_PALETTE.outline
      );
      drawLimbCurve(
        ctx,
        leg.hipX,
        leg.hipY,
        lerp(leg.hipX, leg.kneeX, 0.55),
        lerp(leg.hipY, leg.kneeY, 0.55),
        lerp(leg.hipX, leg.kneeX, 0.8),
        lerp(leg.hipY, leg.kneeY, 0.8),
        limbW * 1.45,
        outfit.bottomColor
      );
    }

    drawShoe(
      ctx,
      leg.footX,
      leg.footY - shoeSize * 0.14,
      shoeSize,
      params.angle === 'front' ? (leg === legL ? -0.55 : 0.55) : dir,
      outfit.shoeColor,
      outlineW,
      isBack
    );
  });

  // 2. FIXED ARM & CUFF SYSTEM (ZERO stacked circles on long sleeves!)
  const drawSingleArm = (arm: ReturnType<typeof makeArm>, isBehind: boolean) => {
    const shadeColor = isBehind ? outfit.topShade : outfit.topColor;
    const cuffFill = isBehind
      ? outfit.topShade
      : outfit.sleeveLength === 'rolled'
      ? outfit.topHighlight
      : outfit.id === 'hoodie' || outfit.id === 'sweater' || outfit.id === 'pakaian_lansia'
      ? outfit.topShade
      : outfit.topColor;

    const isLong = outfit.sleeveLength === 'long';
    const isShort = outfit.sleeveLength === 'short';
    const isRolled = outfit.sleeveLength === 'rolled';
    const sleeveEndT = isShort ? 0.34 : outfit.sleeveLength === 'mid' ? 0.56 : isRolled ? 0.64 : 0.94;

    // De Casteljau split guarantees sleeve follows elbow bend accurately in EVERY pose!
    const seg = splitQuadBezier(arm.sx, arm.sy, arm.ex, arm.ey, arm.hx, arm.hy, sleeveEndT);

    if (isLong) {
      // Long sleeves: NO exposed stick wrist joint dot and NO circular cuff!
      // Sleeve flows directly and cleanly into the single round hand dot.
      ctx.save();
      ctx.strokeStyle = V2_PALETTE.outline;
      ctx.lineWidth = limbW * 2.08;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(arm.sx, arm.sy);
      ctx.quadraticCurveTo(seg.mx, seg.my, seg.ex, seg.ey);
      ctx.stroke();

      ctx.strokeStyle = shadeColor;
      ctx.lineWidth = limbW * 1.4;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(arm.sx, arm.sy);
      ctx.quadraticCurveTo(seg.mx, seg.my, seg.ex, seg.ey);
      ctx.stroke();
      ctx.restore();

      // Flat rectangular cuff band integrated with sleeve shape (NEVER a round circle!)
      if (outfit.hasCuffs) {
        drawCuffBand(
          ctx,
          seg.ex - seg.tx * limbW * 0.25,
          seg.ey - seg.ty * limbW * 0.25,
          seg.tx,
          seg.ty,
          limbW * 1.02,
          Math.max(3.5, limbW * 0.82),
          cuffFill,
          V2_PALETTE.outline,
          Math.max(0.9, outlineW * 0.55)
        );
      }
    } else {
      // Short / mid / rolled sleeves: preserve slim stick forearm + zero circular wrist joint dot
      drawLimbCurve(ctx, arm.sx, arm.sy, arm.ex, arm.ey, arm.hx, arm.hy, limbW, V2_PALETTE.outline);

      // Sleeve over upper arm following exact elbow curve
      ctx.save();
      ctx.strokeStyle = V2_PALETTE.outline;
      ctx.lineWidth = limbW * 2.05;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(arm.sx, arm.sy);
      ctx.quadraticCurveTo(seg.mx, seg.my, seg.ex, seg.ey);
      ctx.stroke();

      ctx.strokeStyle = shadeColor;
      ctx.lineWidth = limbW * 1.38;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(arm.sx, arm.sy);
      ctx.quadraticCurveTo(seg.mx, seg.my, seg.ex, seg.ey);
      ctx.stroke();
      ctx.restore();

      // Clean perpendicular rectangular cuff fold ONLY for rolled/mid sleeves (never short circular dot)
      if (!isShort && (outfit.hasCuffs || isRolled)) {
        drawCuffBand(
          ctx,
          seg.ex,
          seg.ey,
          seg.tx,
          seg.ty,
          limbW * 1.06,
          Math.max(3.8, limbW * 0.85),
          cuffFill,
          V2_PALETTE.outline,
          Math.max(0.9, outlineW * 0.55)
        );
      }
    }

    // EXACTLY ONE round hand circle per arm (8-12% of head width)
    ctx.save();
    ctx.fillStyle = isBehind ? skin.shade : skin.base;
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = outlineW * 0.85;
    ctx.beginPath();
    ctx.arc(arm.hx, arm.hy, handR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  if (backArm) {
    drawSingleArm(backArm, true);
  }

  // 3. Back hair layer (behind neck/torso/head for long hair, braids, tails, curls)
  drawHairBack({
    ctx,
    hairId: activeHairId,
    color: activeHairColor,
    angle: params.angle,
    cx: 0,
    cy: headCenterY,
    rx: headRx,
    ry: headRy,
    lineW: headOutlineW,
    coverage,
    sway: hairSway,
    bob: hairBob,
  });

  // 4. Skirt / Pleated skirt / Modest ankle-length long skirt attached at hip
  if (
    outfit.bottomType === 'skirt' ||
    outfit.bottomType === 'pleated_skirt' ||
    outfit.bottomType === 'long_skirt'
  ) {
    ctx.save();
    const isLongSkirt = outfit.bottomType === 'long_skirt';
    const skTop = hipY - torsoH * 0.14;
    const skBot = hipY + legH * (isLongSkirt ? 0.78 : 0.34);
    const skWTop = torsoW * 0.44;
    const skWBot = torsoW * (isLongSkirt ? 0.74 : 0.68);
    ctx.fillStyle = outfit.bottomColor;
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.moveTo(-skWTop, skTop);
    ctx.lineTo(skWTop, skTop);
    ctx.lineTo(skWBot, skBot);
    ctx.quadraticCurveTo(0, skBot + torsoH * 0.06, -skWBot, skBot);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (outfit.bottomType === 'pleated_skirt') {
      ctx.strokeStyle = 'rgba(20,18,24,0.34)';
      ctx.lineWidth = Math.max(1, outlineW * 0.55);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * skWTop * 0.34, skTop + 2);
        ctx.lineTo(i * skWBot * 0.34, skBot);
        ctx.stroke();
      }
    } else if (isLongSkirt) {
      // Soft natural drape folds on senior modest long skirt
      ctx.strokeStyle = 'rgba(20,18,24,0.18)';
      ctx.lineWidth = Math.max(1, outlineW * 0.45);
      [-0.36, 0.0, 0.36].forEach((f) => {
        ctx.beginPath();
        ctx.moveTo(f * skWTop, skTop + 8);
        ctx.quadraticCurveTo(f * skWBot * 0.9, (skTop + skBot) * 0.5, f * skWBot, skBot - 4);
        ctx.stroke();
      });
    }
    ctx.restore();
  }

  // 5. Torso with soft shading, fabric texture, garment details, and warm highlight
  ctx.save();
  drawTorsoPath(ctx, 0, torsoTopY, hipY, torsoW, torsoW * 1.04, outfit.coatLong, outfit.dressFlare);
  ctx.fillStyle = outfit.topColor;
  ctx.fill();

  ctx.save();
  ctx.clip();

  const shadeGrad = ctx.createLinearGradient(-lx * torsoW, torsoTopY, lx * torsoW, hipY);
  shadeGrad.addColorStop(0, outfit.topShade);
  shadeGrad.addColorStop(0.55, 'rgba(0,0,0,0)');
  shadeGrad.addColorStop(1, rimColor);
  ctx.fillStyle = shadeGrad;
  ctx.globalAlpha = 0.52;
  ctx.fillRect(-torsoW, torsoTopY - torsoH * 0.2, torsoW * 2, torsoH * 1.6);
  ctx.globalAlpha = 1;

  drawOutfitTexture(ctx, outfit, 0, torsoTopY, hipY, torsoW, outlineW);

  if (params.envTint && params.envTintAlpha && params.envTintAlpha > 0) {
    ctx.fillStyle = params.envTint;
    ctx.globalAlpha = params.envTintAlpha;
    ctx.fillRect(-torsoW, torsoTopY - torsoH * 0.2, torsoW * 2, torsoH * 1.6);
    ctx.globalAlpha = 1;
  }

  drawOutfitDetails(ctx, outfit, params.angle, 0, torsoTopY, hipY, torsoW, outlineW, skin.base);
  ctx.restore();

  drawTorsoPath(ctx, 0, torsoTopY, hipY, torsoW, torsoW * 1.04, outfit.coatLong, outfit.dressFlare);
  ctx.strokeStyle = V2_PALETTE.outline;
  ctx.lineWidth = outlineW;
  ctx.stroke();
  ctx.restore();

  // 6. Front arms + optional cane / held prop
  frontArms.forEach((arm) => drawSingleArm(arm, false));
  drawCane();
  drawHeldItem();

  // 7. Short subtle neck stub
  ctx.save();
  ctx.fillStyle = skin.shade;
  ctx.strokeStyle = V2_PALETTE.outline;
  ctx.lineWidth = outlineW * 0.8;
  ctx.beginPath();
  ctx.roundRect(-headRx * 0.14, torsoTopY - headRy * 0.22, headRx * 0.28, headRy * 0.28, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 8. Head with soft shading & warm light highlight
  const headLookX = clamp((params.headLookX ?? 0) + clipHeadLookX, -1, 1);
  const headLookY = clamp((params.headLookY ?? 0) + clipHeadLookY, -1, 1);

  ctx.save();
  drawHeadPath(ctx, arch.headShape, 0, headCenterY, headRx, headRy);
  ctx.fillStyle = skin.base;
  ctx.fill();

  ctx.save();
  ctx.clip();
  const headShadowGrad = ctx.createRadialGradient(
    lx * headRx * 0.42,
    headCenterY + ly * headRy * 0.42,
    headRx * 0.12,
    -lx * headRx * 0.25,
    headCenterY - ly * headRy * 0.2,
    headRx * 1.38
  );
  headShadowGrad.addColorStop(0, skin.highlight);
  headShadowGrad.addColorStop(0.58, 'rgba(255,240,219,0)');
  headShadowGrad.addColorStop(1, shadowTint);
  ctx.fillStyle = headShadowGrad;
  ctx.fillRect(-headRx * 1.3, headCenterY - headRy * 1.3, headRx * 2.6, headRy * 2.6);

  ctx.strokeStyle = rimColor;
  ctx.lineWidth = outlineW * 1.3;
  ctx.beginPath();
  const rimAngle = Math.atan2(ly, lx);
  ctx.arc(0, headCenterY, headRx * 0.88, rimAngle - 0.85, rimAngle + 0.85);
  ctx.stroke();

  if (params.envTint && params.envTintAlpha && params.envTintAlpha > 0) {
    ctx.fillStyle = params.envTint;
    ctx.globalAlpha = params.envTintAlpha * 0.8;
    ctx.fillRect(-headRx * 1.3, headCenterY - headRy * 1.3, headRx * 2.6, headRy * 2.6);
  }
  ctx.restore();

  if (isBack) {
    ctx.strokeStyle = 'rgba(48,37,34,0.16)';
    ctx.lineWidth = outlineW * 0.6;
    ctx.beginPath();
    ctx.arc(0, headCenterY + headRy * 0.08, headRx * 0.8, 0.7, 2.44);
    ctx.stroke();
  }

  // Head outline
  drawHeadPath(ctx, arch.headShape, 0, headCenterY, headRx, headRy);
  ctx.strokeStyle = V2_PALETTE.outline;
  ctx.lineWidth = headOutlineW;
  ctx.stroke();

  // Tudung outer wrap sits behind face features while completely hiding hair
  if (activeHeadwear === 'tudung') {
    drawHeadwear(ctx, 'tudung', params.angle, 0, headCenterY, headRx, headRy, outlineW);
  }

  // Face base features (eyes, blush, tears, glasses, mouth, wrinkles)
  drawFace(
    ctx,
    arch,
    params.expression,
    params.angle,
    0,
    headCenterY,
    headRx,
    headRy,
    outlineW,
    headOutlineW,
    headLookX,
    headLookY,
    blinkAmt,
    Boolean(params.isTalking),
    animTime,
    params.eyeSizeScale ?? 1,
    params.browThicknessScale ?? 1,
    'base',
    params.expressionIntensity ?? 1,
    params.mouthShape,
    params.fx
  );

  // 9. Front hair layer (crown/bangs automatically respecting headwear occlusion!)
  drawHairFront({
    ctx,
    hairId: activeHairId,
    color: activeHairColor,
    angle: params.angle,
    cx: 0,
    cy: headCenterY,
    rx: headRx,
    ry: headRy,
    lineW: headOutlineW,
    coverage,
    sway: hairSway,
    bob: hairBob,
  });

  // Dynamic eyebrows sit above hair bangs (so low bangs never clip terkejut/bingung brows)
  // while remaining tucked beneath hats/helmets naturally.
  drawFace(
    ctx,
    arch,
    params.expression,
    params.angle,
    0,
    headCenterY,
    headRx,
    headRy,
    outlineW,
    headOutlineW,
    headLookX,
    headLookY,
    blinkAmt,
    Boolean(params.isTalking),
    animTime,
    params.eyeSizeScale ?? 1,
    params.browThicknessScale ?? 1,
    'brows',
    params.expressionIntensity ?? 1,
    params.mouthShape,
    params.fx
  );

  // 10. Headwear (standalone accessory takes priority over outfit hat)
  if (activeHeadwear !== 'none' && activeHeadwear !== 'tudung') {
    drawHeadwear(ctx, activeHeadwear, params.angle, 0, headCenterY, headRx, headRy, outlineW);
  } else if (activeHeadwear === 'none') {
    drawHat(ctx, outfit, params.angle, 0, headCenterY, headRx, headRy, outlineW);
  }

  ctx.restore(); // head
  ctx.restore(); // lean
  ctx.restore(); // root
}
