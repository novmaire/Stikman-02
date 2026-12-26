import { V2_PALETTE, getArchetype, getOutfit } from './catalog';
import {
  drawHairBack,
  drawHairFront,
  drawHeadwear,
  getHeadwearCoverage,
} from './hairRenderer';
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
  coatLong?: boolean
): void {
  const h = bottomY - topY;
  const extendedBottom = coatLong ? bottomY + h * 0.22 : bottomY;
  const halfT = topW / 2;
  const halfB = (coatLong ? bottomW * 1.1 : bottomW) / 2;
  ctx.beginPath();
  ctx.moveTo(cx - halfT * 0.65, topY);
  ctx.quadraticCurveTo(cx, topY - h * 0.08, cx + halfT * 0.65, topY);
  ctx.bezierCurveTo(
    cx + halfT * 1.06,
    topY + h * 0.05,
    cx + halfB * 1.1,
    extendedBottom - h * 0.22,
    cx + halfB * 0.94,
    extendedBottom - h * 0.08
  );
  ctx.quadraticCurveTo(cx + halfB * 0.72, extendedBottom + h * 0.06, cx, extendedBottom + h * 0.06);
  ctx.quadraticCurveTo(cx - halfB * 0.72, extendedBottom + h * 0.06, cx - halfB * 0.94, extendedBottom - h * 0.08);
  ctx.bezierCurveTo(
    cx - halfB * 1.1,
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
  const isBack = angle === 'back';
  const shiftX = angle === 'three_quarter' ? torsoW * 0.12 : angle === 'side' ? torsoW * 0.2 : 0;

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
    if (!isBack && outfit.id === 'pakaian_lansia') {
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
    } else if (angle !== 'side') {
      const px = cx - torsoW * 0.26 + shiftX * 0.5;
      const py = topY + h * (outfit.coatLong ? 0.62 : 0.32);
      ctx.beginPath();
      ctx.roundRect(px - torsoW * 0.09, py, torsoW * 0.18, h * 0.15, h * 0.025);
      ctx.stroke();
      if (outfit.id === 'dokter' || outfit.id === 'kemeja') {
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
  const isBack = angle === 'back';
  const shift = angle === 'three_quarter' ? headRx * 0.14 : angle === 'side' ? headRx * 0.28 : 0;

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
  layer: 'full' | 'base' | 'brows' | 'fx' = 'full'
): void {
  if (angle === 'back') return;
  const drawBase = layer === 'full' || layer === 'base';
  const drawBrows = layer === 'full' || layer === 'brows';
  const drawFx = layer === 'full' || layer === 'fx';

  // Normalize legacy aliases cleanly
  const exp: CharacterExpression =
    expression === 'bahagia'
      ? 'senang'
      : expression === 'panik'
      ? 'takut'
      : expression === 'tertawa'
      ? 'senang'
      : expression;

  const shiftX =
    angle === 'three_quarter' ? rx * 0.22 : angle === 'side' ? rx * 0.52 : 0;
  const faceX = cx + shiftX + lookX * rx * 0.11;
  const faceY = cy + ry * 0.05 + lookY * ry * 0.07;

  const isFemaleLid = arch.lidStyle === 'curved_female';
  const isChildOpen = arch.lidStyle === 'open_child';
  const isNeutralSoft = arch.lidStyle === 'soft_neutral';
  const isMaleLid = arch.lidStyle === 'flat_male';
  const isSweepingLash = arch.eyelashes === 'sweeping_female';
  const isShortLash = arch.eyelashes === 'short_soft';

  const eyeSpread =
    angle === 'side'
      ? 0
      : rx * (isFemaleLid ? 0.34 : 0.35) * (arch.eyeSpacing / 0.31) * (angle === 'three_quarter' ? 0.82 : 1);
  const eyeY = faceY - ry * 0.01;

  // Base eye width scaled cleanly from head rx
  const eyeW = rx * (isFemaleLid ? 0.19 : isChildOpen ? 0.20 : 0.195) * arch.eyeSize * eyeSizeScale;
  const lidSpan = eyeW * (isFemaleLid ? 1.18 : 1.24);
  const lidThick = Math.max(2.0, headOutlineW * (isFemaleLid ? 0.88 : isMaleLid ? 0.94 : 0.82));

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
  let squeezedCry = false;
  let pupilScale = 0.44;
  let showSweat = false;
  let showTearDrop = false;
  let showTearStreams = false;
  let showBlush = false;
  let showBlushHash = false;
  let showShockRays = false;
  let showMildShock = false;
  let showZzz = false;
  let showQuestion = false;
  let showPuff = false;
  let eyeGazeShiftX = 0;

  switch (exp) {
    case 'netral':
      // Male Normal: crisp flat lid, neutral compact mouth, hidden dynamic brows
      browAlpha = arch.hasSeparateBrows ? 1.0 : 0.0;
      break;
    case 'senyum_tipis':
      browAlpha = arch.hasSeparateBrows ? 1.0 : 0.42;
      browLift = -ry * 0.025;
      browArch = isFemaleLid ? 0.1 : 0.05;
      lidDrop = -ry * 0.015;
      eyeDepthScale = 0.96;
      break;
    case 'senang':
      happyArc = true;
      browAlpha = arch.hasSeparateBrows ? 1.0 : 0.92;
      browLift = -ry * 0.065;
      browArch = 0.085;
      leftBrowTilt = -0.1;
      rightBrowTilt = 0.1;
      showBlush = true;
      break;
    case 'marah':
      browAlpha = 1.0;
      browLift = ry * 0.055;
      browArch = -0.02;
      leftBrowTilt = 0.46;
      rightBrowTilt = -0.46;
      lidDrop = ry * 0.04;
      leftLidTilt = 0.34;
      rightLidTilt = -0.34;
      eyeDepthScale = 0.78;
      break;
    case 'sedih':
      browAlpha = 1.0;
      browLift = -ry * 0.02;
      browArch = 0.03;
      leftBrowTilt = -0.38;
      rightBrowTilt = 0.38;
      lidDrop = ry * 0.025;
      leftLidTilt = -0.3;
      rightLidTilt = 0.3;
      eyeDepthScale = 0.86;
      showTearDrop = true;
      break;
    case 'terkejut':
      wideRing = true;
      pupilScale = 0.34;
      browAlpha = 1.0;
      browLift = -ry * 0.16;
      browArch = 0.1;
      leftBrowTilt = -0.06;
      rightBrowTilt = 0.06;
      showShockRays = true;
      break;
    case 'kaget_ringan':
      mildWide = true;
      pupilScale = 0.44;
      browAlpha = 1.0;
      browLift = -ry * 0.1;
      browArch = 0.075;
      leftBrowTilt = -0.08;
      rightBrowTilt = 0.08;
      showMildShock = true;
      break;
    case 'berbicara':
      browAlpha = arch.hasSeparateBrows ? 1.0 : 0.72;
      browLift = -ry * 0.055;
      browArch = 0.065;
      eyeDepthScale = 1.0;
      break;
    case 'takut':
      wideRing = true;
      pupilScale = 0.32;
      browAlpha = 1.0;
      browLift = -ry * 0.12;
      browArch = 0.04;
      leftBrowTilt = -0.36;
      rightBrowTilt = 0.36;
      showSweat = true;
      break;
    case 'kesal':
      browAlpha = 1.0;
      browLift = ry * 0.035;
      browArch = 0.01;
      leftBrowTilt = 0.22;
      rightBrowTilt = -0.14;
      lidDrop = ry * 0.08;
      leftLidTilt = 0.14;
      rightLidTilt = -0.08;
      eyeDepthScale = 0.62;
      showPuff = true;
      break;
    case 'mengantuk':
      sleepyArc = true;
      browAlpha = arch.hasSeparateBrows ? 0.9 : 0.52;
      browLift = ry * 0.025;
      browArch = 0.02;
      leftBrowTilt = -0.14;
      rightBrowTilt = 0.14;
      showZzz = true;
      break;
    case 'malu':
      browAlpha = 1.0;
      browLift = -ry * 0.02;
      browArch = 0.04;
      leftBrowTilt = -0.28;
      rightBrowTilt = 0.28;
      lidDrop = ry * 0.03;
      eyeDepthScale = 0.88;
      eyeGazeShiftX = rx * 0.05;
      showBlush = true;
      showBlushHash = true;
      break;
    case 'bingung':
      browAlpha = 1.0;
      browLift = -ry * 0.04;
      leftBrowExtraLift = -ry * 0.09;
      rightBrowExtraLift = ry * 0.035;
      leftBrowTilt = -0.34;
      rightBrowTilt = 0.2;
      leftLidTilt = -0.16;
      rightLidTilt = 0.14;
      showQuestion = true;
      break;
    case 'sinis':
      browAlpha = 1.0;
      browLift = ry * 0.03;
      leftBrowExtraLift = ry * 0.02;
      rightBrowExtraLift = -ry * 0.05;
      leftBrowTilt = 0.24;
      rightBrowTilt = -0.22;
      lidDrop = ry * 0.075;
      leftLidTilt = 0.2;
      rightLidTilt = -0.12;
      eyeDepthScale = 0.62;
      eyeGazeShiftX = rx * 0.035;
      break;
    case 'menangis':
      squeezedCry = true;
      browAlpha = 1.0;
      browLift = -ry * 0.015;
      leftBrowTilt = -0.44;
      rightBrowTilt = 0.44;
      showTearStreams = true;
      break;
  }

  // Subtle organic talk animation preserves active emotion!
  const effectiveTalking = isTalking || exp === 'berbicara';
  const talkWave = effectiveTalking
    ? clamp(Math.sin(animTime * 11.5) * 0.58 + Math.sin(animTime * 19.3) * 0.42, 0.05, 1)
    : 0;

  const eyePositions: number[] =
    angle === 'side' ? [faceX + rx * 0.08] : [faceX - eyeSpread, faceX + eyeSpread];

  const browBaseY = eyeY - ry * (isFemaleLid ? 0.26 : 0.24) + browLift;

  if (drawBase) {
  // Soft cheek blush & bashful hash lines
  if (showBlush) {
    ctx.fillStyle = 'rgba(232, 134, 118, 0.34)';
    eyePositions.forEach((ex, idx) => {
      const sideDir = angle === 'side' ? 1 : idx === 0 ? -1 : 1;
      const bx = ex + sideDir * rx * 0.11;
      const by = eyeY + ry * 0.24;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx * 0.13, ry * 0.065, 0, 0, Math.PI * 2);
      ctx.fill();
      if (showBlushHash) {
        ctx.strokeStyle = 'rgba(214, 92, 86, 0.62)';
        ctx.lineWidth = Math.max(1.1, headOutlineW * 0.34);
        [-0.06, 0, 0.06].forEach((ox) => {
          ctx.beginPath();
          ctx.moveTo(bx + rx * ox - 2, by + ry * 0.03);
          ctx.lineTo(bx + rx * ox + 2.5, by - ry * 0.035);
          ctx.stroke();
        });
      }
    });
    ctx.fillStyle = V2_PALETTE.eye;
    ctx.strokeStyle = V2_PALETTE.eye;
  }

  // Waterfall tear streams for Menangis
  if (showTearStreams) {
    eyePositions.forEach((ex) => {
      const streamW = Math.max(3.5, eyeW * 0.46);
      const grad = ctx.createLinearGradient(ex, eyeY + ry * 0.08, ex, eyeY + ry * 0.62);
      grad.addColorStop(0, 'rgba(126, 200, 240, 0.92)');
      grad.addColorStop(0.75, 'rgba(126, 200, 240, 0.68)');
      grad.addColorStop(1, 'rgba(126, 200, 240, 0)');
      ctx.fillStyle = grad;
      const wave = Math.sin(animTime * 9 + ex) * 1.4;
      ctx.beginPath();
      ctx.moveTo(ex - streamW * 0.5, eyeY + ry * 0.06);
      ctx.quadraticCurveTo(ex - streamW * 0.58 + wave, eyeY + ry * 0.36, ex - streamW * 0.45, eyeY + ry * 0.62);
      ctx.lineTo(ex + streamW * 0.45, eyeY + ry * 0.62);
      ctx.quadraticCurveTo(ex + streamW * 0.58 + wave, eyeY + ry * 0.36, ex + streamW * 0.5, eyeY + ry * 0.06);
      ctx.closePath();
      ctx.fill();
    });
    ctx.fillStyle = V2_PALETTE.eye;
  }

  // Draw eyes with integrated upper eyelids (keeping female style 100% preserved!)
  const isBlinking = blinkAmt > 0.65;
  eyePositions.forEach((exBase, idx) => {
    const ex = exBase + eyeGazeShiftX;
    const outerDir = angle === 'side' ? 1 : idx === 0 ? -1 : 1;
    const lidTilt = idx === 0 ? leftLidTilt : rightLidTilt;

    const drawOuterLashes = (tipX: number, tipY: number, closed: boolean) => {
      if (!isSweepingLash && !isShortLash) return;
      const scale = isSweepingLash ? 1.0 : 0.68;
      const lw = Math.max(1.3, lidThick * (isSweepingLash ? 0.66 : 0.56));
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

    if (squeezedCry) {
      // Tightly squeezed `> <` crying eyes
      ctx.strokeStyle = V2_PALETTE.eye;
      ctx.lineWidth = lidThick * 0.95;
      ctx.beginPath();
      if (idx === 0) {
        ctx.moveTo(ex - lidSpan * 0.7, eyeY - ry * 0.06);
        ctx.lineTo(ex + lidSpan * 0.55, eyeY + ry * 0.02);
        ctx.lineTo(ex - lidSpan * 0.7, eyeY + ry * 0.1);
      } else {
        ctx.moveTo(ex + lidSpan * 0.7, eyeY - ry * 0.06);
        ctx.lineTo(ex - lidSpan * 0.55, eyeY + ry * 0.02);
        ctx.lineTo(ex + lidSpan * 0.7, eyeY + ry * 0.1);
      }
      ctx.stroke();
      return;
    }

    if (isBlinking || happyArc || sleepyArc) {
      ctx.strokeStyle = V2_PALETTE.eye;
      ctx.lineWidth = lidThick;
      ctx.beginPath();
      if (happyArc) {
        ctx.moveTo(ex - lidSpan * 0.88, eyeY + ry * 0.04);
        ctx.quadraticCurveTo(ex, eyeY - ry * 0.12, ex + lidSpan * 0.88, eyeY + ry * 0.04);
        ctx.stroke();
        drawOuterLashes(ex + outerDir * lidSpan * 0.86, eyeY + ry * 0.03, true);
      } else if (sleepyArc) {
        ctx.moveTo(ex - lidSpan * 0.88, eyeY + ry * 0.01);
        ctx.quadraticCurveTo(ex, eyeY + ry * 0.13, ex + lidSpan * 0.88, eyeY + ry * 0.01);
        ctx.stroke();
        drawOuterLashes(ex + outerDir * lidSpan * 0.86, eyeY + ry * 0.01, true);
      } else {
        ctx.moveTo(ex - lidSpan * 0.95, eyeY + ry * 0.035);
        ctx.quadraticCurveTo(ex, eyeY + ry * (isFemaleLid ? 0.085 : 0.065), ex + lidSpan * 0.95, eyeY + ry * 0.035);
        ctx.stroke();
        drawOuterLashes(ex + outerDir * lidSpan * 0.92, eyeY + ry * 0.032, true);
      }
      return;
    }

    if (wideRing || mildWide) {
      const wrx = eyeW * (mildWide ? 0.84 : 0.94);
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

      // Integrated lifted upper eyelid crest & feminine lashes
      if (isFemaleLid) {
        ctx.strokeStyle = V2_PALETTE.eye;
        ctx.lineWidth = lidThick * 0.92;
        ctx.beginPath();
        ctx.moveTo(ex - lidSpan * 0.95, eyeY - wry * 0.72);
        ctx.quadraticCurveTo(ex, eyeY - wry * 1.24, ex + lidSpan * 0.95, eyeY - wry * 0.72);
        ctx.stroke();
        drawOuterLashes(ex + outerDir * lidSpan * 0.92, eyeY - wry * 0.76, false);
      }
    } else {
      const eyeHalfW = eyeW * (isFemaleLid ? 0.62 : isChildOpen ? 0.68 : isNeutralSoft ? 0.62 : 0.64);
      const eyeDepth =
        ry *
        (isFemaleLid ? 0.175 : isChildOpen ? 0.195 : isNeutralSoft ? 0.155 : 0.135) *
        eyeDepthScale;

      const lidCenterY = eyeY - ry * (isFemaleLid ? 0.055 : isChildOpen ? 0.075 : 0.048) + lidDrop;
      const dyTilt = Math.sin(lidTilt) * lidSpan * 0.55;
      const leftTipX = ex - lidSpan;
      const rightTipX = ex + lidSpan;
      const leftTipY = lidCenterY + (isFemaleLid ? ry * 0.055 : ry * 0.036) - dyTilt;
      const rightTipY = lidCenterY + (isFemaleLid ? ry * 0.055 : ry * 0.036) + dyTilt;
      const peakY = lidCenterY - (isFemaleLid ? ry * 0.052 : isChildOpen ? ry * 0.068 : ry * 0.032);

      // 1. Clipped solid rounded-bottom dark eye
      ctx.save();
      ctx.beginPath();
      if (isFemaleLid) {
        const innerShift = outerDir * -1;
        const innerX = ex + innerShift * lidSpan * 0.96;
        const outerX = ex + outerDir * lidSpan * 0.98;
        const innerY = innerShift < 0 ? leftTipY : rightTipY;
        const outerY = outerDir < 0 ? leftTipY : rightTipY;
        const ctrlX = ex + outerDir * lidSpan * 0.05;
        ctx.moveTo(innerX, innerY + ry * 0.008);
        ctx.quadraticCurveTo(ctrlX, peakY - ry * 0.02, outerX, outerY);
        ctx.lineTo(outerX + outerDir * eyeW * 0.4, lidCenterY + eyeDepth * 1.6);
        ctx.lineTo(innerX - outerDir * eyeW * 0.4, lidCenterY + eyeDepth * 1.6);
      } else {
        ctx.moveTo(leftTipX, leftTipY);
        ctx.quadraticCurveTo(ex, peakY, rightTipX, rightTipY);
        ctx.lineTo(rightTipX + eyeW * 0.4, lidCenterY + eyeDepth * 1.6);
        ctx.lineTo(leftTipX - eyeW * 0.4, lidCenterY + eyeDepth * 1.6);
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

      if (isChildOpen && eyeDepth > 3.2) {
        ctx.fillStyle = 'rgba(255, 250, 240, 0.78)';
        ctx.beginPath();
        ctx.arc(ex - eyeHalfW * 0.25, lidCenterY + eyeDepth * 0.45, Math.max(1.0, eyeHalfW * 0.22), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2. Bold fused upper eyelid arc
      ctx.strokeStyle = V2_PALETTE.eye;
      ctx.lineWidth = lidThick;
      ctx.beginPath();
      if (isFemaleLid) {
        const innerShift = outerDir * -1;
        const innerY = innerShift < 0 ? leftTipY : rightTipY;
        const outerY = outerDir < 0 ? leftTipY : rightTipY;
        const ctrlX = ex + outerDir * lidSpan * 0.05;
        ctx.moveTo(ex + innerShift * lidSpan * 0.96, innerY + ry * 0.008);
        ctx.quadraticCurveTo(ctrlX, peakY - ry * 0.02, ex + outerDir * lidSpan * 0.98, outerY);
      } else {
        ctx.moveTo(leftTipX, leftTipY);
        ctx.quadraticCurveTo(ex, peakY, rightTipX, rightTipY);
      }
      ctx.stroke();

      // 3. Tapered sweeping lashes for female archetypes only
      if (isFemaleLid) {
        const tipX = outerDir < 0 ? leftTipX + lidSpan * 0.04 : rightTipX - lidSpan * 0.04;
        const tipY = outerDir < 0 ? leftTipY : rightTipY;
        drawOuterLashes(tipX, tipY, false);
      }
    }

    // Small tear droplet on sad expression
    if (showTearDrop && idx === (angle === 'side' ? 0 : 1)) {
      ctx.fillStyle = '#89C4E8';
      ctx.beginPath();
      ctx.arc(ex + outerDir * eyeW * 0.42, eyeY + ry * 0.2, Math.max(1.8, eyeW * 0.22), 0, Math.PI * 2);
      ctx.fill();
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
    if (angle !== 'side') {
      ctx.beginPath();
      ctx.moveTo(faceX - eyeSpread + lensR, eyeY + ry * 0.01);
      ctx.lineTo(faceX + eyeSpread - lensR, eyeY + ry * 0.01);
      ctx.stroke();
    }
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
  const mouthY = faceY + ry * 0.37;
  const mouthW = rx * 0.21 * arch.mouthWidth * (angle === 'side' ? 0.64 : 1);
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
    } else if (exp === 'sedih' || exp === 'menangis' || exp === 'takut') {
      ctx.ellipse(faceX, mouthY + ry * 0.04, openW * 0.86, openH * 0.85, 0, Math.PI, Math.PI * 2);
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
      case 'menangis':
        ctx.fillStyle = '#3C1E1C';
        ctx.moveTo(faceX - mouthW * 0.78, mouthY + ry * 0.14);
        ctx.quadraticCurveTo(faceX, mouthY - ry * 0.12, faceX + mouthW * 0.78, mouthY + ry * 0.14);
        ctx.quadraticCurveTo(faceX, mouthY + ry * 0.24, faceX - mouthW * 0.78, mouthY + ry * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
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
      const side = angle === 'side' ? 1 : idx === 0 ? -1 : 1;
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
    if (angle !== 'side') {
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(faceX + side * mouthW * 1.05, mouthY - ry * 0.05);
        ctx.quadraticCurveTo(faceX + side * mouthW * 1.26, mouthY + ry * 0.09, faceX + side * mouthW * 1.05, mouthY + ry * 0.21);
        ctx.stroke();
      });
    }
  }

  } // end if (drawBase) mouth/wrinkles block

  // --- Expressive FX markers matching Referensi A (clean 2D stickman style) ---
  if (drawFx) {
  if (showSweat) {
    [
      [0.74, -0.26, 1.0],
      [0.92, 0.04, 0.78],
      [0.64, 0.14, 0.65],
    ].forEach(([dx, dy, sc]) => {
      const sx = cx + (angle === 'side' ? -rx * 0.12 : rx * dx);
      const sy = cy + ry * dy + Math.sin(animTime * 6 + dx * 4) * ry * 0.03;
      const s = ry * 0.11 * sc;
      ctx.fillStyle = '#9ED7F5';
      ctx.strokeStyle = V2_PALETTE.outline;
      ctx.lineWidth = Math.max(1, lineW * 0.45);
      ctx.beginPath();
      ctx.moveTo(sx, sy - s * 1.1);
      ctx.quadraticCurveTo(sx + s * 0.75, sy + s * 0.45, sx, sy + s * 0.78);
      ctx.quadraticCurveTo(sx - s * 0.75, sy + s * 0.45, sx, sy - s * 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  }

  if (showShockRays || showMildShock) {
    const rays = showShockRays ? 3 : 2;
    const baseAngle = -0.78;
    const r0 = rx * 1.08;
    const r1 = rx * (showShockRays ? 1.38 : 1.28);
    ctx.strokeStyle = '#F6C453';
    ctx.lineWidth = Math.max(2, headOutlineW * 0.9);
    ctx.lineCap = 'round';
    for (let i = 0; i < rays; i++) {
      const a = baseAngle + (i - (rays - 1) / 2) * 0.34;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
  }

  if (showZzz) {
    ctx.fillStyle = V2_PALETTE.eye;
    ctx.textAlign = 'center';
    const drift = Math.sin(animTime * 2.4) * ry * 0.05;
    ctx.font = `800 ${Math.max(9, Math.round(rx * 0.34))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('z', cx + rx * 0.9, cy - ry * 0.62 + drift);
    ctx.font = `800 ${Math.max(11, Math.round(rx * 0.46))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('Z', cx + rx * 1.14, cy - ry * 0.9 + drift * 0.7);
  }

  if (showQuestion) {
    ctx.fillStyle = '#5E3A8C';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.5, lineW * 0.8);
    ctx.font = `900 ${Math.max(14, Math.round(rx * 0.78))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    const qy = cy - ry * 0.72 + Math.sin(animTime * 3.5) * ry * 0.04;
    ctx.strokeText('?', cx + rx * 1.04, qy);
    ctx.fillText('?', cx + rx * 1.04, qy);
  }

  if (showPuff) {
    // Little white annoyance puff cloud on cheek side
    const px = cx + rx * 0.92 + Math.sin(animTime * 6) * 2;
    const py = cy + ry * 0.16;
    const pr = rx * 0.13;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = Math.max(1, lineW * 0.55);
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.arc(px + pr * 0.9, py - pr * 0.35, pr * 0.78, 0, Math.PI * 2);
    ctx.arc(px + pr * 0.85, py + pr * 0.45, pr * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  } // end if (drawFx)

  ctx.restore();
}

export function drawV2Character(ctx: CanvasRenderingContext2D, params: CharacterRenderParams): void {
  const arch = getArchetype(params.characterId);
  const baseOutfit = getOutfit(params.outfitId);
  const outfit: OutfitDefinition = params.outfitColorOverride
    ? {
        ...baseOutfit,
        topColor: params.outfitColorOverride.topColor,
        topShade: params.outfitColorOverride.topShade,
        topHighlight: params.outfitColorOverride.topHighlight,
        bottomColor: params.outfitColorOverride.bottomColor ?? baseOutfit.bottomColor,
        accentColor: params.outfitColorOverride.accentColor ?? baseOutfit.accentColor,
        shoeColor: params.shoeColorOverride ?? baseOutfit.shoeColor,
      }
    : params.shoeColorOverride
    ? { ...baseOutfit, shoeColor: params.shoeColorOverride }
    : baseOutfit;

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
  const angleWidthFactor = params.angle === 'side' ? 0.62 : params.angle === 'three_quarter' ? 0.88 : 1.0;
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

  // Compute kinematics for all poses including arm/wrist test poses
  let hipDrop = 0;
  let bodyLean = arch.postureLean * (params.angle === 'side' ? 1 : 0.35);
  let leftLegSwing = 0;
  let rightLegSwing = 0;
  let leftKneeBend = 0;
  let rightKneeBend = 0;
  let leftArmSwing = 0;
  let rightArmSwing = 0;
  let bobY = 0;
  let sitAmount = params.pose === 'sitting' ? 1 : 0;

  if (typeof params.standUpProgress === 'number') {
    const t = clamp(params.standUpProgress, 0, 1);
    sitAmount = 1 - (t * t * (3 - 2 * t));
    bodyLean += Math.sin(t * Math.PI) * 0.22;
  }

  if (params.pose === 'walking' || params.pose === 'running') {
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
  const hipY = groundY - legH + hipDrop + bobY;
  const torsoTopY = hipY - torsoH + breath;
  const neckY = torsoTopY - headH * 0.05;
  const headCenterY = neckY - headRy * 0.92;

  ctx.save();
  ctx.translate(cx, 0);
  if (facing === -1) {
    ctx.scale(-1, 1);
  }

  // Contact shadow on ground beneath character
  if (drawShadow) {
    ctx.save();
    const shadowOffsetX = -lx * totalH * 0.06;
    const shadowScale = sitAmount > 0.5 ? 1.15 : 1.0;
    const grad = ctx.createRadialGradient(shadowOffsetX, groundY, 2, shadowOffsetX, groundY, headW * 0.68 * shadowScale);
    grad.addColorStop(0, 'rgba(26, 20, 18, 0.42)');
    grad.addColorStop(0.55, 'rgba(26, 20, 18, 0.16)');
    grad.addColorStop(1, 'rgba(26, 20, 18, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(shadowOffsetX, groundY + 1, headW * 0.7 * shadowScale, totalH * 0.036, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Lean transform around hips
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(bodyLean * (params.angle === 'side' ? 1 : 0.45));
  ctx.translate(0, -hipY);

  const legSpacing = params.angle === 'side' ? torsoW * 0.12 : torsoW * 0.25;
  const isBack = params.angle === 'back';
  const dir = params.angle === 'back' ? 0 : 1;

  // Compute leg endpoints (hip -> knee -> ankle)
  const makeLeg = (side: -1 | 1, swing: number, kneeBend: number) => {
    const hipX = side * legSpacing;
    if (sitAmount > 0.01) {
      const standKneeX = hipX + (params.angle === 'side' ? 0 : side * torsoW * 0.02);
      const standKneeY = hipY + legH * 0.52;
      const standFootX = hipX + (params.angle === 'side' ? 0 : side * torsoW * 0.03);
      const standFootY = groundY;

      const sitKneeX = hipX + (params.angle === 'side' ? legH * 0.44 : side * torsoW * 0.14);
      const sitKneeY = hipY + legH * 0.08;
      const sitFootX = sitKneeX + (params.angle === 'side' ? legH * 0.05 : side * torsoW * 0.02);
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
    const sFactor = params.angle === 'side' ? 1 : params.angle === 'three_quarter' ? 0.78 : 0.35;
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

    // Specialized arm/wrist joint test poses
    if (params.pose === 'elbow_bend') {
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

    if (params.pose === 'raise_hand') {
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

    if (params.pose === 'wave') {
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

    if (params.pose === 'hold_item') {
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
      const restHx = params.angle === 'side' ? sx + torsoW * 0.44 : sx + side * torsoW * 0.18;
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

    const sFactor = params.angle === 'side' ? 1 : params.angle === 'three_quarter' ? 0.72 : 0.3;
    const spread = params.angle === 'side' ? 0.08 : side * (0.28 + arch.shoulderSlope * 0.3);
    const ex = sx + Math.sin(swing + spread) * armLen * 0.48 * sFactor + (params.angle === 'side' ? 0 : side * torsoW * 0.16);
    const ey = shoulderY + Math.cos(swing * 0.7) * armLen * 0.48;
    const hx = ex + Math.sin(swing + 0.28) * armLen * 0.48 * sFactor + (params.angle === 'side' ? armLen * 0.05 : side * torsoW * 0.05);
    const hy = ey + Math.cos(swing + 0.25) * armLen * 0.46;
    return { sx, sy: shoulderY, ex, ey, hx, hy };
  };

  const armL = makeArm(-1, leftArmSwing);
  const armR = makeArm(1, rightArmSwing);

  const legOrder = [legL, legR];
  const backArm = params.angle === 'side' || params.angle === 'three_quarter' ? armL : null;
  const frontArms = params.angle === 'side' || params.angle === 'three_quarter' ? [armR] : [armL, armR];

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

  // Draw optional held prop for wrist joint testing (`hold_item` pose)
  const drawHeldItem = () => {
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

  // 4. Skirt / Pleated skirt attached at hip
  if (outfit.bottomType === 'skirt' || outfit.bottomType === 'pleated_skirt') {
    ctx.save();
    const skTop = hipY - torsoH * 0.14;
    const skBot = hipY + legH * 0.34;
    const skWTop = torsoW * 0.44;
    const skWBot = torsoW * 0.68;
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
    }
    ctx.restore();
  }

  // 5. Torso with soft shading, fabric texture, garment details, and warm highlight
  ctx.save();
  drawTorsoPath(ctx, 0, torsoTopY, hipY, torsoW, torsoW * 1.04, outfit.coatLong);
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

  drawTorsoPath(ctx, 0, torsoTopY, hipY, torsoW, torsoW * 1.04, outfit.coatLong);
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
  const headLookX = params.headLookX ?? 0;
  const headLookY = params.headLookY ?? 0;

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

  // Small ear on side/3-quarter angles
  if (params.angle === 'side' || params.angle === 'three_quarter') {
    const earX = params.angle === 'side' ? -headRx * 0.14 : -headRx * 0.88;
    ctx.fillStyle = skin.base;
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = outlineW * 0.85;
    ctx.beginPath();
    ctx.ellipse(earX, headCenterY + headRy * 0.08, headRx * 0.12, headRy * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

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
    'base'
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
    'brows'
  );

  // 10. Headwear (standalone accessory takes priority over outfit hat)
  if (activeHeadwear !== 'none' && activeHeadwear !== 'tudung') {
    drawHeadwear(ctx, activeHeadwear, params.angle, 0, headCenterY, headRx, headRy, outlineW);
  } else if (activeHeadwear === 'none') {
    drawHat(ctx, outfit, params.angle, 0, headCenterY, headRx, headRy, outlineW);
  }

  // 11. Expressive FX markers (?, ZzZ, shock rays, sweat drops, annoyance puff) always crisp on top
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
    'fx'
  );

  ctx.restore(); // head
  ctx.restore(); // lean
  ctx.restore(); // root
}
