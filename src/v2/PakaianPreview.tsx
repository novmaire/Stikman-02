import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CHARACTER_ARCHETYPES,
  HEADWEAR_OPTIONS,
  OUTFIT_CATEGORIES,
  OUTFIT_COLLECTION,
  POSE_OPTIONS,
  SENIOR_FEMALE_COLOR_VARIANTS,
  SENIOR_MALE_COLOR_VARIANTS,
  getArchetype,
  getArchetypeGender,
  getOutfit,
  isOutfitCompatible,
} from './catalog';
import { drawV2Character } from './characterRenderer';
import {
  CharacterAngle,
  CharacterPose,
  CharacterTypeId,
  HeadwearId,
  OutfitCategoryId,
  OutfitDefinition,
  OutfitGenderCategory,
  OutfitId,
} from './types';

const ANGLES: { id: CharacterAngle; label: string }[] = [
  { id: 'three_quarter_left', label: '3/4 Left' },
  { id: 'front', label: 'Front' },
  { id: 'three_quarter_right', label: '3/4 Right' },
];

const SLEEVE_COMPARE_IDS: OutfitId[] = [
  'kemeja',
  'dokter',
  'piyama',
  'jas_kantor',
  'hoodie',
  'kaus',
];

const GENDER_FILTER_OPTIONS: { id: 'all' | OutfitGenderCategory; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'male', label: 'Laki-laki' },
  { id: 'female', label: 'Perempuan' },
  { id: 'unisex', label: 'Unisex' },
];

export const PakaianPreview: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [characterId, setCharacterId] = useState<CharacterTypeId>('male_std');
  const [genderFilter, setGenderFilter] = useState<'all' | OutfitGenderCategory>('all');
  const [categoryId, setCategoryId] = useState<OutfitCategoryId>('usia');
  const [outfitId, setOutfitId] = useState<OutfitId>('pakaian_lansia');
  const [angle, setAngle] = useState<CharacterAngle>('front');
  const [pose, setPose] = useState<CharacterPose>('standing');
  const [headwear, setHeadwear] = useState<HeadwearId>('none');
  const [viewMode, setViewMode] = useState<'single' | 'sleeves'>('single');
  const [seniorMaleVariantId, setSeniorMaleVariantId] = useState<string>('krem');
  const [seniorFemaleVariantId, setSeniorFemaleVariantId] = useState<string>('mawar');
  const [schoolBottomChoice, setSchoolBottomChoice] = useState<'auto' | 'pleated_skirt' | 'trousers'>('auto');

  const arch = getArchetype(characterId);
  const archGender = getArchetypeGender(characterId);
  const outfit = getOutfit(outfitId);

  const genderCounts = useMemo(() => {
    const counts = { all: OUTFIT_COLLECTION.length, male: 0, female: 0, unisex: 0 };
    for (const o of OUTFIT_COLLECTION) {
      counts[o.genderCategory] += 1;
    }
    return counts;
  }, []);

  const visibleOutfits = useMemo(() => {
    return OUTFIT_COLLECTION.filter((o) => {
      if (o.category !== categoryId) return false;
      if (genderFilter !== 'all' && o.genderCategory !== genderFilter) return false;
      return true;
    });
  }, [categoryId, genderFilter]);

  const activeVariantOverride = useMemo(() => {
    if (outfitId === 'pakaian_lansia') {
      const v = SENIOR_MALE_COLOR_VARIANTS.find((x) => x.id === seniorMaleVariantId) ?? SENIOR_MALE_COLOR_VARIANTS[0];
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
    if (outfitId === 'pakaian_lansia_wanita') {
      const v = SENIOR_FEMALE_COLOR_VARIANTS.find((x) => x.id === seniorFemaleVariantId) ?? SENIOR_FEMALE_COLOR_VARIANTS[0];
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
  }, [outfitId, seniorMaleVariantId, seniorFemaleVariantId]);

  const canToggleSchoolBottom =
    (outfitId === 'seragam_sekolah_perempuan' || outfitId === 'seragam_sekolah') &&
    archGender !== 'male';

  const resolvedBottomOverride: OutfitDefinition['bottomType'] | undefined = useMemo(() => {
    if (!canToggleSchoolBottom || schoolBottomChoice === 'auto') return undefined;
    return schoolBottomChoice;
  }, [canToggleSchoolBottom, schoolBottomChoice]);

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
          const tag =
            item.sleeveLength === 'long'
              ? 'Lengan Panjang'
              : item.sleeveLength === 'rolled'
              ? 'Lengan Gulung'
              : 'Lengan Pendek';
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
          outfitColorOverride: activeVariantOverride.outfitColorOverride,
          shoeColorOverride: activeVariantOverride.shoeColorOverride,
          bottomOverride: resolvedBottomOverride,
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
  }, [
    characterId,
    outfitId,
    angle,
    pose,
    headwear,
    viewMode,
    activeVariantOverride,
    resolvedBottomOverride,
  ]);

  const handleSelectCharacter = (nextId: CharacterTypeId) => {
    setCharacterId(nextId);
    setSchoolBottomChoice('auto');
    if (!isOutfitCompatible(outfitId, nextId)) {
      const nextArch = getArchetype(nextId);
      const fallbackOutfit = getOutfit(nextArch.defaultOutfit);
      setOutfitId(fallbackOutfit.id);
      setCategoryId(fallbackOutfit.category);
    }
  };

  const handleSelectCategory = (cat: OutfitCategoryId) => {
    setCategoryId(cat);
    const matching = OUTFIT_COLLECTION.filter(
      (o) => o.category === cat && (genderFilter === 'all' || o.genderCategory === genderFilter)
    );
    const compatibleFirst = matching.find((o) => isOutfitCompatible(o.id, characterId));
    if (compatibleFirst) {
      setOutfitId(compatibleFirst.id);
    } else if (matching[0]) {
      setOutfitId(matching[0].id);
    }
    setSchoolBottomChoice('auto');
  };

  const handleSelectGenderFilter = (g: 'all' | OutfitGenderCategory) => {
    setGenderFilter(g);
    const matchingInCat = OUTFIT_COLLECTION.filter(
      (o) => o.category === categoryId && (g === 'all' || o.genderCategory === g)
    );
    if (matchingInCat.length > 0) {
      const currentStillValid = matchingInCat.some((o) => o.id === outfitId);
      if (!currentStillValid) {
        const comp = matchingInCat.find((o) => isOutfitCompatible(o.id, characterId));
        setOutfitId((comp ?? matchingInCat[0]).id);
      }
    }
  };

  const handleSelectOutfit = (item: OutfitDefinition) => {
    setOutfitId(item.id);
    setSchoolBottomChoice('auto');
    // Auto-switch archetype if user picks a strictly incompatible gender/age outfit so preview stays sensible
    if (!isOutfitCompatible(item.id, characterId)) {
      const bestArch = CHARACTER_ARCHETYPES.find((c) => isOutfitCompatible(item.id, c.id));
      if (bestArch) setCharacterId(bestArch.id);
    }
  };

  const genderLabel =
    outfit.genderCategory === 'male'
      ? 'Laki-laki'
      : outfit.genderCategory === 'female'
      ? 'Perempuan'
      : 'Unisex';

  return (
    <section className="mx-auto max-w-7xl px-3 py-3 sm:px-6 sm:py-4 lg:px-8">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start lg:gap-5">
        {/* Live Preview Stage */}
        <div className="min-w-0 space-y-2.5">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#11131A] p-1">
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`min-h-[34px] flex-1 rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                viewMode === 'single' ? 'bg-[#F6C453] text-[#090A0F]' : 'text-[#C7CBD6] hover:bg-white/5 hover:text-[#F4F3EE]'
              }`}
            >
              Detail 1
            </button>
            <button
              type="button"
              onClick={() => setViewMode('sleeves')}
              className={`min-h-[34px] flex-1 rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                viewMode === 'sleeves' ? 'bg-[#F6C453] text-[#090A0F]' : 'text-[#C7CBD6] hover:bg-white/5 hover:text-[#F4F3EE]'
              }`}
            >
              Uji Manset (6)
            </button>
          </div>
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#E0D9CC]">
            <canvas
              ref={canvasRef}
              className="block h-[390px] w-full sm:h-[490px] lg:h-[560px]"
            />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F4F3EE]">{outfit.label}</h2>
              <span className="text-xs text-[#9EA3B3]">
                {arch.label} · {genderLabel} · Lengan: {outfit.sleeveLength}
              </span>
            </div>
            <p className="text-xs text-[#9EA3B3]">{outfit.summary}</p>
            <p className="text-xs text-[#D6AE5A]">{outfit.details.join(' · ')}</p>
          </div>
        </div>

        {/* Controls */}
        <div className="min-w-0 space-y-4 rounded-xl border border-white/10 bg-[#11131A] p-4 sm:p-5">
          {/* Gender Category Filter */}
          <div>
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Kategori Kompatibilitas</span>
            <div className="grid grid-cols-4 gap-1">
              {GENDER_FILTER_OPTIONS.map((gf) => (
                <button
                  key={gf.id}
                  type="button"
                  onClick={() => handleSelectGenderFilter(gf.id)}
                  className={`min-h-[34px] rounded-lg px-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    genderFilter === gf.id
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  {gf.label} ({genderCounts[gf.id]})
                </button>
              ))}
            </div>
          </div>

          {/* Functional Category */}
          <div className="border-t border-white/10 pt-3.5">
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

          {/* Outfit List */}
          <div className="border-t border-white/10 pt-3.5">
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Pilih Pakaian</span>
            {visibleOutfits.length === 0 ? (
              <p className="rounded-lg bg-white/5 px-3 py-2.5 text-xs text-[#9EA3B3]">
                Tidak ada pakaian kategori {GENDER_FILTER_OPTIONS.find((x) => x.id === genderFilter)?.label} di kelompok ini.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {visibleOutfits.map((item) => {
                  const compatible = isOutfitCompatible(item.id, characterId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectOutfit(item)}
                      className={`flex min-h-[42px] items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium leading-tight transition-colors ${
                        outfitId === item.id
                          ? 'bg-[#F6C453] text-[#090A0F]'
                          : compatible
                          ? 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                          : 'bg-white/[0.03] text-[#8E94A6] hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/25"
                        style={{ backgroundColor: item.topColor }}
                      />
                      <span className="min-w-0 flex-1">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Senior Male / Female Color Alternatives */}
          {(outfitId === 'pakaian_lansia' || outfitId === 'pakaian_lansia_wanita') && (
            <div className="border-t border-white/10 pt-3.5">
              <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">
                {outfitId === 'pakaian_lansia'
                  ? 'Alternatif Warna Cardigan Lansia'
                  : 'Alternatif Warna Busana Lansia'}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(outfitId === 'pakaian_lansia'
                  ? SENIOR_MALE_COLOR_VARIANTS
                  : SENIOR_FEMALE_COLOR_VARIANTS
                ).map((v) => {
                  const active =
                    (outfitId === 'pakaian_lansia' ? seniorMaleVariantId : seniorFemaleVariantId) === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() =>
                        outfitId === 'pakaian_lansia'
                          ? setSeniorMaleVariantId(v.id)
                          : setSeniorFemaleVariantId(v.id)
                      }
                      className={`flex min-h-[36px] items-center gap-2 rounded-lg border px-2.5 text-left text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#F6C453] bg-[#F6C453]/15 text-[#F4F3EE]'
                          : 'border-white/10 bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-black/30"
                        style={{ backgroundColor: v.topColor }}
                      />
                      <span>{v.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Rok / Celana toggle for female school uniform */}
          {canToggleSchoolBottom && (
            <div className="border-t border-white/10 pt-3.5">
              <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Bawahan Seragam Sekolah</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSchoolBottomChoice('pleated_skirt')}
                  className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold ${
                    schoolBottomChoice === 'pleated_skirt' || schoolBottomChoice === 'auto'
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  Rok Lipit
                </button>
                <button
                  type="button"
                  onClick={() => setSchoolBottomChoice('trousers')}
                  className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold ${
                    schoolBottomChoice === 'trousers'
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  Celana Panjang
                </button>
              </div>
            </div>
          )}

          {/* Headwear test */}
          <div className="border-t border-white/10 pt-3.5">
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Aksesori Kepala (Opsional)</span>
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

          {/* Character Compatibility Test */}
          <div className="border-t border-white/10 pt-3.5">
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Uji pada Karakter</span>
            <div className="grid grid-cols-3 gap-1.5">
              {CHARACTER_ARCHETYPES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectCharacter(c.id)}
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

          {/* Angle & Pose */}
          <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3.5">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#F4F3EE]">Orientasi</span>
              <div className="grid grid-cols-3 gap-1">
                {ANGLES.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAngle(a.id)}
                    className={`min-h-[34px] rounded-md px-1 text-[10px] font-medium whitespace-nowrap ${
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
              <div className="grid max-h-[112px] grid-cols-2 gap-1 overflow-y-auto pr-0.5">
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
