import { useState, useCallback, useEffect } from 'react';
import { audioEngine, type SoundId } from '@/lib/audioEngine';
import { type PackManifest } from '@/config/packs';
import { cn } from '@/lib/utils';

interface PadBankProps {
  isRecording: boolean;
}

type Bank = 'A' | 'B';

// Pad layout for each bank
const BANK_A_PADS: SoundId[] = ['kick', 'snare', 'rim', 'hat', 'openHat', 'bassG', 'bassD'];
const BANK_B_PADS: SoundId[] = ['hornG', 'keyCmin7', 'keyDmin7', 'keyGmin7', 'vocalChop'];

// Fallback display names
const FALLBACK_NAMES: Record<SoundId, string> = {
  kick: 'Kick',
  snare: 'Snare',
  rim: 'Rim',
  hat: 'Hat',
  openHat: 'Open Hat',
  bassG: 'Bass G',
  bassD: 'Bass D',
  hornG: 'Horn G',
  keyCmin7: 'C min7',
  keyDmin7: 'D min7',
  keyGmin7: 'G min7',
  vocalChop: 'Vocal',
};

export function PadBank({ isRecording }: PadBankProps) {
  const [activeBank, setActiveBank] = useState<Bank>('A');
  const [activePads, setActivePads] = useState<Set<SoundId>>(new Set());
  const [activeManifest, setActiveManifest] = useState<PackManifest | null>(audioEngine.getActiveManifest());

  useEffect(() => {
    const unsubscribe = audioEngine.onPackChange((_, manifest) => {
      setActiveManifest(manifest);
    });
    return unsubscribe;
  }, []);

  const getDisplayName = useCallback((soundId: SoundId): string => {
    if (activeManifest?.displayNames[soundId]) {
      return activeManifest.displayNames[soundId];
    }
    return FALLBACK_NAMES[soundId] || soundId;
  }, [activeManifest]);

  const handlePadTrigger = useCallback((soundId: SoundId) => {
    // Visual feedback
    setActivePads(prev => new Set(prev).add(soundId));
    setTimeout(() => {
      setActivePads(prev => {
        const next = new Set(prev);
        next.delete(soundId);
        return next;
      });
    }, 100);

    // Trigger sound (and record if recording)
    audioEngine.recordPadHit(soundId);
  }, []);

  const currentPads = activeBank === 'A' ? BANK_A_PADS : BANK_B_PADS;

  return (
    <div className="flex flex-col gap-4">
      {/* Bank selector */}
      <div className="flex items-center justify-center gap-2">
        <button
          onClick={() => setActiveBank('A')}
          className={cn(
            "px-4 py-2 rounded-lg font-mono text-sm font-bold transition-all",
            activeBank === 'A'
              ? "bg-primary text-primary-foreground"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          )}
        >
          BANK A
        </button>
        <button
          onClick={() => setActiveBank('B')}
          className={cn(
            "px-4 py-2 rounded-lg font-mono text-sm font-bold transition-all",
            activeBank === 'B'
              ? "bg-accent text-accent-foreground"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          )}
        >
          BANK B
        </button>
      </div>

      {/* Bank description */}
      <p className="text-center text-xs text-muted-foreground">
        {activeBank === 'A' ? 'Rhythm + Bass' : 'Tonal + Texture'}
      </p>

      {/* Pads grid */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {currentPads.map((soundId) => {
          const displayName = getDisplayName(soundId);
          const isActive = activePads.has(soundId);
          const bankColor = activeBank === 'A' ? 'primary' : 'accent';

          return (
            <button
              key={soundId}
              onPointerDown={() => handlePadTrigger(soundId)}
              className={cn(
                "aspect-square rounded-xl flex flex-col items-center justify-center",
                "select-none touch-none",
                "transition-all duration-75",
                "border-2",
                // Base state
                !isActive && `bg-secondary border-${bankColor}/30`,
                // Active state
                isActive && activeBank === 'A' && "bg-primary/30 border-primary scale-95",
                isActive && activeBank === 'B' && "bg-accent/30 border-accent scale-95",
                // Hover
                "hover:border-opacity-60 active:scale-95",
                // Recording indicator
                isRecording && "ring-2 ring-destructive/30"
              )}
              style={{
                minHeight: '70px',
                background: isActive
                  ? activeBank === 'A'
                    ? 'linear-gradient(135deg, hsl(var(--primary)/0.3), hsl(var(--primary)/0.1))'
                    : 'linear-gradient(135deg, hsl(var(--accent)/0.3), hsl(var(--accent)/0.1))'
                  : undefined,
              }}
            >
              <span className={cn(
                "text-xs sm:text-sm font-medium text-center px-1 leading-tight",
                activeBank === 'A' ? "text-primary" : "text-accent"
              )}>
                {displayName}
              </span>
            </button>
          );
        })}

        {/* Empty slots to fill 8 pads */}
        {Array.from({ length: 8 - currentPads.length }).map((_, i) => (
          <div
            key={`empty-${i}`}
            className="aspect-square rounded-xl bg-secondary/20 border-2 border-dashed border-border/30"
            style={{ minHeight: '70px' }}
          />
        ))}
      </div>

      {/* Recording hint */}
      {isRecording && (
        <p className="text-center text-xs text-destructive animate-pulse">
          Tap pads to record
        </p>
      )}
    </div>
  );
}
