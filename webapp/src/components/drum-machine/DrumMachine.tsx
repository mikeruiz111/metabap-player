import { useEffect, useState, useCallback } from 'react';
import { audioEngine, type AudioEngineState } from '@/lib/audioEngine';
import { SequencerGrid } from './SequencerGrid';
import { TransportControls } from './TransportControls';
import { PadLayout } from './PadLayout';
import { PackSelector } from './PackSelector';
import { cn } from '@/lib/utils';
import { type PackManifest } from '@/config/packs';

const STEPS_PER_BAR = 16;

type MobileView = 'sequencer' | 'pads';

export function DrumMachine() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [state, setState] = useState<AudioEngineState>(audioEngine.getState());
  const [mobileBar, setMobileBar] = useState(0);
  const [mobileView, setMobileView] = useState<MobileView>('sequencer');
  const [desktopBarGroup, setDesktopBarGroup] = useState<0 | 1>(0); // 0 = bars 1-2, 1 = bars 3-4
  const [activePack, setActivePack] = useState<string>(audioEngine.getActivePack());
  const [activeManifest, setActiveManifest] = useState<PackManifest | null>(audioEngine.getActiveManifest());

  const handleInit = useCallback(async () => {
    if (isInitialized) return;
    await audioEngine.init();
    setIsInitialized(true);
    // Update manifest after init
    setActiveManifest(audioEngine.getActiveManifest());
  }, [isInitialized]);

  useEffect(() => {
    const unsubscribe = audioEngine.onStateChange(setState);
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = audioEngine.onPackChange((packId, manifest) => {
      setActivePack(packId);
      setActiveManifest(manifest);
    });
    return unsubscribe;
  }, []);

  // Auto-follow playhead on mobile (use visualStep for accurate display)
  useEffect(() => {
    if (state.isPlaying) {
      const currentBar = Math.floor(state.visualStep / STEPS_PER_BAR);
      setMobileBar(currentBar);
    }
  }, [state.visualStep, state.isPlaying]);

  const handlePlay = useCallback(() => {
    handleInit().then(() => {
      audioEngine.play();
    });
  }, [handleInit]);

  const handleStop = useCallback(() => {
    audioEngine.stop();
  }, []);

  const handleClear = useCallback(() => {
    audioEngine.clearPattern();
  }, []);

  const handleSwingChange = useCallback((value: number) => {
    audioEngine.setSwing(value);
  }, []);

  // Boot screen
  if (!isInitialized) {
    return (
      <div className="fixed inset-0 w-full h-full flex flex-col items-center justify-center p-4" style={{ background: '#0a0a0a' }}>
        <div className="text-center">
          <div className="mb-8">
            <div className="mb-3">
              <span className="hw-label text-[8px] tracking-[0.3em]" style={{ color: '#3a3a3a' }}>
                Metalabs AI Engine
              </span>
            </div>
            <h1
              className="text-4xl sm:text-5xl font-bold tracking-[0.2em] uppercase"
              style={{
                fontFamily: 'Archivo Black, sans-serif',
                color: '#888',
                textShadow: '0 2px 4px rgba(0,0,0,0.6)',
              }}
            >
              MRZ-2000Z
            </h1>
            <div
              className="h-px my-4 w-48 mx-auto"
              style={{ background: 'linear-gradient(90deg, transparent, #2a2a2a, transparent)' }}
            />
            <p className="text-[9px] uppercase tracking-[0.3em]" style={{ color: '#444' }}>
              Metabap Vol.1
            </p>
            <p className="text-[7px] uppercase tracking-[0.15em] mt-2" style={{ color: '#2a2a2a' }}>
              Model: MRZ-2000Z / 85 BPM / 64 Step Grid
            </p>
          </div>
          <button
            onClick={handleInit}
            className="hw-btn px-8 py-2.5 text-[10px] uppercase tracking-[0.15em] font-semibold"
          >
            Power On
          </button>
          <p className="text-[7px] uppercase tracking-[0.15em] mt-6" style={{ color: '#1a1a1a' }}>
            Tap to initialize audio engine
          </p>
        </div>
      </div>
    );
  }

  const currentBar = Math.floor(state.visualStep / STEPS_PER_BAR);

  return (
    <div className="fixed inset-0 w-full h-full flex flex-col items-center justify-start md:justify-center md:p-6 lg:p-8 overflow-hidden" style={{ background: '#0a0a0a' }}>
      {/* HARDWARE CHASSIS - Responsive max-width for large screens */}
      <div
        className="w-full max-w-4xl lg:max-w-6xl xl:max-w-[1400px] 2xl:max-w-[1600px] h-full md:h-auto flex flex-col overflow-hidden"
        style={{
          background: 'linear-gradient(180deg, #2a2a2a 0%, #222 50%, #1e1e1e 100%)',
          borderRadius: '0px',
          border: 'none',
          boxShadow: '0 8px 32px rgba(0,0,0,0.6), 0 2px 8px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.04)',
        }}
      >
        {/* TOP STRIP - Spacious on desktop */}
        <div
          className="flex items-center justify-between px-3 md:px-5 lg:px-6 py-2 md:py-3 lg:py-4 flex-shrink-0"
          style={{
            background: 'linear-gradient(180deg, #1a1a1a 0%, #151515 100%)',
            borderBottom: '1px solid #0a0a0a',
          }}
        >
          <div className="flex items-center gap-3 md:gap-5 lg:gap-6">
            <h1
              className="text-xs md:text-lg lg:text-xl font-bold tracking-[0.15em] uppercase leading-none"
              style={{ fontFamily: 'Archivo Black, sans-serif', color: '#666' }}
            >
              MRZ-2000Z
            </h1>
            <div className="hidden md:block w-px h-5 lg:h-6" style={{ background: '#2a2a2a' }} />
            <span className="hidden md:block hw-label text-[7px] lg:text-[8px]" style={{ color: '#444' }}>
              Metalabs AI • 85 BPM • 64 Step
            </span>
          </div>

          <div className="flex items-center gap-2 md:gap-4 lg:gap-5">
            {/* Pack Selector */}
            <PackSelector />

            <div className="hidden md:block w-px h-5" style={{ background: '#2a2a2a' }} />

            <div className="hw-display px-2 md:px-3 lg:px-4 py-1 md:py-1.5 lg:py-2 flex items-center gap-1">
              <span className="hw-readout text-xs md:text-sm lg:text-base font-bold tabular-nums">
                {String(state.visualStep + 1).padStart(2, '0')}/64
              </span>
            </div>
            <div className="flex items-center gap-1.5 md:gap-2">
              <span className={cn("led", state.isPlaying ? "led-on-green" : "led-on-red")} style={{ width: '6px', height: '6px' }} />
              <span
                className="hw-label text-[7px] md:text-[8px] lg:text-[9px] font-bold"
                style={{ color: state.isPlaying ? '#22aa22' : '#aa2222' }}
              >
                {state.isPlaying ? 'RUN' : 'STOP'}
              </span>
            </div>
          </div>
        </div>

        {/* MOBILE: Full-width transport buttons - compact */}
        <div className="md:hidden px-2 py-1.5 flex-shrink-0" style={{ borderBottom: '1px solid #1a1a1a' }}>
          <div className="flex gap-1.5">
            <button
              onClick={handlePlay}
              disabled={state.isPlaying}
              className={cn(
                "hw-btn flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[10px] uppercase tracking-wider font-bold",
                "disabled:opacity-40",
                state.isPlaying && "hw-btn-pressed"
              )}
            >
              <span className={cn("led", state.isPlaying && "led-on-green")} style={{ width: '6px', height: '6px' }} />
              Play
            </button>
            <button
              onClick={handleStop}
              className="hw-btn flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[10px] uppercase tracking-wider font-bold"
            >
              <span className={cn("led", !state.isPlaying && "led-on-red")} style={{ width: '6px', height: '6px' }} />
              Stop
            </button>
            <button
              onClick={handleClear}
              className="hw-btn flex-1 py-2.5 text-[10px] uppercase tracking-wider font-bold"
            >
              Clear
            </button>
          </div>

          {/* Mobile: Tempo + Swing row - compact */}
          <div className="flex items-center justify-center gap-3 mt-1.5 py-1">
            <div className="flex items-center gap-1.5">
              <span className="hw-label text-[7px]" style={{ color: '#444' }}>BPM</span>
              <div className="hw-display px-2 py-0.5">
                <span className="hw-readout text-sm font-bold">85</span>
              </div>
            </div>
            <div className="w-px h-5" style={{ background: '#2a2a2a' }} />
            <div className="flex items-center gap-1.5">
              <span className="hw-label text-[7px]" style={{ color: '#444' }}>Swing</span>
              <div className="hw-display px-2 py-0.5">
                <span className="hw-readout text-sm font-bold">{Math.round(state.swingAmount * 100)}%</span>
              </div>
              <div className="flex gap-0.5">
                <button
                  onClick={() => handleSwingChange(Math.max(0, state.swingAmount - 0.01))}
                  className="hw-btn px-2.5 py-1 text-[10px] font-bold"
                >−</button>
                <button
                  onClick={() => handleSwingChange(Math.min(0.2, state.swingAmount + 0.01))}
                  className="hw-btn px-2.5 py-1 text-[10px] font-bold"
                >+</button>
              </div>
            </div>
          </div>
        </div>

        {/* DESKTOP: Standard transport */}
        <div className="hidden md:block px-4 lg:px-6 py-3 lg:py-4" style={{ borderBottom: '1px solid #1a1a1a' }}>
          <TransportControls
            isPlaying={state.isPlaying}
            swingAmount={state.swingAmount}
            onPlay={handlePlay}
            onStop={handleStop}
            onClear={handleClear}
            onSwingChange={handleSwingChange}
          />
        </div>

        {/* MOBILE: View Toggle (Sequencer / Pads) - compact */}
        <div className="md:hidden flex mx-1.5 mt-1.5 flex-shrink-0" style={{ background: '#0a0a0a', borderRadius: '3px' }}>
          <button
            onClick={() => setMobileView('sequencer')}
            className="flex-1 py-2 text-[10px] uppercase tracking-wider font-bold relative"
            style={{
              background: mobileView === 'sequencer' ? '#1a1a1a' : 'transparent',
              color: mobileView === 'sequencer' ? '#e68a00' : '#444',
            }}
          >
            Sequencer
            {mobileView === 'sequencer' && (
              <div className="absolute bottom-0 left-2 right-2 h-0.5" style={{ background: '#e68a00' }} />
            )}
          </button>
          <button
            onClick={() => setMobileView('pads')}
            className="flex-1 py-2 text-[10px] uppercase tracking-wider font-bold relative"
            style={{
              background: mobileView === 'pads' ? '#1a1a1a' : 'transparent',
              color: mobileView === 'pads' ? '#e68a00' : '#444',
            }}
          >
            Pads
            {mobileView === 'pads' && (
              <div className="absolute bottom-0 left-2 right-2 h-0.5" style={{ background: '#e68a00' }} />
            )}
          </button>
        </div>

        {/* MOBILE: Bar Selector (Segmented Control) - compact */}
        {mobileView === 'sequencer' && (
          <div className="md:hidden flex mx-1.5 mt-1 gap-0.5 flex-shrink-0" style={{ background: '#0a0a0a', padding: '3px', borderRadius: '3px' }}>
            {[0, 1, 2, 3].map((bar) => (
              <button
                key={bar}
                onClick={() => setMobileBar(bar)}
                className="flex-1 py-1.5 text-[10px] uppercase tracking-wider font-bold relative"
                style={{
                  background: mobileBar === bar
                    ? 'linear-gradient(180deg, #252525 0%, #1e1e1e 100%)'
                    : 'transparent',
                  color: bar === currentBar && state.isPlaying
                    ? '#e68a00'
                    : mobileBar === bar
                    ? '#888'
                    : '#3a3a3a',
                  borderRadius: '3px',
                  boxShadow: mobileBar === bar
                    ? 'inset 0 1px 0 rgba(255,255,255,0.05), 0 1px 2px rgba(0,0,0,0.3)'
                    : 'none',
                }}
              >
                {bar === currentBar && state.isPlaying && (
                  <span
                    className="absolute left-1/2 top-0.5 w-1 h-1 rounded-full -translate-x-1/2"
                    style={{ background: '#e68a00', boxShadow: '0 0 4px #e68a00' }}
                  />
                )}
                Bar {bar + 1}
                {mobileBar === bar && (
                  <div
                    className="absolute bottom-0 left-1 right-1 h-0.5"
                    style={{ background: bar === currentBar && state.isPlaying ? '#e68a00' : '#555' }}
                  />
                )}
              </button>
            ))}
          </div>
        )}

        {/* MAIN CONTENT */}
        <div className="p-1.5 md:p-4 lg:p-5 xl:p-6 flex flex-col gap-1 md:gap-4 lg:gap-5 flex-1 min-h-0 overflow-hidden">
          {/* DESKTOP WIDE: 2-column layout for ≥1600px */}
          <div className="hidden 2xl:flex gap-5 xl:gap-6 flex-1 min-h-0">
            {/* SEQUENCER SCREEN - Primary column */}
            <div
              className="flex-[2] p-4 xl:p-5 flex flex-col min-h-0"
              style={{
                background: '#0c0c0c',
                border: '1px solid #1a1a1a',
                boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.8), inset 0 0 0 1px rgba(0,0,0,0.5)',
              }}
            >
              <SequencerGrid
                currentStep={state.visualStep}
                isPlaying={state.isPlaying}
                mobileBar={mobileBar}
                desktopBarGroup={desktopBarGroup}
                onDesktopBarGroupChange={setDesktopBarGroup}
              />
            </div>

            {/* PAD BANK - Secondary column */}
            <div
              className="flex-1 p-4 xl:p-5 flex flex-col min-h-0"
              style={{
                background: '#101010',
                border: '1px solid #181818',
                boxShadow: 'inset 0 1px 4px rgba(0,0,0,0.5)',
              }}
            >
              <PadLayout />
            </div>
          </div>

          {/* DESKTOP STANDARD: Stacked layout for < 1600px */}
          <div className="hidden md:flex 2xl:hidden flex-col gap-4 lg:gap-5">
            {/* SEQUENCER SCREEN */}
            <div
              className={cn(
                "p-3 lg:p-4 flex flex-col",
                mobileView !== 'sequencer' && "hidden md:flex"
              )}
              style={{
                background: '#0c0c0c',
                border: '1px solid #1a1a1a',
                boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.8), inset 0 0 0 1px rgba(0,0,0,0.5)',
              }}
            >
              <SequencerGrid
                currentStep={state.visualStep}
                isPlaying={state.isPlaying}
                mobileBar={mobileBar}
                desktopBarGroup={desktopBarGroup}
                onDesktopBarGroupChange={setDesktopBarGroup}
              />
            </div>

            {/* PAD BANK */}
            <div
              className={cn(
                "p-3 lg:p-4 flex flex-col",
                mobileView !== 'pads' && "hidden md:flex"
              )}
              style={{
                background: '#101010',
                border: '1px solid #181818',
                boxShadow: 'inset 0 1px 4px rgba(0,0,0,0.5)',
              }}
            >
              <PadLayout />
            </div>
          </div>

          {/* MOBILE: Stacked layout with view switching */}
          <div className="md:hidden flex flex-col flex-1 min-h-0 overflow-hidden">
            {/* SEQUENCER SCREEN */}
            <div
              className={cn(
                "p-1.5 flex-1 min-h-0 flex flex-col overflow-hidden",
                mobileView !== 'sequencer' && "hidden"
              )}
              style={{
                background: '#0c0c0c',
                border: '1px solid #0a0a0a',
                boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.8), inset 0 0 0 1px rgba(0,0,0,0.5)',
              }}
            >
              <SequencerGrid
                currentStep={state.visualStep}
                isPlaying={state.isPlaying}
                mobileBar={mobileBar}
                desktopBarGroup={desktopBarGroup}
                onDesktopBarGroupChange={setDesktopBarGroup}
              />
            </div>

            {/* PAD BANK */}
            <div
              className={cn(
                "p-1.5 flex-1 min-h-0 flex flex-col overflow-hidden",
                mobileView !== 'pads' && "hidden"
              )}
              style={{
                background: '#101010',
                border: '1px solid #181818',
                boxShadow: 'inset 0 1px 4px rgba(0,0,0,0.5)',
              }}
            >
              <PadLayout />
            </div>
          </div>
        </div>

        {/* BOTTOM STRIP - Desktop only */}
        <div
          className="hidden md:flex px-4 lg:px-6 py-2 lg:py-3 items-center justify-center"
          style={{
            background: '#151515',
            borderTop: '1px solid #1a1a1a',
            borderRadius: '0 0 4px 4px',
          }}
        >
          <span className="hw-label text-[7px] lg:text-[8px]" style={{ color: '#333' }}>
            Web Audio Engine •{' '}
            <span style={{ color: '#e68a00' }}>
              {activeManifest?.name || 'Loading...'}
            </span>
            {' '}• Swing {Math.round(state.swingAmount * 100)}%
          </span>
        </div>
      </div>
    </div>
  );
}
