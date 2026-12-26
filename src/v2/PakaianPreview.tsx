import React, { useEffect, useRef, useState } from 'react';
import {
  CHARACTER_ARCHETYPES,
  HEADWEAR_OPTIONS,
  OUTFIT_CATEGORIES,
  OUTFIT_COLLECTION,
  POSE_OPTIONS,
  getArchetype,
  getOutfit,
} from './catalog';
import { drawV2Character } from './characterRenderer';
import {
  CharacterAngle,
  CharacterPose,
  CharacterTypeId,
  HeadwearId,
  OutfitCategoryId,
  OutfitId,
} from './types';

const ANGLES: { id: CharacterAngle; label: string }[] = [
  { id: 'front', label: 'Depan' },
  { id: 'three_quarter', label: '3/4' },
  { id: 'side', label: 'Samping' },
  { id: 'back', label: 'Belakang' },
];

const SLEEVE_COMPARE_IDS: OutfitId[] = [
  'kemeja',
  'dokter',
  'piyama',
  'jas_kantor',
  'hoodie',
  'kaus',
];

export const PakaianPreview: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [characterId, setCharacterId] = useState<CharacterTypeId>('male_std');
  const [categoryId, setCategoryId] = useState<OutfitCategoryId>('profesi');
  const [outfitId, setOutfitId] = useState<OutfitId>('dokter');
  const [angle, setAngle] = useState<CharacterAngle>('front');
  const [pose, setPose] = useState<CharacterPose>('standing');
  const [headwear, setHeadwear] = useState<HeadwearId>('none');
  const [viewMode, setViewMode] = useState<'single' | 'sleeves'>('single');

  const arch = getArchetype(characterId);
  const outfit = getOutfit(outfitId);
  const visibleOutfits = OUTFIT_COLLECTION.filter((o) => o.category === categoryId);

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

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#EBE6DD');
      bg.addColorStop(0.78, '#E0D9CC');
      bg.addColorStop(1, '#CFC7B8');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const elapsed = (now - start) / 1000;

      if (viewMode === 'sleeves') {
        const cols = 3;
        const rows = 2;
        const cellW = w / cols;
        const cellH = h / rows;

        SLEEVE_COMPARE_IDS.forEach((oid, idx) => {
          const item = getOutfit(oid);
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const x0 = col * cellW;
          const y0 = row * cellH;
          const cx = x0 + cellW * 0.5;
          const groundY = y0 + cellH * 0.82;
          const isSelected = oid === outfitId;

          if (isSelected) {
            ctx.fillStyle = 'rgba(246, 196, 83, 0.14)';
            ctx.fillRect(x0 + 4, y0 + 4, cellW - 8, cellH - 8);
            ctx.strokeStyle = 'rgba(246, 196, 83, 0.85)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x0 + 4, y0 + 4, cellW - 8, cellH - 8);
          } else {
            ctx.strokeStyle = 'rgba(48, 37, 34, 0.08)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x0 + 4, y0 + 4, cellW - 8, cellH - 8);
          }

          drawV2Character(ctx, {
            characterId,
            outfitId: oid,
            expression: 'senyum_tipis',
            pose,
            angle,
            headwear,
            animTime: elapsed + idx * 0.2,
            baseHeight: Math.min(cellH * 0.65, cellW * 0.72),
            cx,
            groundY,
            lightDir: [0.68, -0.58],
            drawShadow: true,
          });

          ctx.fillStyle = '#2B211C';
          ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          const tag = item.sleeveLength === 'long' ? 'Lengan Panjang' : item.sleeveLength === 'rolled' ? 'Lengan Gulung' : 'Lengan Pendek';
          ctx.fillText(`${item.label} (${tag})`, cx, y0 + cellH - 10);
        });
      } else {
        const groundY = Math.round(h * 0.87);
        const baseHeight = Math.min(h * 0.69, w * 0.62);

        ctx.strokeStyle = 'rgba(48, 37, 34, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(w, groundY);
        ctx.stroke();

        drawV2Character(ctx, {
          characterId,
          outfitId,
          expression: 'senang',
          pose,
          angle,
          headwear,
          animTime: elapsed,
          baseHeight,
          cx: w * 0.5,
          groundY,
          lightDir: [0.68, -0.58],
          drawShadow: true,
        });
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [characterId, outfitId, angle, pose, headwear, viewMode]);

  const handleSelectCategory = (cat: OutfitCategoryId) => {
    setCategoryId(cat);
    const first = OUTFIT_COLLECTION.find((o) => o.category === cat);
    if (first) setOutfitId(first.id);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        {/* Live Preview Stage */}
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#E0D9CC]">
            <canvas
              ref={canvasRef}
              className="block h-[380px] w-full sm:h-[480px] lg:h-[560px]"
            />
            <div className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-lg bg-[#090A0F]/88 p-1">
              <button
                type="button"
                onClick={() => setViewMode('single')}
                className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-medium whitespace-nowrap ${
                  viewMode === 'single' ? 'bg-[#F6C453] text-[#090A0F]' : 'text-[#C7CBD6] hover:text-[#F4F3EE]'
                }`}
              >
                Detail 1
              </button>
              <button
                type="button"
                onClick={() => setViewMode('sleeves')}
                className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-medium whitespace-nowrap ${
                  viewMode === 'sleeves' ? 'bg-[#F6C453] text-[#090A0F]' : 'text-[#C7CBD6] hover:text-[#F4F3EE]'
                }`}
              >
                Uji Manset (6)
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F4F3EE]">{outfit.label}</h2>
              <span className="text-xs text-[#9EA3B3]">{arch.label} · Lengan: {outfit.sleeveLength}</span>
            </div>
            <p className="text-xs text-[#9EA3B3]">{outfit.summary}</p>
            <p className="text-xs text-[#D6AE5A]">{outfit.details.join(' · ')}</p>
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-4 rounded-xl border border-white/10 bg-[#11131A] p-4 sm:p-5">
          <div>
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Kategori Busana</span>
            <div className="grid grid-cols-2 gap-1.5">
              {OUTFIT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`min-h-[36px] rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                    categoryId === cat.id
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/10 pt-3.5">
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Pilih Pakaian</span>
            <div className="grid grid-cols-2 gap-1.5">
              {visibleOutfits.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setOutfitId(item.id)}
                  className={`flex min-h-[40px] items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium transition-colors ${
                    outfitId === item.id
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/25"
                    style={{ backgroundColor: item.topColor }}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/10 pt-3.5">
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Aksesori Kepala (Uji Rambut)</span>
            <div className="flex flex-wrap gap-1.5">
              {HEADWEAR_OPTIONS.map((hw) => (
                <button
                  key={hw.id}
                  type="button"
                  onClick={() => setHeadwear(hw.id)}
                  className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-medium ${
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

          <div className="border-t border-white/10 pt-3.5">
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Uji pada Karakter</span>
            <div className="grid grid-cols-3 gap-1.5">
              {CHARACTER_ARCHETYPES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCharacterId(c.id)}
                  className={`min-h-[36px] rounded-lg px-2 text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
                    characterId === c.id
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  {c.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3.5">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">Sudut</span>
              <div className="grid grid-cols-2 gap-1">
                {ANGLES.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAngle(a.id)}
                    className={`min-h-[34px] rounded-md text-[11px] font-medium ${
                      angle === a.id
                        ? 'bg-[#F6C453] text-[#090A0F]'
                        : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">Pose & Uji Tangan</span>
              <div className="grid grid-cols-2 gap-1 max-h-[112px] overflow-y-auto pr-0.5">
                {POSE_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPose(p.id)}
                    className={`min-h-[30px] rounded-md px-1 text-[10px] font-medium truncate ${
                      pose === p.id
                        ? 'bg-[#F6C453] text-[#090A0F]'
                        : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                    }`}
                  >
                    {p.label}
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
