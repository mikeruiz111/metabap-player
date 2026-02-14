/**
 * Pack Registry - Single source of truth for all sound packs
 *
 * Each pack must have a corresponding folder at /public/packs/{id}/
 * containing pack.json and all referenced audio files.
 */

export interface PackConfig {
  id: string;
  name: string;
  isLocked?: boolean; // For future monetization - locked packs show 🔒 but aren't selectable
}

export const PACKS: PackConfig[] = [
  { id: 'metabap-vol1', name: 'Metabap Vol 1' },
  { id: 'metabap-vol2', name: 'Metabap Vol 2' },
  // Future packs - uncomment when ready
  // { id: 'metabap-vol3', name: 'Dusty Crates', isLocked: true },
  // { id: 'metabap-vol4', name: 'West Bounce', isLocked: true },
  // { id: 'metabap-vol5', name: 'Neo Boom', isLocked: true },
];

export const DEFAULT_PACK_ID = 'metabap-vol1';

/**
 * Pack JSON schema - defines the structure of pack.json files
 */
export interface PackManifest {
  id: string;
  name: string;
  displayNames: Record<string, string>; // Track key -> Display name
  tracks: Record<string, string>; // Track key -> Audio filename
}

/**
 * Standard track keys used by the engine
 * All packs must provide audio files for these keys
 */
export const TRACK_KEYS = [
  'kick',
  'snare',
  'rim',
  'hat',
  'openHat',
  'bassG',
  'bassD',
  'hornG',
  'keyCmin7',
  'keyDmin7',
  'keyGmin7',
  'vocalChop',
] as const;

export type TrackKey = typeof TRACK_KEYS[number];
