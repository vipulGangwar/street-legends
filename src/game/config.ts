import { VehicleKind } from './types';

// Bareilly city layout: 6x6 blocks covering iconic areas + Ramganga River on east (+X) + Railway line on south (+Z)
export const GRID_BLOCKS = 6;
export const BLOCK_SIZE = 50;
export const ROAD_WIDTH = 16;
export const SIDEWALK_WIDTH = 4;
export const CELL_STRIDE = BLOCK_SIZE + ROAD_WIDTH; // 66m
export const HALF_CITY = (GRID_BLOCKS * CELL_STRIDE + ROAD_WIDTH) / 2;

export const CITY_MIN_X = -HALF_CITY;
export const CITY_MAX_X = HALF_CITY;
export const CITY_MIN_Z = -HALF_CITY;
export const CITY_MAX_Z = HALF_CITY;

// Ramganga River & Ghat lie east (+X)
export const BEACH_START_X = CITY_MAX_X; // sandy riverbank / ghat strip
export const BEACH_WIDTH = 38;
export const OCEAN_START_X = BEACH_START_X + BEACH_WIDTH; // Ramganga river water
export const OCEAN_WIDTH = 140;

// World outer bounds for player/vehicles
export const WORLD_MIN_X = CITY_MIN_X - 24;
export const WORLD_MAX_X = BEACH_START_X + BEACH_WIDTH - 4;
export const WORLD_MIN_Z = CITY_MIN_Z - 24;
export const WORLD_MAX_Z = CITY_MAX_Z + 28;

// Lane offset from road center (left-hand Indian driving feel)
export const LANE_OFFSET = 3.8;

// Warm golden North Indian (Bareilly) afternoon palette
export const PALETTE = {
  skyTop: 0x3b7dd8,
  skyHorizon: 0xffd7a8,
  fog: 0xffe4c4,
  sun: 0xfff0cc,
  asphalt: 0x2f333c,
  asphaltShoulder: 0x454952,
  sidewalk: 0xcfc4b0,
  sidewalkCurb: 0xa89b86,
  sand: 0xdcc59a, // Ramganga sandy riverbank
  waterShallow: 0x2b9eb3,
  waterDeep: 0x16697a,
  grass: 0x5aa357,
  treeTrunk: 0x6f4e37,
  treeLeaf: 0x2e8b3c,
  treeLeafAlt: 0x44a850,
  yellowLine: 0xf5c542,
  whiteLine: 0xf2f0ea,
  buildings: [
    '#f2e3c6', // warm sandstone cream
    '#f4b393', // terracotta peach
    '#f6d58e', // marigold yellow
    '#e8b9ab', // dusty rose
    '#b8d8d0', // soft sage mint
    '#f8efe2', // limewash white
    '#d9b58f', // ochre clay
    '#c8d8f0', // pale sky plaster
    '#f2c6a0', // saffron cream
    '#d7c4e0', // soft mauve
  ],
  awnings: ['#ff7b00', '#e63946', '#2a9d8f', '#f4a261', '#1d3557', '#d62828'],
  neonTrim: [0xff9933, 0xffd166, 0x2ec4b6, 0xff5c8a],
};

export interface VehicleSpec {
  name: string;
  length: number;
  width: number;
  height: number;
  maxSpeed: number;
  accel: number;
  brake: number;
  turnRate: number;
  grip: number;
  mass: number;
  colors: number[];
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  coupe: {
    name: 'Bareilly GT',
    length: 4.5,
    width: 2.05,
    height: 1.28,
    maxSpeed: 38,
    accel: 24,
    brake: 32,
    turnRate: 2.75,
    grip: 7.5,
    mass: 1.2,
    colors: [0xff6b00, 0x1d3557, 0xffd166, 0xe63946, 0xf8f9fa],
  },
  convertible: {
    name: 'Civil Lines Cabrio',
    length: 4.6,
    width: 2.02,
    height: 1.15,
    maxSpeed: 36,
    accel: 22,
    brake: 30,
    turnRate: 2.85,
    grip: 7.2,
    mass: 1.15,
    colors: [0x2a9d8f, 0xf72585, 0xffffff, 0xffbe0b],
  },
  muscle: {
    name: 'NH-24 Cruiser',
    length: 4.85,
    width: 2.15,
    height: 1.32,
    maxSpeed: 39,
    accel: 27,
    brake: 28,
    turnRate: 2.5,
    grip: 6.1,
    mass: 1.5,
    colors: [0xd62828, 0x1b263b, 0xff9f1c, 0x3a86ff],
  },
  sedan: {
    name: 'Rohilkhand Sedan',
    length: 4.6,
    width: 1.98,
    height: 1.48,
    maxSpeed: 29,
    accel: 17,
    brake: 26,
    turnRate: 2.45,
    grip: 7.8,
    mass: 1.35,
    colors: [0xe9c46a, 0xf4f1de, 0x81b29a, 0x457b9d, 0xe07a5f],
  },
  suv: {
    name: 'Mahindra Thar 4x4',
    length: 4.15,
    width: 1.92,
    height: 1.92,
    maxSpeed: 32,
    accel: 21,
    brake: 28,
    turnRate: 2.55,
    grip: 7.4,
    mass: 1.95,
    colors: [0x1b263b, 0x9b2226, 0x222222, 0xf4f4f4, 0x3a5a40],
  },
  bike: {
    name: 'Royal Enfield 350',
    length: 2.25,
    width: 0.88,
    height: 1.18,
    maxSpeed: 35,
    accel: 28,
    brake: 32,
    turnRate: 3.45,
    grip: 8.6,
    mass: 0.45,
    colors: [0x111318, 0x7f1d1d, 0x2d4a3e, 0xd4a373],
  },
  taxi: {
    name: 'Bareilly Auto',
    length: 3.1,
    width: 1.48,
    height: 1.72,
    maxSpeed: 24,
    accel: 19,
    brake: 28,
    turnRate: 3.3,
    grip: 8.4,
    mass: 0.72,
    colors: [0x0f7a44],
  },
  police: {
    name: 'UP Police 112',
    length: 4.8,
    width: 2.1,
    height: 1.55,
    maxSpeed: 36,
    accel: 23,
    brake: 32,
    turnRate: 2.7,
    grip: 8.2,
    mass: 1.75,
    colors: [0xf7f9fc],
  },
};

export function roadCenterCoord(gridIndex: number): number {
  return CITY_MIN_X + ROAD_WIDTH / 2 + gridIndex * CELL_STRIDE;
}

export function blockCenterCoord(blockIndex: number): number {
  return CITY_MIN_X + ROAD_WIDTH + BLOCK_SIZE / 2 + blockIndex * CELL_STRIDE;
}

export function getBareillyDistrict(x: number, z: number): string {
  if (x > BEACH_START_X - 4) return 'Ramganga Ghat';
  const bx = Math.floor((x - CITY_MIN_X) / CELL_STRIDE);
  const bz = Math.floor((z - CITY_MIN_Z) / CELL_STRIDE);

  if (bx <= 1 && bz <= 2) return 'Jhumka Tiraha';
  if (bx <= 1 && bz >= 3 && bz <= 4) return 'Alakhnath Temple';
  if (bx >= 2 && bx <= 3 && bz <= 1) return 'DD Puram';
  if (bx >= 4 && bz <= 1) return 'Phoenix Mall · Pilibhit Rd';
  if (bx >= 2 && bx <= 3 && bz >= 2 && bz <= 3) return 'Civil Lines · Gandhi Udyan';
  if (bx >= 4 && bz >= 2 && bz <= 3) return 'Kutubkhana Bazaar';
  if (bx >= 2 && bx <= 3 && bz >= 4) return 'Bareilly Junction';
  if (bx >= 4 && bz >= 4) return 'Bareilly Cantt';
  if (bz >= 5) return 'Station Road';
  return 'Chowki Chauraha';
}
