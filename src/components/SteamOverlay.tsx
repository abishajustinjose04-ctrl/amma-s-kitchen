interface SteamOverlayProps {
  active?: boolean;
  driftX?: number;
}

export function SteamOverlay({ active = false, driftX = 0 }: SteamOverlayProps) {
  const clampedDrift = Math.max(-18, Math.min(18, driftX));

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-10 top-6 overflow-hidden flex items-end justify-center"
      style={{
        transform: `translate3d(${clampedDrift}px, 0, 0)`,
        transition: 'transform 350ms ease-out',
      }}
    >
      <div className="relative w-3/4 h-2/3 max-w-md flex items-end justify-around">
        {[
          { delay: '0s', cls: 'steam-wisp-a', left: '15%', opacity: active ? 0.65 : 0.42 },
          { delay: '1.1s', cls: 'steam-wisp-b', left: '34%', opacity: active ? 0.72 : 0.48 },
          { delay: '0.55s', cls: 'steam-wisp-a', left: '54%', opacity: active ? 0.68 : 0.44 },
          { delay: '1.75s', cls: 'steam-wisp-b', left: '74%', opacity: active ? 0.6 : 0.38 },
        ].map((wisp, idx) => (
          <svg
            key={idx}
            viewBox="0 0 64 120"
            className={`w-14 sm:w-16 h-28 sm:h-36 ${wisp.cls}`}
            style={{
              animationDelay: wisp.delay,
              opacity: wisp.opacity,
              filter: 'blur(3px)',
            }}
          >
            <path
              d="M32 114 C18 92, 46 72, 30 48 C18 30, 42 14, 30 2"
              fill="none"
              stroke="rgba(255, 253, 248, 0.75)"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </svg>
        ))}
      </div>
    </div>
  );
}
