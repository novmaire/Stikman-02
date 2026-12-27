import { V2_PALETTE } from './catalog';
import { CharacterAngle, HairStyleId, HeadwearId, OutfitDefinition } from './types';

export interface HairPalette {
  base: string;
  shade: string;
  highlight: string;
  outline: string;
}

export type HeadwearCoverage = 'none' | 'open_accent' | 'partial' | 'full';

export interface HairBounds {
  /** Multiples of headRy ABOVE headCenterY (positive = upward) */
  top: number;
  /** Multiples of headRy BELOW headCenterY (positive = downward) */
  bottom: number;
  /** Multiples of headRx LEFT of headCenterX (positive = leftward) */
  left: number;
  /** Multiples of headRx RIGHT of headCenterX (positive = rightward) */
  right: number;
}

/**
 * Exact bounding-box extents for every single one of the 40 hairstyles
 * so gallery tiles & portrait framing NEVER clip hair tips, tails, braids, buns, or faces.
 */
export function getHairBounds(hairId: HairStyleId, angle: CharacterAngle = 'front'): HairBounds {
  const turnDir = angle === 'three_quarter_left' ? -1 : angle === 'three_quarter_right' ? 1 : 0;
  switch (hairId) {
    case 'botak':
      return { top: 1.08, bottom: 1.08, left: 1.08, right: 1.08 };
    case 'm_cepak':
    case 'm_crew_cut':
    case 'm_menipis':
    case 'm_garis_mundur':
      return { top: 1.24, bottom: 1.08, left: 1.12, right: 1.12 };
    case 'm_quiff':
      return { top: 1.56, bottom: 1.08, left: 1.14, right: 1.14 };
    case 'm_messy':
      return { top: 1.44, bottom: 1.08, left: 1.32, right: 1.32 };
    case 'm_keriting_tebal':
      return { top: 1.62, bottom: 1.08, left: 1.34, right: 1.34 };
    case 'm_keriting_pendek':
      return { top: 1.42, bottom: 1.08, left: 1.2, right: 1.2 };
    case 'm_undercut':
      return { top: 1.38, bottom: 1.08, left: 1.12, right: 1.12 };
    case 'm_medium':
      return { top: 1.28, bottom: 1.24, left: 1.28, right: 1.28 };
    case 'm_panjang':
      return { top: 1.28, bottom: 1.88, left: 1.24, right: 1.24 };
    case 'f_panjang_lurus':
    case 'f_poni_rata':
    case 'f_poni_samping':
    case 'f_curtain_bangs':
    case 'f_half_up':
      return { top: 1.26, bottom: 2.26, left: 1.28, right: 1.28 };
    case 'f_panjang_bergelombang':
      return { top: 1.28, bottom: 2.34, left: 1.42, right: 1.42 };
    case 'f_panjang_berlayer':
      return { top: 1.28, bottom: 2.16, left: 1.38, right: 1.38 };
    case 'f_sebahu_lurus':
      return { top: 1.26, bottom: 1.72, left: 1.26, right: 1.26 };
    case 'f_sebahu_bergelombang':
      return { top: 1.28, bottom: 1.78, left: 1.36, right: 1.36 };
    case 'f_long_bob':
      return { top: 1.26, bottom: 1.56, left: 1.26, right: 1.26 };
    case 'f_bob_pendek':
      return { top: 1.24, bottom: 1.26, left: 1.28, right: 1.28 };
    case 'f_pixie_cut':
      return { top: 1.28, bottom: 1.1, left: 1.18, right: 1.18 };
    case 'f_kuncir_kuda_tinggi':
      return {
        top: 1.38,
        bottom: 1.46,
        left: turnDir > 0 ? 1.62 : 1.18,
        right: turnDir < 0 ? 1.62 : 1.58,
      };
    case 'f_kuncir_kuda_rendah':
      return {
        top: 1.24,
        bottom: 1.98,
        left: turnDir > 0 ? 1.42 : 1.18,
        right: turnDir < 0 ? 1.42 : 1.18,
      };
    case 'f_kuncir_dua':
      return { top: 1.26, bottom: 1.42, left: 1.76, right: 1.76 };
    case 'f_kepang_satu':
      return {
        top: 1.24,
        bottom: 2.14,
        left: turnDir > 0 ? 1.38 : 1.16,
        right: turnDir < 0 ? 1.38 : 1.36,
      };
    case 'f_kepang_dua':
      return { top: 1.24, bottom: 1.86, left: 1.36, right: 1.36 };
    case 'f_sanggul_tinggi':
      return { top: 1.58, bottom: 1.08, left: 1.16, right: 1.16 };
    case 'f_sanggul_rendah':
      return {
        top: 1.24,
        bottom: 1.18,
        left: turnDir > 0 ? 1.32 : 1.14,
        right: turnDir < 0 ? 1.32 : 1.14,
      };
    case 'f_keriting':
      return { top: 1.56, bottom: 1.78, left: 1.62, right: 1.62 };
    default:
      return { top: 1.32, bottom: 1.12, left: 1.2, right: 1.2 };
  }
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return [41, 39, 43];
}

function toHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => clampByte(v).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Automatically derives balanced shade, highlight, and outline colors
 * from any base hair HEX (supports all 12 swatches + custom color picker).
 */
export function deriveHairPalette(hex: string): HairPalette {
  const [r, g, b] = parseHex(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  const shadeFactor = lum < 0.18 ? 0.62 : lum > 0.72 ? 0.76 : 0.72;
  const shade = toHex(r * shadeFactor, g * shadeFactor * 0.96, b * shadeFactor * 1.02);

  const hiMix = lum < 0.2 ? 0.26 : lum > 0.78 ? 0.34 : 0.28;
  const highlight = toHex(
    r + (255 - r) * hiMix,
    g + (248 - g) * hiMix,
    b + (240 - b) * hiMix
  );

  const outlineFactor = lum < 0.14 ? 0.45 : lum > 0.75 ? 0.32 : 0.38;
  const outline = toHex(
    r * outlineFactor + 20 * (1 - outlineFactor),
    g * outlineFactor + 15 * (1 - outlineFactor),
    b * outlineFactor + 14 * (1 - outlineFactor)
  );

  return { base: toHex(r, g, b), shade, highlight, outline };
}

export function deriveShadePalette(hex: string): {
  topColor: string;
  topShade: string;
  topHighlight: string;
} {
  const [r, g, b] = parseHex(hex);
  return {
    topColor: toHex(r, g, b),
    topShade: toHex(r * 0.76, g * 0.76, b * 0.78),
    topHighlight: toHex(r + (255 - r) * 0.24, g + (252 - g) * 0.24, b + (248 - b) * 0.24),
  };
}

export function getHeadwearCoverage(
  headwear: HeadwearId | undefined,
  outfitHat: OutfitDefinition['hat']
): HeadwearCoverage {
  if (headwear && headwear !== 'none') {
    if (headwear === 'helm' || headwear === 'tudung') return 'full';
    if (headwear === 'mahkota' || headwear === 'headband') return 'open_accent';
    return 'partial';
  }
  if (!outfitHat || outfitHat === 'none') return 'none';
  if (outfitHat === 'rain_hood') return 'full';
  return 'partial';
}

interface HairRenderArgs {
  ctx: CanvasRenderingContext2D;
  hairId: HairStyleId;
  color: string;
  angle: CharacterAngle;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  lineW: number;
  coverage: HeadwearCoverage;
  sway: number;
  bob: number;
}

function fillAndStroke(
  ctx: CanvasRenderingContext2D,
  palette: HairPalette,
  lineW: number,
  shadeMode?: 'base' | 'shade'
): void {
  ctx.fillStyle = shadeMode === 'shade' ? palette.shade : palette.base;
  ctx.fill();
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = lineW;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawSheenBand(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  highlight: string,
  offsetY = 0
): void {
  ctx.save();
  ctx.strokeStyle = highlight;
  ctx.lineWidth = Math.max(1.6, ry * 0.095);
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.08, cy - ry * (0.62 + offsetY), rx * 0.4, ry * 0.14, -0.14, Math.PI * 1.15, Math.PI * 1.82);
  ctx.stroke();
  ctx.restore();
}

function drawBraidStrand(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  radius: number,
  palette: HairPalette,
  lineW: number,
  segments: number
): void {
  for (let i = 0; i < segments; i++) {
    const t = i / (segments - 1);
    const bx = startX + (endX - startX) * t;
    const by = startY + (endY - startY) * t;
    const segR = radius * (1 - t * 0.28);
    ctx.beginPath();
    ctx.ellipse(bx, by, segR * 1.05, segR * 0.9, i % 2 === 0 ? 0.28 : -0.28, 0, Math.PI * 2);
    fillAndStroke(ctx, palette, lineW * 0.85, i % 2 === 0 ? 'base' : 'shade');
  }
  ctx.fillStyle = '#C95A52';
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = lineW * 0.65;
  ctx.beginPath();
  ctx.ellipse(endX, endY - radius * 0.25, radius * 0.7, radius * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/**
 * Draws hair layers behind the head (long hair, tails, braids, back volume).
 * Automatically responds to headwear occlusion & secondary animation motion.
 */
export function drawHairBack(args: HairRenderArgs): void {
  const { ctx, hairId, color, angle, cx, cy, rx, ry, lineW, coverage, sway, bob } = args;
  if (hairId === 'botak') return;
  if (coverage === 'full') return;

  const palette = deriveHairPalette(color);
  const w = lineW * 0.9;
  const s = sway * rx * 0.14;
  const b = bob * ry * 0.06;
  const turnDir = angle === 'three_quarter_left' ? -1 : angle === 'three_quarter_right' ? 1 : 0;
  const isSide = false;
  const is3Q = turnDir !== 0;
  const isBack = false;
  const shift = -turnDir * rx * 0.08;

  ctx.save();

  switch (hairId) {
    case 'f_panjang_lurus': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02 + shift * 0.2, cy - ry * 0.28);
      ctx.quadraticCurveTo(cx - rx * 1.12 + s * 0.4, cy + ry * 0.85, cx - rx * 1.02 + s, cy + ry * 2.02 + b);
      ctx.lineTo(cx + rx * 1.02 + s, cy + ry * 2.02 + b);
      ctx.quadraticCurveTo(cx + rx * 1.12 + s * 0.4, cy + ry * 0.85, cx + rx * 1.02 + shift * 0.2, cy - ry * 0.28);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, isBack ? 'base' : 'shade');
      if (isBack) {
        ctx.strokeStyle = palette.shade;
        ctx.lineWidth = Math.max(1.2, w * 0.55);
        [-0.45, 0, 0.45].forEach((fx) => {
          ctx.beginPath();
          ctx.moveTo(cx + rx * fx, cy + ry * 0.35);
          ctx.lineTo(cx + rx * fx + s * 0.8, cy + ry * 1.9 + b);
          ctx.stroke();
        });
      }
      break;
    }

    case 'f_poni_rata': {
      // Neat blunt straight-cut long sheet
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.04, cy - ry * 0.26);
      ctx.lineTo(cx - rx * 1.1 + s * 0.7, cy + ry * 1.9 + b);
      ctx.quadraticCurveTo(cx + s * 0.6, cy + ry * 1.94 + b, cx + rx * 1.1 + s * 0.7, cy + ry * 1.9 + b);
      ctx.lineTo(cx + rx * 1.04, cy - ry * 0.26);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, isBack ? 'base' : 'shade');
      break;
    }

    case 'f_poni_samping': {
      // Tapered diagonal rounded back hem
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.26);
      ctx.quadraticCurveTo(cx - rx * 1.18 + s * 0.5, cy + ry * 0.9, cx - rx * 0.88 + s, cy + ry * 1.88 + b);
      ctx.quadraticCurveTo(cx + rx * 0.2 + s * 0.8, cy + ry * 2.16 + b, cx + rx * 0.94 + s, cy + ry * 1.72 + b);
      ctx.quadraticCurveTo(cx + rx * 1.18 + s * 0.5, cy + ry * 0.85, cx + rx * 1.02, cy - ry * 0.26);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, isBack ? 'base' : 'shade');
      break;
    }

    case 'f_curtain_bangs': {
      // Soft winged outward flared long ends
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.26);
      ctx.bezierCurveTo(cx - rx * 1.24, cy + ry * 0.55, cx - rx * 1.02 + s * 0.4, cy + ry * 1.35, cx - rx * 1.26 + s, cy + ry * 1.95 + b);
      ctx.quadraticCurveTo(cx - rx * 0.55 + s * 0.7, cy + ry * 2.08 + b, cx + s * 0.7, cy + ry * 1.92 + b);
      ctx.quadraticCurveTo(cx + rx * 0.55 + s * 0.7, cy + ry * 2.08 + b, cx + rx * 1.26 + s, cy + ry * 1.95 + b);
      ctx.bezierCurveTo(cx + rx * 1.02 + s * 0.4, cy + ry * 1.35, cx + rx * 1.24, cy + ry * 0.55, cx + rx * 1.02, cy - ry * 0.26);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, isBack ? 'base' : 'shade');
      break;
    }

    case 'f_half_up': {
      // Lower loose half + clipped upper half tail on back
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.0, cy - ry * 0.16);
      ctx.quadraticCurveTo(cx - rx * 1.15 + s * 0.4, cy + ry * 0.88, cx - rx * 1.05 + s, cy + ry * 1.9 + b);
      ctx.quadraticCurveTo(cx + s * 0.8, cy + ry * 2.08 + b, cx + rx * 1.05 + s, cy + ry * 1.9 + b);
      ctx.quadraticCurveTo(cx + rx * 1.15 + s * 0.4, cy + ry * 0.88, cx + rx * 1.0, cy - ry * 0.16);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'shade');
      if (isBack) {
        ctx.beginPath();
        ctx.moveTo(cx - rx * 0.34, cy - ry * 0.18);
        ctx.quadraticCurveTo(cx - rx * 0.56 + s * 0.6, cy + ry * 0.45, cx + s * 0.9, cy + ry * 1.18 + b);
        ctx.quadraticCurveTo(cx + rx * 0.56 + s * 0.6, cy + ry * 0.45, cx + rx * 0.34, cy - ry * 0.18);
        ctx.closePath();
        fillAndStroke(ctx, palette, w * 0.88, 'base');
      }
      break;
    }

    case 'f_panjang_bergelombang': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.28);
      ctx.bezierCurveTo(cx - rx * 1.38, cy + ry * 0.3, cx - rx * 0.92 + s * 0.4, cy + ry * 0.95, cx - rx * 1.28 + s, cy + ry * 2.08 + b);
      ctx.quadraticCurveTo(cx - rx * 0.52 + s * 0.9, cy + ry * 2.24 + b, cx + s * 0.9, cy + ry * 2.06 + b);
      ctx.quadraticCurveTo(cx + rx * 0.52 + s * 0.9, cy + ry * 2.24 + b, cx + rx * 1.28 + s, cy + ry * 2.08 + b);
      ctx.bezierCurveTo(cx + rx * 0.92 + s * 0.4, cy + ry * 0.95, cx + rx * 1.38, cy + ry * 0.3, cx + rx * 1.02, cy - ry * 0.28);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, isBack ? 'base' : 'shade');
      break;
    }

    case 'f_panjang_berlayer': {
      // Two visible stepped feather layers!
      // Lower long layer
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.98, cy - ry * 0.15);
      ctx.lineTo(cx - rx * 1.02 + s, cy + ry * 1.92 + b);
      ctx.quadraticCurveTo(cx + s * 0.85, cy + ry * 2.1 + b, cx + rx * 1.02 + s, cy + ry * 1.92 + b);
      ctx.lineTo(cx + rx * 0.98, cy - ry * 0.15);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'shade');
      // Upper feathered flare layer
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.06, cy - ry * 0.24);
      ctx.quadraticCurveTo(cx - rx * 1.34 + s * 0.3, cy + ry * 0.48, cx - rx * 1.24 + s * 0.6, cy + ry * 1.18 + b * 0.5);
      ctx.quadraticCurveTo(cx - rx * 0.85, cy + ry * 1.02, cx + rx * 0.85, cy + ry * 1.02);
      ctx.quadraticCurveTo(cx + rx * 1.24 + s * 0.6, cy + ry * 1.18 + b * 0.5, cx + rx * 1.34 + s * 0.3, cy + ry * 0.48);
      ctx.lineTo(cx + rx * 1.06, cy - ry * 0.24);
      ctx.closePath();
      fillAndStroke(ctx, palette, w * 0.9, 'base');
      break;
    }

    case 'f_sebahu_lurus': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.22);
      ctx.lineTo(cx - rx * 1.14 + s * 0.7, cy + ry * 1.54 + b);
      ctx.quadraticCurveTo(cx + s * 0.5, cy + ry * 1.62 + b, cx + rx * 1.14 + s * 0.7, cy + ry * 1.54 + b);
      ctx.lineTo(cx + rx * 1.02, cy - ry * 0.22);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, isBack ? 'base' : 'shade');
      break;
    }

    case 'f_sebahu_bergelombang': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.22);
      ctx.bezierCurveTo(cx - rx * 1.32, cy + ry * 0.28, cx - rx * 0.98 + s * 0.35, cy + ry * 0.88, cx - rx * 1.24 + s * 0.7, cy + ry * 1.52 + b);
      ctx.quadraticCurveTo(cx - rx * 0.48 + s * 0.6, cy + ry * 1.68 + b, cx + s * 0.6, cy + ry * 1.52 + b);
      ctx.quadraticCurveTo(cx + rx * 0.48 + s * 0.6, cy + ry * 1.68 + b, cx + rx * 1.24 + s * 0.7, cy + ry * 1.52 + b);
      ctx.bezierCurveTo(cx + rx * 0.98 + s * 0.35, cy + ry * 0.88, cx + rx * 1.32, cy + ry * 0.28, cx + rx * 1.02, cy - ry * 0.22);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, isBack ? 'base' : 'shade');
      break;
    }

    case 'f_long_bob': {
      // Sleek inward-curved collarbone bob
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.24);
      ctx.quadraticCurveTo(cx - rx * 1.22, cy + ry * 0.62, cx - rx * 1.04 + s * 0.55, cy + ry * 1.34 + b);
      ctx.quadraticCurveTo(cx + s * 0.4, cy + ry * 1.48 + b, cx + rx * 1.04 + s * 0.55, cy + ry * 1.34 + b);
      ctx.quadraticCurveTo(cx + rx * 1.22, cy + ry * 0.62, cx + rx * 1.02, cy - ry * 0.24);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, isBack ? 'base' : 'shade');
      break;
    }

    case 'f_bob_pendek': {
      // Crisp chin-length inward-tucked bob
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.06, cy - ry * 0.26);
      ctx.quadraticCurveTo(cx - rx * 1.22, cy + ry * 0.5, cx - rx * 0.92 + s * 0.25, cy + ry * 1.08 + b * 0.3);
      ctx.quadraticCurveTo(cx + s * 0.25, cy + ry * 1.18 + b * 0.3, cx + rx * 0.92 + s * 0.25, cy + ry * 1.08 + b * 0.3);
      ctx.quadraticCurveTo(cx + rx * 1.22, cy + ry * 0.5, cx + rx * 1.06, cy - ry * 0.26);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, isBack ? 'base' : 'shade');
      break;
    }

    case 'm_panjang': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.2);
      ctx.quadraticCurveTo(cx - rx * 1.14 + s * 0.35, cy + ry * 0.72, cx - rx * 1.06 + s * 0.8, cy + ry * 1.66 + b);
      ctx.lineTo(cx - rx * 0.4 + s * 0.7, cy + ry * 1.54 + b);
      ctx.lineTo(cx + s * 0.7, cy + ry * 1.7 + b);
      ctx.lineTo(cx + rx * 0.4 + s * 0.7, cy + ry * 1.54 + b);
      ctx.lineTo(cx + rx * 1.06 + s * 0.8, cy + ry * 1.66 + b);
      ctx.quadraticCurveTo(cx + rx * 1.14 + s * 0.35, cy + ry * 0.72, cx + rx * 1.02, cy - ry * 0.2);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, isBack ? 'base' : 'shade');
      break;
    }

    case 'm_medium': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.08, cy - ry * 0.22);
      ctx.quadraticCurveTo(cx - rx * 1.22, cy + ry * 0.48, cx - rx * 1.0 + s * 0.3, cy + ry * 1.02 + b * 0.3);
      ctx.lineTo(cx - rx * 0.55, cy + ry * 0.88);
      ctx.lineTo(cx, cy + ry * 1.08);
      ctx.lineTo(cx + rx * 0.55, cy + ry * 0.88);
      ctx.lineTo(cx + rx * 1.0 + s * 0.3, cy + ry * 1.02 + b * 0.3);
      ctx.quadraticCurveTo(cx + rx * 1.22, cy + ry * 0.48, cx + rx * 1.08, cy - ry * 0.22);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, isBack ? 'base' : 'shade');
      break;
    }

    case 'f_kuncir_kuda_tinggi': {
      if (isBack) {
        // High centered tail falling smoothly down the back
        ctx.beginPath();
        ctx.moveTo(cx - rx * 0.24, cy - ry * 0.74);
        ctx.bezierCurveTo(cx - rx * 0.58 + s * 0.4, cy - ry * 0.1, cx - rx * 0.48 + s * 0.9, cy + ry * 0.65 + b, cx + s * 1.1, cy + ry * 1.26 + b);
        ctx.bezierCurveTo(cx + rx * 0.48 + s * 0.9, cy + ry * 0.65 + b, cx + rx * 0.58 + s * 0.4, cy - ry * 0.1, cx + rx * 0.24, cy - ry * 0.74);
        ctx.closePath();
        fillAndStroke(ctx, palette, w, 'base');
        ctx.fillStyle = '#C95A52';
        ctx.strokeStyle = palette.outline;
        ctx.lineWidth = w * 0.7;
        ctx.beginPath();
        ctx.ellipse(cx, cy - ry * 0.72, rx * 0.28, ry * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        const tailDir = turnDir > 0 ? -1 : 1;
        const tx = cx + (is3Q ? -turnDir * rx * 0.7 : rx * 0.66);
        const ty = cy - ry * 0.68;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.bezierCurveTo(
          tx + tailDir * rx * 0.56 + s * 0.4,
          ty - ry * 0.18,
          tx + tailDir * rx * 0.74 + s,
          ty + ry * 0.85 + b,
          tx + tailDir * rx * 0.4 + s * 1.1,
          ty + ry * 1.56 + b
        );
        ctx.quadraticCurveTo(
          tx + tailDir * rx * 0.1 + s * 0.75,
          ty + ry * 1.05 + b,
          tx - tailDir * rx * 0.05,
          ty + ry * 0.14
        );
        ctx.closePath();
        fillAndStroke(ctx, palette, w, 'base');
        ctx.fillStyle = '#C95A52';
        ctx.strokeStyle = palette.outline;
        ctx.lineWidth = w * 0.7;
        ctx.beginPath();
        ctx.ellipse(tx, ty + ry * 0.04, rx * 0.15, ry * 0.1, tailDir * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'f_kuncir_kuda_rendah': {
      const tx = cx + (is3Q ? -turnDir * rx * 0.54 : 0);
      const ty = cy + ry * 0.62;
      ctx.beginPath();
      ctx.moveTo(tx - rx * 0.24, ty);
      ctx.quadraticCurveTo(tx - rx * 0.44 + s * 0.7, ty + ry * 0.68, tx - rx * 0.22 + s * 1.05, ty + ry * 1.14 + b);
      ctx.quadraticCurveTo(tx + s * 0.9, ty + ry * 1.28 + b, tx + rx * 0.22 + s * 1.05, ty + ry * 1.1 + b);
      ctx.quadraticCurveTo(tx + rx * 0.44 + s * 0.55, ty + ry * 0.55, tx + rx * 0.24, ty);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'base');
      ctx.fillStyle = '#C95A52';
      ctx.beginPath();
      ctx.ellipse(tx, ty, rx * 0.26, ry * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'f_kuncir_dua': {
      const sides = isSide ? [-1] : [-1, 1];
      sides.forEach((side) => {
        const tx = cx + side * rx * (isSide ? 0.94 : 0.94);
        const ty = cy - ry * 0.22;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.bezierCurveTo(
          tx + side * rx * 0.56 + s * 0.4,
          ty - ry * 0.06,
          tx + side * rx * 0.64 + s * 0.8,
          ty + ry * 0.72 + b,
          tx + side * rx * 0.34 + s * 1.0,
          ty + ry * 1.14 + b
        );
        ctx.quadraticCurveTo(
          tx + side * rx * 0.06 + s * 0.6,
          ty + ry * 0.76 + b,
          tx,
          ty + ry * 0.16
        );
        ctx.closePath();
        fillAndStroke(ctx, palette, w, 'base');
        ctx.fillStyle = '#D96459';
        ctx.strokeStyle = palette.outline;
        ctx.lineWidth = w * 0.65;
        ctx.beginPath();
        ctx.arc(tx, ty + ry * 0.04, rx * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      break;
    }

    case 'f_kepang_satu': {
      const sx = cx + (is3Q ? -turnDir * rx * 0.44 : rx * 0.74);
      const sy = cy + ry * 0.44;
      drawBraidStrand(ctx, sx, sy, sx + s * 0.95, sy + ry * 1.44 + b, rx * 0.2, palette, w, 6);
      break;
    }

    case 'f_kepang_dua': {
      const sides = isSide ? [-1] : [-1, 1];
      sides.forEach((side) => {
        const sx = cx + side * rx * 0.86;
        const sy = cy + ry * 0.32;
        drawBraidStrand(
          ctx,
          sx,
          sy,
          sx + side * rx * 0.12 + s * 0.85,
          sy + ry * 1.28 + b,
          rx * 0.16,
          palette,
          w,
          5
        );
      });
      break;
    }

    case 'f_sanggul_tinggi': {
      const bx = cx + (isSide ? -rx * 0.42 : 0);
      const by = cy - ry * 1.08;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx * 0.44, ry * 0.36, 0, 0, Math.PI * 2);
      fillAndStroke(ctx, palette, w, 'base');
      ctx.strokeStyle = '#D6AE5A';
      ctx.lineWidth = Math.max(1.5, w * 0.82);
      ctx.beginPath();
      ctx.moveTo(bx - rx * 0.52, by + ry * 0.12);
      ctx.lineTo(bx + rx * 0.54, by - ry * 0.2);
      ctx.stroke();
      break;
    }

    case 'f_sanggul_rendah': {
      const bx = cx + (is3Q ? -turnDir * rx * 0.48 : 0);
      const by = cy + ry * 0.6;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx * 0.4, ry * 0.32, 0, 0, Math.PI * 2);
      fillAndStroke(ctx, palette, w, 'base');
      break;
    }

    case 'f_keriting': {
      const puffs = [
        [-0.98, -0.1, 0.42],
        [-1.12, 0.42, 0.44],
        [-0.98, 0.96, 0.4],
        [-0.6, 1.28, 0.38],
        [0, 1.34, 0.42],
        [0.6, 1.28, 0.38],
        [0.98, 0.96, 0.4],
        [1.12, 0.42, 0.44],
        [0.98, -0.1, 0.42],
      ];
      ctx.fillStyle = palette.shade;
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = w;
      puffs.forEach(([px, py, pr]) => {
        ctx.beginPath();
        ctx.arc(cx + rx * px + s * Math.max(0, py * 0.35), cy + ry * py + b * 0.4, rx * pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      break;
    }

    default:
      break;
  }

  ctx.restore();
}

/**
 * Draws the hair crown/bangs on top of the head.
 * Automatically renders distinct silhouettes for front, 3/4, side, AND back angles!
 */
export function drawHairFront(args: HairRenderArgs): void {
  const { ctx, hairId, color, angle, cx, cy, rx, ry, lineW, coverage, sway } = args;
  if (hairId === 'botak') return;
  if (coverage === 'full') return;

  const palette = deriveHairPalette(color);
  const turnDir = angle === 'three_quarter_left' ? -1 : angle === 'three_quarter_right' ? 1 : 0;
  const isBack = false;
  const isSide = false;
  const is3Q = turnDir !== 0;
  const shift = turnDir * rx * 0.08;
  void is3Q;
  const w = lineW * 0.92;
  const s = sway * rx * 0.04;

  ctx.save();

  if (coverage === 'partial') {
    ctx.beginPath();
    ctx.rect(cx - rx * 1.6, cy - ry * 0.66, rx * 3.2, ry * 2.8);
    ctx.clip();
  }

  // --- DISTINCT BACK-OF-HEAD SILHOUETTES FOR EVERY SINGLE HAIRSTYLE ---
  if (isBack) {
    if (hairId === 'm_menipis') {
      ctx.beginPath();
      ctx.arc(cx, cy + ry * 0.04, rx * 1.0, Math.PI * 0.9, Math.PI * 2.1);
      ctx.arc(cx, cy + ry * 0.26, rx * 0.68, Math.PI * 2.0, Math.PI * 1.0, true);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'base');
      ctx.restore();
      return;
    }
    if (hairId === 'm_garis_mundur') {
      ctx.beginPath();
      ctx.ellipse(cx, cy - ry * 0.02, rx * 1.01, ry * 0.94, 0, Math.PI * 0.92, Math.PI * 2.08);
      ctx.quadraticCurveTo(cx, cy + ry * 0.34, cx - rx * 0.96, cy + ry * 0.28);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'base');
      ctx.restore();
      return;
    }
    if (hairId === 'm_undercut') {
      // Shaved lower nape + fuller crown top
      ctx.fillStyle = palette.shade;
      ctx.beginPath();
      ctx.roundRect(cx - rx * 0.88, cy - ry * 0.24, rx * 1.76, ry * 0.72, rx * 0.2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, cy - ry * 0.44, rx * 1.02, ry * 0.78, 0, Math.PI * 0.92, Math.PI * 2.08);
      ctx.quadraticCurveTo(cx, cy - ry * 0.16, cx - rx * 0.98, cy - ry * 0.32);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'base');
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight, 0.12);
      ctx.restore();
      return;
    }
    if (hairId === 'm_keriting_pendek' || hairId === 'm_keriting_tebal' || hairId === 'f_keriting') {
      const big = hairId !== 'm_keriting_pendek';
      const ring = big ? 0.34 : 0.25;
      const puffs = [
        [-0.86, -0.35, ring], [-0.72, -0.82, ring * 1.08], [-0.26, -1.06, ring * 1.15],
        [0.26, -1.06, ring * 1.15], [0.72, -0.82, ring * 1.08], [0.86, -0.35, ring],
        [-0.78, 0.18, ring * 0.92], [-0.3, 0.34, ring], [0.3, 0.34, ring], [0.78, 0.18, ring * 0.92],
        [0, -0.3, ring * 1.35], [-0.36, -0.34, ring * 1.1], [0.36, -0.34, ring * 1.1],
      ];
      ctx.fillStyle = palette.base;
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = w * 0.92;
      puffs.forEach(([px, py, pr]) => {
        ctx.beginPath();
        ctx.arc(cx + rx * px, cy + ry * py, rx * pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      puffs.forEach(([px, py, pr]) => {
        ctx.beginPath();
        ctx.arc(cx + rx * px, cy + ry * py, rx * (pr - 0.045), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      return;
    }
    if (hairId === 'm_messy') {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.04, cy + ry * 0.24);
      ctx.lineTo(cx - rx * 1.24, cy - ry * 0.36);
      ctx.lineTo(cx - rx * 0.98, cy - ry * 0.68);
      ctx.lineTo(cx - rx * 1.12, cy - ry * 1.0);
      ctx.lineTo(cx - rx * 0.62, cy - ry * 1.08);
      ctx.lineTo(cx - rx * 0.42, cy - ry * 1.32);
      ctx.lineTo(cx, cy - ry * 1.16);
      ctx.lineTo(cx + rx * 0.3, cy - ry * 1.34);
      ctx.lineTo(cx + rx * 0.64, cy - ry * 1.1);
      ctx.lineTo(cx + rx * 1.0, cy - ry * 1.18);
      ctx.lineTo(cx + rx * 1.22, cy - ry * 0.56);
      ctx.lineTo(cx + rx * 1.02, cy + ry * 0.24);
      ctx.lineTo(cx + rx * 0.58, cy + ry * 0.52);
      ctx.lineTo(cx, cy + ry * 0.38);
      ctx.lineTo(cx - rx * 0.58, cy + ry * 0.52);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'base');
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      ctx.restore();
      return;
    }
    if (hairId === 'm_quiff') {
      ctx.beginPath();
      ctx.ellipse(cx, cy - ry * 0.16, rx * 1.01, ry * 1.12, 0, Math.PI * 0.94, Math.PI * 2.06);
      ctx.lineTo(cx + rx * 0.92, cy + ry * 0.34);
      ctx.quadraticCurveTo(cx, cy + ry * 0.48, cx - rx * 0.92, cy + ry * 0.34);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'base');
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight, 0.14);
      ctx.restore();
      return;
    }
    // Clean tailored back cap for remaining styles with distinct crown height & nape line
    const backBottom =
      hairId === 'm_cepak' || hairId === 'm_crew_cut'
        ? 0.08
        : hairId === 'f_pixie_cut'
        ? 0.34
        : hairId.startsWith('f_kuncir') || hairId.startsWith('f_kepang') || hairId.startsWith('f_sanggul')
        ? 0.52
        : 0.38;
    const crownBump = hairId === 'm_bergelombang' || hairId === 'm_comma' ? 1.14 : 1.04;
    ctx.beginPath();
    ctx.ellipse(cx, cy - ry * 0.08, rx * 1.03, ry * crownBump, 0, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(cx + rx * 0.95, cy + ry * backBottom);
    ctx.quadraticCurveTo(cx, cy + ry * (backBottom + 0.16), cx - rx * 0.95, cy + ry * backBottom);
    ctx.closePath();
    fillAndStroke(ctx, palette, w, 'base');
    if (hairId === 'm_belah_tengah' || hairId === 'm_belah_samping') {
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = Math.max(1.2, w * 0.55);
      const px = hairId === 'm_belah_tengah' ? cx : cx - rx * 0.28;
      ctx.beginPath();
      ctx.moveTo(px, cy - ry * 1.06);
      ctx.lineTo(px, cy - ry * 0.58);
      ctx.stroke();
    }
    if (hairId === 'f_half_up') {
      ctx.fillStyle = '#E09F5A';
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = w * 0.65;
      ctx.beginPath();
      ctx.ellipse(cx, cy - ry * 0.18, rx * 0.34, ry * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (hairId === 'm_slick_back') {
      ctx.strokeStyle = palette.highlight;
      ctx.lineWidth = Math.max(1.1, w * 0.5);
      ctx.globalAlpha = 0.45;
      [-0.4, 0, 0.4].forEach((fx) => {
        ctx.beginPath();
        ctx.moveTo(cx + rx * fx, cy - ry * 0.9);
        ctx.lineTo(cx + rx * fx * 0.9, cy + ry * 0.22);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
    ctx.restore();
    return;
  }

  // Side-angle profile shift keeps eye/nose profile clean and shifts volume toward back of head
  const sideBackOff = isSide ? -rx * 0.16 : 0;

  const drawBaseCap = (crownY: number, browY: number, sideDrop: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - rx * 1.02 + sideBackOff * 0.4, cy + ry * sideDrop);
    ctx.bezierCurveTo(cx - rx * 1.08, cy - ry * 0.58, cx - rx * 0.76, cy - ry * crownY, cx, cy - ry * (crownY + 0.04));
    ctx.bezierCurveTo(cx + rx * 0.76, cy - ry * crownY, cx + rx * 1.08, cy - ry * 0.58, cx + rx * 1.02, cy + ry * (isSide ? -0.18 : sideDrop));
    ctx.quadraticCurveTo(cx + rx * 0.85, cy + ry * (browY - 0.16), cx + rx * 0.62, cy + ry * browY);
    ctx.quadraticCurveTo(cx + shift, cy + ry * (browY - 0.12), cx - rx * 0.62, cy + ry * browY);
    ctx.quadraticCurveTo(cx - rx * 0.85, cy + ry * (browY - 0.16), cx - rx * 1.02 + sideBackOff * 0.4, cy + ry * sideDrop);
    ctx.closePath();
  };

  // --- 20 MALE + 20 FEMALE DISTINCT FRONT / 3/4 / SIDE SILHOUETTES ---
  switch (hairId) {
    case 'm_pendek_natural': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.08);
      ctx.bezierCurveTo(cx - rx * 1.1, cy - ry * 0.72, cx - rx * 0.68, cy - ry * 1.16, cx, cy - ry * 1.16);
      ctx.bezierCurveTo(cx + rx * 0.68, cy - ry * 1.16, cx + rx * 1.1, cy - ry * 0.72, cx + rx * 1.02, cy - ry * 0.1);
      ctx.lineTo(cx + rx * 0.88, cy - ry * 0.34);
      ctx.lineTo(cx + rx * 0.66, cy - ry * 0.44);
      ctx.lineTo(cx + rx * 0.46, cy - ry * 0.28);
      ctx.lineTo(cx + rx * 0.18, cy - ry * 0.46);
      ctx.lineTo(cx - rx * 0.08 + s, cy - ry * 0.26);
      ctx.lineTo(cx - rx * 0.38, cy - ry * 0.46);
      ctx.lineTo(cx - rx * 0.66, cy - ry * 0.32);
      ctx.lineTo(cx - rx * 0.88, cy - ry * 0.38);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'm_belah_tengah': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.04);
      ctx.bezierCurveTo(cx - rx * 1.14, cy - ry * 0.72, cx - rx * 0.68, cy - ry * 1.18, cx, cy - ry * 1.15);
      ctx.bezierCurveTo(cx + rx * 0.68, cy - ry * 1.18, cx + rx * 1.14, cy - ry * 0.72, cx + rx * 1.02, cy - ry * 0.04);
      ctx.quadraticCurveTo(cx + rx * 0.66, cy - ry * 0.24, cx + rx * 0.42, cy - ry * 0.34);
      ctx.quadraticCurveTo(cx + rx * 0.12, cy - ry * 0.56, cx, cy - ry * 0.74);
      ctx.quadraticCurveTo(cx - rx * 0.12, cy - ry * 0.56, cx - rx * 0.42, cy - ry * 0.34);
      ctx.quadraticCurveTo(cx - rx * 0.66, cy - ry * 0.24, cx - rx * 1.02, cy - ry * 0.04);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'm_belah_samping': {
      const pDir = isSide ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.08);
      ctx.bezierCurveTo(cx - rx * 1.08, cy - ry * 0.72, cx - rx * 0.62, cy - ry * 1.18, cx, cy - ry * 1.17);
      ctx.bezierCurveTo(cx + rx * 0.68, cy - ry * 1.18, cx + rx * 1.1, cy - ry * 0.7, cx + rx * 1.02, cy - ry * 0.1);
      ctx.quadraticCurveTo(cx + rx * 0.76, cy - ry * 0.34, cx + rx * 0.38 * pDir, cy - ry * 0.3);
      ctx.quadraticCurveTo(cx - rx * 0.2 * pDir, cy - ry * 0.42, cx - rx * 0.42 * pDir, cy - ry * 0.66);
      ctx.quadraticCurveTo(cx - rx * 0.66 * pDir, cy - ry * 0.42, cx - rx * 0.96, cy - ry * 0.18);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'm_poni_pendek': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.12);
      ctx.bezierCurveTo(cx - rx * 1.08, cy - ry * 0.72, cx - rx * 0.66, cy - ry * 1.15, cx, cy - ry * 1.15);
      ctx.bezierCurveTo(cx + rx * 0.66, cy - ry * 1.15, cx + rx * 1.08, cy - ry * 0.72, cx + rx * 1.02, cy - ry * 0.12);
      const spikes = 5;
      for (let i = spikes; i >= 0; i--) {
        const px = cx - rx * 0.84 + (rx * 1.68 * i) / spikes;
        const py = i % 2 === 0 ? cy - ry * 0.42 : cy - ry * 0.29;
        ctx.lineTo(px + (i === 2 ? s : 0), py);
      }
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'm_bergelombang': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.04, cy - ry * 0.08);
      ctx.bezierCurveTo(cx - rx * 1.16, cy - ry * 0.65, cx - rx * 0.82, cy - ry * 1.24, cx - rx * 0.22, cy - ry * 1.16);
      ctx.quadraticCurveTo(cx + rx * 0.22, cy - ry * 1.28, cx + rx * 0.68, cy - ry * 1.12);
      ctx.bezierCurveTo(cx + rx * 1.16, cy - ry * 0.96, cx + rx * 1.14, cy - ry * 0.38, cx + rx * 1.02, cy - ry * 0.08);
      ctx.quadraticCurveTo(cx + rx * 0.76, cy - ry * 0.4, cx + rx * 0.42, cy - ry * 0.32);
      ctx.quadraticCurveTo(cx + rx * 0.12, cy - ry * 0.5, cx - rx * 0.16, cy - ry * 0.28);
      ctx.quadraticCurveTo(cx - rx * 0.52, cy - ry * 0.5, cx - rx * 0.8, cy - ry * 0.32);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'm_cepak': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.94, cy - ry * 0.34);
      ctx.bezierCurveTo(cx - rx * 0.96, cy - ry * 0.86, cx - rx * 0.56, cy - ry * 1.08, cx, cy - ry * 1.08);
      ctx.bezierCurveTo(cx + rx * 0.56, cy - ry * 1.08, cx + rx * 0.96, cy - ry * 0.86, cx + rx * 0.94, cy - ry * 0.34);
      ctx.quadraticCurveTo(cx, cy - ry * 0.62, cx - rx * 0.94, cy - ry * 0.34);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      break;
    }

    case 'm_messy': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.04, cy - ry * 0.06);
      ctx.lineTo(cx - rx * 1.24, cy - ry * 0.42);
      ctx.lineTo(cx - rx * 0.96, cy - ry * 0.66);
      ctx.lineTo(cx - rx * 1.12, cy - ry * 0.98);
      ctx.lineTo(cx - rx * 0.66, cy - ry * 1.08);
      ctx.lineTo(cx - rx * 0.46, cy - ry * 1.32);
      ctx.lineTo(cx - rx * 0.06, cy - ry * 1.16);
      ctx.lineTo(cx + rx * 0.24, cy - ry * 1.34);
      ctx.lineTo(cx + rx * 0.54, cy - ry * 1.12);
      ctx.lineTo(cx + rx * 0.96, cy - ry * 1.2);
      ctx.lineTo(cx + rx * 0.98, cy - ry * 0.84);
      ctx.lineTo(cx + rx * 1.24, cy - ry * 0.58);
      ctx.lineTo(cx + rx * 1.02, cy - ry * 0.08);
      ctx.lineTo(cx + rx * 0.72, cy - ry * 0.36);
      ctx.lineTo(cx + rx * 0.42, cy - ry * 0.22);
      ctx.lineTo(cx + rx * 0.14, cy - ry * 0.4);
      ctx.lineTo(cx - rx * 0.14 + s, cy - ry * 0.24);
      ctx.lineTo(cx - rx * 0.48, cy - ry * 0.42);
      ctx.lineTo(cx - rx * 0.78, cy - ry * 0.28);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'm_undercut': {
      ctx.fillStyle = palette.shade;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.96, cy - ry * 0.16);
      ctx.quadraticCurveTo(cx - rx * 0.92, cy - ry * 0.62, cx - rx * 0.72, cy - ry * 0.72);
      ctx.lineTo(cx + rx * 0.72, cy - ry * 0.72);
      ctx.quadraticCurveTo(cx + rx * 0.92, cy - ry * 0.62, cx + rx * 0.96, cy - ry * 0.16);
      ctx.lineTo(cx + rx * 0.82, cy - ry * 0.48);
      ctx.lineTo(cx - rx * 0.82, cy - ry * 0.48);
      ctx.closePath();
      ctx.globalAlpha = 0.42;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.8, cy - ry * 0.68);
      ctx.bezierCurveTo(cx - rx * 0.92, cy - ry * 1.18, cx - rx * 0.2, cy - ry * 1.32, cx + rx * 0.52, cy - ry * 1.18);
      ctx.quadraticCurveTo(cx + rx * 0.98, cy - ry * 1.04, cx + rx * 0.82, cy - ry * 0.56);
      ctx.quadraticCurveTo(cx + rx * 0.1, cy - ry * 0.46, cx - rx * 0.8, cy - ry * 0.68);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight, 0.08);
      break;
    }

    case 'm_french_crop': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.96, cy - ry * 0.26);
      ctx.bezierCurveTo(cx - rx * 1.0, cy - ry * 0.92, cx - rx * 0.52, cy - ry * 1.12, cx, cy - ry * 1.12);
      ctx.bezierCurveTo(cx + rx * 0.52, cy - ry * 1.12, cx + rx * 1.0, cy - ry * 0.92, cx + rx * 0.96, cy - ry * 0.26);
      ctx.lineTo(cx + rx * 0.72, cy - ry * 0.44);
      ctx.lineTo(cx - rx * 0.72, cy - ry * 0.44);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'm_crew_cut': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.94, cy - ry * 0.3);
      ctx.lineTo(cx - rx * 0.86, cy - ry * 0.9);
      ctx.quadraticCurveTo(cx, cy - ry * 1.18, cx + rx * 0.86, cy - ry * 0.9);
      ctx.lineTo(cx + rx * 0.94, cy - ry * 0.3);
      ctx.quadraticCurveTo(cx + rx * 0.6, cy - ry * 0.58, cx, cy - ry * 0.6);
      ctx.quadraticCurveTo(cx - rx * 0.6, cy - ry * 0.58, cx - rx * 0.94, cy - ry * 0.3);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      break;
    }

    case 'm_comma': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.08);
      ctx.bezierCurveTo(cx - rx * 1.08, cy - ry * 0.76, cx - rx * 0.62, cy - ry * 1.18, cx, cy - ry * 1.18);
      ctx.bezierCurveTo(cx + rx * 0.62, cy - ry * 1.18, cx + rx * 1.08, cy - ry * 0.76, cx + rx * 1.02, cy - ry * 0.08);
      ctx.quadraticCurveTo(cx + rx * 0.74, cy - ry * 0.36, cx + rx * 0.3, cy - ry * 0.28);
      ctx.quadraticCurveTo(cx + rx * 0.12, cy - ry * 0.52, cx - rx * 0.02, cy - ry * 0.62);
      ctx.bezierCurveTo(cx - rx * 0.06, cy - ry * 0.28, cx - rx * 0.34, cy - ry * 0.18, cx - rx * 0.44, cy - ry * 0.34);
      ctx.quadraticCurveTo(cx - rx * 0.68, cy - ry * 0.46, cx - rx * 0.94, cy - ry * 0.18);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'm_quiff': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.98, cy - ry * 0.18);
      ctx.quadraticCurveTo(cx - rx * 0.98, cy - ry * 0.88, cx - rx * 0.56, cy - ry * 1.18);
      ctx.bezierCurveTo(cx - rx * 0.34, cy - ry * 1.48, cx + rx * 0.42, cy - ry * 1.46, cx + rx * 0.78, cy - ry * 1.06);
      ctx.quadraticCurveTo(cx + rx * 1.04, cy - ry * 0.76, cx + rx * 0.98, cy - ry * 0.18);
      ctx.quadraticCurveTo(cx + rx * 0.68, cy - ry * 0.56, cx, cy - ry * 0.62);
      ctx.quadraticCurveTo(cx - rx * 0.68, cy - ry * 0.56, cx - rx * 0.98, cy - ry * 0.18);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx + rx * 0.05, cy, rx, ry, palette.highlight, 0.14);
      break;
    }

    case 'm_slick_back': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.98, cy - ry * 0.12);
      ctx.bezierCurveTo(cx - rx * 1.04, cy - ry * 0.82, cx - rx * 0.58, cy - ry * 1.16, cx, cy - ry * 1.15);
      ctx.bezierCurveTo(cx + rx * 0.58, cy - ry * 1.16, cx + rx * 1.04, cy - ry * 0.82, cx + rx * 0.98, cy - ry * 0.12);
      ctx.quadraticCurveTo(cx + rx * 0.76, cy - ry * 0.58, cx, cy - ry * 0.64);
      ctx.quadraticCurveTo(cx - rx * 0.76, cy - ry * 0.58, cx - rx * 0.98, cy - ry * 0.12);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      ctx.strokeStyle = palette.highlight;
      ctx.lineWidth = Math.max(1.1, w * 0.55);
      ctx.globalAlpha = 0.5;
      [-0.45, -0.15, 0.15, 0.45].forEach((fx) => {
        ctx.beginPath();
        ctx.moveTo(cx + rx * fx, cy - ry * 0.66);
        ctx.quadraticCurveTo(cx + rx * fx * 0.85, cy - ry * 0.98, cx + rx * fx * 0.7, cy - ry * 1.08);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
      break;
    }

    case 'm_keriting_pendek':
    case 'm_keriting_tebal': {
      const big = hairId === 'm_keriting_tebal';
      const puffs = big
        ? [
            [-0.92, -0.35, 0.34], [-0.78, -0.78, 0.38], [-0.4, -1.04, 0.4],
            [0, -1.1, 0.44], [0.4, -1.04, 0.4], [0.78, -0.78, 0.38], [0.92, -0.35, 0.34],
            [-0.5, -0.55, 0.32], [0, -0.58, 0.34], [0.5, -0.55, 0.32],
          ]
        : [
            [-0.86, -0.38, 0.25], [-0.64, -0.76, 0.28], [-0.28, -0.96, 0.3],
            [0.12, -0.98, 0.3], [0.52, -0.84, 0.28], [0.82, -0.46, 0.25],
            [-0.36, -0.56, 0.24], [0.08, -0.54, 0.24], [0.44, -0.56, 0.23],
          ];
      ctx.fillStyle = palette.base;
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = w * 0.95;
      puffs.forEach(([px, py, pr]) => {
        ctx.beginPath();
        ctx.arc(cx + rx * px, cy + ry * py, rx * pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      puffs.forEach(([px, py, pr]) => {
        ctx.beginPath();
        ctx.arc(cx + rx * px, cy + ry * py, rx * (pr - 0.04), 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    case 'm_medium': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.1, cy + ry * 0.22);
      ctx.bezierCurveTo(cx - rx * 1.16, cy - ry * 0.68, cx - rx * 0.72, cy - ry * 1.2, cx, cy - ry * 1.18);
      ctx.bezierCurveTo(cx + rx * 0.72, cy - ry * 1.2, cx + rx * 1.16, cy - ry * 0.68, cx + rx * 1.1, cy + ry * 0.22);
      ctx.quadraticCurveTo(cx + rx * 0.92, cy - ry * 0.26, cx + rx * 0.56, cy - ry * 0.34);
      ctx.quadraticCurveTo(cx + rx * 0.16, cy - ry * 0.52, cx - rx * 0.1, cy - ry * 0.28);
      ctx.quadraticCurveTo(cx - rx * 0.5, cy - ry * 0.48, cx - rx * 0.88, cy - ry * 0.26);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'm_panjang': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.04, cy + ry * 0.04);
      ctx.bezierCurveTo(cx - rx * 1.12, cy - ry * 0.72, cx - rx * 0.68, cy - ry * 1.18, cx, cy - ry * 1.16);
      ctx.bezierCurveTo(cx + rx * 0.68, cy - ry * 1.18, cx + rx * 1.12, cy - ry * 0.72, cx + rx * 1.04, cy + ry * 0.04);
      ctx.quadraticCurveTo(cx + rx * 0.78, cy - ry * 0.42, cx + rx * 0.28, cy - ry * 0.42);
      ctx.quadraticCurveTo(cx, cy - ry * 0.72, cx - rx * 0.28, cy - ry * 0.42);
      ctx.quadraticCurveTo(cx - rx * 0.78, cy - ry * 0.42, cx - rx * 1.04, cy + ry * 0.04);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'm_menipis': {
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(cx + side * rx * 0.99, cy + ry * 0.16);
        ctx.quadraticCurveTo(cx + side * rx * 1.08, cy - ry * 0.42, cx + side * rx * 0.72, cy - ry * 0.78);
        ctx.quadraticCurveTo(cx + side * rx * 0.78, cy - ry * 0.36, cx + side * rx * 0.88, cy + ry * 0.08);
        ctx.closePath();
        fillAndStroke(ctx, palette, w * 0.85);
      });
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = Math.max(1.4, w * 0.72);
      [-0.2, 0.05, 0.28].forEach((off) => {
        ctx.beginPath();
        ctx.moveTo(cx + rx * (off - 0.36), cy - ry * 0.84);
        ctx.quadraticCurveTo(cx + rx * off, cy - ry * 1.04, cx + rx * (off + 0.38), cy - ry * 0.82);
        ctx.stroke();
      });
      break;
    }

    case 'm_garis_mundur': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.0, cy + ry * 0.06);
      ctx.bezierCurveTo(cx - rx * 1.04, cy - ry * 0.65, cx - rx * 0.68, cy - ry * 1.08, cx, cy - ry * 1.1);
      ctx.bezierCurveTo(cx + rx * 0.68, cy - ry * 1.08, cx + rx * 1.04, cy - ry * 0.65, cx + rx * 1.0, cy + ry * 0.06);
      ctx.lineTo(cx + rx * 0.88, cy - ry * 0.36);
      ctx.quadraticCurveTo(cx + rx * 0.56, cy - ry * 0.82, cx + rx * 0.24, cy - ry * 0.68);
      ctx.quadraticCurveTo(cx, cy - ry * 0.56, cx - rx * 0.24, cy - ry * 0.68);
      ctx.quadraticCurveTo(cx - rx * 0.56, cy - ry * 0.82, cx - rx * 0.88, cy - ry * 0.36);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      break;
    }

    // --- 20 DISTINCT FEMALE FRONT CROWNS ---
    case 'f_panjang_lurus': {
      // Sleek center-parted crown hugging sides cleanly down past cheek
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.03, cy + ry * 0.5);
      ctx.bezierCurveTo(cx - rx * 1.08, cy - ry * 0.62, cx - rx * 0.66, cy - ry * 1.16, cx, cy - ry * 1.14);
      ctx.bezierCurveTo(cx + rx * 0.66, cy - ry * 1.16, cx + rx * 1.08, cy - ry * 0.62, cx + rx * 1.03, cy + ry * 0.5);
      ctx.quadraticCurveTo(cx + rx * 0.84, cy - ry * 0.14, cx + rx * 0.38, cy - ry * 0.44);
      ctx.lineTo(cx, cy - ry * 0.78);
      ctx.lineTo(cx - rx * 0.38, cy - ry * 0.44);
      ctx.quadraticCurveTo(cx - rx * 0.84, cy - ry * 0.14, cx - rx * 1.03, cy + ry * 0.5);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_panjang_bergelombang': {
      // Volumetric wavy crown with S-curved cheek frames
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.1, cy + ry * 0.42);
      ctx.bezierCurveTo(cx - rx * 1.24, cy - ry * 0.48, cx - rx * 0.82, cy - ry * 1.22, cx, cy - ry * 1.18);
      ctx.bezierCurveTo(cx + rx * 0.82, cy - ry * 1.22, cx + rx * 1.24, cy - ry * 0.48, cx + rx * 1.1, cy + ry * 0.42);
      ctx.bezierCurveTo(cx + rx * 0.86, cy + ry * 0.08, cx + rx * 0.9, cy - ry * 0.36, cx + rx * 0.36, cy - ry * 0.48);
      ctx.quadraticCurveTo(cx - rx * 0.02, cy - ry * 0.78, cx - rx * 0.42, cy - ry * 0.42);
      ctx.bezierCurveTo(cx - rx * 0.9, cy - ry * 0.24, cx - rx * 0.86, cy + ry * 0.08, cx - rx * 1.1, cy + ry * 0.42);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight, 0.04);
      break;
    }

    case 'f_panjang_berlayer': {
      // Side-swept layered face-framing feathers
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.08, cy + ry * 0.56);
      ctx.lineTo(cx - rx * 1.16, cy - ry * 0.14);
      ctx.bezierCurveTo(cx - rx * 1.12, cy - ry * 0.76, cx - rx * 0.68, cy - ry * 1.18, cx, cy - ry * 1.15);
      ctx.bezierCurveTo(cx + rx * 0.68, cy - ry * 1.18, cx + rx * 1.12, cy - ry * 0.76, cx + rx * 1.16, cy - ry * 0.14);
      ctx.lineTo(cx + rx * 1.08, cy + ry * 0.56);
      ctx.quadraticCurveTo(cx + rx * 0.86, cy + ry * 0.06, cx + rx * 0.72, cy - ry * 0.28);
      ctx.quadraticCurveTo(cx + rx * 0.32, cy - ry * 0.48, cx - rx * 0.16, cy - ry * 0.68);
      ctx.quadraticCurveTo(cx - rx * 0.58, cy - ry * 0.42, cx - rx * 0.78, cy - ry * 0.12);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_sebahu_lurus': {
      // Off-center deep side part neat straight shoulder frame
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.03, cy + ry * 0.38);
      ctx.bezierCurveTo(cx - rx * 1.1, cy - ry * 0.64, cx - rx * 0.7, cy - ry * 1.14, cx, cy - ry * 1.14);
      ctx.bezierCurveTo(cx + rx * 0.7, cy - ry * 1.14, cx + rx * 1.1, cy - ry * 0.64, cx + rx * 1.03, cy + ry * 0.38);
      ctx.quadraticCurveTo(cx + rx * 0.8, cy - ry * 0.3, cx + rx * 0.36, cy - ry * 0.54);
      ctx.quadraticCurveTo(cx - rx * 0.26, cy - ry * 0.8, cx - rx * 0.44, cy - ry * 0.68);
      ctx.quadraticCurveTo(cx - rx * 0.76, cy - ry * 0.36, cx - rx * 1.03, cy + ry * 0.38);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_sebahu_bergelombang': {
      // Soft wavy off-center bob frame
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.08, cy + ry * 0.34);
      ctx.bezierCurveTo(cx - rx * 1.22, cy - ry * 0.48, cx - rx * 0.76, cy - ry * 1.18, cx, cy - ry * 1.16);
      ctx.bezierCurveTo(cx + rx * 0.76, cy - ry * 1.18, cx + rx * 1.22, cy - ry * 0.48, cx + rx * 1.08, cy + ry * 0.34);
      ctx.quadraticCurveTo(cx + rx * 0.84, cy - ry * 0.12, cx + rx * 0.56, cy - ry * 0.4);
      ctx.quadraticCurveTo(cx + rx * 0.12, cy - ry * 0.28, cx - rx * 0.22, cy - ry * 0.6);
      ctx.quadraticCurveTo(cx - rx * 0.66, cy - ry * 0.32, cx - rx * 1.08, cy + ry * 0.34);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_long_bob': {
      // Clean sleek angled lob framing jaw
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy + ry * 0.58);
      ctx.bezierCurveTo(cx - rx * 1.14, cy - ry * 0.58, cx - rx * 0.74, cy - ry * 1.14, cx, cy - ry * 1.14);
      ctx.bezierCurveTo(cx + rx * 0.74, cy - ry * 1.14, cx + rx * 1.14, cy - ry * 0.58, cx + rx * 1.02, cy + ry * 0.58);
      ctx.lineTo(cx + rx * 0.88, cy - ry * 0.12);
      ctx.quadraticCurveTo(cx + rx * 0.52, cy - ry * 0.5, cx - rx * 0.1, cy - ry * 0.68);
      ctx.quadraticCurveTo(cx - rx * 0.6, cy - ry * 0.46, cx - rx * 0.88, cy - ry * 0.12);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_bob_pendek': {
      // Classic rounded tucked-in short bob with soft bangs
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.08, cy + ry * 0.28);
      ctx.bezierCurveTo(cx - rx * 1.2, cy - ry * 0.62, cx - rx * 0.72, cy - ry * 1.14, cx, cy - ry * 1.14);
      ctx.bezierCurveTo(cx + rx * 0.72, cy - ry * 1.14, cx + rx * 1.2, cy - ry * 0.62, cx + rx * 1.08, cy + ry * 0.28);
      ctx.quadraticCurveTo(cx + rx * 0.88, cy + ry * 0.04, cx + rx * 0.76, cy - ry * 0.36);
      ctx.quadraticCurveTo(cx, cy - ry * 0.3, cx - rx * 0.76, cy - ry * 0.36);
      ctx.quadraticCurveTo(cx - rx * 0.88, cy + ry * 0.04, cx - rx * 1.08, cy + ry * 0.28);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_pixie_cut': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.0, cy - ry * 0.04);
      ctx.bezierCurveTo(cx - rx * 1.08, cy - ry * 0.72, cx - rx * 0.62, cy - ry * 1.16, cx, cy - ry * 1.16);
      ctx.bezierCurveTo(cx + rx * 0.62, cy - ry * 1.16, cx + rx * 1.08, cy - ry * 0.72, cx + rx * 1.0, cy - ry * 0.06);
      ctx.quadraticCurveTo(cx + rx * 0.72, cy - ry * 0.36, cx + rx * 0.34, cy - ry * 0.34);
      ctx.quadraticCurveTo(cx - rx * 0.1, cy - ry * 0.44, cx - rx * 0.48, cy - ry * 0.3);
      ctx.quadraticCurveTo(cx - rx * 0.76, cy - ry * 0.22, cx - rx * 1.0, cy - ry * 0.04);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_poni_rata': {
      drawBaseCap(1.14, -0.34, 0.34);
      fillAndStroke(ctx, palette, w);
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = Math.max(1, w * 0.55);
      [-0.25, 0.25].forEach((fx) => {
        ctx.beginPath();
        ctx.moveTo(cx + rx * fx, cy - ry * 0.56);
        ctx.lineTo(cx + rx * fx, cy - ry * 0.36);
        ctx.stroke();
      });
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_poni_samping': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.04, cy + ry * 0.36);
      ctx.bezierCurveTo(cx - rx * 1.1, cy - ry * 0.68, cx - rx * 0.68, cy - ry * 1.15, cx, cy - ry * 1.14);
      ctx.bezierCurveTo(cx + rx * 0.72, cy - ry * 1.15, cx + rx * 1.1, cy - ry * 0.68, cx + rx * 1.04, cy + ry * 0.36);
      ctx.quadraticCurveTo(cx + rx * 0.74, cy - ry * 0.36, cx + rx * 0.3, cy - ry * 0.32);
      ctx.quadraticCurveTo(cx - rx * 0.32, cy - ry * 0.42, cx - rx * 0.86, cy - ry * 0.14);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_curtain_bangs': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.05, cy + ry * 0.42);
      ctx.bezierCurveTo(cx - rx * 1.12, cy - ry * 0.68, cx - rx * 0.7, cy - ry * 1.16, cx, cy - ry * 1.14);
      ctx.bezierCurveTo(cx + rx * 0.7, cy - ry * 1.16, cx + rx * 1.12, cy - ry * 0.68, cx + rx * 1.05, cy + ry * 0.42);
      ctx.bezierCurveTo(cx + rx * 0.9, cy + ry * 0.08, cx + rx * 0.56, cy - ry * 0.24, cx + rx * 0.08, cy - ry * 0.46);
      ctx.lineTo(cx, cy - ry * 0.68);
      ctx.lineTo(cx - rx * 0.08, cy - ry * 0.46);
      ctx.bezierCurveTo(cx - rx * 0.56, cy - ry * 0.24, cx - rx * 0.9, cy + ry * 0.08, cx - rx * 1.05, cy + ry * 0.42);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_kuncir_kuda_tinggi':
    case 'f_kuncir_kuda_rendah':
    case 'f_kuncir_dua':
    case 'f_kepang_satu':
    case 'f_kepang_dua':
    case 'f_sanggul_tinggi':
    case 'f_sanggul_rendah': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.0, cy - ry * 0.06);
      ctx.bezierCurveTo(cx - rx * 1.06, cy - ry * 0.7, cx - rx * 0.64, cy - ry * 1.12, cx, cy - ry * 1.12);
      ctx.bezierCurveTo(cx + rx * 0.64, cy - ry * 1.12, cx + rx * 1.06, cy - ry * 0.7, cx + rx * 1.0, cy - ry * 0.06);
      if (hairId === 'f_kuncir_dua' || hairId === 'f_kepang_dua') {
        ctx.quadraticCurveTo(cx + rx * 0.72, cy - ry * 0.36, cx + rx * 0.34, cy - ry * 0.36);
        ctx.quadraticCurveTo(cx, cy - ry * 0.5, cx - rx * 0.34, cy - ry * 0.36);
        ctx.quadraticCurveTo(cx - rx * 0.72, cy - ry * 0.36, cx - rx * 1.0, cy - ry * 0.06);
      } else if (hairId === 'f_sanggul_tinggi' || hairId === 'f_sanggul_rendah') {
        // Neat swept-back senior bun hairline
        ctx.quadraticCurveTo(cx + rx * 0.74, cy - ry * 0.44, cx, cy - ry * 0.62);
        ctx.quadraticCurveTo(cx - rx * 0.74, cy - ry * 0.44, cx - rx * 1.0, cy - ry * 0.06);
      } else {
        ctx.quadraticCurveTo(cx + rx * 0.72, cy - ry * 0.38, cx + rx * 0.28, cy - ry * 0.44);
        ctx.quadraticCurveTo(cx, cy - ry * 0.68, cx - rx * 0.28, cy - ry * 0.44);
        ctx.quadraticCurveTo(cx - rx * 0.72, cy - ry * 0.38, cx - rx * 1.0, cy - ry * 0.06);
      }
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_half_up': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.04, cy + ry * 0.26);
      ctx.bezierCurveTo(cx - rx * 1.1, cy - ry * 0.66, cx - rx * 0.68, cy - ry * 1.14, cx, cy - ry * 1.14);
      ctx.bezierCurveTo(cx + rx * 0.68, cy - ry * 1.14, cx + rx * 1.1, cy - ry * 0.66, cx + rx * 1.04, cy + ry * 0.26);
      ctx.quadraticCurveTo(cx + rx * 0.76, cy - ry * 0.32, cx + rx * 0.26, cy - ry * 0.44);
      ctx.quadraticCurveTo(cx, cy - ry * 0.62, cx - rx * 0.26, cy - ry * 0.44);
      ctx.quadraticCurveTo(cx - rx * 0.76, cy - ry * 0.32, cx - rx * 1.04, cy + ry * 0.26);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      ctx.fillStyle = '#E09F5A';
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = w * 0.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy - ry * 1.02, rx * 0.16, ry * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_keriting': {
      const puffs = [
        [-0.92, -0.34, 0.32], [-0.74, -0.78, 0.36], [-0.36, -1.04, 0.38],
        [0.06, -1.08, 0.4], [0.44, -1.0, 0.38], [0.78, -0.74, 0.35], [0.94, -0.32, 0.32],
        [-0.48, -0.58, 0.28], [0.02, -0.58, 0.28], [0.48, -0.56, 0.28],
      ];
      ctx.fillStyle = palette.base;
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = w * 0.9;
      puffs.forEach(([px, py, pr]) => {
        ctx.beginPath();
        ctx.arc(cx + rx * px, cy + ry * py, rx * pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      puffs.forEach(([px, py, pr]) => {
        ctx.beginPath();
        ctx.arc(cx + rx * px, cy + ry * py, rx * (pr - 0.045), 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    default:
      break;
  }

  ctx.restore();
}

/**
 * Draws standalone headwear accessories (topi, helm, tudung, mahkota, kupluk, ikat kepala).
 */
export function drawHeadwear(
  ctx: CanvasRenderingContext2D,
  headwear: HeadwearId,
  angle: CharacterAngle,
  headCx: number,
  headCy: number,
  headRx: number,
  headRy: number,
  lineW: number
): void {
  if (headwear === 'none') return;
  const turnDir = angle === 'three_quarter_left' ? -1 : angle === 'three_quarter_right' ? 1 : 0;
  const isBack = false;
  const shift = turnDir * headRx * 0.11;

  ctx.save();
  ctx.strokeStyle = V2_PALETTE.outline;
  ctx.lineWidth = lineW * 0.95;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (headwear === 'cap') {
    ctx.fillStyle = '#3B5678';
    ctx.beginPath();
    ctx.ellipse(headCx, headCy - headRy * 0.62, headRx * 1.03, headRy * 0.56, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = lineW * 0.5;
    ctx.beginPath();
    ctx.moveTo(headCx, headCy - headRy * 1.18);
    ctx.lineTo(headCx + shift * 0.4, headCy - headRy * 0.62);
    ctx.stroke();
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = lineW * 0.95;
    if (!isBack) {
      ctx.fillStyle = '#2B405A';
      ctx.beginPath();
      ctx.ellipse(headCx + shift * 0.85, headCy - headRy * 0.58, headRx * 0.86, headRy * 0.18, 0.04, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#2B405A';
      ctx.beginPath();
      ctx.roundRect(headCx - headRx * 0.34, headCy - headRy * 0.68, headRx * 0.68, headRy * 0.14, 3);
      ctx.fill();
      ctx.stroke();
    }
  } else if (headwear === 'helm') {
    ctx.fillStyle = '#D94D43';
    ctx.beginPath();
    ctx.ellipse(headCx, headCy - headRy * 0.16, headRx * 1.14, headRy * 1.08, 0, Math.PI * 0.82, Math.PI * 2.18);
    ctx.lineTo(headCx + headRx * 1.06, headCy + headRy * 0.52);
    if (!isBack) {
      ctx.arc(headCx + shift * 0.25, headCy + headRy * 0.08, headRx * 0.88, -0.22, Math.PI + 0.22, true);
    } else {
      ctx.lineTo(headCx - headRx * 1.06, headCy + headRy * 0.52);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#F5EFE6';
    ctx.lineWidth = Math.max(3, headRx * 0.12);
    ctx.beginPath();
    ctx.arc(headCx, headCy - headRy * 0.2, headRx * 0.96, Math.PI * 1.32, Math.PI * 1.68);
    ctx.stroke();
    if (!isBack) {
      ctx.fillStyle = 'rgba(130, 198, 232, 0.45)';
      ctx.strokeStyle = V2_PALETTE.outline;
      ctx.lineWidth = lineW * 0.8;
      ctx.beginPath();
      ctx.roundRect(headCx - headRx * 0.72 + shift * 0.4, headCy - headRy * 0.42, headRx * 1.44, headRy * 0.44, 8);
      ctx.fill();
      ctx.stroke();
    }
  } else if (headwear === 'tudung') {
    ctx.fillStyle = '#6E7F91';
    ctx.beginPath();
    ctx.ellipse(headCx, headCy - headRy * 0.06, headRx * 1.18, headRy * 1.16, 0, Math.PI * 0.78, Math.PI * 2.22);
    ctx.quadraticCurveTo(headCx + headRx * 1.24, headCy + headRy * 1.0, headCx + headRx * 0.82, headCy + headRy * 1.26);
    ctx.quadraticCurveTo(headCx, headCy + headRy * 1.38, headCx - headRx * 0.82, headCy + headRy * 1.26);
    ctx.quadraticCurveTo(headCx - headRx * 1.24, headCy + headRy * 1.0, headCx - headRx * 1.12, headCy + headRy * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!isBack) {
      ctx.fillStyle = '#536273';
      ctx.beginPath();
      ctx.ellipse(headCx + shift * 0.12, headCy + headRy * 0.02, headRx * 0.94, headRy * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (headwear === 'mahkota') {
    const baseY = headCy - headRy * 0.82;
    ctx.fillStyle = '#F6C453';
    ctx.beginPath();
    ctx.moveTo(headCx - headRx * 0.62, baseY);
    ctx.lineTo(headCx - headRx * 0.72, baseY - headRy * 0.56);
    ctx.lineTo(headCx - headRx * 0.32, baseY - headRy * 0.24);
    ctx.lineTo(headCx, baseY - headRy * 0.72);
    ctx.lineTo(headCx + headRx * 0.32, baseY - headRy * 0.24);
    ctx.lineTo(headCx + headRx * 0.72, baseY - headRy * 0.56);
    ctx.lineTo(headCx + headRx * 0.62, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D94D43';
    ctx.beginPath();
    ctx.arc(headCx, baseY - headRy * 0.16, headRx * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (headwear === 'beanie') {
    ctx.fillStyle = '#B8543F';
    ctx.beginPath();
    ctx.ellipse(headCx, headCy - headRy * 0.66, headRx * 1.0, headRy * 0.56, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8F3E2D';
    ctx.beginPath();
    ctx.roundRect(headCx - headRx * 1.02, headCy - headRy * 0.72, headRx * 2.04, headRy * 0.24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F0E9DD';
    ctx.beginPath();
    ctx.arc(headCx, headCy - headRy * 1.24, headRx * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (headwear === 'headband') {
    ctx.fillStyle = '#E0644E';
    ctx.beginPath();
    ctx.roundRect(headCx - headRx * 0.99, headCy - headRy * 0.64, headRx * 1.98, headRy * 0.2, 6);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
