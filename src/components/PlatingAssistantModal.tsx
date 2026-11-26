import { Sparkles, Utensils, X } from 'lucide-react';
import { useState } from 'react';
import { api, ApiError } from '../services/api';
import type { PlatingGuide, PlatingZone, Recipe } from '../types';
import { buildPlatingGuide, normalizePlatingGuide } from '../utils/recipeMath';
import { SteamLoader } from './SteamLoader';

interface PlatingAssistantModalProps {
  recipe: Pick<Recipe, 'title' | 'mealType' | 'cuisine' | 'dietaryType' | 'platingNotes' | 'ingredients'>;
  onClose: () => void;
}

const TONE_STYLES: Record<PlatingZone['tone'], { fill: string; stroke: string; badge: string }> = {
  forest: { fill: '#254735', stroke: '#183426', badge: 'bg-[#254735] text-[#FFFDF8]' },
  saffron: { fill: '#D9AC56', stroke: '#9E782B', badge: 'bg-[#D9AC56] text-[#183426]' },
  terracotta: { fill: '#C47752', stroke: '#8F4D2F', badge: 'bg-[#C47752] text-[#FFFDF8]' },
  cream: { fill: '#F7F3EA', stroke: '#C9C0AE', badge: 'bg-[#EFE9DC] text-[#252A26]' },
  spice: { fill: '#4B3A2C', stroke: '#2B2017', badge: 'bg-[#4B3A2C] text-[#FFFDF8]' },
};

const ZONE_COORDS: Record<PlatingZone['position'], { cx: number; cy: number; r: number }> = {
  center: { cx: 210, cy: 155, r: 52 },
  'top-left': { cx: 105, cy: 82, r: 34 },
  'top-right': { cx: 315, cy: 82, r: 34 },
  'bottom-left': { cx: 95, cy: 198, r: 28 },
  'bottom-right': { cx: 325, cy: 198, r: 30 },
  'side-bowl': { cx: 345, cy: 135, r: 26 },
};

export function PlatingAssistantModal({ recipe, onClose }: PlatingAssistantModalProps) {
  const [style, setStyle] = useState<'banana_leaf' | 'modern_plate' | 'brass_thali'>('banana_leaf');
  const [guide, setGuide] = useState<PlatingGuide>(() => buildPlatingGuide(recipe, 'banana_leaf'));
  const [activeZoneIdx, setActiveZoneIdx] = useState(0);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleStyleChange = (nextStyle: 'banana_leaf' | 'modern_plate' | 'brass_thali') => {
    setStyle(nextStyle);
    setGuide(buildPlatingGuide(recipe, nextStyle));
    setActiveZoneIdx(0);
    setAiError(null);
  };

  const handleAiEnhance = async () => {
    setLoadingAi(true);
    setAiError(null);
    try {
      const res = await api.aiPlating({
        title: recipe.title,
        cuisine: recipe.cuisine,
        mealType: recipe.mealType,
        ingredients: recipe.ingredients.map((i) => i.name).slice(0, 12),
        servingStyle: style,
      });
      if (res.guide && Array.isArray(res.guide.zones) && res.guide.zones.length > 0) {
        setGuide(normalizePlatingGuide(res.guide, recipe, style));
        setActiveZoneIdx(0);
      } else {
        setAiError('AI could not generate a complete plating layout. Keeping your local guide.');
      }
    } catch (err) {
      setAiError(err instanceof ApiError ? err.message : 'AI plating assistant is currently unavailable.');
    } finally {
      setLoadingAi(false);
    }
  };

  const activeZone = guide.zones[activeZoneIdx] || guide.zones[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plating-modal-title"
    >
      <div className="w-full max-w-4xl rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] shadow-xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-[#E3DDD0] dark:border-[#2C3A32] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#C47752] dark:text-[#D48763]">Plate It Beautifully</p>
            <h2 id="plating-modal-title" className="font-display text-xl sm:text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              {guide.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plating assistant"
            className="p-2 rounded-lg text-[#5A625B] hover:bg-[#EFE9DC] dark:hover:bg-[#222D27] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
          {/* Serving Vessel Switcher + AI Enhance */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg p-1 bg-[#F7F3EA] dark:bg-[#121915] border border-[#E3DDD0] dark:border-[#2C3A32]">
              {[
                { id: 'banana_leaf' as const, label: 'Banana Leaf' },
                { id: 'brass_thali' as const, label: 'Brass Thali' },
                { id: 'modern_plate' as const, label: 'Ceramic Plate' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleStyleChange(opt.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    style === opt.id
                      ? 'bg-[#254735] text-[#FFFDF8]'
                      : 'text-[#5A625B] dark:text-[#B0B8AF] hover:text-[#252A26]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAiEnhance}
              disabled={loadingAi}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#254735] text-xs font-medium text-[#254735] dark:text-[#D9AC56] dark:border-[#D9AC56] hover:bg-[#254735]/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {loadingAi ? 'Designing layout...' : 'Tailor Plating with Gemini AI'}
            </button>
          </div>

          {loadingAi && (
            <SteamLoader
              compact
              label="Arranging bespoke plating layout..."
              sublabel="Balancing colors, vessels, and garnishes"
            />
          )}

          {aiError && (
            <p className="text-xs text-[#C47752] bg-[#C47752]/10 rounded-lg px-3 py-2">{aiError}</p>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Visual Interactive Diagram */}
            <div className="lg:col-span-7 space-y-3">
              <div className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-4">
                <svg
                  viewBox="0 0 420 260"
                  className="w-full h-auto"
                  role="img"
                  aria-label="Visual plating arrangement diagram"
                >
                  {/* Base surface */}
                  {style === 'banana_leaf' ? (
                    <g>
                      <path
                        d="M 28 52 Q 210 18 392 48 L 388 220 Q 210 245 32 212 Z"
                        fill="#2E5B3E"
                        stroke="#1E3F2A"
                        strokeWidth="2.5"
                      />
                      <line x1="32" y1="132" x2="390" y2="134" stroke="#4D805D" strokeWidth="2" strokeDasharray="4 2" />
                    </g>
                  ) : style === 'brass_thali' ? (
                    <g>
                      <circle cx="210" cy="132" r="118" fill="#C9A452" stroke="#8C6D27" strokeWidth="3" />
                      <circle cx="210" cy="132" r="106" fill="#E3C77D" stroke="#A68538" strokeWidth="1.5" />
                    </g>
                  ) : (
                    <g>
                      <ellipse cx="210" cy="134" rx="158" ry="110" fill="#FFFDF8" stroke="#D5CEC0" strokeWidth="2.5" />
                      <ellipse cx="210" cy="134" rx="126" ry="86" fill="none" stroke="#E9E4D8" strokeWidth="1.5" />
                    </g>
                  )}

                  {guide.zones.map((zone, idx) => {
                    const coord = ZONE_COORDS[zone.position] || ZONE_COORDS['side-bowl'];
                    const tone = TONE_STYLES[zone.tone] || TONE_STYLES.cream;
                    const selected = idx === activeZoneIdx;
                    const shortLabel =
                      zone.item.length > 10 ? `${zone.item.slice(0, 9).trim()}…` : zone.item;

                    return (
                      <g
                        key={`${zone.position}-${idx}`}
                        onClick={() => setActiveZoneIdx(idx)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={coord.cx}
                          cy={coord.cy}
                          r={coord.r + (selected ? 5 : 2)}
                          fill={tone.fill}
                          stroke={selected ? '#D9AC56' : tone.stroke}
                          strokeWidth={selected ? 3.5 : 1.5}
                          opacity={0.96}
                        />
                        <text
                          x={coord.cx}
                          y={coord.cy - 4}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="700"
                          fill={zone.tone === 'cream' || zone.tone === 'saffron' ? '#183426' : '#FFFDF8'}
                        >
                          {idx + 1}
                        </text>
                        <text
                          x={coord.cx}
                          y={coord.cy + 10}
                          textAnchor="middle"
                          fontSize="8"
                          fontWeight="500"
                          fill={zone.tone === 'cream' || zone.tone === 'saffron' ? '#252A26' : '#F7F3EA'}
                        >
                          {shortLabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {guide.zones.map((zone, idx) => (
                    <button
                      key={`legend-${idx}`}
                      type="button"
                      onClick={() => setActiveZoneIdx(idx)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                        idx === activeZoneIdx
                          ? 'bg-[#254735] text-[#FFFDF8]'
                          : 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4] border border-[#E3DDD0] dark:border-[#2C3A32]'
                      }`}
                    >
                      {idx + 1}. {zone.item}
                    </button>
                  ))}
                </div>

                <p className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF] text-center mt-2">
                  Schematic layout guide (not a photograph). Tap any numbered zone to inspect placement notes.
                </p>
              </div>

              {activeZone && (
                <div className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono-tabular text-xs font-semibold text-[#C47752]">
                      Zone {activeZoneIdx + 1}
                    </span>
                    <span className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">· {activeZone.label}</span>
                  </div>
                  <p className="font-display font-semibold text-base text-[#183426] dark:text-[#F4EFE4]">
                    {activeZone.item}
                  </p>
                  <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] mt-1">{activeZone.description}</p>
                </div>
              )}
            </div>

            {/* Step-by-step plating & garnishes */}
            <div className="lg:col-span-5 space-y-5">
              <div>
                <h3 className="font-display text-base font-semibold text-[#183426] dark:text-[#F4EFE4] mb-2">
                  Step-by-Step Plating
                </h3>
                <ol className="space-y-2 text-sm text-[#252A26] dark:text-[#F4EFE4]">
                  {guide.steps.map((step, idx) => (
                    <li key={idx} className="flex gap-2.5">
                      <span className="font-mono-tabular text-xs font-semibold text-[#254735] dark:text-[#D9AC56] mt-0.5">
                        {idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <h3 className="font-display text-base font-semibold text-[#183426] dark:text-[#F4EFE4] mb-2">
                  Garnishing Suggestions
                </h3>
                <ul className="space-y-1.5 text-sm text-[#5A625B] dark:text-[#B0B8AF]">
                  {guide.garnishes.map((g, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <Utensils className="w-3.5 h-3.5 text-[#C47752] shrink-0" aria-hidden="true" />
                      <span>{g}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="font-display text-base font-semibold text-[#183426] dark:text-[#F4EFE4] mb-2">
                  Serving Presentation Tips
                </h3>
                <ul className="space-y-1.5 text-sm text-[#5A625B] dark:text-[#B0B8AF]">
                  {guide.tips.map((t, idx) => (
                    <li key={idx}>• {t}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
