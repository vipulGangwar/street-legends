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
  ix: number;
  iz: number;
  x: number;
  z: number;
}

export interface BuildingFootprint {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: string;
}

export interface LandmarkDef {
  id: string;
  name: string;
  shortLabel: string;
  x: number;
  z: number;
  color: string;
}

export type VehicleKind = 'coupe' | 'convertible' | 'muscle' | 'sedan' | 'suv' | 'taxi' | 'police' | 'bike';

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
  district: string;
  health: number;
  maxHealth: number;
  stamina: number;
  cash: number;
  wantedStars: number;
  evading: boolean;
  evadeProgress: number;
  inVehicle: boolean;
  nearVehicle: boolean;
  vehicleName: string;
  speedKmh: number;
  gear: string;
  bustedProgress: number;
  prompt: string | null;
  toast: string | null;
  muted: boolean;
  showAiLabels: boolean;
  touchControlsEnabled: boolean;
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
  landmarks: LandmarkDef[];
  mission: {
    title: string;
    targetName: string;
    distanceM: number;
    timeLeft: number;
    reward: number;
    targetX: number;
    targetZ: number;
    missionNumber: number;
  } | null;
  debugLabels: DebugLabel[];
}
