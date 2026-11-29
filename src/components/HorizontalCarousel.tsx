import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';

interface HorizontalCarouselProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

export function HorizontalCarousel({
  title,
  subtitle,
  children,
  actionLabel,
  onAction,
}: HorizontalCarouselProps) {
  const { ref: sectionRef, visible } = useRevealOnScroll<HTMLElement>(0.06);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const dragState = useRef({ active: false, startX: 0, scrollLeft: 0 });

  const updateScrollButtons = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateScrollButtons();
    const handleResize = () => updateScrollButtons();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [children]);

  const scrollByCards = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  const onMouseDown = (e: React.MouseEvent) => {
    const el = trackRef.current;
    if (!el) return;
    dragState.current = {
      active: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
    };
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragState.current.active || !trackRef.current) return;
    const x = e.pageX - trackRef.current.offsetLeft;
    const walk = (x - dragState.current.startX) * 1.15;
    if (Math.abs(walk) > 6) {
      e.preventDefault();
      trackRef.current.scrollLeft = dragState.current.scrollLeft - walk;
    }
  };

  const stopDragging = () => {
    dragState.current.active = false;
  };

  return (
    <section
      ref={sectionRef}
      className={`reveal-section ${visible ? 'is-visible' : ''} space-y-5`}
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#183426] dark:text-[#F4EFE4]">
            {title}
          </h2>
          {subtitle && (
            <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] mt-1">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="hidden sm:inline-flex text-sm font-medium text-[#254735] dark:text-[#D9AC56] hover:underline mr-2 whitespace-nowrap cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              disabled={!canPrev}
              aria-label={`Previous ${title}`}
              className="w-9 h-9 rounded-full border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] flex items-center justify-center text-[#252A26] dark:text-[#F4EFE4] disabled:opacity-35 disabled:cursor-not-allowed hover:border-[#254735] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCards(1)}
              disabled={!canNext}
              aria-label={`Next ${title}`}
              className="w-9 h-9 rounded-full border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] flex items-center justify-center text-[#252A26] dark:text-[#F4EFE4] disabled:opacity-35 disabled:cursor-not-allowed hover:border-[#254735] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="relative">
        <div
          ref={trackRef}
          onScroll={updateScrollButtons}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={stopDragging}
          onMouseLeave={stopDragging}
          className="flex gap-5 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory pb-2 cursor-grab active:cursor-grabbing"
        >
          {children}
        </div>
        {canNext && (
          <div
            aria-hidden="true"
            className="pointer-events-none hidden md:block absolute top-0 right-0 bottom-2 w-12 bg-gradient-to-l from-[#F7F3EA] dark:from-[#121915] to-transparent"
          />
        )}
      </div>
    </section>
  );
}
