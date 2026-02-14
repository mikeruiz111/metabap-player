import { useState, useEffect, useRef } from 'react';
import { audioEngine, type SoundId } from '@/lib/audioEngine';
import { PACKS, type PackConfig, type PackManifest } from '@/config/packs';
import { cn } from '@/lib/utils';
import { ChevronDown, Lock } from 'lucide-react';

interface PackSelectorProps {
  className?: string;
}

export function PackSelector({ className }: PackSelectorProps) {
  const [activePack, setActivePack] = useState<string>(audioEngine.getActivePack());
  const [activeManifest, setActiveManifest] = useState<PackManifest | null>(audioEngine.getActiveManifest());
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = audioEngine.onPackChange((packId, manifest) => {
      setActivePack(packId);
      setActiveManifest(manifest);
    });
    return unsubscribe;
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleSelectPack = async (pack: PackConfig) => {
    if (pack.isLocked || isLoading || pack.id === activePack) {
      if (pack.isLocked) return; // Don't do anything for locked packs
      setIsOpen(false);
      return;
    }

    setIsLoading(true);
    setIsOpen(false);

    try {
      await audioEngine.setPack(pack.id);
    } finally {
      setIsLoading(false);
    }
  };

  const currentPackConfig = PACKS.find(p => p.id === activePack);
  const displayName = activeManifest?.name || currentPackConfig?.name || activePack;

  return (
    <div className={cn("relative", className)} ref={dropdownRef}>
      {/* Label */}
      <span className="hw-label text-[7px] md:text-[8px] mr-2" style={{ color: '#444' }}>
        PACK
      </span>

      {/* Dropdown Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isLoading}
        className="relative inline-flex items-center gap-1.5"
        style={{
          background: 'linear-gradient(180deg, #252525 0%, #1a1a1a 100%)',
          border: '1px solid #1a1a1a',
          borderRadius: '3px',
          padding: '4px 8px',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 2px 4px rgba(0,0,0,0.5)',
        }}
      >
        {/* Active indicator LED */}
        <span
          className="w-1.5 h-1.5 rounded-full"
          style={{
            background: '#e68a00',
            boxShadow: '0 0 4px #e68a00',
          }}
        />

        {/* Pack name */}
        <span
          className="text-[9px] md:text-[10px] font-bold uppercase tracking-wider"
          style={{ color: '#e68a00' }}
        >
          {isLoading ? 'Loading...' : displayName}
        </span>

        {/* Chevron */}
        <ChevronDown
          className={cn(
            "w-3 h-3 transition-transform duration-150",
            isOpen && "rotate-180"
          )}
          style={{ color: '#666' }}
        />
      </button>

      {/* Dropdown Menu */}
      <div
        className={cn(
          "absolute top-full right-0 mt-1 z-50 min-w-[160px] max-h-[200px] overflow-y-auto",
          "transition-all duration-150",
          isOpen ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1 pointer-events-none"
        )}
        style={{
          background: 'linear-gradient(180deg, #1e1e1e 0%, #161616 100%)',
          border: '1px solid #2a2a2a',
          borderRadius: '4px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.03)',
        }}
      >
        {PACKS.map((pack) => {
          const isActive = pack.id === activePack;
          const isLocked = pack.isLocked;

          return (
            <button
              key={pack.id}
              onClick={() => handleSelectPack(pack)}
              disabled={isLocked}
              className={cn(
                "w-full flex items-center gap-2 px-3 py-2 text-left",
                "transition-colors duration-100",
                !isLocked && !isActive && "hover:bg-[#252525]",
                isLocked && "cursor-not-allowed opacity-50"
              )}
              style={{
                background: isActive ? 'rgba(230,138,0,0.1)' : 'transparent',
                borderBottom: '1px solid #1a1a1a',
              }}
            >
              {/* Active indicator */}
              <span
                className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{
                  background: isActive ? '#e68a00' : '#2a2a2a',
                  boxShadow: isActive ? '0 0 4px #e68a00' : 'none',
                }}
              />

              {/* Pack name */}
              <span
                className="flex-1 text-[10px] font-semibold uppercase tracking-wide"
                style={{ color: isActive ? '#e68a00' : isLocked ? '#444' : '#888' }}
              >
                {pack.name}
              </span>

              {/* Lock icon for locked packs */}
              {isLocked && (
                <Lock className="w-3 h-3 flex-shrink-0" style={{ color: '#444' }} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
