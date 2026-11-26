import { useEffect, useState } from 'react';
import { Utensils } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackSrc?: string;
}

export function SafeImage({ src, alt, className = '', fallbackTitle, fallbackSrc }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const [triedFallback, setTriedFallback] = useState(false);

  useEffect(() => {
    setFailed(false);
    setTriedFallback(false);
  }, [src, fallbackSrc]);

  const activeSrc = !triedFallback ? src : fallbackSrc || '';

  if (failed || !activeSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFE9DC] dark:bg-[#222D27] text-[#254735] dark:text-[#D9AC56] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="w-7 h-7 opacity-70 mb-2" aria-hidden="true" />
        {fallbackTitle && (
          <span className="text-xs font-medium text-[#5A625B] dark:text-[#B0B8AF] line-clamp-2 max-w-[180px]">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (!triedFallback && fallbackSrc && fallbackSrc !== src) {
          setTriedFallback(true);
        } else {
          setFailed(true);
        }
      }}
      className={className}
    />
  );
}
