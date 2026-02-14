import { useState, useCallback, useEffect } from 'react';
import { audioEngine, type SoundId } from '@/lib/audioEngine';
import { type PackManifest, TRACK_KEYS } from '@/config/packs';
import { cn } from '@/lib/utils';

// Desktop 3x4 layout
const PAD_ROWS: SoundId[][] = [
  ['kick', 'snare', 'rim', 'hat'],
  ['openHat', 'bassG', 'bassD', 'hornG'],
  ['keyCmin7', 'keyDmin7', 'keyGmin7', 'vocalChop'],
];

// Mobile 6x2 layout
const MOBILE_PAD_ROWS: SoundId[][] = [
  ['kick', 'snare'],
  ['rim', 'hat'],
  ['openHat', 'bassG'],
  ['bassD', 'hornG'],
  ['keyCmin7', 'keyDmin7'],
  ['keyGmin7', 'vocalChop'],
];

// Wear patterns
const WEAR_PATTERNS: Record<SoundId, { opacity: number; rotation: number }> = {
  kick: { opacity: 0.3, rotation: -2 },
  snare: { opacity: 0.4, rotation: 3 },
  rim: { opacity: 0.15, rotation: -1 },
  hat: { opacity: 0.35, rotation: 2 },
  openHat: { opacity: 0.2, rotation: -3 },
  bassG: { opacity: 0.25, rotation: 1 },
  bassD: { opacity: 0.12, rotation: -2 },
  hornG: { opacity: 0.18, rotation: 2 },
  keyCmin7: { opacity: 0.15, rotation: -1 },
  keyDmin7: { opacity: 0.1, rotation: 1 },
  keyGmin7: { opacity: 0.08, rotation: -2 },
  vocalChop: { opacity: 0.22, rotation: 3 },
};

function PadButton({
  soundId,
  isActive,
  onTrigger,
  height,
  size = 'normal',
  displayName,
}: {
  soundId: SoundId;
  isActive: boolean;
  onTrigger: (soundId: SoundId, e: React.PointerEvent) => void;
  height: string;
  size?: 'normal' | 'large';
  displayName: string;
}) {
  const wear = WEAR_PATTERNS[soundId];
  const isLarge = size === 'large';

  return (
    <button
      onPointerDown={(e) => onTrigger(soundId, e)}
      className={cn(
        "relative flex items-center justify-center w-full pad-button",
        "select-none touch-none cursor-pointer transition-transform duration-75",
        "hover:scale-[0.98] active:scale-95"
      )}
      style={{
        height,
        minHeight: isLarge ? '60px' : '44px', // 44px min on mobile for good tap target
        background: isActive
          ? 'linear-gradient(180deg, #1a1a1a 0%, #222 100%)'
          : 'linear-gradient(180deg, #2a2a2a 0%, #222 40%, #1c1c1c 100%)',
        border: '1px solid #0c0c0c',
        borderRadius: '3px',
        boxShadow: isActive
          ? `inset 0 3px 8px rgba(0,0,0,0.8),
             0 0 16px rgba(230,138,0,0.3),
             0 0 6px rgba(230,138,0,0.5)`
          : `inset 0 1px 0 rgba(255,255,255,0.05),
             inset 0 -3px 8px rgba(0,0,0,0.5),
             0 4px 8px rgba(0,0,0,0.4)`,
      }}
    >
      {/* Top highlight edge */}
      {!isActive && (
        <div
          className="absolute inset-x-0 top-0 h-px pointer-events-none"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.06), transparent)' }}
        />
      )}

      {/* Wear overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse 60% 45% at 40% 45%, rgba(0,0,0,${wear.opacity}) 0%, transparent 40%)`,
          transform: `rotate(${wear.rotation}deg)`,
        }}
      />

      {/* Label */}
      <span
        className={cn(
          "relative z-10 hw-label text-center font-semibold",
          isLarge ? "text-[11px] lg:text-[12px]" : "text-[10px] md:text-[9px]"
        )}
        style={{
          color: isActive ? '#e68a00' : '#666',
          textShadow: isActive ? '0 0 10px rgba(230,138,0,0.6)' : 'none',
        }}
      >
        {displayName}
      </span>

      {/* Active glow overlay */}
      {isActive && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(circle at center, rgba(230,138,0,0.2) 0%, transparent 60%)',
          }}
        />
      )}
    </button>
  );
}

export function PadLayout() {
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
    // Fallback display names
    const fallbacks: Record<SoundId, string> = {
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
    return fallbacks[soundId] || soundId;
  }, [activeManifest]);

  const handlePadTrigger = useCallback(async (soundId: SoundId, e: React.PointerEvent) => {
    e.preventDefault();

    if (!audioEngine.getIsLoaded()) {
      await audioEngine.init();
    }

    setActivePads(prev => new Set(prev).add(soundId));
    setTimeout(() => {
      setActivePads(prev => {
        const next = new Set(prev);
        next.delete(soundId);
        return next;
      });
    }, 100);

    audioEngine.playSound(soundId);
  }, []);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Section label - hidden on mobile to save space */}
      <div className="hidden md:flex items-center justify-between px-1 mb-3 lg:mb-4 flex-shrink-0">
        <span className="hw-label text-[8px] lg:text-[9px]" style={{ color: '#555' }}>Pads</span>
        <span className="hw-label text-[7px] lg:text-[8px]" style={{ color: '#3a3a3a' }}>Tap to trigger</span>
      </div>

      {/* DESKTOP: 3x4 Pad Grid with better spacing */}
      <div className="hidden md:grid grid-rows-3 gap-3 lg:gap-4 xl:gap-5 flex-1">
        {PAD_ROWS.map((row, rowIndex) => (
          <div key={rowIndex} className="grid grid-cols-4 gap-3 lg:gap-4 xl:gap-5">
            {row.map((soundId) => (
              <PadButton
                key={soundId}
                soundId={soundId}
                isActive={activePads.has(soundId)}
                onTrigger={handlePadTrigger}
                height="100%"
                size="large"
                displayName={getDisplayName(soundId)}
              />
            ))}
          </div>
        ))}
      </div>

      {/* MOBILE: 6x2 Pad Grid - fills available space with min height 56px per pad */}
      <div className="md:hidden grid grid-rows-6 gap-1.5 flex-1 min-h-0">
        {MOBILE_PAD_ROWS.map((row, rowIndex) => (
          <div key={rowIndex} className="grid grid-cols-2 gap-1.5 min-h-0">
            {row.map((soundId) => (
              <PadButton
                key={soundId}
                soundId={soundId}
                isActive={activePads.has(soundId)}
                onTrigger={handlePadTrigger}
                height="100%"
                displayName={getDisplayName(soundId)}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Row labels - Desktop only */}
      <div className="hidden md:flex justify-between px-2 mt-3 lg:mt-4">
        <span className="hw-label text-[7px] lg:text-[8px]" style={{ color: '#444' }}>Drums</span>
        <span className="hw-label text-[7px] lg:text-[8px]" style={{ color: '#444' }}>Bass / Horn</span>
        <span className="hw-label text-[7px] lg:text-[8px]" style={{ color: '#444' }}>Keys / Vox</span>
      </div>
    </div>
  );
}
