import * as THREE from 'three';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  kind?: 'building' | 'prop' | 'water';
}

export interface RoadNode {
  id: number;
  ix: number; // grid intersection x index
  iz: number; // grid intersection z index
  x: number;
  z: number;
}

export interface SidewalkCorner {
  x: number;
  z: number;
  bx: number;
  bz: number;
}

export interface BuildingFootprint {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: string;
}

export type VehicleKind = 'coupe' | 'convertible' | 'muscle' | 'sedan' | 'suv' | 'taxi' | 'police';

export type NPCState = 'WANDER' | 'CROSS_ROAD' | 'FLEE' | 'CURIOUS' | 'CONFRONT' | 'STUNNED';

export type NPCPersonality = 'cautious' | 'bold' | 'curious' | 'aggressive';

export type TrafficAIState = 'CRUISE' | 'YIELD' | 'BRAKE' | 'PANIC';

export type PoliceAIState = 'PATROL' | 'CHASE' | 'INTERCEPT' | 'SEARCH';

export type GameMode = 'TITLE' | 'PLAYING' | 'BUSTED' | 'WASTED';

export interface DebugLabel {
  worldPos: THREE.Vector3;
  text: string;
  color: string;
}

export interface HudSnapshot {
  mode: GameMode;
  health: number;
  maxHealth: number;
  stamina: number;
  cash: number;
  wantedStars: number;
  evading: boolean;
  evadeProgress: number; // 0..1
  inVehicle: boolean;
  vehicleName: string;
  speedKmh: number;
  gear: string;
  bustedProgress: number; // 0..1
  prompt: string | null;
  toast: string | null;
  muted: boolean;
  showAiLabels: boolean;
  activePoliceCount: number;
  npcStats: {
    fleeing: number;
    curious: number;
    confronting: number;
    total: number;
  };
  playerPos: { x: number; z: number; heading: number };
  trafficBlips: Array<{ x: number; z: number; heading: number }>;
  policeBlips: Array<{ x: number; z: number; heading: number; chasing: boolean }>;
  npcBlips: Array<{ x: number; z: number; state: NPCState }>;
  debugLabels: DebugLabel[];
}
