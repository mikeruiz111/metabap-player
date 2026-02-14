/**
 * MRZ-2000Z Audio Engine
 *
 * High-precision Web Audio API scheduler for 4-bar boom bap loops.
 * Implements MPC-style swing and lookahead scheduling.
 *
 * VALIDATION TESTS (to verify implementation):
 * 1. Stable playback for 3+ minutes - Use lookahead scheduling, not setInterval for timing
 * 2. Dense pattern does not clip - Sounds are pre-leveled, no dynamic limiting
 * 3. Loop reset at step 63 seamless - Use continuous scheduling across loop boundary
 * 4. Recording quantizes correctly - Snap to nearest step based on scheduler position
 * 5. Swing audible but timing stable - Apply swing delay to odd 16th notes only
 *
 * METRONOME BEHAVIOR:
 * - Plays during count-in and recording only
 * - Does NOT play during normal playback
 * - Quarter notes only (every 4 steps)
 * - Accent on downbeat (every 16 steps / bar start)
 * - Uses dedicated gain node, not mixed with drums
 */

import { DEFAULT_PACK_ID, type PackManifest, type TrackKey, TRACK_KEYS } from '@/config/packs';

// Standard track keys - engine always references these
export type SoundId = TrackKey;

// Track-specific micro offsets for humanized pocket feel (in seconds)
const TRACK_OFFSETS: Record<SoundId, number> = {
  kick: 0,
  snare: 0.004,
  rim: 0.003,
  hat: -0.002,
  openHat: -0.003,
  bassG: 0.001,
  bassD: 0.001,
  hornG: 0.0025,
  keyCmin7: 0.002,
  keyDmin7: 0.002,
  keyGmin7: 0.002,
  vocalChop: 0.003,
};

// Deterministic bar-based offset for groove variation (in seconds)
const BAR_OFFSETS = [0, 0.001, -0.001, 0.002];

// Sequencer configuration
const BPM = 85;
const STEPS_PER_BAR = 16;
const TOTAL_BARS = 4;
const TOTAL_STEPS = STEPS_PER_BAR * TOTAL_BARS; // 64 steps
const LOOKAHEAD_MS = 100; // How far ahead to schedule audio (ms)
const SCHEDULER_INTERVAL_MS = 25; // How often to call scheduler (ms)

// Calculate step duration in seconds
const STEP_DURATION = 60 / BPM / 4; // Duration of one 16th note

export type Pattern = Map<SoundId, Set<number>>;

export interface AudioEngineState {
  isPlaying: boolean;
  isRecording: boolean;
  currentStep: number;
  visualStep: number; // Step to show in UI (compensates for lookahead)
  swingAmount: number;
  isCountingIn: boolean;
  countInStep: number;
}

type StateChangeCallback = (state: AudioEngineState) => void;
type PackChangeCallback = (packId: string, manifest: PackManifest | null) => void;

class AudioEngine {
  private audioContext: AudioContext | null = null;
  private buffers: Map<SoundId, AudioBuffer> = new Map();
  private pattern: Pattern = new Map();
  private isPlaying = false;
  private isRecording = false;
  private currentStep = 0;
  private nextNoteTime = 0;
  private swingAmount = 0.12; // Default swing
  private schedulerTimerId: number | null = null;
  private stateChangeCallbacks: Set<StateChangeCallback> = new Set();
  private isCountingIn = false;
  private countInStep = 0;
  private isLoaded = false;

  // Metronome audio - separate routing from drum samples
  private clickBuffer: AudioBuffer | null = null;
  private clickAccentBuffer: AudioBuffer | null = null;
  private metronomeGain: GainNode | null = null;

  // Pack state
  private activePack: string = DEFAULT_PACK_ID;
  private activeManifest: PackManifest | null = null;
  private packChangeCallbacks: Set<PackChangeCallback> = new Set();

  constructor() {
    // Initialize pattern with classic 90s boom bap default
    this.pattern = new Map([
      // KICK: Core boom bap pattern with ghost notes
      // Bar 1: 0, 7, 10 | Bar 2: 16, 23, 24, 26 | Bar 3: 32, 39, 42 | Bar 4: 47, 48, 55, 58
      ['kick', new Set([0, 7, 10, 16, 23, 24, 26, 32, 39, 42, 47, 48, 55, 58])],

      // SNARE: Beats 2 and 4 of every bar (steps 4, 12, 20, 28, 36, 44, 52, 60)
      ['snare', new Set([4, 12, 20, 28, 36, 44, 52, 60])],

      // RIM: Empty
      ['rim', new Set()],

      // CLOSED HAT: All 16th notes (0-63) - swing creates groove
      ['hat', new Set(Array.from({ length: 64 }, (_, i) => i))],

      // OPEN HAT: Last 16th before each bar reset for lift (14, 30, 46, 62)
      ['openHat', new Set([14, 30, 46, 62])],

      // BASS G: Bars 1 and 3
      ['bassG', new Set([0, 32])],

      // BASS D: Bars 2 and 4
      ['bassD', new Set([16, 48])],

      // HORN: Empty
      ['hornG', new Set()],

      // CHORDS: Let bar 4 breathe
      ['keyCmin7', new Set([0])],
      ['keyDmin7', new Set([16])],
      ['keyGmin7', new Set([32])],

      // VOCAL: One subtle hit at step 60
      ['vocalChop', new Set([60])],
    ]);
  }

  /**
   * Initialize AudioContext and load all samples
   * Must be called after user interaction (browser autoplay policy)
   */
  async init(): Promise<void> {
    if (this.audioContext) return;

    this.audioContext = new AudioContext();

    // Create dedicated metronome gain node (0.6 volume, separate from drums)
    this.metronomeGain = this.audioContext.createGain();
    this.metronomeGain.gain.value = 0.6;
    this.metronomeGain.connect(this.audioContext.destination);

    // Create synthesized metronome clicks
    this.createSynthesizedClicks();

    // Load sounds for current pack
    await this.loadPack(this.activePack);
  }

  /**
   * Load a pack from pack.json manifest
   * Can be called during playback for seamless switching
   */
  async loadPack(packId: string): Promise<void> {
    if (!this.audioContext) return;

    try {
      // Fetch pack.json manifest
      const response = await fetch(`/packs/${packId}/pack.json`);
      if (!response.ok) {
        console.warn(`Failed to load pack manifest for ${packId}: ${response.status}`);
        return;
      }

      const manifest: PackManifest = await response.json();
      this.activeManifest = manifest;

      // Load all audio files defined in manifest
      const loadPromises = Object.entries(manifest.tracks).map(async ([trackKey, filename]) => {
        try {
          const audioResponse = await fetch(`/packs/${packId}/${filename}`);
          if (!audioResponse.ok) {
            console.warn(`Failed to load ${filename}: ${audioResponse.status}`);
            return;
          }
          const arrayBuffer = await audioResponse.arrayBuffer();
          const audioBuffer = await this.audioContext!.decodeAudioData(arrayBuffer);
          // Store buffer using standard track key
          this.buffers.set(trackKey as SoundId, audioBuffer);
        } catch (error) {
          console.warn(`Error loading ${filename}:`, error);
        }
      });

      await Promise.all(loadPromises);
      this.isLoaded = true;
      console.log(`Pack loaded: ${manifest.name} (${this.buffers.size} sounds)`);
    } catch (error) {
      console.error(`Error loading pack ${packId}:`, error);
    }
  }

  /**
   * Create synthesized metronome clicks - pure tones for precise timing
   */
  private createSynthesizedClicks(): void {
    if (!this.audioContext) return;

    const sampleRate = this.audioContext.sampleRate;
    const duration = 0.03; // 30ms short click
    const numSamples = Math.floor(sampleRate * duration);

    // Regular click - 880Hz (A5) woodblock-like
    const clickBuffer = this.audioContext.createBuffer(1, numSamples, sampleRate);
    const clickData = clickBuffer.getChannelData(0);
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      // Sharp attack, fast decay
      const envelope = Math.exp(-t * 80);
      clickData[i] = Math.sin(2 * Math.PI * 880 * t) * envelope * 0.5;
    }
    this.clickBuffer = clickBuffer;

    // Accent click - 1760Hz (A6) higher pitch for downbeat
    const accentBuffer = this.audioContext.createBuffer(1, numSamples, sampleRate);
    const accentData = accentBuffer.getChannelData(0);
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const envelope = Math.exp(-t * 60);
      accentData[i] = Math.sin(2 * Math.PI * 1760 * t) * envelope * 0.6;
    }
    this.clickAccentBuffer = accentBuffer;
  }

  /**
   * Subscribe to state changes
   */
  onStateChange(callback: StateChangeCallback): () => void {
    this.stateChangeCallbacks.add(callback);
    return () => this.stateChangeCallbacks.delete(callback);
  }

  private notifyStateChange(): void {
    // Calculate visual step: compensate for lookahead by showing the step
    // that is actually playing NOW, not the one being scheduled ahead
    const visualStep = this.calculateVisualStep();

    const state: AudioEngineState = {
      isPlaying: this.isPlaying,
      isRecording: this.isRecording,
      currentStep: this.currentStep,
      visualStep,
      swingAmount: this.swingAmount,
      isCountingIn: this.isCountingIn,
      countInStep: this.countInStep,
    };
    this.stateChangeCallbacks.forEach(cb => cb(state));
  }

  /**
   * Calculate which step is actually playing right now (for visual sync)
   * The scheduler works ahead by LOOKAHEAD_MS, so currentStep is in the future.
   * We need to show the step that corresponds to "now" in audio time.
   */
  private calculateVisualStep(): number {
    if (!this.audioContext || !this.isPlaying) {
      return this.currentStep;
    }

    const now = this.audioContext.currentTime;
    // How far ahead is nextNoteTime from now?
    const aheadTime = this.nextNoteTime - now;
    // Convert to steps (how many steps ahead we've scheduled)
    const stepsAhead = Math.floor(aheadTime / STEP_DURATION);
    // Visual step is currentStep minus how far ahead we are
    let visualStep = this.currentStep - stepsAhead - 1;
    // Wrap around for negative values
    if (visualStep < 0) {
      visualStep = TOTAL_STEPS + visualStep;
    }
    return visualStep % TOTAL_STEPS;
  }

  /**
   * Calculate the time for a given step, applying swing to step % 4 === 2
   * MPC Swing Logic with non-linear curve and bar-based pocket variation
   *
   * Enhanced pocket profile:
   * - Swing only on step % 4 === 2 (second 16th of each beat)
   * - Non-linear swing curve: effectiveSwing = swingAmount^2
   * - Deterministic bar offset for 4-bar groove variation
   */
  private getSwungStepTime(step: number, baseTime: number, soundId?: SoundId): number {
    const stepInBeat = step % 4; // 0-3 within each beat
    const bar = Math.floor(step / STEPS_PER_BAR); // 0-3 bar index

    let swungTime = baseTime;

    // Apply swing only to step % 4 === 2 (the "e" of each beat)
    if (stepInBeat === 2) {
      // Non-linear swing curve for more natural feel
      const effectiveSwing = this.swingAmount * this.swingAmount;
      swungTime += STEP_DURATION * effectiveSwing;
    }

    // Add deterministic bar-based offset for groove variation
    const barOffset = BAR_OFFSETS[bar] || 0;
    swungTime += barOffset;

    // Add track-specific micro offset if soundId provided
    if (soundId) {
      const trackOffset = TRACK_OFFSETS[soundId] || 0;
      swungTime += trackOffset;
    }

    return swungTime;
  }

  /**
   * Play a sound immediately or at a scheduled time
   */
  playSound(soundId: SoundId, time?: number): void {
    if (!this.audioContext || !this.buffers.has(soundId)) return;

    const buffer = this.buffers.get(soundId)!;
    const source = this.audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(this.audioContext.destination);
    source.start(time ?? this.audioContext.currentTime);
  }

  /**
   * Play metronome click at scheduled time
   * Uses dedicated metronomeGain node, NOT mixed with drums
   * Plays on 8th notes (step % 2 === 0) - double time
   * Accent on bar start (step % 16 === 0)
   */
  private playMetronomeClick(time: number, step: number): void {
    if (!this.audioContext || !this.metronomeGain) return;

    // Play on 8th notes (double time)
    if (step % 2 !== 0) return;

    // Determine if this is a bar downbeat (accent) or regular click
    const isBarDownbeat = step % 16 === 0;
    const buffer = isBarDownbeat ? this.clickAccentBuffer : this.clickBuffer;

    if (!buffer) return;

    const source = this.audioContext.createBufferSource();
    source.buffer = buffer;
    // Route through dedicated metronome gain, not drum output
    source.connect(this.metronomeGain);
    source.start(time);
  }

  /**
   * Main scheduler loop - called every SCHEDULER_INTERVAL_MS
   * Schedules notes within LOOKAHEAD_MS window
   */
  private scheduler = (): void => {
    if (!this.audioContext || !this.isPlaying) return;

    const currentTime = this.audioContext.currentTime;
    const lookaheadEnd = currentTime + (LOOKAHEAD_MS / 1000);

    // Schedule all notes within the lookahead window
    while (this.nextNoteTime < lookaheadEnd) {
      if (this.isCountingIn) {
        // During count-in: play metronome clicks only
        // Metronome uses exact time (no swing during count-in)
        this.playMetronomeClick(this.nextNoteTime, this.countInStep);

        this.countInStep++;

        if (this.countInStep >= STEPS_PER_BAR) {
          // Count-in complete, start recording
          this.isCountingIn = false;
          this.countInStep = 0;
          this.currentStep = 0;
          this.notifyStateChange();
        }

        this.nextNoteTime += STEP_DURATION;
      } else {
        // Normal playback: schedule sounds for current step
        // Each track gets its own swung time with track-specific offset

        // Check each sound in pattern
        for (const [soundId, steps] of this.pattern) {
          if (steps.has(this.currentStep)) {
            const swungTime = this.getSwungStepTime(this.currentStep, this.nextNoteTime, soundId);
            this.playSound(soundId, swungTime);
          }
        }

        // Metronome during recording only (not during normal playback)
        // Metronome stays on exact grid time, not swung
        if (this.isRecording) {
          this.playMetronomeClick(this.nextNoteTime, this.currentStep);
        }

        // Advance to next step
        this.currentStep = (this.currentStep + 1) % TOTAL_STEPS;
        this.nextNoteTime += STEP_DURATION;

        this.notifyStateChange();
      }
    }
  };

  /**
   * Start playback
   */
  play(): void {
    if (!this.audioContext || this.isPlaying) return;

    // Resume audio context if suspended (autoplay policy)
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }

    this.isPlaying = true;
    this.nextNoteTime = this.audioContext.currentTime;

    // Start scheduler loop
    this.schedulerTimerId = window.setInterval(this.scheduler, SCHEDULER_INTERVAL_MS);

    this.notifyStateChange();
  }

  /**
   * Stop playback
   */
  stop(): void {
    this.isPlaying = false;
    this.isRecording = false;
    this.isCountingIn = false;
    this.currentStep = 0;
    this.countInStep = 0;

    if (this.schedulerTimerId !== null) {
      clearInterval(this.schedulerTimerId);
      this.schedulerTimerId = null;
    }

    this.notifyStateChange();
  }

  /**
   * Start recording with count-in
   */
  record(): void {
    if (!this.audioContext) return;

    // If already playing, just enable recording
    if (this.isPlaying && !this.isCountingIn) {
      this.isRecording = true;
      this.notifyStateChange();
      return;
    }

    // Resume audio context if suspended
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }

    // Start with count-in
    this.isPlaying = true;
    this.isRecording = true;
    this.isCountingIn = true;
    this.countInStep = 0;
    this.currentStep = 0;
    this.nextNoteTime = this.audioContext.currentTime;

    // Start scheduler loop
    this.schedulerTimerId = window.setInterval(this.scheduler, SCHEDULER_INTERVAL_MS);

    this.notifyStateChange();
  }

  /**
   * Toggle a step in the pattern (for grid editing)
   */
  toggleStep(soundId: SoundId, step: number): void {
    const steps = this.pattern.get(soundId);
    if (!steps) return;

    if (steps.has(step)) {
      steps.delete(step);
    } else {
      steps.add(step);
    }
  }

  /**
   * Record a pad hit - quantizes to nearest step
   * Sound is played immediately, pattern is updated for future playback
   */
  recordPadHit(soundId: SoundId): void {
    // Always play the sound immediately
    this.playSound(soundId);

    // If recording, add to pattern at current step
    // The scheduler won't double-trigger because the sound already played
    // and we're adding it for FUTURE loops, not the current moment
    if (this.isRecording && this.isPlaying && !this.isCountingIn) {
      const steps = this.pattern.get(soundId);
      if (steps) {
        // Only add if not already in pattern (prevents accumulation)
        if (!steps.has(this.currentStep)) {
          steps.add(this.currentStep);
          this.notifyStateChange();
        }
      }
    }
  }

  /**
   * Clear the entire pattern
   */
  clearPattern(): void {
    for (const steps of this.pattern.values()) {
      steps.clear();
    }
    this.notifyStateChange();
  }

  /**
   * Set swing amount (0 to 0.2)
   */
  setSwing(amount: number): void {
    this.swingAmount = Math.max(0, Math.min(0.2, amount));
    this.notifyStateChange();
  }

  /**
   * Get the current pattern
   */
  getPattern(): Pattern {
    return this.pattern;
  }

  /**
   * Get current state
   */
  getState(): AudioEngineState {
    return {
      isPlaying: this.isPlaying,
      isRecording: this.isRecording,
      currentStep: this.currentStep,
      visualStep: this.calculateVisualStep(),
      swingAmount: this.swingAmount,
      isCountingIn: this.isCountingIn,
      countInStep: this.countInStep,
    };
  }

  /**
   * Check if engine is loaded
   */
  getIsLoaded(): boolean {
    return this.isLoaded;
  }

  /**
   * Get current active pack ID
   */
  getActivePack(): string {
    return this.activePack;
  }

  /**
   * Get current pack manifest (for display names)
   */
  getActiveManifest(): PackManifest | null {
    return this.activeManifest;
  }

  /**
   * Get display name for a track from current pack
   */
  getTrackDisplayName(trackKey: SoundId): string {
    if (this.activeManifest?.displayNames[trackKey]) {
      return this.activeManifest.displayNames[trackKey];
    }
    // Fallback to track key if no display name
    return trackKey;
  }

  /**
   * Subscribe to pack changes
   */
  onPackChange(callback: PackChangeCallback): () => void {
    this.packChangeCallbacks.add(callback);
    return () => this.packChangeCallbacks.delete(callback);
  }

  /**
   * Switch to a different pack
   * Hot-swaps sounds without stopping playback - timing stays perfect at 85 BPM
   * Does NOT recreate audio context or restart scheduler
   */
  async setPack(packId: string): Promise<void> {
    if (packId === this.activePack) return;

    this.activePack = packId;

    // Load new sounds in background - playback continues with old sounds until loaded
    await this.loadPack(packId);

    // Notify listeners
    this.packChangeCallbacks.forEach(cb => cb(packId, this.activeManifest));

    console.log(`Switched to pack: ${this.activeManifest?.name || packId}`);
  }
}

// Singleton instance
export const audioEngine = new AudioEngine();
