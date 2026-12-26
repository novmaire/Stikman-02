import React, { useEffect, useRef, useState } from 'react';
import {
  CHARACTER_ARCHETYPES,
  EXPRESSION_OPTIONS,
  LIGHTING_PRESETS,
  SKIN_TONE_OPTIONS,
  getArchetype,
  getLighting,
} from './catalog';
import { drawV2Character } from './characterRenderer';
import {
  CharacterAngle,
  CharacterExpression,
  CharacterPose,
  CharacterTypeId,
  LightingPresetId,
  SkinToneKey,
} from './types';

const ANGLE_OPTIONS: { id: CharacterAngle; label: string }[] = [
  { id: 'front', label: 'Depan' },
  { id: 'three_quarter', label: '3/4' },
  { id: 'side', label: 'Samping' },
  { id: 'back', label: 'Belakang' },
];

const POSE_OPTIONS: { id: CharacterPose; label: string }[] = [
  { id: 'standing', label: 'Berdiri' },
  { id: 'sitting', label: 'Duduk' },
  { id: 'walking', label: 'Berjalan' },
  { id: 'running', label: 'Berlari' },
];

export const KarakterPreview: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [characterId, setCharacterId] = useState<CharacterTypeId>('male_std');
  const [viewMode, setViewMode] = useState<'single' | 'compare9'>('compare9');
  const [angle, setAngle] = useState<CharacterAngle>('front');
  const [pose, setPose] = useState<CharacterPose>('standing');
  const [expression, setExpression] = useState<CharacterExpression>('netral');
  const [skinOverride, setSkinOverride] = useState<SkinToneKey | null>(null);
  const [lightingId, setLightingId] = useState<LightingPresetId>('pagi');
  const [isTalking, setIsTalking] = useState(false);
  const blinkUntilRef = useRef<number>(0);

  const arch = getArchetype(characterId);
  const lighting = getLighting(lightingId);

  const triggerBlink = () => {
    blinkUntilRef.current = performance.now() + 260;
  };

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(300, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Neutral studio backdrop tailored for inspecting skin tone, bold outlines & facial proportions
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#F3EEE6');
      bgGrad.addColorStop(0.76, '#EAE2D7');
      bgGrad.addColorStop(1, '#DDD3C5');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const elapsed = (now - start) / 1000;
      const forceBlink = now < blinkUntilRef.current;

      if (viewMode === 'compare9') {
        // 3x3 live comparison grid of all 9 characters with unified head shape & distinct faces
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

          // Subtle highlight frame around currently selected character
          if (isSelected) {
            ctx.fillStyle = 'rgba(246, 196, 83, 0.14)';
            ctx.fillRect(x0 + 4, y0 + 4, cellW - 8, cellH - 8);
            ctx.strokeStyle = 'rgba(246, 196, 83, 0.75)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x0 + 4, y0 + 4, cellW - 8, cellH - 8);
          }

          // Subtle cell divider
          ctx.strokeStyle = 'rgba(48, 37, 34, 0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x0 + 10, cellGround);
          ctx.lineTo(x0 + cellW - 10, cellGround);
          ctx.stroke();

          drawV2Character(ctx, {
            characterId: c.id,
            outfitId: 'kaus',
            expression,
            pose,
            angle,
            skinToneOverride: skinOverride ?? c.defaultSkin,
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

          // Crisp short label beneath each character
          ctx.fillStyle = isSelected ? '#1E1815' : '#4A3A35';
          ctx.font = `${isSelected ? '700' : '600'} ${Math.max(10, Math.min(12, Math.round(cellW * 0.082)))}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(c.shortLabel, cx, y0 + cellH - 10);
        });
      } else {
        // Subtle studio horizon & proportion guide hairlines
        const groundY = Math.round(h * 0.86);
        const baseHeight = Math.min(h * 0.67, w * 0.62);

        // Subtle vertical height rule lines (0%, 40% legs, 70% torso, 100% head)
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

        // Ground plane line
        ctx.strokeStyle = 'rgba(48, 37, 34, 0.18)';
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(w, groundY);
        ctx.stroke();

        // Subtle light-direction arrow in top corner
        const [lx, ly] = lighting.characterLightDir;
        const sx = w * 0.5 + lx * (w * 0.34);
        const sy = h * 0.16;
        ctx.fillStyle = 'rgba(246, 196, 83, 0.55)';
        ctx.beginPath();
        ctx.arc(sx, sy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(48, 37, 34, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - lx * 26, sy - ly * 26);
        ctx.stroke();

        // Minimal proportion markers on right edge
        ctx.fillStyle = 'rgba(48, 37, 34, 0.52)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`Kepala ${Math.round(arch.headRatio * 100)}%`, w - 14, groundY - totalH * (arch.legRatio + arch.torsoRatio + arch.headRatio * 0.5) + 3);
        ctx.fillText(`Badan ${Math.round(arch.torsoRatio * 100)}%`, w - 14, groundY - totalH * (arch.legRatio + arch.torsoRatio * 0.5) + 3);
        ctx.fillText(`Kaki ${Math.round(arch.legRatio * 100)}%`, w - 14, groundY - totalH * (arch.legRatio * 0.5) + 3);

        // Draw actual V2 character
        drawV2Character(ctx, {
          characterId,
          outfitId: 'kaus', // Clean neutral garment so body proportions & head stand out
          expression,
          pose,
          angle,
          skinToneOverride: skinOverride ?? arch.defaultSkin,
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
  }, [characterId, viewMode, angle, pose, expression, skinOverride, lightingId, isTalking, arch, lighting]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        {/* Preview Stage — Immediately visible right under navigation */}
        <div className="space-y-2.5">
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#EAE2D7]">
            <canvas
              ref={canvasRef}
              onClick={(e) => {
                if (viewMode !== 'compare9' || !canvasRef.current) return;
                const r = canvasRef.current.getBoundingClientRect();
                const col = Math.min(2, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * 3)));
                const row = Math.min(2, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * 3)));
                const picked = CHARACTER_ARCHETYPES[row * 3 + col];
                if (picked) {
                  setCharacterId(picked.id);
                  setSkinOverride(null);
                }
              }}
              className={`block h-[420px] w-full sm:h-[500px] lg:h-[560px] ${viewMode === 'compare9' ? 'cursor-pointer' : ''}`}
            />
            <div className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-lg bg-[#090A0F]/85 p-1">
              <button
                type="button"
                onClick={() => setViewMode('compare9')}
                className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'compare9'
                    ? 'bg-[#F6C453] text-[#090A0F]'
                    : 'text-[#C7CBD6] hover:text-[#F4F3EE]'
                }`}
              >
                Semua 9
              </button>
              <button
                type="button"
                onClick={() => setViewMode('single')}
                className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'single'
                    ? 'bg-[#F6C453] text-[#090A0F]'
                    : 'text-[#C7CBD6] hover:text-[#F4F3EE]'
                }`}
              >
                Detail 1
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9EA3B3]">
            <span>
              <strong className="font-semibold text-[#F4F3EE]">{arch.label}</strong>
              <span className="mx-1.5" aria-hidden="true">·</span>
              {arch.genderNote}
            </span>
            <span className="font-mono-tabular text-[#D6AE5A]">
              Kepala bulat sedikit oval · 30/30/40 · Tanpa rambut
            </span>
          </div>
        </div>

        {/* Controls Panel */}
        <div className="space-y-5 rounded-xl border border-white/10 bg-[#11131A] p-4 sm:p-5">
          {/* 9 Character Types */}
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
                    onClick={() => {
                      setCharacterId(c.id);
                      setSkinOverride(null);
                    }}
                    className={`min-h-[40px] rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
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

          {/* Angle & Pose */}
          <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
            <div>
              <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Sudut</span>
              <div className="grid grid-cols-2 gap-1.5">
                {ANGLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAngle(opt.id)}
                    className={`min-h-[38px] rounded-lg px-2 text-xs font-medium transition-colors whitespace-nowrap ${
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
              <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Pose</span>
              <div className="grid grid-cols-2 gap-1.5">
                {POSE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPose(opt.id)}
                    className={`min-h-[38px] rounded-lg px-2 text-xs font-medium transition-colors whitespace-nowrap ${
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

          {/* 11 Expressions + Live Blink & Talk Test */}
          <div className="border-t border-white/10 pt-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F4F3EE]">Ekspresi & Uji Wajah</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={triggerBlink}
                  className="min-h-[30px] rounded-md bg-white/8 px-2.5 text-[11px] font-medium text-[#F4F3EE] transition-colors hover:bg-white/15 whitespace-nowrap"
                >
                  Kedip
                </button>
                <button
                  type="button"
                  onClick={() => setIsTalking((prev) => !prev)}
                  className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    isTalking
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/8 text-[#F4F3EE] hover:bg-white/15'
                  }`}
                >
                  {isTalking ? 'Bicara: Aktif' : 'Berbicara'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-3">
              {EXPRESSION_OPTIONS.map((exp) => (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => setExpression(exp.id)}
                  className={`min-h-[38px] rounded-lg px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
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

          {/* Skin Tone & Light Direction */}
          <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
            <div>
              <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Warna Kulit</span>
              <div className="flex gap-1.5">
                {SKIN_TONE_OPTIONS.map((st) => {
                  const active = (skinOverride ?? arch.defaultSkin) === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSkinOverride(st.id)}
                      title={st.label}
                      className={`flex min-h-[38px] flex-1 items-center justify-center rounded-lg border transition-colors ${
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
              <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Arah Cahaya</span>
              <div className="grid grid-cols-2 gap-1">
                {LIGHTING_PRESETS.map((lp) => (
                  <button
                    key={lp.id}
                    type="button"
                    onClick={() => setLightingId(lp.id)}
                    className={`min-h-[34px] rounded-md px-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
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
