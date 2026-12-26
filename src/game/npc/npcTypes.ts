import type { VoiceLanguage } from '../../config/gameConfig';
import type { BoxObstacle } from '../physics/collisionMath';

export type NpcActivityState =
  | 'idle'
  | 'walking'
  | 'running'
  | 'working'
  | 'talking'
  | 'listening'
  | 'greeting'
  | 'shopping'
  | 'sitting'
  | 'eating'
  | 'drinking'
  | 'thinking'
  | 'reacting'
  | 'laughing'
  | 'arguing'
  | 'using_phone'
  | 'resting'
  | 'sleeping'
  | 'scared'
  | 'celebrating'
  | 'returning_home';

export type NpcGestureType =
  | 'none'
  | 'open_palm'
  | 'point'
  | 'nod'
  | 'shake_head'
  | 'shrug'
  | 'arms_crossed'
  | 'hand_on_waist'
  | 'wave'
  | 'thumbs_up'
  | 'namaste'
  | 'talk_cycle'
  | 'pour_tea'
  | 'stir_tea'
  | 'weigh_scale'
  | 'pack_bag'
  | 'use_spanner'
  | 'pump_tyre';

export type NpcExpressionType =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'confused'
  | 'surprised'
  | 'worried'
  | 'laughing';

export type NpcLookTarget = 'player' | 'work' | 'away' | 'partner' | 'vehicle';

export type NpcHeldProp =
  | 'none'
  | 'kettle'
  | 'spoon'
  | 'kulhad'
  | 'rice_packet'
  | 'grocery_bag'
  | 'scale'
  | 'spanner'
  | 'air_pump'
  | 'cloth'
  | 'phone'
  | 'flower_basket';

export type NpcWorkRole =
  | 'chaiwala'
  | 'kirana'
  | 'mechanic'
  | 'vendor'
  | 'priest'
  | 'dhaba'
  | 'station'
  | 'showroom'
  | 'elder'
  | 'citizen'
  | 'enforcer';

export type TimeOfDayPeriod =
  | 'early_morning'
  | 'morning'
  | 'afternoon'
  | 'evening'
  | 'night';

export interface NpcWorkStepSpec {
  id: string;
  label: string;
  hindiLabel: string;
  activity: NpcActivityState;
  gesture: NpcGestureType;
  expression: NpcExpressionType;
  prop: NpcHeldProp;
  lookTarget: NpcLookTarget;
  durationSec: number;
  crouchAmount?: number;
  sfxKind?: 'tea_simmer' | 'cup_clink' | 'scale_weigh' | 'cash_bell' | 'wrench_clank' | 'air_pump';
  mustFinishBeforeInterrupt?: boolean;
}

export interface NpcMemoryEntry {
  npcId: string;
  met: boolean;
  conversations: number;
  lastMetDay: number;
  lastMetHour: number;
  topicsAsked: string[];
  missionsDiscussed: string[];
  boughtChaiCount: number;
  boughtGroceriesCount: number;
  repairedBikeCount: number;
  lastPurchaseLabel?: string;
  relationshipScore: number;
}

export type NpcMemoryMap = Record<string, NpcMemoryEntry>;

export type DialogueChoiceCategory =
  | 'greeting'
  | 'work'
  | 'help'
  | 'mission'
  | 'trade'
  | 'service_chai'
  | 'service_kirana'
  | 'service_repair'
  | 'farewell';

export interface DialogueChoice {
  id: string;
  category: DialogueChoiceCategory;
  label: string;
  hindiLabel: string;
  hinglishLabel: string;
  gesture?: NpcGestureType;
  expression?: NpcExpressionType;
  actionType?:
    | 'respond'
    | 'open_shop'
    | 'open_showroom'
    | 'chai_counter'
    | 'kirana_counter'
    | 'garage_counter'
    | 'close';
}

export function resolveLocalizedLabel(
  item: { label: string; hindiLabel: string; hinglishLabel: string },
  language: VoiceLanguage,
): string {
  if (language === 'hi') return item.hindiLabel;
  if (language === 'hinglish') return item.hinglishLabel;
  return item.label;
}

export interface NpcReactionResult {
  overrideState?: NpcActivityState;
  gesture?: NpcGestureType;
  expression?: NpcExpressionType;
  lookTarget?: NpcLookTarget;
  evadeX: number;
  evadeZ: number;
  durationSec: number;
  reason?: 'horn' | 'sprint_dodge' | 'crash_shock' | 'approach_greet' | 'respect_greet';
}

export interface VehicleProximityPoint {
  id: string;
  x: number;
  z: number;
  speedKmh?: number;
}

export interface NpcNavigationContext {
  obstacles: readonly BoxObstacle[];
  vehicles: readonly VehicleProximityPoint[];
  otherNpcs: ReadonlyArray<{ id: string; x: number; z: number }>;
}
