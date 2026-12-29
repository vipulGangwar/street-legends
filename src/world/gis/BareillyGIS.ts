export interface GeoCoord {
  lat: number;
  lon: number;
}

export interface BareillyPlace extends GeoCoord {
  id: string;
  name: string;
  category: 'landmark' | 'neighbourhood' | 'road' | 'station' | 'river';
}

// Origin anchor near central Bareilly (Civil Lines / Chowki Chauraha)
export const BAREILLY_ORIGIN: GeoCoord = {
  lat: 28.367,
  lon: 79.4304,
};

const METERS_PER_DEG_LAT = 110820;
const METERS_PER_DEG_LON = 111320 * Math.cos((BAREILLY_ORIGIN.lat * Math.PI) / 180);

/**
 * Converts real WGS84 GPS coordinates to local game world coordinates (meters).
 * +X = East, -Z = North (Three.js right-handed convention).
 */
export function wgs84ToLocal(coord: GeoCoord, scale = 0.08): { x: number; z: number } {
  const eastM = (coord.lon - BAREILLY_ORIGIN.lon) * METERS_PER_DEG_LON;
  const northM = (coord.lat - BAREILLY_ORIGIN.lat) * METERS_PER_DEG_LAT;
  return {
    x: eastM * scale,
    z: -northM * scale,
  };
}

/**
 * Verified geographic dataset for key Bareilly landmarks, neighbourhoods, and arterial roads.
 */
export const BAREILLY_GEO_DATASET: BareillyPlace[] = [
  { id: 'jhumka_tiraha', name: 'Jhumka Tiraha', lat: 28.3958, lon: 79.3652, category: 'landmark' },
  { id: 'alakhnath', name: 'Alakhnath Temple', lat: 28.3626, lon: 79.4036, category: 'landmark' },
  { id: 'phoenix_mall', name: 'Phoenix United Mall', lat: 28.3822, lon: 79.4573, category: 'landmark' },
  { id: 'bareilly_junction', name: 'Bareilly Junction', lat: 28.3387, lon: 79.4237, category: 'station' },
  { id: 'ramganga_ghat', name: 'Ramganga Ghat', lat: 28.301, lon: 79.442, category: 'river' },
  { id: 'civil_lines', name: 'Civil Lines', lat: 28.3588, lon: 79.4258, category: 'neighbourhood' },
  { id: 'dd_puram', name: 'DD Puram', lat: 28.3847, lon: 79.4227, category: 'neighbourhood' },
  { id: 'rajendra_nagar', name: 'Rajendra Nagar', lat: 28.3802, lon: 79.4316, category: 'neighbourhood' },
  { id: 'model_town', name: 'Model Town', lat: 28.3746, lon: 79.4265, category: 'neighbourhood' },
  { id: 'izzatnagar', name: 'Izzatnagar', lat: 28.401, lon: 79.419, category: 'neighbourhood' },
  { id: 'old_bareilly', name: 'Old Bareilly', lat: 28.3638, lon: 79.4125, category: 'neighbourhood' },
  { id: 'satellite', name: 'Satellite', lat: 28.3568, lon: 79.4486, category: 'neighbourhood' },
  { id: 'pilibhit_bypass', name: 'Pilibhit Bypass', lat: 28.388, lon: 79.461, category: 'road' },
  { id: 'rampur_road', name: 'Rampur Road', lat: 28.381, lon: 79.386, category: 'road' },
  { id: 'nainital_road', name: 'Nainital Road', lat: 28.402, lon: 79.438, category: 'road' },
];
