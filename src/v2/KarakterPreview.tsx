import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CHARACTER_ARCHETYPES,
  EXPRESSION_OPTIONS,
  FEMALE_HAIR_STYLES,
  HAIR_COLORS,
  HEADWEAR_OPTIONS,
  LIGHTING_PRESETS,
  MALE_HAIR_STYLES,
  POSE_OPTIONS,
  SKIN_TONE_OPTIONS,
  getArchetype,
  getLighting,
} from './catalog';
import { drawV2Character } from './characterRenderer';
import {
  CharacterAngle,
  CharacterExpression,
  CharacterIdentity,
  CharacterPose,
  CharacterTypeId,
  HairStyleId,
  HeadwearId,
  LightingPresetId,
  NpcLocationId,
  SkinToneKey,
} from './types';
import { NPC_LOCATION_OPTIONS, generateCharacterCrowd } from './variationSystem';

type ViewMode = 'compare9' | 'single' | 'exp15' | 'hair20' | 'crowd30';

const ANGLE_OPTIONS: { id: CharacterAngle; label: string }[] = [
  { id: 'front', label: 'Depan' },
  { id: 'three_quarter', label: '3/4' },
  { id: 'side', label: 'Samping' },
  { id: 'back', label: 'Belakang' },
];

export const KarakterPreview: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [characterId, setCharacterId] = useState<CharacterTypeId>('male_std');
  const [viewMode, setViewMode] = useState<ViewMode>('compare9');
  const [angle, setAngle] = useState<CharacterAngle>('front');
  const [pose, setPose] = useState<CharacterPose>('standing');
  const [expression, setExpression] = useState<CharacterExpression>('netral');
  const [skinOverride, setSkinOverride] = useState<SkinToneKey | null>(null);
  const [lightingId, setLightingId] = useState<LightingPresetId>('pagi');
  const [hairTab, setHairTab] = useState<'male' | 'female'>('male');
  const [hairIdOverride, setHairIdOverride] = useState<HairStyleId | null>(null);
  const [hairColorOverride, setHairColorOverride] = useState<string | null>(null);
  const [headwear, setHeadwear] = useState<HeadwearId>('none');
  const [isTalking, setIsTalking] = useState(false);

  // Smart Variation & NPC Generator state
  const [npcLocation, setNpcLocation] = useState<NpcLocationId | 'semua'>('semua');
  const [crowdSeed, setCrowdSeed] = useState<number>(101);
  const [selectedCrowdIdx, setSelectedCrowdIdx] = useState<number>(0);

  const blinkUntilRef = useRef<number>(0);

  const arch = getArchetype(characterId);
  const lighting = getLighting(lightingId);
  const activeHairId = hairIdOverride ?? arch.defaultHairId;
  const activeHairColor = hairColorOverride ?? arch.defaultHairColor;

  const crowdList = useMemo<CharacterIdentity[]>(
    () => generateCharacterCrowd(npcLocation, 30, crowdSeed),
    [npcLocation, crowdSeed]
  );

  const activeCrowdChar = crowdList[Math.min(selectedCrowdIdx, crowdList.length - 1)] ?? crowdList[0];

  const triggerBlink = () => {
    blinkUntilRef.current = performance.now() + 260;
  };

  const handleSelectArchetype = (id: CharacterTypeId) => {
    const next = getArchetype(id);
    setCharacterId(id);
    setSkinOverride(null);
    setHairIdOverride(null);
    setHairColorOverride(null);
    const isFemale = id === 'female_std' || id === 'female_adult' || id === 'girl' || id === 'senior_female';
    setHairTab(isFemale ? 'female' : 'male');
    // Keep viewMode natural
    if (viewMode === 'crowd30') setViewMode('compare9');
    return next;
  };

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, Math.round(rect.width));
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
      } else if (viewMode === 'exp15') {
        // 5x3 live expression sheet of all 15 expressions!
        const cols = 5;
        const rows = 3;
        const cellW = w / cols;
        const cellH = h / rows;

        EXPRESSION_OPTIONS.forEach((exp, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const x0 = col * cellW;
          const y0 = row * cellH;
          const cx = x0 + cellW * 0.5;
          const isSelected = exp.id === expression;

          if (isSelected) {
            ctx.fillStyle = 'rgba(246, 196, 83, 0.16)';
            ctx.fillRect(x0 + 3, y0 + 3, cellW - 6, cellH - 6);
            ctx.strokeStyle = 'rgba(246, 196, 83, 0.85)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x0 + 3, y0 + 3, cellW - 6, cellH - 6);
          } else {
            ctx.strokeStyle = 'rgba(48, 37, 34, 0.08)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x0 + 3, y0 + 3, cellW - 6, cellH - 6);
          }

          // Clip slightly so zoomed close-up heads frame cleanly inside each cell
          ctx.save();
          ctx.beginPath();
          ctx.rect(x0 + 4, y0 + 4, cellW - 8, cellH - 22);
          ctx.clip();

          const zoomedBaseH = Math.min(cellH * 1.48, cellW * 1.42);
          drawV2Character(ctx, {
            characterId,
            outfitId: arch.defaultOutfit,
            expression: exp.id,
            pose: 'standing',
            angle: 'front',
            skinToneOverride: skinOverride ?? arch.defaultSkin,
            hairId: activeHairId,
            hairColor: activeHairColor,
            headwear,
            animTime: elapsed + idx * 0.2,
            baseHeight: zoomedBaseH,
            cx,
            groundY: y0 + cellH * 1.48,
            lightDir: lighting.characterLightDir,
            shadowTint: lighting.characterShadowTint,
            rimColor: lighting.characterRimColor,
            drawShadow: false,
            isTalking,
            forceBlink,
          });
          ctx.restore();

          ctx.fillStyle = isSelected ? '#1E1815' : '#4A3A35';
          ctx.font = `${isSelected ? '700' : '600'} ${Math.max(9, Math.min(11, Math.round(cellW * 0.095)))}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(exp.label, cx, y0 + cellH - 8);
        });
      } else if (viewMode === 'hair20') {
        // 5x4 live gallery displaying all 20 male OR 20 female hairstyles!
        const list = hairTab === 'male' ? MALE_HAIR_STYLES : FEMALE_HAIR_STYLES;
        const cols = 5;
        const rows = 4;
        const cellW = w / cols;
        const cellH = h / rows;

        list.forEach((hs, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const x0 = col * cellW;
          const y0 = row * cellH;
          const cx = x0 + cellW * 0.5;
          const isSelected = hs.id === activeHairId;

          if (isSelected) {
            ctx.fillStyle = 'rgba(246, 196, 83, 0.16)';
            ctx.fillRect(x0 + 2, y0 + 2, cellW - 4, cellH - 4);
            ctx.strokeStyle = 'rgba(246, 196, 83, 0.85)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x0 + 2, y0 + 2, cellW - 4, cellH - 4);
          } else {
            ctx.strokeStyle = 'rgba(48, 37, 34, 0.08)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x0 + 2, y0 + 2, cellW - 4, cellH - 4);
          }

          ctx.save();
          ctx.beginPath();
          ctx.rect(x0 + 3, y0 + 3, cellW - 6, cellH - 18);
          ctx.clip();

          const zoomedBaseH = Math.min(cellH * 1.48, cellW * 1.25);
          drawV2Character(ctx, {
            characterId,
            outfitId: 'kaus',
            expression: 'netral',
            pose: 'standing',
            angle,
            skinToneOverride: skinOverride ?? arch.defaultSkin,
            hairId: hs.id,
            hairColor: activeHairColor,
            headwear,
            animTime: elapsed + idx * 0.18,
            baseHeight: zoomedBaseH,
            cx,
            groundY: y0 + cellH * 1.52,
            lightDir: lighting.characterLightDir,
            shadowTint: lighting.characterShadowTint,
            rimColor: lighting.characterRimColor,
            drawShadow: false,
            forceBlink,
          });
          ctx.restore();

          ctx.fillStyle = isSelected ? '#1E1815' : '#4A3A35';
          ctx.font = `${isSelected ? '700' : '600'} ${Math.max(8, Math.min(10, Math.round(cellW * 0.082)))}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          const shortName = hs.label.length > 15 ? hs.label.slice(0, 14) + '…' : hs.label;
          ctx.fillText(shortName, cx, y0 + cellH - 6);
        });
      } else if (viewMode === 'crowd30') {
        // 6x5 live simultaneous rendering of 30 completely unique characters / NPCs!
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
            angle: idx % 3 === 0 ? 'three_quarter' : 'front',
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
        // Detail 1 — crisp full-body view with proportion markers & full hair/hat/expression controls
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
          skinToneOverride: skinOverride ?? arch.defaultSkin,
          hairId: activeHairId,
          hairColor: activeHairColor,
          headwear,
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
    lightingId,
    isTalking,
    arch,
    lighting,
    activeHairId,
    activeHairColor,
    headwear,
    hairTab,
    crowdList,
    selectedCrowdIdx,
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
    } else if (viewMode === 'exp15') {
      const col = Math.min(4, Math.max(0, Math.floor(rx * 5)));
      const row = Math.min(2, Math.max(0, Math.floor(ry * 3)));
      const picked = EXPRESSION_OPTIONS[row * 5 + col];
      if (picked) setExpression(picked.id);
    } else if (viewMode === 'hair20') {
      const col = Math.min(4, Math.max(0, Math.floor(rx * 5)));
      const row = Math.min(3, Math.max(0, Math.floor(ry * 4)));
      const list = hairTab === 'male' ? MALE_HAIR_STYLES : FEMALE_HAIR_STYLES;
      const picked = list[row * 5 + col];
      if (picked) setHairIdOverride(picked.id);
    } else if (viewMode === 'crowd30') {
      const col = Math.min(5, Math.max(0, Math.floor(rx * 6)));
      const row = Math.min(4, Math.max(0, Math.floor(ry * 5)));
      const idx = Math.min(crowdList.length - 1, row * 6 + col);
      setSelectedCrowdIdx(idx);
    }
  };

  const hairListForTab = hairTab === 'male' ? MALE_HAIR_STYLES : FEMALE_HAIR_STYLES;

  return (
    <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start">
        {/* Live Preview Stage */}
        <div className="space-y-2.5">
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#EAE2D7]">
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              className={`block h-[440px] w-full sm:h-[520px] lg:h-[580px] ${
                viewMode !== 'single' ? 'cursor-pointer' : ''
              }`}
            />
            <div className="absolute right-2.5 top-2.5 flex max-w-[calc(100%-20px)] items-center gap-1 overflow-x-auto rounded-lg bg-[#090A0F]/88 p-1">
              {(
                [
                  { id: 'compare9', label: 'Semua 9' },
                  { id: 'single', label: 'Detail 1' },
                  { id: 'exp15', label: '15 Ekspresi' },
                  { id: 'hair20', label: 'Galeri Rambut' },
                  { id: 'crowd30', label: '30+ Variasi' },
                ] as { id: ViewMode; label: string }[]
              ).map((vm) => (
                <button
                  key={vm.id}
                  type="button"
                  onClick={() => setViewMode(vm.id)}
                  className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    viewMode === vm.id
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'text-[#C7CBD6] hover:text-[#F4F3EE]'
                  }`}
                >
                  {vm.label}
                </button>
              ))}
            </div>
          </div>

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
        <div className="space-y-4 rounded-xl border border-white/10 bg-[#11131A] p-4 sm:p-5">
          {/* Smart Variation / NPC Generator when viewing 30+ Crowd */}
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
            <div className="grid max-h-[146px] grid-cols-2 gap-1 overflow-y-auto pr-1">
              {hairListForTab.map((hs) => (
                <button
                  key={hs.id}
                  type="button"
                  onClick={() => setHairIdOverride(hs.id)}
                  className={`min-h-[30px] rounded-md px-2 text-left text-[11px] font-medium transition-colors truncate ${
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

          {/* 15 Expressions + Live Blink & Emotion-Preserving Talk */}
          <div className="border-t border-white/10 pt-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F4F3EE]">15 Ekspresi & Uji Wajah</span>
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
                  className={`min-h-[32px] rounded-md px-1.5 text-[10px] font-medium transition-colors truncate ${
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

          {/* Angle & Pose (including elbow bend / raise / wave / hold) */}
          <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3.5">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">Sudut</span>
              <div className="grid grid-cols-2 gap-1">
                {ANGLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAngle(opt.id)}
                    className={`min-h-[32px] rounded-md px-1 text-[11px] font-medium ${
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
              <div className="grid grid-cols-2 gap-1 max-h-[104px] overflow-y-auto pr-0.5">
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
                  const active = (skinOverride ?? arch.defaultSkin) === st.id;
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
    </section>
  );
};
