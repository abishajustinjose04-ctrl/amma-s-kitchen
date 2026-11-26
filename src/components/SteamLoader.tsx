import { Flame } from 'lucide-react';

interface SteamLoaderProps {
  label?: string;
  sublabel?: string;
  compact?: boolean;
}

export function SteamLoader({
  label = 'Simmering in the kitchen...',
  sublabel = 'Preparing free-tier Gemini response',
  compact = false,
}: SteamLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] ${
        compact ? 'px-4 py-3' : 'p-6'
      } flex items-center gap-4`}
    >
      <div className="relative flex flex-col items-center justify-end w-10 h-10 shrink-0">
        <div className="flex items-end gap-1.5 mb-1">
          <span
            className="w-1.5 h-3 rounded-full bg-[#C47752]/70 animate-steam-dot"
            style={{ animationDelay: '0ms' }}
          />
          <span
            className="w-1.5 h-4 rounded-full bg-[#D9AC56]/80 animate-steam-dot"
            style={{ animationDelay: '220ms' }}
          />
          <span
            className="w-1.5 h-3 rounded-full bg-[#254735]/70 dark:bg-[#3E7356] animate-steam-dot"
            style={{ animationDelay: '440ms' }}
          />
        </div>
        <Flame className="w-4 h-4 text-[#C47752]" aria-hidden="true" />
      </div>

      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#183426] dark:text-[#F4EFE4]">{label}</p>
        {sublabel && <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] mt-0.5">{sublabel}</p>}
      </div>
    </div>
  );
}
