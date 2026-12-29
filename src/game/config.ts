import { VehicleKind } from './types';

// Grid layout: 6x6 city blocks surrounded by roads, plus Oceanfront beach strip on +X side
export const GRID_BLOCKS = 6;
export const BLOCK_SIZE = 50; // buildable block + sidewalks
export const ROAD_WIDTH = 16; // 2 lanes + shoulders
export const SIDEWALK_WIDTH = 4;
export const CELL_STRIDE = BLOCK_SIZE + ROAD_WIDTH; // 66m per grid cell
export const HALF_CITY = (GRID_BLOCKS * CELL_STRIDE + ROAD_WIDTH) / 2;

export const CITY_MIN_X = -HALF_CITY;
export const CITY_MAX_X = HALF_CITY;
export const CITY_MIN_Z = -HALF_CITY;
export const CITY_MAX_Z = HALF_CITY;

// Beach and Ocean lie east (+X) of the last city road
export const BEACH_START_X = CITY_MAX_X;
export const BEACH_WIDTH = 44;
export const OCEAN_START_X = BEACH_START_X + BEACH_WIDTH;
export const OCEAN_WIDTH = 180;

// World outer bounds for vehicles/player
export const WORLD_MIN_X = CITY_MIN_X - 24;
export const WORLD_MAX_X = BEACH_START_X + BEACH_WIDTH - 4;
export const WORLD_MIN_Z = CITY_MIN_Z - 24;
export const WORLD_MAX_Z = CITY_MAX_Z + 24;

// Lane offset from road center (right-hand traffic)
export const LANE_OFFSET = 3.8;

// Sunny Vice City / Miami Art Deco pastel palette
export const PALETTE = {
  skyTop: 0x2f8be6,
  skyHorizon: 0xffd2b8,
  fog: 0xffe0c8,
  sun: 0xfff3d6,
  asphalt: 0x2c303a,
  asphaltShoulder: 0x3b404d,
  sidewalk: 0xd9d2c5,
  sidewalkCurb: 0xbcb4a4,
  sand: 0xf4deb0,
  waterShallow: 0x22d1cf,
  waterDeep: 0x0b7ea8,
  grass: 0x5ab86b,
  palmTrunk: 0x8b6240,
  palmLeaf: 0x2fa84f,
  palmLeafAlt: 0x43c160,
  yellowLine: 0xf5c542,
  whiteLine: 0xf4f4f0,
  buildings: [
    '#ff9ebc', // coral pink
    '#8ee6df', // aqua turquoise
    '#ffe596', // butter yellow
    '#f8efe6', // warm cream
    '#a3e8c4', // mint green
    '#ffb996', // sunset peach
    '#9bd3ff', // sky blue
    '#e7b8ff', // soft lavender
    '#fff4d2', // vanilla art deco
    '#f59f94', // flamingo salmon
  ],
  awnings: ['#ff4f9a', '#19c2d1', '#ff922b', '#22b8cf', '#ff6b6b', '#51cf66'],
  neonTrim: [0xff4fa3, 0x33f0ff, 0xffe066, 0x5ef0a8],
};

export interface VehicleSpec {
  name: string;
  length: number;
  width: number;
  height: number;
  maxSpeed: number; // m/s (~ * 3.6 for km/h)
  accel: number;
  brake: number;
  turnRate: number;
  grip: number;
  mass: number;
  colors: number[];
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  coupe: {
    name: 'Vice Coupe',
    length: 4.5,
    width: 2.05,
    height: 1.28,
    maxSpeed: 38,
    accel: 24,
    brake: 32,
    turnRate: 2.75,
    grip: 7.5,
    mass: 1.2,
    colors: [0xff4f9a, 0x2ad9e8, 0xffd43b, 0xff6b35, 0xf8f9fa],
  },
  convertible: {
    name: 'Ocean Cabrio',
    length: 4.6,
    width: 2.02,
    height: 1.15,
    maxSpeed: 36,
    accel: 22,
    brake: 30,
    turnRate: 2.85,
    grip: 7.2,
    mass: 1.15,
    colors: [0x29e3d7, 0xff70a6, 0xffffff, 0xffd166],
  },
  muscle: {
    name: 'Miami Muscle',
    length: 4.85,
    width: 2.15,
    height: 1.32,
    maxSpeed: 39,
    accel: 27,
    brake: 28,
    turnRate: 2.5,
    grip: 6.1,
    mass: 1.5,
    colors: [0xff5c33, 0x1c2541, 0x4cc9f0, 0xe63946, 0xf4a261],
  },
  sedan: {
    name: 'Coral Sedan',
    length: 4.6,
    width: 1.98,
    height: 1.48,
    maxSpeed: 29,
    accel: 17,
    brake: 26,
    turnRate: 2.45,
    grip: 7.8,
    mass: 1.35,
    colors: [0x8ecae6, 0xe9c46a, 0xf4f1de, 0x81b29a, 0xe07a5f],
  },
  suv: {
    name: 'Bay Runner SUV',
    length: 4.95,
    width: 2.18,
    height: 1.88,
    maxSpeed: 28,
    accel: 16,
    brake: 24,
    turnRate: 2.2,
    grip: 7.0,
    mass: 2.1,
    colors: [0x264653, 0xf4f4f4, 0x457b9d, 0xd4a373, 0x606c38],
  },
  taxi: {
    name: 'Metro Cab',
    length: 4.65,
    width: 2.0,
    height: 1.52,
    maxSpeed: 30,
    accel: 18,
    brake: 26,
    turnRate: 2.5,
    grip: 7.6,
    mass: 1.4,
    colors: [0xffcc22],
  },
  police: {
    name: 'VCPD Cruiser',
    length: 4.8,
    width: 2.1,
    height: 1.5,
    maxSpeed: 36,
    accel: 23,
    brake: 32,
    turnRate: 2.7,
    grip: 8.2,
    mass: 1.7,
    colors: [0xf7f9fc],
  },
};

export function roadCenterCoord(gridIndex: number): number {
  return CITY_MIN_X + ROAD_WIDTH / 2 + gridIndex * CELL_STRIDE;
}

export function blockCenterCoord(blockIndex: number): number {
  return CITY_MIN_X + ROAD_WIDTH + BLOCK_SIZE / 2 + blockIndex * CELL_STRIDE;
}
