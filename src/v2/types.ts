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

export type CharacterAngle = 'front' | 'three_quarter' | 'side' | 'back';

export type CharacterPose = 'standing' | 'sitting' | 'walking' | 'running';

export type CharacterExpression =
  | 'netral'
  | 'bahagia'
  | 'sedih'
  | 'marah'
  | 'kesal'
  | 'takut'
  | 'terkejut'
  | 'bingung'
  | 'mengantuk'
  | 'panik'
  | 'tertawa';

export type OutfitCategoryId =
  | 'rumah_kasual'
  | 'kerja_formal'
  | 'pendidikan'
  | 'profesi'
  | 'aktivitas_cuaca'
  | 'usia';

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
  | 'seragam_guru'
  | 'dokter'
  | 'perawat'
  | 'polisi'
  | 'koki'
  | 'olahraga'
  | 'jas_hujan'
  | 'musim_dingin'
  | 'pakaian_lansia';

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
}

export interface OutfitDefinition {
  id: OutfitId;
  label: string;
  category: OutfitCategoryId;
  summary: string;
  details: string[];
  topColor: string;
  topShade: string;
  topHighlight: string;
  accentColor: string;
  bottomColor: string;
  shoeColor: string;
  collar: 'none' | 'crew' | 'vneck' | 'polo' | 'shirt' | 'lapel' | 'hood' | 'scarf' | 'peter_pan' | 'double_breast' | 'mandarin';
  bottomType: 'trousers' | 'shorts' | 'skirt' | 'pajama_pants' | 'pleated_skirt' | 'slacks' | 'leggings';
  sleeveLength: 'short' | 'mid' | 'long' | 'rolled';
  buttons: number;
  hasBelt: boolean;
  hasPockets: boolean;
  hasStitching: boolean;
  hasCuffs: boolean;
  texture: 'none' | 'stripe' | 'knit' | 'plaid' | 'quilt' | 'gloss';
  hat?: 'none' | 'police_cap' | 'chef_toque' | 'nurse_cap' | 'beanie' | 'rain_hood' | 'flat_cap';
  accessory?: 'none' | 'tie' | 'stethoscope' | 'badge' | 'apron' | 'lanyard' | 'cane' | 'watch' | 'headband' | 'clipboard';
  glossy?: boolean;
  coatLong?: boolean;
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
