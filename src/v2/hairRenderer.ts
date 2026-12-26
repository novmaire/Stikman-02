import { V2_PALETTE } from './catalog';
import { CharacterAngle, HairStyleId, HeadwearId, OutfitDefinition } from './types';

export interface HairPalette {
  base: string;
  shade: string;
  highlight: string;
  outline: string;
}

export type HeadwearCoverage = 'none' | 'open_accent' | 'partial' | 'full';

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

  // Darker shadow tone
  const shadeFactor = lum < 0.18 ? 0.62 : lum > 0.72 ? 0.76 : 0.72;
  const shade = toHex(r * shadeFactor, g * shadeFactor * 0.96, b * shadeFactor * 1.02);

  // Subtle warm sheen highlight (never neon or plastic)
  const hiMix = lum < 0.2 ? 0.26 : lum > 0.78 ? 0.34 : 0.28;
  const highlight = toHex(
    r + (255 - r) * hiMix,
    g + (248 - g) * hiMix,
    b + (240 - b) * hiMix
  );

  // Crisp harmonious outline — blends base toward deep warm charcoal (#1C1513)
  const outlineFactor = lum < 0.14 ? 0.45 : lum > 0.75 ? 0.32 : 0.38;
  const outline = toHex(
    r * outlineFactor + 20 * (1 - outlineFactor),
    g * outlineFactor + 15 * (1 - outlineFactor),
    b * outlineFactor + 14 * (1 - outlineFactor)
  );

  return {
    base: toHex(r, g, b),
    shade,
    highlight,
    outline,
  };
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
    return 'partial'; // cap, beanie
  }
  if (!outfitHat || outfitHat === 'none') return 'none';
  if (outfitHat === 'rain_hood') return 'full';
  return 'partial'; // police_cap, chef_toque, nurse_cap, beanie, flat_cap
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
  sway: number; // dynamic secondary sway offset (-1..1 scaled)
  bob: number;  // vertical secondary bounce (-1..1)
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
  highlight: string
): void {
  ctx.save();
  ctx.strokeStyle = highlight;
  ctx.lineWidth = Math.max(1.8, ry * 0.1);
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.08, cy - ry * 0.62, rx * 0.42, ry * 0.16, -0.14, Math.PI * 1.15, Math.PI * 1.82);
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
    const segR = radius * (1 - t * 0.3);
    ctx.beginPath();
    ctx.ellipse(bx, by, segR * 1.05, segR * 0.92, (i % 2 === 0 ? 0.25 : -0.25), 0, Math.PI * 2);
    fillAndStroke(ctx, palette, lineW * 0.85, i % 2 === 0 ? 'base' : 'shade');
  }
  // Elastic hair tie near end
  ctx.fillStyle = '#C95A52';
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = lineW * 0.65;
  ctx.beginPath();
  ctx.ellipse(endX, endY - radius * 0.25, radius * 0.72, radius * 0.35, 0, 0, Math.PI * 2);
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
  const s = sway * rx * 0.16;
  const b = bob * ry * 0.08;
  const isSide = angle === 'side';
  const is3Q = angle === 'three_quarter';
  const shift = isSide ? -rx * 0.22 : is3Q ? -rx * 0.1 : 0;

  ctx.save();

  switch (hairId) {
    case 'f_panjang_lurus':
    case 'f_poni_rata':
    case 'f_poni_samping':
    case 'f_curtain_bangs':
    case 'f_half_up': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02 + shift * 0.3, cy - ry * 0.3);
      ctx.quadraticCurveTo(cx - rx * 1.18 + s * 0.5, cy + ry * 0.75, cx - rx * 1.08 + s, cy + ry * 1.95 + b);
      ctx.quadraticCurveTo(cx + shift * 0.4 + s * 0.8, cy + ry * 2.15 + b, cx + rx * 1.08 + s, cy + ry * 1.95 + b);
      ctx.quadraticCurveTo(cx + rx * 1.18 + s * 0.5, cy + ry * 0.75, cx + rx * 1.02 + shift * 0.3, cy - ry * 0.3);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'shade');
      break;
    }

    case 'f_panjang_bergelombang':
    case 'f_panjang_berlayer': {
      const len = hairId === 'f_panjang_berlayer' ? 1.85 : 2.02;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.28);
      ctx.bezierCurveTo(
        cx - rx * 1.32,
        cy + ry * 0.35,
        cx - rx * 0.96 + s * 0.4,
        cy + ry * 0.95,
        cx - rx * 1.24 + s,
        cy + ry * len + b
      );
      ctx.quadraticCurveTo(cx - rx * 0.5 + s * 0.9, cy + ry * (len + 0.16) + b, cx + s * 0.9, cy + ry * (len + 0.05) + b);
      ctx.quadraticCurveTo(cx + rx * 0.5 + s * 0.9, cy + ry * (len + 0.18) + b, cx + rx * 1.24 + s, cy + ry * len + b);
      ctx.bezierCurveTo(
        cx + rx * 0.96 + s * 0.4,
        cy + ry * 0.95,
        cx + rx * 1.32,
        cy + ry * 0.35,
        cx + rx * 1.02,
        cy - ry * 0.28
      );
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'shade');
      break;
    }

    case 'f_sebahu_lurus':
    case 'f_long_bob':
    case 'm_panjang': {
      const drop = hairId === 'm_panjang' ? 1.65 : hairId === 'f_sebahu_lurus' ? 1.48 : 1.34;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.24);
      ctx.quadraticCurveTo(cx - rx * 1.18 + s * 0.35, cy + ry * 0.65, cx - rx * 1.14 + s * 0.85, cy + ry * drop + b);
      ctx.quadraticCurveTo(cx + s * 0.7, cy + ry * (drop + 0.12) + b, cx + rx * 1.14 + s * 0.85, cy + ry * drop + b);
      ctx.quadraticCurveTo(cx + rx * 1.18 + s * 0.35, cy + ry * 0.65, cx + rx * 1.02, cy - ry * 0.24);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'shade');
      break;
    }

    case 'f_sebahu_bergelombang': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.24);
      ctx.bezierCurveTo(
        cx - rx * 1.3,
        cy + ry * 0.3,
        cx - rx * 1.02 + s * 0.4,
        cy + ry * 0.88,
        cx - rx * 1.24 + s * 0.8,
        cy + ry * 1.46 + b
      );
      ctx.quadraticCurveTo(cx + s * 0.7, cy + ry * 1.6 + b, cx + rx * 1.24 + s * 0.8, cy + ry * 1.46 + b);
      ctx.bezierCurveTo(
        cx + rx * 1.02 + s * 0.4,
        cy + ry * 0.88,
        cx + rx * 1.3,
        cy + ry * 0.3,
        cx + rx * 1.02,
        cy - ry * 0.24
      );
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'shade');
      break;
    }

    case 'f_bob_pendek':
    case 'm_medium': {
      const bot = hairId === 'f_bob_pendek' ? 1.08 : 0.96;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.05, cy - ry * 0.26);
      ctx.quadraticCurveTo(cx - rx * 1.2, cy + ry * 0.55, cx - rx * 0.94 + s * 0.35, cy + ry * bot + b * 0.4);
      ctx.quadraticCurveTo(cx + s * 0.35, cy + ry * (bot + 0.08) + b * 0.4, cx + rx * 0.94 + s * 0.35, cy + ry * bot + b * 0.4);
      ctx.quadraticCurveTo(cx + rx * 1.2, cy + ry * 0.55, cx + rx * 1.05, cy - ry * 0.26);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'shade');
      break;
    }

    case 'f_kuncir_kuda_tinggi': {
      const tx = cx + (isSide ? -rx * 0.98 : is3Q ? -rx * 0.78 : rx * 0.62);
      const ty = cy - ry * 0.68;
      // Flowing high ponytail
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.bezierCurveTo(
        tx + (isSide ? -rx * 0.55 : rx * 0.55) + s * 0.4,
        ty - ry * 0.2,
        tx + (isSide ? -rx * 0.72 : rx * 0.76) + s,
        ty + ry * 0.85 + b,
        tx + (isSide ? -rx * 0.45 : rx * 0.42) + s * 1.25,
        ty + ry * 1.55 + b
      );
      ctx.quadraticCurveTo(
        tx + (isSide ? -rx * 0.15 : rx * 0.12) + s * 0.85,
        ty + ry * 1.05 + b,
        tx - (isSide ? -rx * 0.1 : rx * 0.05),
        ty + ry * 0.14
      );
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'base');
      // Hair tie
      ctx.fillStyle = '#C95A52';
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = w * 0.7;
      ctx.beginPath();
      ctx.ellipse(tx, ty + ry * 0.04, rx * 0.14, ry * 0.1, isSide ? -0.3 : 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'f_kuncir_kuda_rendah': {
      const tx = cx + (isSide ? -rx * 0.85 : is3Q ? -rx * 0.6 : 0);
      const ty = cy + ry * 0.62;
      ctx.beginPath();
      ctx.moveTo(tx - rx * 0.22, ty);
      ctx.quadraticCurveTo(tx - rx * 0.42 + s * 0.8, ty + ry * 0.65, tx - rx * 0.2 + s * 1.15, ty + ry * 1.12 + b);
      ctx.quadraticCurveTo(tx + s * 1.0, ty + ry * 1.25 + b, tx + rx * 0.22 + s * 1.15, ty + ry * 1.05 + b);
      ctx.quadraticCurveTo(tx + rx * 0.42 + s * 0.6, ty + ry * 0.55, tx + rx * 0.22, ty);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'base');
      ctx.fillStyle = '#C95A52';
      ctx.beginPath();
      ctx.ellipse(tx, ty, rx * 0.24, ry * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'f_kuncir_dua': {
      const sides = isSide ? [-1] : [-1, 1];
      sides.forEach((side) => {
        const tx = cx + side * rx * (isSide ? 0.96 : 0.94);
        const ty = cy - ry * 0.2;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.bezierCurveTo(
          tx + side * rx * 0.58 + s * 0.45,
          ty - ry * 0.05,
          tx + side * rx * 0.66 + s * 0.9,
          ty + ry * 0.72 + b,
          tx + side * rx * 0.34 + s * 1.1,
          ty + ry * 1.12 + b
        );
        ctx.quadraticCurveTo(
          tx + side * rx * 0.06 + s * 0.7,
          ty + ry * 0.78 + b,
          tx,
          ty + ry * 0.16
        );
        ctx.closePath();
        fillAndStroke(ctx, palette, w, 'base');
        // Hair tie bow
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
      const sx = cx + (isSide ? -rx * 0.75 : is3Q ? -rx * 0.48 : rx * 0.72);
      const sy = cy + ry * 0.48;
      drawBraidStrand(ctx, sx, sy, sx + s * 1.05, sy + ry * 1.38 + b, rx * 0.2, palette, w, 6);
      break;
    }

    case 'f_kepang_dua': {
      const sides = isSide ? [-1] : [-1, 1];
      sides.forEach((side) => {
        const sx = cx + side * rx * 0.88;
        const sy = cy + ry * 0.32;
        drawBraidStrand(
          ctx,
          sx,
          sy,
          sx + side * rx * 0.14 + s * 0.95,
          sy + ry * 1.26 + b,
          rx * 0.16,
          palette,
          w,
          5
        );
      });
      break;
    }

    case 'f_sanggul_tinggi': {
      const bx = cx + (isSide ? -rx * 0.45 : 0);
      const by = cy - ry * 1.08;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx * 0.42, ry * 0.36, 0, 0, Math.PI * 2);
      fillAndStroke(ctx, palette, w, 'base');
      // Subtle bun pin accent
      ctx.strokeStyle = '#D6AE5A';
      ctx.lineWidth = Math.max(1.5, w * 0.85);
      ctx.beginPath();
      ctx.moveTo(bx - rx * 0.52, by + ry * 0.14);
      ctx.lineTo(bx + rx * 0.54, by - ry * 0.2);
      ctx.stroke();
      break;
    }

    case 'f_sanggul_rendah': {
      const bx = cx + (isSide ? -rx * 0.86 : is3Q ? -rx * 0.56 : 0);
      const by = cy + ry * 0.62;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx * 0.38, ry * 0.3, 0, 0, Math.PI * 2);
      fillAndStroke(ctx, palette, w, 'base');
      break;
    }

    case 'f_keriting': {
      const puffs = [
        [-0.95, -0.1, 0.42],
        [-1.08, 0.42, 0.44],
        [-0.96, 0.95, 0.4],
        [-0.6, 1.25, 0.38],
        [0, 1.32, 0.42],
        [0.6, 1.25, 0.38],
        [0.96, 0.95, 0.4],
        [1.08, 0.42, 0.44],
        [0.95, -0.1, 0.42],
      ];
      ctx.fillStyle = palette.shade;
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = w;
      puffs.forEach(([px, py, pr]) => {
        ctx.beginPath();
        ctx.arc(cx + rx * px + s * Math.max(0, py * 0.45), cy + ry * py + b * 0.5, rx * pr, 0, Math.PI * 2);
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
 * Automatically adjusts for back/side/3-quarter angles and headwear occlusion.
 */
export function drawHairFront(args: HairRenderArgs): void {
  const { ctx, hairId, color, angle, cx, cy, rx, ry, lineW, coverage, sway } = args;
  if (hairId === 'botak') return;
  if (coverage === 'full') return;

  const palette = deriveHairPalette(color);
  const isBack = angle === 'back';
  const isSide = angle === 'side';
  const is3Q = angle === 'three_quarter';
  const shift = isSide ? rx * 0.22 : is3Q ? rx * 0.1 : 0;
  const w = lineW * 0.92;
  const s = sway * rx * 0.05;

  ctx.save();

  // If partial headwear (cap/beanie/chef_toque/etc.), clip crown top above hat band
  // so hair NEVER pokes out through the top of the hat while keeping bangs/sides intact!
  if (coverage === 'partial') {
    ctx.beginPath();
    ctx.rect(cx - rx * 1.6, cy - ry * 0.66, rx * 3.2, ry * 2.8);
    ctx.clip();
  }

  // Full back-of-head solid cap for back angle (clean stickman readability)
  if (isBack) {
    if (hairId === 'm_menipis' || hairId === 'm_garis_mundur') {
      ctx.beginPath();
      ctx.arc(cx, cy, rx * 1.01, Math.PI * 0.85, Math.PI * 2.15);
      ctx.arc(cx, cy + ry * 0.15, rx * 0.72, Math.PI * 2.05, Math.PI * 0.95, true);
      ctx.closePath();
      fillAndStroke(ctx, palette, w, 'base');
      ctx.restore();
      return;
    }
    const backBottom =
      hairId === 'm_cepak' || hairId === 'm_crew_cut' || hairId === 'm_undercut' ? 0.12 : 0.42;
    ctx.beginPath();
    ctx.ellipse(cx, cy - ry * 0.08, rx * 1.03, ry * 0.96, 0, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(cx + rx * 0.95, cy + ry * backBottom);
    ctx.quadraticCurveTo(cx, cy + ry * (backBottom + 0.18), cx - rx * 0.95, cy + ry * backBottom);
    ctx.closePath();
    fillAndStroke(ctx, palette, w, 'base');
    drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
    ctx.restore();
    return;
  }

  // --- Shared cap builder for natural stickman hairstyles ---
  const drawBaseCap = (crownY: number, browY: number, sideDrop: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - rx * 1.02, cy + ry * sideDrop);
    ctx.bezierCurveTo(
      cx - rx * 1.08,
      cy - ry * 0.58,
      cx - rx * 0.76,
      cy - ry * crownY,
      cx,
      cy - ry * (crownY + 0.04)
    );
    ctx.bezierCurveTo(
      cx + rx * 0.76,
      cy - ry * crownY,
      cx + rx * 1.08,
      cy - ry * 0.58,
      cx + rx * 1.02,
      cy + ry * sideDrop
    );
    ctx.quadraticCurveTo(cx + rx * 0.85, cy + ry * (browY - 0.16), cx + rx * 0.62, cy + ry * browY);
    ctx.quadraticCurveTo(cx + shift, cy + ry * (browY - 0.12), cx - rx * 0.62, cy + ry * browY);
    ctx.quadraticCurveTo(cx - rx * 0.85, cy + ry * (browY - 0.16), cx - rx * 1.02, cy + ry * sideDrop);
    ctx.closePath();
  };

  // --- 20 MALE HAIRSTYLES (front / 3/4 / side) ---
  switch (hairId) {
    case 'm_pendek_natural': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.02, cy - ry * 0.08);
      ctx.bezierCurveTo(cx - rx * 1.1, cy - ry * 0.72, cx - rx * 0.68, cy - ry * 1.16, cx, cy - ry * 1.16);
      ctx.bezierCurveTo(cx + rx * 0.68, cy - ry * 1.16, cx + rx * 1.1, cy - ry * 0.72, cx + rx * 1.02, cy - ry * 0.08);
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
      // Crisp short straight-jagged fringe across forehead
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
      // Shaved light sides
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
      // Voluminous swept top
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.8, cy - ry * 0.68);
      ctx.bezierCurveTo(cx - rx * 0.92, cy - ry * 1.18, cx - rx * 0.2, cy - ry * 1.32, cx + rx * 0.52, cy - ry * 1.18);
      ctx.quadraticCurveTo(cx + rx * 0.98, cy - ry * 1.04, cx + rx * 0.82, cy - ry * 0.56);
      ctx.quadraticCurveTo(cx + rx * 0.1, cy - ry * 0.46, cx - rx * 0.8, cy - ry * 0.68);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy - ry * 0.08, rx, ry, palette.highlight);
      break;
    }

    case 'm_french_crop': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.96, cy - ry * 0.26);
      ctx.bezierCurveTo(cx - rx * 1.0, cy - ry * 0.92, cx - rx * 0.52, cy - ry * 1.12, cx, cy - ry * 1.12);
      ctx.bezierCurveTo(cx + rx * 0.52, cy - ry * 1.12, cx + rx * 1.0, cy - ry * 0.92, cx + rx * 0.96, cy - ry * 0.26);
      // Distinct crisp blunt straight fringe high on forehead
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
      // Iconic comma-curved front strand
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
      drawSheenBand(ctx, cx + rx * 0.05, cy - ry * 0.14, rx, ry, palette.highlight);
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
      // Clean swept-back grooves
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
            [-0.92, -0.35, 0.34],
            [-0.78, -0.78, 0.38],
            [-0.4, -1.04, 0.4],
            [0, -1.1, 0.44],
            [0.4, -1.04, 0.4],
            [0.78, -0.78, 0.38],
            [0.92, -0.35, 0.34],
            [-0.5, -0.55, 0.32],
            [0, -0.58, 0.34],
            [0.5, -0.55, 0.32],
          ]
        : [
            [-0.86, -0.38, 0.25],
            [-0.64, -0.76, 0.28],
            [-0.28, -0.96, 0.3],
            [0.12, -0.98, 0.3],
            [0.52, -0.84, 0.28],
            [0.82, -0.46, 0.25],
            [-0.36, -0.56, 0.24],
            [0.08, -0.54, 0.24],
            [0.44, -0.56, 0.23],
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
      // Re-fill inner center without internal harsh lines for clean stickman silhouette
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
      // Senior thinning sides + delicate wispy strands on top
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(cx + side * rx * 0.99, cy + ry * 0.16);
        ctx.quadraticCurveTo(cx + side * rx * 1.08, cy - ry * 0.42, cx + side * rx * 0.72, cy - ry * 0.78);
        ctx.quadraticCurveTo(cx + side * rx * 0.78, cy - ry * 0.36, cx + side * rx * 0.88, cy + ry * 0.08);
        ctx.closePath();
        fillAndStroke(ctx, palette, w * 0.85);
      });
      // Thin wispy comb-over strokes across top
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
      // High receding M-shape hairline + intact side volume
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

    // --- 20 FEMALE HAIRSTYLES (front / 3/4 / side) ---
    case 'f_panjang_lurus':
    case 'f_panjang_bergelombang':
    case 'f_panjang_berlayer':
    case 'f_sebahu_lurus':
    case 'f_sebahu_bergelombang':
    case 'f_long_bob':
    case 'f_bob_pendek': {
      // Clean parted female crown with delicate side-swept cheek-framing strands
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.04, cy + ry * 0.36);
      ctx.bezierCurveTo(cx - rx * 1.12, cy - ry * 0.66, cx - rx * 0.72, cy - ry * 1.16, cx, cy - ry * 1.14);
      ctx.bezierCurveTo(cx + rx * 0.72, cy - ry * 1.16, cx + rx * 1.12, cy - ry * 0.66, cx + rx * 1.04, cy + ry * 0.36);
      ctx.quadraticCurveTo(cx + rx * 0.82, cy - ry * 0.22, cx + rx * 0.36, cy - ry * 0.44);
      ctx.quadraticCurveTo(cx + rx * 0.08, cy - ry * 0.62, cx - rx * 0.04, cy - ry * 0.78);
      ctx.quadraticCurveTo(cx - rx * 0.16, cy - ry * 0.54, cx - rx * 0.42, cy - ry * 0.42);
      ctx.quadraticCurveTo(cx - rx * 0.82, cy - ry * 0.22, cx - rx * 1.04, cy + ry * 0.36);
      ctx.closePath();
      fillAndStroke(ctx, palette, w);
      drawSheenBand(ctx, cx, cy, rx, ry, palette.highlight);
      break;
    }

    case 'f_pixie_cut': {
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.0, cy - ry * 0.04);
      ctx.bezierCurveTo(cx - rx * 1.08, cy - ry * 0.72, cx - rx * 0.62, cy - ry * 1.14, cx, cy - ry * 1.14);
      ctx.bezierCurveTo(cx + rx * 0.62, cy - ry * 1.14, cx + rx * 1.08, cy - ry * 0.72, cx + rx * 1.0, cy - ry * 0.06);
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
      // Soft straight bangs above brows (never blocking eyes!)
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
      // Sweeping diagonal side bang sitting above eyes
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
      // Smooth tied-back crown with neat soft fringe (leaving ears & face clear)
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.0, cy - ry * 0.06);
      ctx.bezierCurveTo(cx - rx * 1.06, cy - ry * 0.7, cx - rx * 0.64, cy - ry * 1.12, cx, cy - ry * 1.12);
      ctx.bezierCurveTo(cx + rx * 0.64, cy - ry * 1.12, cx + rx * 1.06, cy - ry * 0.7, cx + rx * 1.0, cy - ry * 0.06);
      if (hairId === 'f_kuncir_dua' || hairId === 'f_kepang_dua') {
        // Sweet youthful curved bangs
        ctx.quadraticCurveTo(cx + rx * 0.72, cy - ry * 0.36, cx + rx * 0.34, cy - ry * 0.36);
        ctx.quadraticCurveTo(cx, cy - ry * 0.5, cx - rx * 0.34, cy - ry * 0.36);
        ctx.quadraticCurveTo(cx - rx * 0.72, cy - ry * 0.36, cx - rx * 1.0, cy - ry * 0.06);
      } else {
        // Elegant parted swept crown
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
      // Small bow clip on upper back crown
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
        [-0.92, -0.34, 0.32],
        [-0.74, -0.78, 0.36],
        [-0.36, -1.04, 0.38],
        [0.06, -1.08, 0.4],
        [0.44, -1.0, 0.38],
        [0.78, -0.74, 0.35],
        [0.94, -0.32, 0.32],
        [-0.48, -0.58, 0.28],
        [0.02, -0.58, 0.28],
        [0.48, -0.56, 0.28],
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
  const isBack = angle === 'back';
  const shift = angle === 'three_quarter' ? headRx * 0.14 : angle === 'side' ? headRx * 0.28 : 0;

  ctx.save();
  ctx.strokeStyle = V2_PALETTE.outline;
  ctx.lineWidth = lineW * 0.95;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (headwear === 'cap') {
    // Classic baseball cap
    ctx.fillStyle = '#3B5678';
    ctx.beginPath();
    ctx.ellipse(headCx, headCy - headRy * 0.62, headRx * 1.03, headRy * 0.56, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cap seam line
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = lineW * 0.5;
    ctx.beginPath();
    ctx.moveTo(headCx, headCy - headRy * 1.18);
    ctx.lineTo(headCx + shift * 0.4, headCy - headRy * 0.62);
    ctx.stroke();
    ctx.strokeStyle = V2_PALETTE.outline;
    ctx.lineWidth = lineW * 0.95;
    // Front visor brim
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
    // Full protective helmet (hides hair cleanly)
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

    // Glossy stripe & visor glass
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
    // Full wrapped hood / tudung framing the face smoothly with hair fully hidden
    ctx.fillStyle = '#6E7F91';
    ctx.beginPath();
    ctx.ellipse(headCx, headCy - headRy * 0.06, headRx * 1.18, headRy * 1.16, 0, Math.PI * 0.78, Math.PI * 2.22);
    ctx.quadraticCurveTo(headCx + headRx * 1.24, headCy + headRy * 1.0, headCx + headRx * 0.82, headCy + headRy * 1.26);
    ctx.quadraticCurveTo(headCx, headCy + headRy * 1.38, headCx - headRx * 0.82, headCy + headRy * 1.26);
    ctx.quadraticCurveTo(headCx - headRx * 1.24, headCy + headRy * 1.0, headCx - headRx * 1.12, cyOffsetSafe(headCy, headRy, 0.3));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!isBack) {
      // Inner draped face opening edge
      ctx.fillStyle = '#536273';
      ctx.beginPath();
      ctx.ellipse(headCx + shift * 0.12, headCy + headRy * 0.02, headRx * 0.94, headRy * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (headwear === 'mahkota') {
    // Royal gold crown resting cleanly over full hair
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
    // Jewel dots
    ctx.fillStyle = '#D94D43';
    ctx.beginPath();
    ctx.arc(headCx, baseY - headRy * 0.16, headRx * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (headwear === 'beanie') {
    // Cozy knitted beanie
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
    // Athletic / casual headband sitting cleanly across upper forehead
    ctx.fillStyle = '#E0644E';
    ctx.beginPath();
    ctx.roundRect(headCx - headRx * 0.99, headCy - headRy * 0.64, headRx * 1.98, headRy * 0.2, 6);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function cyOffsetSafe(headCy: number, headRy: number, mult: number): number {
  return headCy + headRy * mult;
}
