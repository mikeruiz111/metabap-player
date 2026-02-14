import { useEffect, useState, useCallback } from 'react';
import { audioEngine, type SoundId, type Pattern } from '@/lib/audioEngine';
import { type PackManifest } from '@/config/packs';
import { cn } from '@/lib/utils';

interface SequencerGridProps {
  currentStep: number;
  isPlaying: boolean;
  mobileBar: number;
  desktopBarGroup: 0 | 1; // 0 = bars 1-2, 1 = bars 3-4
  onDesktopBarGroupChange: (group: 0 | 1) => void;
}

const STEPS_PER_BAR = 16;
const TOTAL_BARS = 4;
const TOTAL_STEPS = STEPS_PER_BAR * TOTAL_BARS;

const SOUND_ORDER: SoundId[] = [
  'kick', 'snare', 'rim', 'hat',
  'openHat', 'bassG', 'bassD', 'hornG',
  'keyCmin7', 'keyDmin7', 'keyGmin7', 'vocalChop'
];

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

export function SequencerGrid({ currentStep, isPlaying, mobileBar, desktopBarGroup, onDesktopBarGroupChange }: SequencerGridProps) {
  const [pattern, setPattern] = useState<Pattern>(audioEngine.getPattern());
  const [activeManifest, setActiveManifest] = useState<PackManifest | null>(audioEngine.getActiveManifest());

  useEffect(() => {
    const unsubscribe = audioEngine.onStateChange(() => {
      setPattern(new Map(audioEngine.getPattern()));
    });
    return unsubscribe;
  }, []);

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

  const handleStepClick = useCallback((soundId: SoundId, step: number) => {
    audioEngine.toggleStep(soundId, step);
    setPattern(new Map(audioEngine.getPattern()));
  }, []);

  const currentBar = Math.floor(currentStep / STEPS_PER_BAR);

  // Desktop: which 2 bars to show (0-1 or 2-3)
  const desktopStartBar = desktopBarGroup * 2;
  const desktopBars = [desktopStartBar, desktopStartBar + 1];

  return (
    <div className="w-full h-full flex flex-col">
      {/* DESKTOP: Bar Group Toggle */}
      <div className="hidden md:flex items-center justify-center gap-2 mb-3 lg:mb-4">
        <button
          onClick={() => onDesktopBarGroupChange(0)}
          className="hw-btn px-4 lg:px-5 py-1.5 lg:py-2 text-[9px] lg:text-[10px] uppercase tracking-wider font-bold"
          style={{
            background: desktopBarGroup === 0
              ? 'linear-gradient(180deg, #1a1a1a 0%, #222 100%)'
              : 'linear-gradient(180deg, #333 0%, #252525 50%, #1f1f1f 100%)',
            color: desktopBarGroup === 0 ? '#e68a00' : '#666',
            boxShadow: desktopBarGroup === 0
              ? 'inset 0 2px 6px rgba(0,0,0,0.6), 0 0 8px rgba(230,138,0,0.2)'
              : 'inset 0 1px 0 rgba(255,255,255,0.08), 0 2px 4px rgba(0,0,0,0.5)',
          }}
        >
          <span className="flex items-center gap-2">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{
                background: desktopBarGroup === 0 ? '#e68a00' : '#333',
                boxShadow: desktopBarGroup === 0 ? '0 0 6px #e68a00' : 'none',
              }}
            />
            Bars 1–2
          </span>
        </button>
        <button
          onClick={() => onDesktopBarGroupChange(1)}
          className="hw-btn px-4 lg:px-5 py-1.5 lg:py-2 text-[9px] lg:text-[10px] uppercase tracking-wider font-bold"
          style={{
            background: desktopBarGroup === 1
              ? 'linear-gradient(180deg, #1a1a1a 0%, #222 100%)'
              : 'linear-gradient(180deg, #333 0%, #252525 50%, #1f1f1f 100%)',
            color: desktopBarGroup === 1 ? '#e68a00' : '#666',
            boxShadow: desktopBarGroup === 1
              ? 'inset 0 2px 6px rgba(0,0,0,0.6), 0 0 8px rgba(230,138,0,0.2)'
              : 'inset 0 1px 0 rgba(255,255,255,0.08), 0 2px 4px rgba(0,0,0,0.5)',
          }}
        >
          <span className="flex items-center gap-2">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{
                background: desktopBarGroup === 1 ? '#e68a00' : '#333',
                boxShadow: desktopBarGroup === 1 ? '0 0 6px #e68a00' : 'none',
              }}
            />
            Bars 3–4
          </span>
        </button>
      </div>

      {/* DESKTOP: Bar headers for visible bars */}
      <div className="hidden md:flex mb-2 ml-16 lg:ml-20 xl:ml-24">
        {desktopBars.map((bar, idx) => (
          <div
            key={bar}
            className="flex-1 flex items-center justify-center gap-1.5 lg:gap-2"
            style={{ marginLeft: idx > 0 ? '12px' : '0' }}
          >
            <span
              className="led"
              style={{
                width: '6px',
                height: '6px',
                background: bar === currentBar && isPlaying ? '#e68a00' : '#1a1a1a',
                boxShadow: bar === currentBar && isPlaying ? '0 0 8px #e68a00' : 'none',
              }}
            />
            <span
              className="hw-label text-[8px] lg:text-[9px]"
              style={{ color: bar === currentBar && isPlaying ? '#e68a00' : '#555' }}
            >
              Bar {bar + 1}
            </span>
          </div>
        ))}
      </div>

      {/* DESKTOP Grid - 32 steps (2 bars) with improved spacing */}
      <div className="hidden md:block relative">
        {SOUND_ORDER.map((soundId, rowIndex) => {
          const displayName = getDisplayName(soundId);
          const steps = pattern.get(soundId) || new Set();

          return (
            <div
              key={soundId}
              className="flex items-center"
              style={{ marginBottom: rowIndex < SOUND_ORDER.length - 1 ? '5px' : '0' }}
            >
              {/* Track label with better spacing */}
              <div className="w-16 lg:w-20 xl:w-24 pr-3 lg:pr-4 flex-shrink-0">
                <span className="hw-label text-[8px] lg:text-[9px] xl:text-[10px] truncate block text-right" style={{ color: '#555' }}>
                  {displayName}
                </span>
              </div>

              <div className="flex flex-1">
                {desktopBars.map((bar, barIdx) => {
                  return (
                    <div
                      key={bar}
                      className="flex flex-1"
                      style={{
                        marginLeft: barIdx > 0 ? '10px' : '0',
                        borderLeft: barIdx > 0 ? '3px solid #2a2a2a' : 'none',
                        paddingLeft: barIdx > 0 ? '10px' : '0',
                      }}
                    >
                      {Array.from({ length: STEPS_PER_BAR }).map((_, stepInBar) => {
                        const step = bar * STEPS_PER_BAR + stepInBar;
                        const isActive = steps.has(step);
                        const isCurrent = step === currentStep && isPlaying;
                        const isQuarterBeat = stepInBar % 4 === 0;

                        return (
                          <button
                            key={step}
                            onClick={() => handleStepClick(soundId, step)}
                            className="flex-1 sequencer-step transition-all duration-75"
                            style={{
                              height: '24px',
                              minHeight: '22px',
                              marginLeft: stepInBar > 0 ? '4px' : '0',
                              marginRight: isQuarterBeat && stepInBar > 0 ? '3px' : '0',
                              background: isActive
                                ? '#e68a00'
                                : '#4a4a4a',
                              border: isActive
                                ? '1px solid #995500'
                                : '1px solid #3a3a3a',
                              borderRadius: '2px',
                              boxShadow: isActive
                                ? '0 0 6px rgba(230,138,0,0.6), inset 0 1px 0 rgba(255,255,255,0.15)'
                                : isCurrent
                                ? 'inset 0 0 0 2px rgba(230,138,0,0.8), 0 0 6px rgba(230,138,0,0.4)'
                                : 'inset 0 1px 0 rgba(255,255,255,0.1)',
                            }}
                            aria-label={`${displayName} step ${step + 1}`}
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* TABLET Grid (sm to md) - Larger buttons for tablet screens */}
      <div className="hidden sm:flex md:hidden relative h-full flex-col justify-between overflow-hidden py-2">
        {SOUND_ORDER.map((soundId) => {
          const displayName = getDisplayName(soundId);
          const steps = pattern.get(soundId) || new Set();

          return (
            <div
              key={soundId}
              className="flex items-center"
            >
              <div className="w-14 pr-2 flex-shrink-0">
                <span className="hw-label text-[8px] truncate block text-right" style={{ color: '#555' }}>
                  {displayName}
                </span>
              </div>

              <div className="flex flex-1 gap-[3px]">
                {Array.from({ length: STEPS_PER_BAR }).map((_, stepInBar) => {
                  const step = mobileBar * STEPS_PER_BAR + stepInBar;
                  const isActive = steps.has(step);
                  const isCurrent = step === currentStep && isPlaying;
                  const isQuarterBeat = stepInBar % 4 === 0;

                  return (
                    <button
                      key={step}
                      onClick={() => handleStepClick(soundId, step)}
                      className="flex-1"
                      style={{
                        height: '24px',
                        minWidth: '20px',
                        marginLeft: isQuarterBeat && stepInBar > 0 ? '5px' : '0',
                        background: isActive
                          ? '#e68a00'
                          : '#4a4a4a',
                        border: isActive
                          ? '1px solid #995500'
                          : '1px solid #3a3a3a',
                        borderRadius: '2px',
                        boxShadow: isActive
                          ? '0 0 6px rgba(230,138,0,0.6), inset 0 1px 0 rgba(255,255,255,0.15)'
                          : isCurrent
                          ? 'inset 0 0 0 2px rgba(230,138,0,0.8), 0 0 6px rgba(230,138,0,0.4)'
                          : 'inset 0 1px 0 rgba(255,255,255,0.1)',
                      }}
                      aria-label={`${displayName} step ${step + 1}`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* PHONE Grid (below sm) - Uses flex-1 for each row to fill available space */}
      <div className="flex sm:hidden relative h-full flex-col gap-[1px] overflow-hidden">
        {SOUND_ORDER.map((soundId) => {
          const displayName = getDisplayName(soundId);
          const steps = pattern.get(soundId) || new Set();

          return (
            <div
              key={soundId}
              className="flex items-center flex-1 min-h-0"
            >
              <div className="w-8 pr-0.5 flex-shrink-0">
                <span className="hw-label text-[5px] truncate block text-right" style={{ color: '#555' }}>
                  {displayName}
                </span>
              </div>

              <div className="flex flex-1 gap-[1px] h-full">
                {Array.from({ length: STEPS_PER_BAR }).map((_, stepInBar) => {
                  const step = mobileBar * STEPS_PER_BAR + stepInBar;
                  const isActive = steps.has(step);
                  const isCurrent = step === currentStep && isPlaying;
                  const isQuarterBeat = stepInBar % 4 === 0;

                  return (
                    <button
                      key={step}
                      onClick={() => handleStepClick(soundId, step)}
                      className="flex-1 h-full"
                      style={{
                        minHeight: '18px',
                        minWidth: '12px',
                        marginLeft: isQuarterBeat && stepInBar > 0 ? '2px' : '0',
                        background: isActive
                          ? '#e68a00'
                          : '#4a4a4a',
                        border: isActive
                          ? '1px solid #995500'
                          : '1px solid #3a3a3a',
                        borderRadius: '2px',
                        boxShadow: isActive
                          ? '0 0 4px rgba(230,138,0,0.5), inset 0 1px 0 rgba(255,255,255,0.15)'
                          : isCurrent
                          ? 'inset 0 0 0 2px rgba(230,138,0,0.8), 0 0 4px rgba(230,138,0,0.4)'
                          : 'inset 0 1px 0 rgba(255,255,255,0.1)',
                      }}
                      aria-label={`${displayName} step ${step + 1}`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
