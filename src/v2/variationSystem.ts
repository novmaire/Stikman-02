import {
  FEMALE_HAIR_STYLES,
  HAIR_COLORS,
  MALE_HAIR_STYLES,
  SENIOR_FEMALE_COLOR_VARIANTS,
  SENIOR_MALE_COLOR_VARIANTS,
  getOutfit,
  isOutfitCompatible,
} from './catalog';
import { deriveShadePalette } from './hairRenderer';
import {
  CharacterExpression,
  CharacterIdentity,
  CharacterPose,
  CharacterTypeId,
  HairStyleId,
  HeadwearId,
  NpcLocationId,
  OutfitId,
  SkinToneKey,
} from './types';

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

const MALE_NAMES = [
  'Budi', 'Andi', 'Raka', 'Dimas', 'Fajar', 'Hendra', 'Yoga', 'Arif', 'Rizal', 'Gilang',
  'Bagus', 'Eko', 'Dwi', 'Taufik', 'Ilham', 'Wahyu', 'Agus', 'Bambang', 'Satria', 'Rendra',
  'Farhan', 'Daffa', 'Bima', 'Bayu', 'Aditya', 'Reza', 'Surya', 'Kurnia', 'Nugroho', 'Haris',
];

const FEMALE_NAMES = [
  'Naya', 'Sari', 'Rina', 'Dewi', 'Putri', 'Citra', 'Ayu', 'Tania', 'Lestari', 'Ratna',
  'Maya', 'Nadia', 'Wulan', 'Fitri', 'Kartika', 'Dina', 'Bella', 'Sinta', 'Hana', 'Amel',
  'Intan', 'Mega', 'Vina', 'Laras', 'Tiara', 'Zahra', 'Kirana', 'Aulia', 'Nisa', 'Yanti',
];

const TOP_COLOR_PALETTE = [
  '#4F6D8A', '#738F77', '#B56B45', '#C99B58', '#6D5C7B', '#487B85',
  '#B85E5C', '#5C6672', '#8C7A65', '#42607D', '#9B6F52', '#647C5E',
  '#3A4A5E', '#A87D56', '#7A5450', '#587A7C', '#C48A6A', '#4B5563',
];

const BOTTOM_COLOR_PALETTE = [
  '#2E3440', '#3C434E', '#4B453F', '#324154', '#5A5046', '#2B313B',
];

const SHOE_COLOR_PALETTE = [
  '#2B211C', '#4A3428', '#5E5852', '#33363E', '#754C35',
];

const SKIN_TONES: readonly SkinToneKey[] = ['light', 'medium', 'dark'];

const DEFAULT_EXPRESSIONS: readonly CharacterExpression[] = [
  'netral', 'senang', 'senyum_tipis', 'berbicara', 'bingung', 'kaget_ringan', 'kesal',
];

const DEFAULT_POSES: readonly CharacterPose[] = [
  'standing', 'walking', 'wave', 'elbow_bend', 'hold_item',
];

export const NPC_LOCATION_OPTIONS: { id: NpcLocationId | 'semua'; label: string }[] = [
  { id: 'semua', label: 'Semua Variasi (30+)' },
  { id: 'sekolah', label: 'Sekolah' },
  { id: 'kantor', label: 'Kantor' },
  { id: 'rumah_sakit', label: 'Rumah Sakit' },
  { id: 'jalan_perkotaan', label: 'Jalan Perkotaan' },
  { id: 'pusat_perbelanjaan', label: 'Pusat Perbelanjaan' },
  { id: 'restoran', label: 'Restoran' },
  { id: 'keluarga', label: 'Keluarga' },
];

interface RoleTemplate {
  role: string;
  profession: string;
  archetypes: CharacterTypeId[];
  outfits: OutfitId[];
  /** Explicit role-justified headwear only (NO random accessories!) */
  headwear: HeadwearId;
  /** Optional modest tudung probability strictly for female characters where natural */
  allowTudung?: boolean;
  allowTintShift?: boolean;
  ageRange: [number, number];
}

const LOCATION_ROLES: Record<NpcLocationId, RoleTemplate[]> = {
  sekolah: [
    { role: 'Siswa', profession: 'Pelajar', archetypes: ['boy'], outfits: ['seragam_sekolah_laki'], headwear: 'none', allowTintShift: false, ageRange: [8, 16] },
    { role: 'Siswi', profession: 'Pelajar', archetypes: ['girl'], outfits: ['seragam_sekolah_perempuan', 'f_seragam_sma', 'f_seragam_pramuka'], headwear: 'none', allowTudung: true, allowTintShift: false, ageRange: [8, 17] },
    { role: 'Mahasiswi', profession: 'Pelajar', archetypes: ['female_std'], outfits: ['f_outfit_kuliah', 'f_cardigan_rajut', 'f_kemeja_oversize'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [18, 23] },
    { role: 'Guru', profession: 'Pendidik', archetypes: ['male_adult', 'female_adult', 'senior_male', 'senior_female'], outfits: ['seragam_guru', 'f_guru_wanita', 'kemeja', 'blus'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [26, 58] },
    { role: 'Petugas Sekolah', profession: 'Staf Sekolah', archetypes: ['male_std', 'male_adult'], outfits: ['kemeja', 'kaus'], headwear: 'none', allowTintShift: true, ageRange: [25, 50] },
  ],
  kantor: [
    { role: 'Pegawai', profession: 'Staf Kantor', archetypes: ['male_std', 'female_std', 'adult_neutral'], outfits: ['kemeja', 'blus', 'sweater', 'f_blazer_kantor', 'f_kemeja_oversize', 'f_sweater_turtleneck'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [22, 38] },
    { role: 'Manajer', profession: 'Manajemen', archetypes: ['male_adult', 'female_adult'], outfits: ['jas_kantor', 'f_blazer_kantor', 'f_gaun_formal', 'blus', 'kemeja'], headwear: 'none', allowTintShift: true, ageRange: [32, 48] },
    { role: 'Direktur', profession: 'Eksekutif', archetypes: ['male_adult', 'senior_male', 'senior_female'], outfits: ['formal', 'jas_kantor', 'f_blazer_kantor', 'f_kebaya_modern', 'blus'], headwear: 'none', allowTintShift: true, ageRange: [42, 62] },
    { role: 'Resepsionis', profession: 'Layanan Tamu', archetypes: ['female_std', 'female_adult'], outfits: ['blus', 'f_blazer_kantor', 'f_kebaya_modern', 'kemeja'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [21, 32] },
  ],
  rumah_sakit: [
    { role: 'Dokter', profession: 'Medis', archetypes: ['male_adult', 'female_adult', 'senior_male'], outfits: ['dokter', 'f_dokter_wanita'], headwear: 'none', allowTintShift: false, ageRange: [28, 60] },
    { role: 'Perawat', profession: 'Keperawatan', archetypes: ['female_std', 'female_adult', 'male_std'], outfits: ['perawat'], headwear: 'none', allowTintShift: false, ageRange: [22, 42] },
    { role: 'Pasien', profession: 'Pasien', archetypes: ['boy', 'girl', 'senior_male', 'senior_female', 'adult_neutral'], outfits: ['piyama', 'f_piyama_wanita', 'f_daster_rumah', 'kaus', 'pakaian_lansia', 'pakaian_lansia_wanita', 'f_kebaya_harian_lansia', 'f_jaket_rajut_lansia'], headwear: 'none', allowTintShift: true, ageRange: [8, 74] },
    { role: 'Pengunjung', profession: 'Tamu RS', archetypes: ['male_std', 'female_std', 'male_adult', 'female_adult'], outfits: ['kaus', 'hoodie', 'sweater', 'blus', 'f_tunik_kasual', 'f_cardigan_rajut', 'f_dress_santai'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [19, 55] },
  ],
  jalan_perkotaan: [
    { role: 'Pejalan Kaki', profession: 'Warga', archetypes: ['male_std', 'female_std', 'adult_neutral', 'senior_female', 'senior_male', 'boy', 'girl'], outfits: ['kaus', 'hoodie', 'sweater', 'kemeja', 'blus', 'olahraga', 'f_tunik_kasual', 'f_dress_santai', 'f_kemeja_oversize', 'f_olahraga_jogging', 'f_olahraga_tenis', 'f_outfit_kuliah', 'pakaian_lansia', 'pakaian_lansia_wanita', 'f_jaket_rajut_lansia'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [9, 68] },
    { role: 'Pengendara', profession: 'Pengemudi', archetypes: ['male_std', 'male_adult', 'female_std'], outfits: ['hoodie', 'jas_hujan', 'musim_dingin', 'kaus', 'f_sweater_turtleneck'], headwear: 'helm', allowTintShift: true, ageRange: [19, 46] },
    { role: 'Pedagang', profession: 'Wirausaha', archetypes: ['male_adult', 'female_adult', 'senior_male', 'senior_female'], outfits: ['kaus', 'koki', 'f_chef_wanita', 'kemeja', 'f_tunik_kasual', 'pakaian_lansia', 'pakaian_lansia_wanita', 'f_kebaya_harian_lansia'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [28, 66] },
    { role: 'Petugas Keamanan', profession: 'Keamanan', archetypes: ['male_adult', 'adult_neutral'], outfits: ['polisi'], headwear: 'none', allowTintShift: false, ageRange: [24, 48] },
  ],
  pusat_perbelanjaan: [
    { role: 'Pengunjung', profession: 'Tamu Mal', archetypes: ['male_std', 'female_std', 'boy', 'girl', 'adult_neutral'], outfits: ['kaus', 'hoodie', 'sweater', 'blus', 'f_dress_santai', 'f_cardigan_rajut', 'f_kemeja_oversize', 'f_outfit_kuliah', 'f_olahraga_tenis'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [10, 48] },
    { role: 'Kasir', profession: 'Staf Ritel', archetypes: ['female_std', 'male_std'], outfits: ['kemeja', 'blus', 'f_tunik_kasual'], headwear: 'none', allowTintShift: true, ageRange: [20, 32] },
    { role: 'Pelanggan', profession: 'Pembeli', archetypes: ['female_adult', 'male_adult', 'senior_female', 'senior_male'], outfits: ['sweater', 'jas_kantor', 'f_gaun_formal', 'f_kebaya_modern', 'f_sweater_turtleneck', 'pakaian_lansia', 'pakaian_lansia_wanita', 'f_kebaya_harian_lansia', 'f_jaket_rajut_lansia', 'blus'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [28, 70] },
    { role: 'Penjaga Toko', profession: 'Staf Toko', archetypes: ['male_std', 'female_std', 'adult_neutral'], outfits: ['kaus', 'kemeja', 'hoodie', 'f_kemeja_oversize'], headwear: 'none', allowTintShift: true, ageRange: [20, 36] },
  ],
  restoran: [
    { role: 'Koki', profession: 'Juru Masak', archetypes: ['male_adult', 'female_adult', 'senior_male'], outfits: ['koki', 'f_chef_wanita'], headwear: 'none', allowTintShift: false, ageRange: [26, 56] },
    { role: 'Pelayan', profession: 'Pramusaji', archetypes: ['male_std', 'female_std', 'adult_neutral'], outfits: ['kemeja', 'blus', 'f_chef_wanita'], headwear: 'none', allowTintShift: true, ageRange: [19, 34] },
    { role: 'Kasir', profession: 'Staf Kasir', archetypes: ['female_std', 'male_std'], outfits: ['kemeja', 'sweater', 'f_cardigan_rajut'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [20, 30] },
    { role: 'Pelanggan', profession: 'Tamu Resto', archetypes: ['male_adult', 'female_adult', 'boy', 'girl', 'senior_male', 'senior_female'], outfits: ['kaus', 'sweater', 'blus', 'jas_kantor', 'f_gaun_formal', 'f_dress_santai', 'f_kebaya_modern', 'f_olahraga_jogging', 'pakaian_lansia', 'pakaian_lansia_wanita', 'f_jaket_rajut_lansia'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [8, 72] },
  ],
  keluarga: [
    { role: 'Ayah', profession: 'Orang Tua', archetypes: ['male_adult', 'male_std'], outfits: ['kemeja', 'kaus', 'sweater', 'piyama'], headwear: 'none', allowTintShift: true, ageRange: [30, 50] },
    { role: 'Ibu', profession: 'Orang Tua', archetypes: ['female_adult', 'female_std'], outfits: ['blus', 'sweater', 'f_daster_rumah', 'f_piyama_wanita', 'f_tunik_kasual', 'f_cardigan_rajut'], headwear: 'none', allowTudung: true, allowTintShift: true, ageRange: [28, 48] },
    { role: 'Anak', profession: 'Anak', archetypes: ['boy', 'girl'], outfits: ['kaus', 'seragam_sekolah_laki', 'seragam_sekolah_perempuan', 'f_seragam_sma', 'f_seragam_pramuka', 'hoodie', 'piyama', 'f_piyama_wanita'], headwear: 'none', allowTintShift: true, ageRange: [6, 16] },
    { role: 'Lansia', profession: 'Kakek / Nenek', archetypes: ['senior_male', 'senior_female'], outfits: ['pakaian_lansia', 'pakaian_lansia_wanita', 'f_kebaya_harian_lansia', 'f_jaket_rajut_lansia', 'sweater'], headwear: 'none', allowTintShift: true, ageRange: [62, 78] },
  ],
};

function archetypeGender(id: CharacterTypeId): 'male' | 'female' | 'neutral' {
  if (id === 'female_std' || id === 'female_adult' || id === 'girl' || id === 'senior_female') {
    return 'female';
  }
  if (id === 'adult_neutral') return 'neutral';
  return 'male';
}

function pickHairForGender(
  rng: () => number,
  gender: 'male' | 'female' | 'neutral',
  archId: CharacterTypeId
): HairStyleId {
  if (archId === 'senior_male') {
    return pick(rng, ['m_menipis', 'm_garis_mundur', 'botak', 'm_cepak', 'm_belah_samping'] as const);
  }
  if (archId === 'senior_female') {
    return pick(rng, ['f_sanggul_tinggi', 'f_sanggul_rendah', 'f_bob_pendek', 'f_pixie_cut'] as const);
  }
  if (gender === 'female') {
    return pick(rng, FEMALE_HAIR_STYLES).id;
  }
  if (gender === 'male') {
    return pick(rng, MALE_HAIR_STYLES).id;
  }
  return pick(rng, [...MALE_HAIR_STYLES, ...FEMALE_HAIR_STYLES.slice(0, 6)]).id;
}

function pickHairColorForAge(rng: () => number, archId: CharacterTypeId): string {
  if (archId === 'senior_male' || archId === 'senior_female') {
    return pick(rng, ['#929295', '#9A9A9E', '#B5B0AC', '#D5D3D6']);
  }
  return pick(rng, HAIR_COLORS).hex;
}

function pickCompatibleOutfit(
  rng: () => number,
  candidates: OutfitId[],
  archId: CharacterTypeId
): OutfitId {
  const valid = candidates.filter((oid) => isOutfitCompatible(oid, archId));
  if (valid.length > 0) return pick(rng, valid);
  if (archId === 'senior_female') return 'pakaian_lansia_wanita';
  if (archId === 'senior_male') return 'pakaian_lansia';
  if (archId === 'boy') return 'seragam_sekolah_laki';
  if (archId === 'girl') return 'seragam_sekolah_perempuan';
  return 'kaus';
}

/**
 * Generates a deterministic, visually unique cast of characters / NPCs
 * enforcing strict gender/age/profession outfit compatibility and NO random headwear.
 */
export function generateCharacterCrowd(
  location: NpcLocationId | 'semua',
  count = 30,
  seed = 101
): CharacterIdentity[] {
  const rng = createRng(seed);
  const usedSignatures = new Set<string>();
  const usedNames = new Set<string>();
  const results: CharacterIdentity[] = [];

  const allLocations = Object.keys(LOCATION_ROLES) as NpcLocationId[];

  for (let i = 0; i < count; i++) {
    let chosen: CharacterIdentity | null = null;
    const locId: NpcLocationId = location === 'semua' ? allLocations[i % allLocations.length] : location;
    const roles = LOCATION_ROLES[locId];
    const roleTpl = roles[i % roles.length];

    for (let attempt = 0; attempt < 24; attempt++) {
      const archId = pick(rng, roleTpl.archetypes);
      const gender = archetypeGender(archId);
      const hairId = pickHairForGender(rng, gender, archId);
      const hairColor = pickHairColorForAge(rng, archId);
      const outfitId = pickCompatibleOutfit(rng, roleTpl.outfits, archId);
      const skinTone = pick(rng, SKIN_TONES);

      const baseOutfit = getOutfit(outfitId);
      // Strict headwear rules: only assign role-required headwear (helm for motorist),
      // optional modest tudung for female non-hat outfits; NEVER random caps/beanies!
      let headwear: HeadwearId = roleTpl.headwear;
      if (
        headwear === 'none' &&
        roleTpl.allowTudung &&
        gender === 'female' &&
        (!baseOutfit.hat || baseOutfit.hat === 'none') &&
        archId !== 'senior_female' &&
        rng() < 0.22
      ) {
        headwear = 'tudung';
      }

      // Apply authentic color palettes for senior outfits
      let outfitColorOverride: CharacterIdentity['outfitColorOverride'] = undefined;
      let shoeColorOverride: string | undefined = undefined;
      let topKey = baseOutfit.topColor;

      if (outfitId === 'pakaian_lansia') {
        const v = pick(rng, SENIOR_MALE_COLOR_VARIANTS);
        outfitColorOverride = {
          topColor: v.topColor,
          topShade: v.topShade,
          topHighlight: v.topHighlight,
          bottomColor: v.bottomColor,
          accentColor: v.accentColor,
        };
        shoeColorOverride = v.shoeColor;
        topKey = v.topColor;
      } else if (outfitId === 'pakaian_lansia_wanita') {
        const v = pick(rng, SENIOR_FEMALE_COLOR_VARIANTS);
        outfitColorOverride = {
          topColor: v.topColor,
          topShade: v.topShade,
          topHighlight: v.topHighlight,
          bottomColor: v.bottomColor,
          accentColor: v.accentColor,
        };
        shoeColorOverride = v.shoeColor;
        topKey = v.topColor;
      } else if (roleTpl.allowTintShift !== false && rng() > 0.22) {
        const topHex = pick(rng, TOP_COLOR_PALETTE);
        outfitColorOverride = {
          ...deriveShadePalette(topHex),
          bottomColor: pick(rng, BOTTOM_COLOR_PALETTE),
        };
        shoeColorOverride = rng() > 0.45 ? pick(rng, SHOE_COLOR_PALETTE) : undefined;
        topKey = topHex;
      }

      const signature = `${archId}|${hairId}|${hairColor}|${outfitId}|${topKey}|${skinTone}`;

      if (!usedSignatures.has(signature) || attempt === 23) {
        usedSignatures.add(signature);

        const pool = gender === 'female' ? FEMALE_NAMES : MALE_NAMES;
        let name = pick(rng, pool);
        if (usedNames.has(name)) {
          name = `${name} ${i + 1}`;
        }
        usedNames.add(name);

        const [minAge, maxAge] = roleTpl.ageRange;
        const age = Math.round(minAge + rng() * (maxAge - minAge));

        chosen = {
          id: `${locId}-${seed}-${String(i + 1).padStart(2, '0')}`,
          name,
          archetypeId: archId,
          gender,
          age,
          skinTone,
          eyeSizeScale: 0.92 + rng() * 0.16,
          browThicknessScale: 0.9 + rng() * 0.22,
          hairId,
          hairColor,
          heightVariance: 0.95 + rng() * 0.1,
          torsoWidthVariance: 0.94 + rng() * 0.12,
          outfitId,
          outfitColorOverride,
          shoeColorOverride,
          headwear,
          expression: pick(rng, DEFAULT_EXPRESSIONS),
          pose: pick(rng, DEFAULT_POSES),
          profession: roleTpl.profession,
          role: roleTpl.role,
          location: locId,
        };
        break;
      }
    }

    if (chosen) results.push(chosen);
  }

  return results;
}
