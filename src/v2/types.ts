export type CharacterTypeId =
  | 'male_std'
  | 'female_std'
  | 'male_adult'
  | 'female_adult'
  | 'boy'
  | 'girl'
  | 'adult_neutral'
  | 'senior_male'
  | 'senior_female';

export type SkinToneKey = 'light' | 'medium' | 'dark';

export type HeadShape = 'round' | 'oval' | 'rounded_square';

export type EyeStyle = 'dot' | 'oval' | 'almond' | 'narrow' | 'wide';

export type BrowStyle = 'thick_flat' | 'soft_arch' | 'angled' | 'bushy' | 'thin_high';

export type CharacterAngle = 'front' | 'three_quarter_left' | 'three_quarter_right';

export type CharacterPose =
  | 'standing'
  | 'sitting'
  | 'walking'
  | 'running'
  | 'elbow_bend'
  | 'raise_hand'
  | 'wave'
  | 'hold_item';

export type CharacterExpression =
  | 'netral'
  | 'senang'
  | 'marah'
  | 'sedih'
  | 'terkejut'
  | 'berbicara'
  | 'takut'
  | 'kesal'
  | 'mengantuk'
  | 'malu'
  | 'bingung'
  | 'kaget_ringan'
  | 'sinis'
  | 'senyum_tipis'
  | 'menangis_ringan'
  | 'menangis'
  // Legacy aliases kept for backwards compatibility
  | 'bahagia'
  | 'panik'
  | 'tertawa';

export type HairCategory = 'male' | 'female' | 'unisex';

export type MaleHairId =
  | 'm_pendek_natural'
  | 'm_belah_tengah'
  | 'm_belah_samping'
  | 'm_poni_pendek'
  | 'm_bergelombang'
  | 'm_cepak'
  | 'm_messy'
  | 'm_undercut'
  | 'm_french_crop'
  | 'm_crew_cut'
  | 'm_comma'
  | 'm_quiff'
  | 'm_slick_back'
  | 'm_keriting_pendek'
  | 'm_keriting_tebal'
  | 'm_medium'
  | 'm_panjang'
  | 'm_menipis'
  | 'm_garis_mundur'
  | 'botak';

export type FemaleHairId =
  | 'f_panjang_lurus'
  | 'f_panjang_bergelombang'
  | 'f_panjang_berlayer'
  | 'f_sebahu_lurus'
  | 'f_sebahu_bergelombang'
  | 'f_bob_pendek'
  | 'f_long_bob'
  | 'f_pixie_cut'
  | 'f_poni_rata'
  | 'f_poni_samping'
  | 'f_curtain_bangs'
  | 'f_kuncir_kuda_tinggi'
  | 'f_kuncir_kuda_rendah'
  | 'f_kuncir_dua'
  | 'f_kepang_satu'
  | 'f_kepang_dua'
  | 'f_sanggul_tinggi'
  | 'f_sanggul_rendah'
  | 'f_half_up'
  | 'f_keriting';

export type HairStyleId = MaleHairId | FemaleHairId;

export type HeadwearId =
  | 'none'
  | 'cap'
  | 'helm'
  | 'tudung'
  | 'mahkota'
  | 'beanie'
  | 'headband';

export type NpcLocationId =
  | 'sekolah'
  | 'kantor'
  | 'rumah_sakit'
  | 'jalan_perkotaan'
  | 'pusat_perbelanjaan'
  | 'restoran'
  | 'keluarga';

export interface HairStyleDefinition {
  id: HairStyleId;
  label: string;
  group: 'male' | 'female';
  hasSecondaryMotion?: boolean;
  /** Whether crown hair bulk is clipped/hidden by partial hats */
  crownHeight?: number;
}

export interface HairColorOption {
  id: string;
  label: string;
  hex: string;
}

export interface CharacterIdentity {
  id: string;
  name: string;
  archetypeId: CharacterTypeId;
  gender: 'male' | 'female' | 'neutral';
  age: number;
  skinTone: SkinToneKey;
  eyeSizeScale: number;
  browThicknessScale: number;
  hairId: HairStyleId;
  hairColor: string;
  heightVariance: number;
  torsoWidthVariance: number;
  outfitId: OutfitId;
  outfitColorOverride?: {
    topColor: string;
    topShade: string;
    topHighlight: string;
    bottomColor?: string;
    accentColor?: string;
  };
  shoeColorOverride?: string;
  headwear: HeadwearId;
  expression: CharacterExpression;
  pose: CharacterPose;
  profession: string;
  role: string;
  location: NpcLocationId | 'umum';
}

export type OutfitCategoryId =
  | 'rumah_kasual'
  | 'kerja_formal'
  | 'pendidikan'
  | 'profesi'
  | 'aktivitas_cuaca'
  | 'usia';

export type OutfitGenderCategory = 'male' | 'female' | 'unisex';

export type OutfitId =
  | 'piyama'
  | 'kaus'
  | 'hoodie'
  | 'sweater'
  | 'kemeja'
  | 'jas_kantor'
  | 'blus'
  | 'formal'
  | 'seragam_sekolah'
  | 'seragam_sekolah_laki'
  | 'seragam_sekolah_perempuan'
  | 'seragam_guru'
  | 'dokter'
  | 'perawat'
  | 'polisi'
  | 'koki'
  | 'olahraga'
  | 'jas_hujan'
  | 'musim_dingin'
  | 'pakaian_lansia'
  | 'pakaian_lansia_wanita'
  // 20 dedicated female outfits
  | 'f_tunik_kasual'
  | 'f_cardigan_rajut'
  | 'f_dress_santai'
  | 'f_kemeja_oversize'
  | 'f_sweater_turtleneck'
  | 'f_blazer_kantor'
  | 'f_gaun_formal'
  | 'f_kebaya_modern'
  | 'f_seragam_sma'
  | 'f_seragam_pramuka'
  | 'f_outfit_kuliah'
  | 'f_dokter_wanita'
  | 'f_guru_wanita'
  | 'f_chef_wanita'
  | 'f_olahraga_jogging'
  | 'f_olahraga_tenis'
  | 'f_daster_rumah'
  | 'f_piyama_wanita'
  | 'f_kebaya_harian_lansia'
  | 'f_jaket_rajut_lansia';

export type EnvironmentId =
  | 'kamar_tidur'
  | 'ruang_keluarga'
  | 'sekolah'
  | 'kantor'
  | 'jalan_perkotaan';

export type LightingPresetId = 'pagi' | 'siang' | 'sore' | 'malam';

export type CameraPresetId =
  | 'tiga_perempat'
  | 'wide'
  | 'full_body'
  | 'medium'
  | 'depan'
  | 'samping'
  | 'high_angle'
  | 'low_angle';

export type AppTabId = 'karakter' | 'pakaian' | 'lingkungan' | 'uji_animasi' | 'episode';

export interface CharacterArchetype {
  id: CharacterTypeId;
  label: string;
  shortLabel: string;
  ageGroup: 'Anak' | 'Standar' | 'Dewasa' | 'Lansia';
  genderNote: string;
  headShape: HeadShape;
  /** Multiplier relative to standard character height (1.0) */
  heightScale: number;
  /** Head ratio of total height (~0.30) */
  headRatio: number;
  /** Torso ratio of total height (~0.30) */
  torsoRatio: number;
  /** Leg ratio of total height (~0.40) */
  legRatio: number;
  /** Head width as fraction of head height (0.85 - 1.0) */
  headWidthRatio: number;
  /** Torso width as fraction of head width (0.65 - 0.85) */
  torsoWidthRatio: number;
  /** Limb stroke as fraction of head width (0.03 - 0.05) */
  limbWidthRatio: number;
  /** Hand radius as fraction of head width (0.04 - 0.06 -> diameter 8-12%) */
  handDiameterRatio: number;
  defaultSkin: SkinToneKey;
  eyeStyle: EyeStyle;
  eyeSpacing: number; // multiplier of headWidth
  eyeSize: number; // multiplier
  browStyle: BrowStyle;
  browThickness: number; // multiplier
  browTilt: number; // radians baseline tilt
  showNose: boolean;
  hasSeparateBrows: boolean;
  lidStyle: 'flat_male' | 'curved_female' | 'open_child' | 'soft_neutral';
  eyelashes?: 'none' | 'short_soft' | 'sweeping_female';
  mouthStyle: 'simple' | 'feminine' | 'child_innocent' | 'neutral_balanced';
  mouthWidth: number; // multiplier
  shoulderSlope: number; // 0 = broad square, 0.25 = relaxed round
  postureLean: number; // subtle forward bend (radians), e.g., senior
  wrinkles: boolean;
  glasses?: boolean;
  defaultOutfit: OutfitId;
  defaultHairId: HairStyleId;
  defaultHairColor: string;
}

export interface OutfitDefinition {
  id: OutfitId;
  label: string;
  category: OutfitCategoryId;
  genderCategory: OutfitGenderCategory;
  ageGroups: CharacterArchetype['ageGroup'][];
  summary: string;
  details: string[];
  topColor: string;
  topShade: string;
  topHighlight: string;
  accentColor: string;
  bottomColor: string;
  shoeColor: string;
  collar: 'none' | 'crew' | 'vneck' | 'polo' | 'shirt' | 'lapel' | 'hood' | 'scarf' | 'peter_pan' | 'double_breast' | 'mandarin' | 'turtleneck' | 'sweetheart' | 'boat' | 'wrap_kebaya';
  bottomType: 'trousers' | 'shorts' | 'skirt' | 'long_skirt' | 'pajama_pants' | 'pleated_skirt' | 'slacks' | 'leggings';
  sleeveLength: 'short' | 'mid' | 'long' | 'rolled';
  buttons: number;
  hasBelt: boolean;
  hasPockets: boolean;
  hasStitching: boolean;
  hasCuffs: boolean;
  texture: 'none' | 'stripe' | 'knit' | 'plaid' | 'quilt' | 'gloss' | 'floral' | 'batik' | 'polka';
  hat?: 'none' | 'police_cap' | 'chef_toque' | 'nurse_cap' | 'beanie' | 'rain_hood' | 'flat_cap';
  accessory?: 'none' | 'tie' | 'stethoscope' | 'badge' | 'apron' | 'lanyard' | 'cane' | 'watch' | 'headband' | 'clipboard';
  glossy?: boolean;
  coatLong?: boolean;
  cardiganLayered?: boolean;
  dressFlare?: boolean;
  vestLayered?: boolean;
  neckScarf?: boolean;
  zipFront?: boolean;
  sashBow?: boolean;
}

export interface EnvironmentDefinition {
  id: EnvironmentId;
  code: string;
  label: string;
  description: string;
  requiredProps: string[];
  defaultCamera: CameraPresetId;
}

export interface LightingDefinition {
  id: LightingPresetId;
  label: string;
  description: string;
  keyColor: string;
  keyIntensity: number;
  sunPos: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  bgColor: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  windowGlowColor: string;
  windowGlowIntensity: number;
  lampIntensity: number;
  shadowAlpha: number;
  characterLightDir: [number, number]; // normalized screen-space x,y light source
  characterRimColor: string;
  characterShadowTint: string;
  characterTint: string;
  characterTintAlpha: number;
}

export interface CameraPresetDefinition {
  id: CameraPresetId;
  label: string;
  shortLabel: string;
}
