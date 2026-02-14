# MRZ-2000Z Drum Machine

Browser-based 4-bar boom bap drum machine with MPC-style swing and hot-swappable sound packs.

## Features

- **4-bar 64-step sequencer** at 85 BPM
- **12 fixed pads** organized in 2 banks (Rhythm/Bass + Tonal/Texture)
- **Scalable Pack System** - Unlimited sound packs via dropdown selector
- **Hot-swap packs** without stopping playback
- **MPC-style swing** (0-20% range, default 12%)
- **Live pad recording** with count-in and quantization
- **High-precision Web Audio scheduling** (no drift over extended playback)

## Sound Packs

### Pack Architecture
Each pack lives in `/public/packs/{pack-id}/` and contains:
- `pack.json` - Manifest with display names and track mappings
- Audio files (`.wav`) referenced in the manifest

### Available Packs

**Metabap Vol 1** (`metabap-vol1`)
- Classic Boom Bap (G minor focused)
- Kick, Snare, Rim, Hat, Open Hat, Bass G/D, Horn, Keys (C/D/G min7), Vocal

**Metabap Vol 2** (`metabap-vol2`)
- Soul Guitar Kit (E minor focused)
- Kick, Snare, Conga, Hat, Bass A/D/E, Guitar 1/2, Keys (A/D/E min7)

### Adding New Packs

1. Create folder: `/public/packs/{your-pack-id}/`
2. Add `pack.json`:
```json
{
  "id": "your-pack-id",
  "name": "Your Pack Name",
  "displayNames": {
    "kick": "Kick",
    "snare": "Snare",
    ...
  },
  "tracks": {
    "kick": "kick.wav",
    "snare": "snare.wav",
    ...
  }
}
```
3. Add audio files referenced in `tracks`
4. Register in `/src/config/packs.ts`:
```ts
export const PACKS: PackConfig[] = [
  { id: 'metabap-vol1', name: 'Metabap Vol 1' },
  { id: 'metabap-vol2', name: 'Metabap Vol 2' },
  { id: 'your-pack-id', name: 'Your Pack Name' },
];
```

## Tech Stack

- React + Vite + TypeScript
- Web Audio API (no external audio libraries)
- Tailwind CSS + shadcn/ui
- Lookahead scheduling with requestAnimationFrame for UI

## Controls

- **PACK Dropdown** - Switch between sound packs (top right)
- **Play** - Start sequencer playback
- **Stop** - Stop playback and reset to step 1
- **Record** - Start recording with 1-bar count-in
- **Clear** - Clear entire pattern
- **Swing** - Adjust swing amount (0-20%)
- **Pads** - Tap to trigger sounds (records when in record mode)
- **Grid** - Click steps to toggle on/off

## Architecture

- `audioEngine.ts` - Isolated audio scheduling with pack loading, decoupled from React
- `config/packs.ts` - Pack registry (single source of truth)
- `SequencerGrid.tsx` - 64-step visual grid with playhead
- `TransportControls.tsx` - Play/Stop/Record/Clear + Swing
- `PadLayout.tsx` - 12-pad interface for live triggering
- `PackSelector.tsx` - Industrial-styled dropdown for pack switching
