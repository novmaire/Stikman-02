import { CharacterAngle, CharacterExpression, CharacterTypeId } from './types';

export type AnimClipId =
  | 'A01' | 'A02' | 'A03' | 'A04' | 'A05' | 'A06'
  | 'A07' | 'A08' | 'A09' | 'A10' | 'A11' | 'A12'
  | 'A13' | 'A14' | 'A15' | 'A16' | 'A17' | 'A18'
  | 'A19' | 'A20' | 'A21' | 'A22' | 'A23' | 'A24';

export interface AnimClipDefinition {
  id: AnimClipId;
  name: string;
  description: string;
  duration: number;
  loop: boolean;
  category: 'locomotion' | 'posture' | 'head' | 'gesture';
  hasRootMotion?: boolean;
}

export type ExpressionCodeId =
  | 'E01' | 'E02' | 'E03' | 'E04' | 'E05'
  | 'E06' | 'E07' | 'E08' | 'E09' | 'E10';

export interface ExpressionCodeDefinition {
  id: ExpressionCodeId;
  label: string;
  expression: CharacterExpression;
  description: string;
  recommendedIntensity: number;
}

export type MouthShapeId = 'diam' | 'terbuka' | 'sempit' | 'bulat' | 'gigi' | 'senyum';

export interface ExpressionEffects {
  sweat: boolean;
  tears: boolean;
  blush: boolean;
  tremor: boolean;
  eyesX: boolean;
  dizzy: boolean;
}

export const DEFAULT_EXPRESSION_EFFECTS: ExpressionEffects = {
  sweat: false,
  tears: false,
  blush: false,
  tremor: false,
  eyesX: false,
  dizzy: false,
};

export type InteractionId =
  | 'I01' | 'I02' | 'I03' | 'I04' | 'I05' | 'I06'
  | 'I07' | 'I08' | 'I09' | 'I10' | 'I11' | 'I12';

export type InteractionPropKind =
  | 'none'
  | 'buku'
  | 'ponsel'
  | 'gelas'
  | 'botol'
  | 'sendok'
  | 'piring'
  | 'pena'
  | 'laptop'
  | 'obeng'
  | 'alat_ukur'
  | 'kardus'
  | 'tas_belanja';

export type InteractionPhase =
  | 'pendekatan'
  | 'kontak'
  | 'aksi'
  | 'lepas'
  | 'pemulihan';

export interface InteractionDefinition {
  id: InteractionId;
  name: string;
  props: string[];
  defaultProp: InteractionPropKind;
  compatibleProps: InteractionPropKind[];
  duration: number;
  hand: 'right' | 'left' | 'both' | 'none';
  anchor: string;
  requiresSecondActor?: boolean;
  description: string;
  stateBefore: string;
  stateAfter: string;
}

/** Minimal Data Contract specified in PDF Page 4 */
export interface InteractionActionContract {
  actorId: string;
  clipId: AnimClipId;
  targetId: string;
  start: number;
  end: number;
  hand: 'right' | 'left' | 'both' | 'none';
  anchor: string;
  pose: string;
  contactStart: number;
  contactEnd: number;
  attachmentOwner: string;
  stateBefore: string;
  stateAfter: string;
  currentPhase: InteractionPhase;
  error?: string;
}

export interface ActivePropState {
  assetId: string;
  instanceId: string;
  anchor: string;
  position: [number, number, number];
  orientation: [number, number, number];
  scale: number;
  owner: string;
  state: string;
}

export type DemoSceneId = 'D01' | 'D02' | 'D03' | 'D04' | 'D05' | 'D06';

export interface DemoPropChecklistItem {
  name: string;
  count: number;
  reused: boolean;
}

export interface DemoBeat {
  start: number;
  end: number;
  label: string;
  clips: string;
}

export interface DemoSceneDefinition {
  id: DemoSceneId;
  title: string;
  locationLabel: string;
  duration: number;
  actorsSummary: string;
  passCriteria: string;
  beats: DemoBeat[];
  requiredProps: DemoPropChecklistItem[];
  provenInteractions: InteractionId[];
  provenClips: AnimClipId[];
}

export type StageTabId = 'clips' | 'expressions' | 'interactions' | 'demos' | 'qc';

export interface CharacterHeldProp {
  kind: InteractionPropKind;
  hand: 'right' | 'left' | 'both';
  tilt?: number;
  nearMouth?: boolean;
  openBook?: boolean;
}

export type ArmPoseOverride =
  | 'none'
  | 'pull_door'
  | 'write_desk'
  | 'carry_box'
  | 'push_trolley'
  | 'steer_wheel';

export interface CharacterStageSnapshot {
  characterId: CharacterTypeId;
  angle: CharacterAngle;
  clipId: AnimClipId;
  expression: CharacterExpression;
  pos: [number, number, number];
  visible?: boolean;
  heldProp?: CharacterHeldProp;
  armPoseOverride?: ArmPoseOverride;
  sitOverride?: number;
  lookX?: number;
  lookY?: number;
  isTalking?: boolean;
  mouthShape?: MouthShapeId;
  scaleOverride?: number;
  renderOrderOverride?: number;
}
