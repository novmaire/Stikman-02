import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import {
  CHARACTER_ARCHETYPES,
  EXPRESSION_OPTIONS,
  FEMALE_HAIR_STYLES,
  HAIR_COLORS,
  HEADWEAR_OPTIONS,
  LIGHTING_PRESETS,
  MALE_HAIR_STYLES,
  POSE_OPTIONS,
  SENIOR_FEMALE_COLOR_VARIANTS,
  SENIOR_MALE_COLOR_VARIANTS,
  SKIN_TONE_OPTIONS,
  getArchetype,
  getLighting,
} from './catalog';
import { drawV2Character } from './characterRenderer';
import { HairBounds, getHairBounds } from './hairRenderer';
import {
  CharacterAngle,
  CharacterArchetype,
  CharacterExpression,
  CharacterIdentity,
  CharacterPose,
  CharacterTypeId,
  HairStyleId,
  HeadwearId,
  LightingPresetId,
  NpcLocationId,
  OutfitId,
  SkinToneKey,
} from './types';
import { NPC_LOCATION_OPTIONS, generateCharacterCrowd } from './variationSystem';

type ViewMode = 'compare9' | 'single' | 'exp15' | 'hair20' | 'crowd30';

const ANGLE_OPTIONS: { id: CharacterAngle; label: string }[] = [
  { id: 'three_quarter_left', label: '3/4 Left' },
  { id: 'front', label: 'Front' },
  { id: 'three_quarter_right', label: '3/4 Right' },
];

const GALLERY_ANGLE_OPTIONS: { id: CharacterAngle; label: string }[] = [
  { id: 'three_quarter_left', label: '3/4 Left' },
  { id: 'front', label: 'Front' },
  { id: 'three_quarter_right', label: '3/4 Right' },
];

function mergeBounds(a: HairBounds, b: HairBounds): HairBounds {
  return {
    top: Math.max(a.top, b.top),
    bottom: Math.max(a.bottom, b.bottom),
    left: Math.max(a.left, b.left),
    right: Math.max(a.right, b.right),
  };
}

function withHeadwearMargin(bounds: HairBounds, headwear: HeadwearId): HairBounds {
  if (headwear === 'mahkota') {
    return { ...bounds, top: Math.max(bounds.top, 1.85), left: Math.max(bounds.left, 1.24), right: Math.max(bounds.right, 1.24) };
  }
  if (headwear === 'helm' || headwear === 'tudung') {
    return {
      top: Math.max(bounds.top, 1.48),
      bottom: Math.max(bounds.bottom, 1.45),
      left: Math.max(bounds.left, 1.38),
      right: Math.max(bounds.right, 1.38),
    };
  }
  if (headwear === 'cap' || headwear === 'beanie') {
    return { ...bounds, top: Math.max(bounds.top, 1.56), left: Math.max(bounds.left, 1.25), right: Math.max(bounds.right, 1.35) };
  }
  return bounds;
}

/**
 * Exact dead-center portrait framing matching drawV2Character's internal head math:
 * headCenterY = groundY - totalH * (legRatio + torsoRatio + 0.51 * headRatio)
 * headRy = totalH * headRatio * 0.5
 * headRx = headRy * headWidthRatio
 */
function fitPortraitToCanvas(
  w: number,
  h: number,
  arch: CharacterArchetype,
  bounds: HairBounds,
  padPx: number
): { cx: number; groundY: number; baseHeight: number } {
  const usableW = Math.max(24, w - padPx * 2);
  const usableH = Math.max(24, h - padPx * 2);
  const spanH = bounds.top + bounds.bottom;
  const spanW = (bounds.left + bounds.right) * arch.headWidthRatio;

  const headRy = Math.min(usableH / spanH, usableW / spanW);
  const headRx = headRy * arch.headWidthRatio;

  const contentH = spanH * headRy;
  const targetHeadY = padPx + (usableH - contentH) * 0.5 + bounds.top * headRy;
  const contentW = spanW * headRy;
  const targetHeadX = padPx + (usableW - contentW) * 0.5 + bounds.left * headRx;

  const totalH = headRy / (arch.headRatio * 0.5);
  const baseHeight = totalH / arch.heightScale;
  const groundY = targetHeadY + totalH * (arch.legRatio + arch.torsoRatio + 0.51 * arch.headRatio);

  return { cx: targetHeadX, groundY, baseHeight };
}

function getSeniorOutfitOverride(
  characterId: CharacterTypeId,
  variantId: string
): {
  outfitColorOverride?: {
    topColor: string;
    topShade: string;
    topHighlight: string;
    bottomColor: string;
    accentColor: string;
  };
  shoeColorOverride?: string;
} {
  if (characterId === 'senior_male') {
    const v = SENIOR_MALE_COLOR_VARIANTS.find((x) => x.id === variantId) ?? SENIOR_MALE_COLOR_VARIANTS[0];
    return {
      outfitColorOverride: {
        topColor: v.topColor,
        topShade: v.topShade,
        topHighlight: v.topHighlight,
        bottomColor: v.bottomColor,
        accentColor: v.accentColor,
      },
      shoeColorOverride: v.shoeColor,
    };
  }
  if (characterId === 'senior_female') {
    const v = SENIOR_FEMALE_COLOR_VARIANTS.find((x) => x.id === variantId) ?? SENIOR_FEMALE_COLOR_VARIANTS[0];
    return {
      outfitColorOverride: {
        topColor: v.topColor,
        topShade: v.topShade,
        topHighlight: v.topHighlight,
        bottomColor: v.bottomColor,
        accentColor: v.accentColor,
      },
      shoeColorOverride: v.shoeColor,
    };
  }
  return {};
}

interface PortraitCanvasProps {
  characterId: CharacterTypeId;
  outfitId: OutfitId;
  expression: CharacterExpression;
  angle: CharacterAngle;
  skinToneOverride: SkinToneKey;
  hairId: HairStyleId;
  hairColor: string;
  headwear: HeadwearId;
  bounds: HairBounds;
  lightDir: [number, number];
  shadowTint: string;
  rimColor: string;
  outfitColorOverride?: {
    topColor: string;
    topShade: string;
    topHighlight: string;
    bottomColor?: string;
    accentColor?: string;
  };
  shoeColorOverride?: string;
  isTalking?: boolean;
  forceBlink?: boolean;
  animSeed?: number;
  padRatio?: number;
  animate?: boolean;
  className?: string;
}

const PortraitCanvas: React.FC<PortraitCanvasProps> = ({
  characterId,
  outfitId,
  expression,
  angle,
  skinToneOverride,
  hairId,
  hairColor,
  headwear,
  bounds,
  lightDir,
  shadowTint,
  rimColor,
  outfitColorOverride,
  shoeColorOverride,
  isTalking = false,
  forceBlink = false,
  animSeed = 0,
  padRatio = 0.08,
  animate = false,
  className = 'block h-full w-full',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const arch = getArchetype(characterId);
    let rafId = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(48, Math.round(rect.width));
      const h = Math.max(48, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#F5F1EA');
      bgGrad.addColorStop(1, '#E6DDD0');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const padPx = Math.max(4, Math.min(w, h) * padRatio);
      const fit = fitPortraitToCanvas(w, h, arch, bounds, padPx);
      const elapsed = animate ? (now - start) / 1000 : 0;

      // Clip gently to canvas frame so body below shoulder never interferes
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();

      drawV2Character(ctx, {
        characterId,
        outfitId,
        expression,
        pose: 'standing',
        angle,
        skinToneOverride,
        hairId,
        hairColor,
        headwear,
        outfitColorOverride,
        shoeColorOverride,
        animTime: animSeed + elapsed,
        baseHeight: fit.baseHeight,
        cx: fit.cx,
        groundY: fit.groundY,
        lightDir,
        shadowTint,
        rimColor,
        drawShadow: false,
        isTalking,
        forceBlink,
      });

      ctx.restore();
      if (animate) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame(start);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      if (!animate) renderFrame(performance.now());
    }) : null;
    if (ro) ro.observe(canvas);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [
    characterId,
    outfitId,
    expression,
    angle,
    skinToneOverride,
    hairId,
    hairColor,
    headwear,
    bounds,
    lightDir,
    shadowTint,
    rimColor,
    outfitColorOverride,
    shoeColorOverride,
    isTalking,
    forceBlink,
    animSeed,
    padRatio,
    animate,
  ]);

  return <canvas ref={ref} className={className} />;
};

export const KarakterPreview: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [characterId, setCharacterId] = useState<CharacterTypeId>('male_std');
  const [viewMode, setViewMode] = useState<ViewMode>('compare9');
  const [angle, setAngle] = useState<CharacterAngle>('front');
  const [hairGalleryAngle, setHairGalleryAngle] = useState<CharacterAngle>('front');
  const [pose, setPose] = useState<CharacterPose>('standing');
  const [expression, setExpression] = useState<CharacterExpression>('netral');
  const [skinOverride, setSkinOverride] = useState<SkinToneKey | null>(null);
  const [lightingId, setLightingId] = useState<LightingPresetId>('pagi');
  const [hairTab, setHairTab] = useState<'male' | 'female'>('male');
  const [hairIdOverride, setHairIdOverride] = useState<HairStyleId | null>(null);
  const [hairColorOverride, setHairColorOverride] = useState<string | null>(null);
  const [headwear, setHeadwear] = useState<HeadwearId>('none');
  const [isTalking, setIsTalking] = useState(false);
  const [blinkPulse, setBlinkPulse] = useState(false);
  const [seniorVariantId, setSeniorVariantId] = useState<string>('krem');
  const [seniorFemaleVariantId, setSeniorFemaleVariantId] = useState<string>('mawar');

  // Enlarge / Zoom Modals
  const [zoomExpId, setZoomExpId] = useState<CharacterExpression | null>(null);
  const [zoomHairId, setZoomHairId] = useState<HairStyleId | null>(null);

  // Smart Variation & NPC Generator state
  const [npcLocation, setNpcLocation] = useState<NpcLocationId | 'semua'>('semua');
  const [crowdSeed, setCrowdSeed] = useState<number>(101);
  const [selectedCrowdIdx, setSelectedCrowdIdx] = useState<number>(0);

  const blinkUntilRef = useRef<number>(0);

  const arch = getArchetype(characterId);
  const lighting = getLighting(lightingId);
  const activeHairId = hairIdOverride ?? arch.defaultHairId;
  const activeHairColor = hairColorOverride ?? arch.defaultHairColor;
  const activeSkin = skinOverride ?? arch.defaultSkin;
  const seniorOverrides = useMemo(
    () =>
      getSeniorOutfitOverride(
        characterId,
        characterId === 'senior_female' ? seniorFemaleVariantId : seniorVariantId
      ),
    [characterId, seniorVariantId, seniorFemaleVariantId]
  );

  // Uniform bounds for ALL 16 expression cards so head size is 100% consistent across every box
  const expUniformBounds = useMemo<HairBounds>(() => {
    const baseFace: HairBounds = { top: 1.24, bottom: 1.14, left: 1.18, right: 1.18 };
    const withHair = mergeBounds(baseFace, getHairBounds(activeHairId, 'front'));
    return withHeadwearMargin(withHair, headwear);
  }, [activeHairId, headwear]);

  const crowdList = useMemo<CharacterIdentity[]>(
    () => generateCharacterCrowd(npcLocation, 30, crowdSeed),
    [npcLocation, crowdSeed]
  );

  const activeCrowdChar = crowdList[Math.min(selectedCrowdIdx, crowdList.length - 1)] ?? crowdList[0];

  const triggerBlink = () => {
    blinkUntilRef.current = performance.now() + 260;
    setBlinkPulse(true);
    window.setTimeout(() => setBlinkPulse(false), 260);
  };

  const handleSelectArchetype = (id: CharacterTypeId) => {
    const next = getArchetype(id);
    setCharacterId(id);
    setSkinOverride(null);
    setHairIdOverride(null);
    setHairColorOverride(null);
    const isFemale = id === 'female_std' || id === 'female_adult' || id === 'girl' || id === 'senior_female';
    setHairTab(isFemale ? 'female' : 'male');
    if (viewMode === 'crowd30') setViewMode('compare9');
    return next;
  };

  // Main canvas loop for compare9, single, and crowd30 modes
  useEffect(() => {
    if (viewMode === 'exp15' || viewMode === 'hair20') return;
    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(360, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#F3EEE6');
      bgGrad.addColorStop(0.76, '#EAE2D7');
      bgGrad.addColorStop(1, '#DDD3C5');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const elapsed = (now - start) / 1000;
      const forceBlink = now < blinkUntilRef.current;

      if (viewMode === 'compare9') {
        const cols = 3;
        const rows = 3;
        const cellW = w / cols;
        const cellH = h / rows;

        CHARACTER_ARCHETYPES.forEach((c, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const x0 = col * cellW;
          const y0 = row * cellH;
          const cx = x0 + cellW * 0.5;
          const cellGround = y0 + cellH * 0.8;
          const charBaseH = Math.min(cellH * 0.62, cellW * 0.72);
          const isSelected = c.id === characterId;
          const ov = getSeniorOutfitOverride(
            c.id,
            c.id === 'senior_female' ? seniorFemaleVariantId : seniorVariantId
          );

          if (isSelected) {
            ctx.fillStyle = 'rgba(246, 196, 83, 0.14)';
            ctx.fillRect(x0 + 4, y0 + 4, cellW - 8, cellH - 8);
            ctx.strokeStyle = 'rgba(246, 196, 83, 0.75)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x0 + 4, y0 + 4, cellW - 8, cellH - 8);
          }

          ctx.strokeStyle = 'rgba(48, 37, 34, 0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x0 + 10, cellGround);
          ctx.lineTo(x0 + cellW - 10, cellGround);
          ctx.stroke();

          drawV2Character(ctx, {
            characterId: c.id,
            outfitId: c.defaultOutfit,
            expression,
            pose,
            angle,
            skinToneOverride: skinOverride ?? c.defaultSkin,
            hairId: isSelected ? activeHairId : c.defaultHairId,
            hairColor: isSelected ? activeHairColor : c.defaultHairColor,
            headwear: isSelected ? headwear : 'none',
            outfitColorOverride: ov.outfitColorOverride,
            shoeColorOverride: ov.shoeColorOverride,
            animTime: elapsed + idx * 0.25,
            baseHeight: charBaseH,
            cx,
            groundY: cellGround,
            lightDir: lighting.characterLightDir,
            shadowTint: lighting.characterShadowTint,
            rimColor: lighting.characterRimColor,
            drawShadow: true,
            isTalking,
            forceBlink,
          });

          ctx.fillStyle = isSelected ? '#1E1815' : '#4A3A35';
          ctx.font = `${isSelected ? '700' : '600'} ${Math.max(10, Math.min(12, Math.round(cellW * 0.082)))}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(c.shortLabel, cx, y0 + cellH - 10);
        });
      } else if (viewMode === 'crowd30') {
        const cols = 6;
        const rows = 5;
        const cellW = w / cols;
        const cellH = h / rows;

        crowdList.slice(0, 30).forEach((npc, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const x0 = col * cellW;
          const y0 = row * cellH;
          const cx = x0 + cellW * 0.5;
          const cellGround = y0 + cellH * 0.84;
          const charBaseH = Math.min(cellH * 0.68, cellW * 0.72);
          const isSelected = idx === selectedCrowdIdx;

          if (isSelected) {
            ctx.fillStyle = 'rgba(246, 196, 83, 0.18)';
            ctx.fillRect(x0 + 2, y0 + 2, cellW - 4, cellH - 4);
            ctx.strokeStyle = 'rgba(246, 196, 83, 0.9)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x0 + 2, y0 + 2, cellW - 4, cellH - 4);
          }

          drawV2Character(ctx, {
            characterId: npc.archetypeId,
            outfitId: npc.outfitId,
            expression: npc.expression,
            pose: npc.pose,
            angle: idx % 3 === 0 ? 'three_quarter_left' : idx % 3 === 1 ? 'front' : 'three_quarter_right',
            skinToneOverride: npc.skinTone,
            hairId: npc.hairId,
            hairColor: npc.hairColor,
            headwear: npc.headwear,
            outfitColorOverride: npc.outfitColorOverride,
            shoeColorOverride: npc.shoeColorOverride,
            heightVariance: npc.heightVariance,
            torsoWidthVariance: npc.torsoWidthVariance,
            eyeSizeScale: npc.eyeSizeScale,
            browThicknessScale: npc.browThicknessScale,
            animTime: elapsed + idx * 0.31,
            baseHeight: charBaseH,
            cx,
            groundY: cellGround,
            lightDir: lighting.characterLightDir,
            shadowTint: lighting.characterShadowTint,
            rimColor: lighting.characterRimColor,
            drawShadow: true,
          });

          ctx.fillStyle = isSelected ? '#1E1815' : '#4A3A35';
          ctx.font = `${isSelected ? '700' : '500'} ${Math.max(8, Math.min(10, Math.round(cellW * 0.1)))}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(npc.name.split(' ')[0], cx, y0 + cellH - 4);
        });
      } else {
        const groundY = Math.round(h * 0.87);
        const baseHeight = Math.min(h * 0.65, w * 0.6);
        const totalH = baseHeight * arch.heightScale;

        ctx.strokeStyle = 'rgba(48, 37, 34, 0.09)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 5]);
        [0, arch.legRatio, arch.legRatio + arch.torsoRatio, 1].forEach((ratio) => {
          const y = groundY - totalH * ratio;
          ctx.beginPath();
          ctx.moveTo(w * 0.08, y);
          ctx.lineTo(w * 0.92, y);
          ctx.stroke();
        });
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(48, 37, 34, 0.18)';
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(w, groundY);
        ctx.stroke();

        ctx.fillStyle = 'rgba(48, 37, 34, 0.52)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`Kepala ${Math.round(arch.headRatio * 100)}%`, w - 14, groundY - totalH * (arch.legRatio + arch.torsoRatio + arch.headRatio * 0.5) + 3);
        ctx.fillText(`Badan ${Math.round(arch.torsoRatio * 100)}%`, w - 14, groundY - totalH * (arch.legRatio + arch.torsoRatio * 0.5) + 3);
        ctx.fillText(`Kaki ${Math.round(arch.legRatio * 100)}%`, w - 14, groundY - totalH * (arch.legRatio * 0.5) + 3);

        drawV2Character(ctx, {
          characterId,
          outfitId: arch.defaultOutfit,
          expression,
          pose,
          angle,
          skinToneOverride: activeSkin,
          hairId: activeHairId,
          hairColor: activeHairColor,
          headwear,
          outfitColorOverride: seniorOverrides.outfitColorOverride,
          shoeColorOverride: seniorOverrides.shoeColorOverride,
          animTime: elapsed,
          baseHeight,
          cx: w * 0.5,
          groundY,
          lightDir: lighting.characterLightDir,
          shadowTint: lighting.characterShadowTint,
          rimColor: lighting.characterRimColor,
          drawShadow: true,
          isTalking,
          forceBlink,
        });
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [
    characterId,
    viewMode,
    angle,
    pose,
    expression,
    skinOverride,
    activeSkin,
    lightingId,
    isTalking,
    arch,
    lighting,
    activeHairId,
    activeHairColor,
    headwear,
    crowdList,
    selectedCrowdIdx,
    seniorOverrides,
    seniorVariantId,
    seniorFemaleVariantId,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const r = canvasRef.current.getBoundingClientRect();
    const rx = (e.clientX - r.left) / r.width;
    const ry = (e.clientY - r.top) / r.height;

    if (viewMode === 'compare9') {
      const col = Math.min(2, Math.max(0, Math.floor(rx * 3)));
      const row = Math.min(2, Math.max(0, Math.floor(ry * 3)));
      const picked = CHARACTER_ARCHETYPES[row * 3 + col];
      if (picked) handleSelectArchetype(picked.id);
    } else if (viewMode === 'crowd30') {
      const col = Math.min(5, Math.max(0, Math.floor(rx * 6)));
      const row = Math.min(4, Math.max(0, Math.floor(ry * 5)));
      const idx = Math.min(crowdList.length - 1, row * 6 + col);
      setSelectedCrowdIdx(idx);
    }
  };

  const hairListForTab = hairTab === 'male' ? MALE_HAIR_STYLES : FEMALE_HAIR_STYLES;
  const zoomExpIdx = zoomExpId ? EXPRESSION_OPTIONS.findIndex((x) => x.id === zoomExpId) : -1;
  const zoomExpItem = zoomExpIdx >= 0 ? EXPRESSION_OPTIONS[zoomExpIdx] : null;
  const zoomHairItem = zoomHairId
    ? [...MALE_HAIR_STYLES, ...FEMALE_HAIR_STYLES].find((x) => x.id === zoomHairId) ?? null
    : null;

  return (
    <section className="mx-auto max-w-7xl px-3 py-3 sm:px-6 sm:py-4 lg:px-8">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start lg:gap-5">
        {/* Live Preview Stage */}
        <div className="min-w-0 space-y-2.5">
          {/* View Mode Bar — placed above preview so nothing overlaps characters on iPhone Safari */}
          <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-[#11131A] p-1">
            {(
              [
                { id: 'compare9', label: 'Semua 9' },
                { id: 'single', label: 'Detail 1' },
                { id: 'exp15', label: '16 Ekspresi' },
                { id: 'hair20', label: 'Galeri Rambut' },
                { id: 'crowd30', label: '30+ Variasi' },
              ] as { id: ViewMode; label: string }[]
            ).map((vm) => (
              <button
                key={vm.id}
                type="button"
                onClick={() => setViewMode(vm.id)}
                className={`min-h-[34px] flex-1 rounded-lg px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  viewMode === vm.id
                    ? 'bg-[#F6C453] text-[#090A0F]'
                    : 'text-[#C7CBD6] hover:bg-white/5 hover:text-[#F4F3EE]'
                }`}
              >
                {vm.label}
              </button>
            ))}
          </div>

          {viewMode === 'exp15' ? (
            /* Responsive 16 Expressions Gallery — 3 cols on mobile, 4 cols on desktop */
            <div className="rounded-xl border border-white/10 bg-[#DDD3C5] p-2.5 sm:p-3">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
                <div className="text-xs font-semibold text-[#231B18]">
                  16 Ekspresi · <span className="font-normal text-[#5A4841]">{arch.label}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={triggerBlink}
                    className="min-h-[30px] rounded-md bg-[#231B18]/10 px-2.5 text-[11px] font-semibold text-[#231B18] hover:bg-[#231B18]/20"
                  >
                    Kedip
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsTalking((p) => !p)}
                    className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-semibold ${
                      isTalking
                        ? 'bg-[#231B18] text-[#F6C453]'
                        : 'bg-[#231B18]/10 text-[#231B18] hover:bg-[#231B18]/20'
                    }`}
                  >
                    {isTalking ? 'Bicara: Aktif' : 'Berbicara'}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-2.5">
                {EXPRESSION_OPTIONS.map((exp, idx) => {
                  const isSelected = exp.id === expression;
                  const isCrying = exp.id === 'menangis_ringan' || exp.id === 'menangis';
                  return (
                    <div
                      key={exp.id}
                      className={`group relative overflow-hidden rounded-lg border bg-[#EFEAE2] transition-all ${
                        isSelected
                          ? 'border-[#D99B16] ring-2 ring-[#F6C453]'
                          : 'border-[#302522]/15 hover:border-[#302522]/35'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setExpression(exp.id)}
                        className="block w-full text-left"
                      >
                        <div className="aspect-square w-full overflow-hidden">
                          <PortraitCanvas
                            characterId={characterId}
                            outfitId={arch.defaultOutfit}
                            expression={exp.id}
                            angle="front"
                            skinToneOverride={activeSkin}
                            hairId={activeHairId}
                            hairColor={activeHairColor}
                            headwear={headwear}
                            bounds={expUniformBounds}
                            lightDir={lighting.characterLightDir}
                            shadowTint={lighting.characterShadowTint}
                            rimColor={lighting.characterRimColor}
                            outfitColorOverride={seniorOverrides.outfitColorOverride}
                            shoeColorOverride={seniorOverrides.shoeColorOverride}
                            isTalking={isTalking}
                            forceBlink={blinkPulse}
                            animSeed={idx * 0.25}
                            padRatio={0.07}
                            animate={isTalking || isCrying}
                          />
                        </div>
                        <div
                          className={`px-1 py-1.5 text-center text-[11px] leading-tight sm:text-xs ${
                            isSelected ? 'bg-[#F6C453]/30 font-bold text-[#1E1815]' : 'font-semibold text-[#3C2F2A]'
                          }`}
                        >
                          {exp.label}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExpression(exp.id);
                          setZoomExpId(exp.id);
                        }}
                        aria-label={`Perbesar ekspresi ${exp.label}`}
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-md bg-[#1E1815]/65 text-[#F4F3EE] transition-colors hover:bg-[#1E1815]"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : viewMode === 'hair20' ? (
            /* Responsive 40 Hairstyles Gallery — auto-framed per hairstyle, full name, 3/4 Left · Front · 3/4 Right */
            <div className="rounded-xl border border-white/10 bg-[#DDD3C5] p-2.5 sm:p-3">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-1 rounded-lg bg-[#231B18]/10 p-0.5">
                  <button
                    type="button"
                    onClick={() => setHairTab('male')}
                    className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-semibold ${
                      hairTab === 'male' ? 'bg-[#231B18] text-[#F6C453]' : 'text-[#3C2F2A] hover:bg-[#231B18]/10'
                    }`}
                  >
                    Laki-laki (20)
                  </button>
                  <button
                    type="button"
                    onClick={() => setHairTab('female')}
                    className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-semibold ${
                      hairTab === 'female' ? 'bg-[#231B18] text-[#F6C453]' : 'text-[#3C2F2A] hover:bg-[#231B18]/10'
                    }`}
                  >
                    Perempuan (20)
                  </button>
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-[#231B18]/10 p-0.5">
                  {GALLERY_ANGLE_OPTIONS.map((ga) => (
                    <button
                      key={ga.id}
                      type="button"
                      onClick={() => setHairGalleryAngle(ga.id)}
                      className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-semibold ${
                        hairGalleryAngle === ga.id ? 'bg-[#F6C453] text-[#1E1815]' : 'text-[#3C2F2A] hover:bg-[#231B18]/10'
                      }`}
                    >
                      {ga.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5 md:grid-cols-5">
                {hairListForTab.map((hs, idx) => {
                  const isSelected = hs.id === activeHairId;
                  const baseBounds = getHairBounds(hs.id, hairGalleryAngle);
                  const paddedBounds = withHeadwearMargin(
                    {
                      top: baseBounds.top + 0.12,
                      bottom: baseBounds.bottom + 0.12,
                      left: baseBounds.left + 0.1,
                      right: baseBounds.right + 0.1,
                    },
                    headwear
                  );
                  return (
                    <div
                      key={hs.id}
                      className={`relative flex flex-col overflow-hidden rounded-lg border bg-[#EFEAE2] transition-all ${
                        isSelected
                          ? 'border-[#D99B16] ring-2 ring-[#F6C453]'
                          : 'border-[#302522]/15 hover:border-[#302522]/35'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setHairIdOverride(hs.id)}
                        className="flex flex-1 flex-col text-left"
                      >
                        <div className="aspect-[4/5] w-full overflow-hidden">
                          <PortraitCanvas
                            characterId={characterId}
                            outfitId="kaus"
                            expression="netral"
                            angle={hairGalleryAngle}
                            skinToneOverride={activeSkin}
                            hairId={hs.id}
                            hairColor={activeHairColor}
                            headwear={headwear}
                            bounds={paddedBounds}
                            lightDir={lighting.characterLightDir}
                            shadowTint={lighting.characterShadowTint}
                            rimColor={lighting.characterRimColor}
                            forceBlink={blinkPulse}
                            animSeed={idx * 0.15}
                            padRatio={0.07}
                          />
                        </div>
                        <div
                          className={`flex min-h-[34px] flex-1 items-center justify-center px-1.5 py-1.5 text-center text-[11px] leading-snug ${
                            isSelected ? 'bg-[#F6C453]/30 font-bold text-[#1E1815]' : 'font-semibold text-[#3C2F2A]'
                          }`}
                        >
                          {hs.label}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHairIdOverride(hs.id);
                          setZoomHairId(hs.id);
                        }}
                        aria-label={`Lihat sudut lengkap ${hs.label}`}
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-md bg-[#1E1815]/65 text-[#F4F3EE] transition-colors hover:bg-[#1E1815]"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#EAE2D7]">
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                className={`block h-[420px] w-full sm:h-[520px] lg:h-[580px] ${
                  viewMode !== 'single' ? 'cursor-pointer' : ''
                }`}
              />
            </div>
          )}

          {viewMode === 'crowd30' && activeCrowdChar ? (
            <div className="rounded-lg border border-white/10 bg-[#11131A] px-3.5 py-2.5 text-xs text-[#C7CBD6]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-[#F4F3EE]">{activeCrowdChar.name}</strong>
                  <span className="mx-1.5 text-[#5D6478]">·</span>
                  <span className="text-[#F6C453]">{activeCrowdChar.role}</span>
                  <span className="mx-1.5 text-[#5D6478]">·</span>
                  {activeCrowdChar.age} thn · {activeCrowdChar.profession}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#9EA3B3]">
                  ID: {activeCrowdChar.id}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#9EA3B3]">
                {crowdList.length} karakter unik tampil bersamaan · Rambut: {activeCrowdChar.hairId} ({activeCrowdChar.hairColor}) · Pakaian: {activeCrowdChar.outfitId} · Aksesori: {activeCrowdChar.headwear}
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9EA3B3]">
              <span>
                <strong className="font-semibold text-[#F4F3EE]">{arch.label}</strong>
                <span className="mx-1.5" aria-hidden="true">·</span>
                {arch.genderNote}
              </span>
              <span className="font-mono-tabular text-[#D6AE5A]">
                {activeHairId} · {activeHairColor.toUpperCase()}
              </span>
            </div>
          )}
        </div>

        {/* Interactive Controls Panel */}
        <div className="min-w-0 space-y-4 rounded-xl border border-white/10 bg-[#11131A] p-4 sm:p-5">
          {viewMode === 'crowd30' && (
            <div className="space-y-2.5 rounded-lg border border-[#F6C453]/30 bg-[#F6C453]/5 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F6C453]">Generator NPC Otomatis</span>
                <button
                  type="button"
                  onClick={() => {
                    setCrowdSeed((s) => s + 17);
                    setSelectedCrowdIdx(0);
                  }}
                  className="min-h-[28px] rounded-md bg-[#F6C453] px-2.5 text-[11px] font-semibold text-[#090A0F] hover:bg-[#FFD36E]"
                >
                  Acak Ulang
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {NPC_LOCATION_OPTIONS.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      setNpcLocation(loc.id);
                      setSelectedCrowdIdx(0);
                    }}
                    className={`min-h-[32px] rounded-md px-2 text-[11px] font-medium transition-colors truncate ${
                      npcLocation === loc.id
                        ? 'bg-[#F6C453] text-[#090A0F]'
                        : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                    }`}
                  >
                    {loc.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 9 Character Archetypes */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F4F3EE]">9 Tipe Karakter</span>
              <span className="text-[11px] text-[#8E94A6]">{arch.ageGroup}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {CHARACTER_ARCHETYPES.map((c) => {
                const active = c.id === characterId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectArchetype(c.id)}
                    className={`min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
                      active
                        ? 'bg-[#F6C453] text-[#090A0F]'
                        : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10 hover:text-[#F4F3EE]'
                    }`}
                  >
                    {c.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Senior outfit color alternatives when senior archetype is active */}
          {(characterId === 'senior_male' || characterId === 'senior_female') && (
            <div className="border-t border-white/10 pt-3.5">
              <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">
                {characterId === 'senior_male' ? 'Alternatif Cardigan Lansia' : 'Alternatif Busana Lansia'}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(characterId === 'senior_male'
                  ? SENIOR_MALE_COLOR_VARIANTS
                  : SENIOR_FEMALE_COLOR_VARIANTS
                ).map((v) => {
                  const active =
                    (characterId === 'senior_male' ? seniorVariantId : seniorFemaleVariantId) === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() =>
                        characterId === 'senior_male'
                          ? setSeniorVariantId(v.id)
                          : setSeniorFemaleVariantId(v.id)
                      }
                      className={`flex min-h-[34px] items-center gap-2 rounded-lg border px-2.5 text-left text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-[#F6C453] bg-[#F6C453]/15 text-[#F4F3EE]'
                          : 'border-white/10 bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/30"
                        style={{ backgroundColor: v.topColor }}
                      />
                      <span>{v.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Hair Collection: 20 Male + 20 Female */}
          <div className="border-t border-white/10 pt-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F4F3EE]">Model Rambut (40)</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setHairTab('male')}
                  className={`min-h-[26px] rounded-md px-2 text-[10px] font-semibold ${
                    hairTab === 'male' ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/8 text-[#C7CBD6]'
                  }`}
                >
                  Laki (20)
                </button>
                <button
                  type="button"
                  onClick={() => setHairTab('female')}
                  className={`min-h-[26px] rounded-md px-2 text-[10px] font-semibold ${
                    hairTab === 'female' ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/8 text-[#C7CBD6]'
                  }`}
                >
                  Perempuan (20)
                </button>
              </div>
            </div>
            <div className="grid max-h-[164px] grid-cols-2 gap-1 overflow-y-auto pr-1">
              {hairListForTab.map((hs) => (
                <button
                  key={hs.id}
                  type="button"
                  onClick={() => setHairIdOverride(hs.id)}
                  className={`min-h-[32px] rounded-md px-2 py-1 text-left text-[11px] font-medium leading-tight transition-colors ${
                    activeHairId === hs.id
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  {hs.label}
                </button>
              ))}
            </div>
          </div>

          {/* 12 Hair Colors + Custom Color Picker */}
          <div className="border-t border-white/10 pt-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F4F3EE]">Warna Rambut (12 + Custom)</span>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-md bg-white/8 px-2 py-1 text-[10px] font-medium text-[#F4F3EE] hover:bg-white/15">
                <input
                  type="color"
                  value={activeHairColor}
                  onChange={(e) => setHairColorOverride(e.target.value.toUpperCase())}
                  className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                  aria-label="Pilih warna rambut kustom"
                />
                <span>{activeHairColor.toUpperCase()}</span>
              </label>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {HAIR_COLORS.map((hc) => {
                const active = activeHairColor.toUpperCase() === hc.hex.toUpperCase();
                return (
                  <button
                    key={hc.id}
                    type="button"
                    title={`${hc.label} (${hc.hex})`}
                    onClick={() => setHairColorOverride(hc.hex)}
                    className={`flex h-8 items-center justify-center rounded-md border transition-transform ${
                      active ? 'scale-105 border-[#F6C453] ring-1 ring-[#F6C453]' : 'border-white/15 hover:border-white/40'
                    }`}
                    style={{ backgroundColor: hc.hex }}
                    aria-label={hc.label}
                  />
                );
              })}
            </div>
          </div>

          {/* Headwear Accessories */}
          <div className="border-t border-white/10 pt-3.5">
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Aksesori Kepala</span>
            <div className="flex flex-wrap gap-1.5">
              {HEADWEAR_OPTIONS.map((hw) => (
                <button
                  key={hw.id}
                  type="button"
                  onClick={() => setHeadwear(hw.id)}
                  className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    headwear === hw.id
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  {hw.label}
                </button>
              ))}
            </div>
          </div>

          {/* 16 Expressions + Live Blink & Emotion-Preserving Talk */}
          <div className="border-t border-white/10 pt-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F4F3EE]">16 Ekspresi & Uji Wajah</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={triggerBlink}
                  className="min-h-[28px] rounded-md bg-white/8 px-2 text-[11px] font-medium text-[#F4F3EE] hover:bg-white/15"
                >
                  Kedip
                </button>
                <button
                  type="button"
                  onClick={() => setIsTalking((prev) => !prev)}
                  className={`min-h-[28px] rounded-md px-2 text-[11px] font-medium ${
                    isTalking
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/8 text-[#F4F3EE] hover:bg-white/15'
                  }`}
                >
                  {isTalking ? 'Bicara: Aktif' : 'Berbicara'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {EXPRESSION_OPTIONS.map((exp) => (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => setExpression(exp.id)}
                  className={`min-h-[32px] rounded-md px-1.5 text-[10px] font-medium transition-colors ${
                    expression === exp.id
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  {exp.label}
                </button>
              ))}
            </div>
          </div>

          {/* Angle & Pose */}
          <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3.5">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">Orientasi</span>
              <div className="grid grid-cols-3 gap-1">
                {ANGLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAngle(opt.id);
                      setHairGalleryAngle(opt.id);
                    }}
                    className={`min-h-[34px] rounded-md px-1 text-[10px] font-medium whitespace-nowrap ${
                      angle === opt.id
                        ? 'bg-[#F6C453] text-[#090A0F]'
                        : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">Pose & Lengan</span>
              <div className="grid max-h-[104px] grid-cols-2 gap-1 overflow-y-auto pr-0.5">
                {POSE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPose(opt.id)}
                    className={`min-h-[30px] rounded-md px-1 text-[10px] font-medium truncate ${
                      pose === opt.id
                        ? 'bg-[#F6C453] text-[#090A0F]'
                        : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Skin Tone & Light Direction */}
          <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3.5">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">Warna Kulit</span>
              <div className="flex gap-1.5">
                {SKIN_TONE_OPTIONS.map((st) => {
                  const active = activeSkin === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSkinOverride(st.id)}
                      title={st.label}
                      className={`flex min-h-[34px] flex-1 items-center justify-center rounded-md border ${
                        active ? 'border-[#F6C453] bg-white/10' : 'border-white/10 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-4 w-4 rounded-full border border-[#302522]/40"
                        style={{ backgroundColor: st.swatch }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">Arah Cahaya</span>
              <div className="grid grid-cols-2 gap-1">
                {LIGHTING_PRESETS.map((lp) => (
                  <button
                    key={lp.id}
                    type="button"
                    onClick={() => setLightingId(lp.id)}
                    className={`min-h-[30px] rounded-md px-1 text-[10px] font-medium ${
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
        </div>
      </div>

      {/* Enlarged Expression Modal */}
      {zoomExpItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setZoomExpId(null)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-white/15 bg-[#151821] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-[#F4F3EE]">{zoomExpItem.label}</h3>
                <p className="text-[11px] text-[#9EA3B3]">{arch.label}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomExpId(null)}
                aria-label="Tutup tampilan besar"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/8 text-[#F4F3EE] hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-square w-full bg-[#EFEAE2]">
              <PortraitCanvas
                characterId={characterId}
                outfitId={arch.defaultOutfit}
                expression={zoomExpItem.id}
                angle="front"
                skinToneOverride={activeSkin}
                hairId={activeHairId}
                hairColor={activeHairColor}
                headwear={headwear}
                bounds={expUniformBounds}
                lightDir={lighting.characterLightDir}
                shadowTint={lighting.characterShadowTint}
                rimColor={lighting.characterRimColor}
                outfitColorOverride={seniorOverrides.outfitColorOverride}
                shoeColorOverride={seniorOverrides.shoeColorOverride}
                isTalking={isTalking}
                forceBlink={blinkPulse}
                padRatio={0.08}
                animate
              />
            </div>
            <div className="flex items-center justify-between gap-2 p-3">
              <button
                type="button"
                onClick={() => {
                  const prev = EXPRESSION_OPTIONS[(zoomExpIdx - 1 + EXPRESSION_OPTIONS.length) % EXPRESSION_OPTIONS.length];
                  setExpression(prev.id);
                  setZoomExpId(prev.id);
                }}
                className="flex min-h-[36px] items-center gap-1 rounded-lg bg-white/8 px-3 text-xs font-medium text-[#F4F3EE] hover:bg-white/15"
              >
                <ChevronLeft className="h-4 w-4" />
                Sebelum
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={triggerBlink}
                  className="min-h-[36px] rounded-lg bg-white/8 px-2.5 text-xs font-medium text-[#F4F3EE] hover:bg-white/15"
                >
                  Kedip
                </button>
                <button
                  type="button"
                  onClick={() => setIsTalking((p) => !p)}
                  className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold ${
                    isTalking ? 'bg-[#F6C453] text-[#090A0F]' : 'bg-white/8 text-[#F4F3EE] hover:bg-white/15'
                  }`}
                >
                  Bicara
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = EXPRESSION_OPTIONS[(zoomExpIdx + 1) % EXPRESSION_OPTIONS.length];
                  setExpression(next.id);
                  setZoomExpId(next.id);
                }}
                className="flex min-h-[36px] items-center gap-1 rounded-lg bg-white/8 px-3 text-xs font-medium text-[#F4F3EE] hover:bg-white/15"
              >
                Lanjut
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Enlarged Hair 3-Angle Comparison Modal (3/4 Left / Front / 3/4 Right) */}
      {zoomHairItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setZoomHairId(null)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#151821] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-[#F4F3EE]">{zoomHairItem.label}</h3>
                <p className="text-[11px] text-[#9EA3B3]">
                  {zoomHairItem.group === 'male' ? 'Koleksi Laki-laki' : 'Koleksi Perempuan'} · 3/4 Left, Front, dan 3/4 Right
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomHairId(null)}
                aria-label="Tutup detail rambut"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/8 text-[#F4F3EE] hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 bg-[#DDD3C5] p-3">
              {GALLERY_ANGLE_OPTIONS.map((ga) => {
                const baseBounds = getHairBounds(zoomHairItem.id, ga.id);
                const paddedBounds = withHeadwearMargin(
                  {
                    top: baseBounds.top + 0.14,
                    bottom: baseBounds.bottom + 0.14,
                    left: baseBounds.left + 0.12,
                    right: baseBounds.right + 0.12,
                  },
                  headwear
                );
                return (
                  <div key={ga.id} className="overflow-hidden rounded-lg border border-[#302522]/15 bg-[#EFEAE2]">
                    <div className="aspect-[3/4] w-full">
                      <PortraitCanvas
                        characterId={characterId}
                        outfitId="kaus"
                        expression="netral"
                        angle={ga.id}
                        skinToneOverride={activeSkin}
                        hairId={zoomHairItem.id}
                        hairColor={activeHairColor}
                        headwear={headwear}
                        bounds={paddedBounds}
                        lightDir={lighting.characterLightDir}
                        shadowTint={lighting.characterShadowTint}
                        rimColor={lighting.characterRimColor}
                        padRatio={0.07}
                      />
                    </div>
                    <div className="py-1.5 text-center text-xs font-semibold text-[#2B211C]">{ga.label}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
