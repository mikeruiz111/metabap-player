import { useRef, useCallback, useState } from 'react';
import { cn } from '@/lib/utils';

interface TransportControlsProps {
  isPlaying: boolean;
  swingAmount: number;
  onPlay: () => void;
  onStop: () => void;
  onClear: () => void;
  onSwingChange: (value: number) => void;
}

// Compact rotary knob for swing control
function RotaryKnob({
  value,
  min,
  max,
  onChange,
  size = 'normal',
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  size?: 'small' | 'normal';
}) {
  const knobRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const startY = useRef(0);
  const startValue = useRef(0);

  const normalizedValue = (value - min) / (max - min);
  const rotation = -135 + normalizedValue * 270;

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    setIsDragging(true);
    startY.current = e.clientY;
    startValue.current = value;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, [value]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDragging) return;
    const deltaY = startY.current - e.clientY;
    const sensitivity = 0.5;
    const deltaValue = (deltaY * sensitivity * (max - min)) / 100;
    const newValue = Math.max(min, Math.min(max, startValue.current + deltaValue));
    onChange(Math.round(newValue));
  }, [isDragging, min, max, onChange]);

  const handlePointerUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const isSmall = size === 'small';
  const containerSize = isSmall ? 'w-6 h-6' : 'w-8 h-8';
  const knobSize = isSmall ? 'w-5 h-5' : 'w-6 h-6';
  const tickOrigin = isSmall ? '50% 12px' : '50% 16px';

  // Generate tick marks
  const ticks: React.ReactNode[] = [];
  for (let i = 0; i <= 10; i++) {
    const tickAngle = -135 + (i / 10) * 270;
    const isMain = i % 5 === 0;
    ticks.push(
      <div
        key={i}
        className="absolute"
        style={{
          width: '1px',
          height: isMain ? (isSmall ? '3px' : '4px') : (isSmall ? '2px' : '3px'),
          background: isMain ? '#444' : '#2a2a2a',
          top: '1px',
          left: '50%',
          transformOrigin: tickOrigin,
          transform: `translateX(-50%) rotate(${tickAngle}deg)`,
        }}
      />
    );
  }

  return (
    <div className="flex items-center gap-1 md:gap-2 lg:gap-3">
      <span className="hw-label text-[6px] md:text-[8px] lg:text-[9px]" style={{ color: '#555' }}>Swing</span>

      {/* Knob container */}
      <div className={cn("relative flex items-center justify-center", containerSize)}>
        {ticks}
        <div
          ref={knobRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={cn("rotary-knob rounded-full cursor-grab relative", knobSize, isDragging && "cursor-grabbing")}
          style={{ transform: `rotate(${rotation}deg)` }}
        >
          <div
            className="rotary-knob-indicator absolute w-0.5 h-2 rounded-sm"
            style={{ top: '2px', left: '50%', transform: 'translateX(-50%)' }}
          />
        </div>
      </div>

      {/* Digital readout */}
      <div className="hw-display px-1 md:px-2 lg:px-2.5 py-0.5 md:py-1">
        <span className="hw-readout text-[9px] md:text-xs lg:text-sm font-bold tabular-nums">
          {Math.round(value)}%
        </span>
      </div>
    </div>
  );
}

export function TransportControls({
  isPlaying,
  swingAmount,
  onPlay,
  onStop,
  onClear,
  onSwingChange,
}: TransportControlsProps) {
  return (
    <div className="flex items-center gap-3 md:gap-4 lg:gap-6 flex-wrap">
      {/* Transport buttons */}
      <div className="flex items-center gap-2 md:gap-2.5 lg:gap-3">
        <button
          onClick={onPlay}
          disabled={isPlaying}
          className={cn(
            "hw-btn flex items-center gap-1.5 md:gap-2 px-3 md:px-4 lg:px-5 py-1.5 md:py-2 lg:py-2.5 text-[9px] md:text-[10px] lg:text-[11px] uppercase tracking-[0.08em] font-semibold",
            "disabled:opacity-40",
            isPlaying && "hw-btn-pressed"
          )}
        >
          <span className={cn("led", isPlaying && "led-on-green")} style={{ width: '6px', height: '6px' }} />
          <span>Play</span>
        </button>

        <button
          onClick={onStop}
          className="hw-btn flex items-center gap-1.5 md:gap-2 px-3 md:px-4 lg:px-5 py-1.5 md:py-2 lg:py-2.5 text-[9px] md:text-[10px] lg:text-[11px] uppercase tracking-[0.08em] font-semibold"
        >
          <span className={cn("led", !isPlaying && "led-on-red")} style={{ width: '6px', height: '6px' }} />
          <span>Stop</span>
        </button>

        <button
          onClick={onClear}
          className="hw-btn px-3 md:px-4 lg:px-5 py-1.5 md:py-2 lg:py-2.5 text-[9px] md:text-[10px] lg:text-[11px] uppercase tracking-[0.08em] font-semibold"
        >
          Clear
        </button>
      </div>

      {/* Divider */}
      <div className="hidden md:block w-px h-7 lg:h-8" style={{ background: '#2a2a2a' }} />

      {/* BPM Display */}
      <div className="flex items-center gap-2 md:gap-2.5 lg:gap-3">
        <span className="hidden md:inline hw-label text-[8px] lg:text-[9px]" style={{ color: '#555' }}>Tempo</span>
        <div className="hw-display px-2 md:px-3 lg:px-4 py-1 md:py-1.5 lg:py-2">
          <span className="hw-readout text-sm md:text-base lg:text-lg font-bold tabular-nums">85</span>
        </div>
      </div>

      {/* Divider */}
      <div className="hidden md:block w-px h-7 lg:h-8" style={{ background: '#2a2a2a' }} />

      {/* Swing Rotary Knob */}
      <RotaryKnob
        value={swingAmount * 100}
        min={0}
        max={20}
        onChange={(v) => onSwingChange(v / 100)}
        size="normal"
      />
    </div>
  );
}
