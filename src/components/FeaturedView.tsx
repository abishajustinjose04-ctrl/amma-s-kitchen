import { ArrowRight, Clock, Sparkles, Star } from 'lucide-react';
import { useMemo, type CSSProperties } from 'react';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';
import { useLanguage } from '../i18n/translations';
import type { Cookbook, Recipe } from '../types';
import { RecipeCard } from './RecipeCard';
import { SafeImage } from './SafeImage';
import { SteamOverlay } from './SteamOverlay';

interface FeaturedViewProps {
  recipes: Recipe[];
  cookbooks: Cookbook[];
  onSelectRecipe: (recipe: Recipe) => void;
  onToggleFavourite: (recipeId: number, e: React.MouseEvent) => void;
  onToggleSave: (recipeId: number, e: React.MouseEvent) => void;
  onBrowseCategory: (category: string) => void;
}

export function FeaturedView({
  recipes,
  cookbooks,
  onSelectRecipe,
  onToggleFavourite,
  onToggleSave,
  onBrowseCategory,
}: FeaturedViewProps) {
  const { language, t, translateCategory } = useLanguage();

  const recipeOfDay = useMemo(() => {
    if (recipes.length === 0) return null;
    const featured = recipes.filter((r) => r.isFeatured);
    const pool = featured.length > 0 ? featured : recipes;
    const dayIndex = new Date().getDate() % pool.length;
    return pool[dayIndex];
  }, [recipes]);

  const seasonalComforts = useMemo(() => {
    return recipes
      .filter((r) =>
        ['Beverages', 'Breakfast', 'Lunch', 'Healthy food'].some(
          (tag) => r.mealType === tag || (r.categories || []).includes(tag)
        )
      )
      .slice(0, 6);
  }, [recipes]);

  const editorsPicks = useMemo(() => {
    const featured = recipes.filter((r) => r.isFeatured && r.id !== recipeOfDay?.id);
    if (featured.length >= 3) return featured.slice(0, 6);
    return [...recipes].sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0)).slice(0, 6);
  }, [recipes, recipeOfDay]);

  const traditionalFavs = useMemo(() => {
    return recipes
      .filter((r) => r.difficulty === 'Traditional' || (r.categories || []).includes('Traditional'))
      .slice(0, 6);
  }, [recipes]);

  const picksReveal = useRevealOnScroll<HTMLElement>(0.06);
  const seasonalReveal = useRevealOnScroll<HTMLElement>(0.06);
  const traditionalReveal = useRevealOnScroll<HTMLElement>(0.06);
  const collectionsReveal = useRevealOnScroll<HTMLElement>(0.06);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 space-y-16">
      {/* Header */}
      <header className="space-y-2 max-w-3xl">
        <p className="animate-enter text-xs font-medium text-[#C47752] dark:text-[#D48763]">
          {t('featuredHubKicker')}
        </p>
        <h1
          className="animate-enter font-display text-3xl sm:text-5xl font-semibold text-[#183426] dark:text-[#F4EFE4] [text-wrap:balance]"
          style={{ '--enter-delay': '80ms' } as CSSProperties}
        >
          {t('featuredHubTitle')}
        </h1>
        <p
          className="animate-enter text-sm sm:text-base text-[#5A625B] dark:text-[#B0B8AF] leading-relaxed"
          style={{ '--enter-delay': '160ms' } as CSSProperties}
        >
          {t('featuredHubSub')}
        </p>
      </header>

      {/* Spotlight Spread: Recipe of the Day */}
      {recipeOfDay && (
        <section
          className="animate-enter-media rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-sm"
          style={{ '--enter-delay': '120ms' } as CSSProperties}
        >
          <div className="lg:col-span-7 relative min-h-[300px] sm:min-h-[380px] overflow-hidden">
            <SafeImage
              src={recipeOfDay.imageUrl}
              alt={recipeOfDay.title}
              className="w-full h-full object-cover"
            />
            <SteamOverlay active />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"
            />
          </div>

          <div className="lg:col-span-5 p-7 sm:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C47752] dark:text-[#D9AC56]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('recipeOfDay')}</span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183426] dark:text-[#F4EFE4] leading-tight">
                {language === 'ta' && recipeOfDay.tamilTitle ? recipeOfDay.tamilTitle : recipeOfDay.title}
              </h2>

              {recipeOfDay.tamilTitle && (
                <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF]">
                  {language === 'ta' ? recipeOfDay.title : recipeOfDay.tamilTitle}
                </p>
              )}

              <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] leading-relaxed">
                {recipeOfDay.description}
              </p>

              {recipeOfDay.familyMemory && (
                <blockquote className="border-l-2 border-[#D9AC56] pl-3.5 italic text-xs sm:text-sm text-[#252A26] dark:text-[#F4EFE4]/90">
                  &ldquo;{recipeOfDay.familyMemory}&rdquo;
                </blockquote>
              )}
            </div>

            <div className="space-y-4 pt-3 border-t border-[#E3DDD0] dark:border-[#2C3A32]">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#5A625B] dark:text-[#B0B8AF] font-mono-tabular">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  {recipeOfDay.prepTime + recipeOfDay.cookTime} mins
                </span>
                <span>{translateCategory(recipeOfDay.cuisine)}</span>
                {recipeOfDay.avgRating !== null && (
                  <span className="inline-flex items-center gap-1 text-[#183426] dark:text-[#F4EFE4]">
                    <Star className="w-3.5 h-3.5 fill-[#D9AC56] text-[#D9AC56]" aria-hidden="true" />
                    {recipeOfDay.avgRating}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => onSelectRecipe(recipeOfDay)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#254735] hover:bg-[#183426] dark:bg-[#3E7356] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
              >
                <span>{t('cookThisNow')}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Editor's Picks */}
      <section
        ref={picksReveal.ref}
        className={`reveal-section ${picksReveal.visible ? 'is-visible' : ''} space-y-5`}
      >
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              {t('editorsPicksTitle')}
            </h2>
            <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] mt-1">
              {t('featuredRecipesSub')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onBrowseCategory('All')}
            className="text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer shrink-0"
          >
            {t('discoverTitle')} →
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {editorsPicks.map((r, idx) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              onSelect={onSelectRecipe}
              onToggleFavourite={onToggleFavourite}
              onToggleSave={onToggleSave}
              className="reveal-child"
              style={{ '--enter-delay': `${Math.min(idx, 5) * 65}ms` } as CSSProperties}
            />
          ))}
        </div>
      </section>

      {/* Seasonal & Comforting Table */}
      <section
        ref={seasonalReveal.ref}
        className={`reveal-section ${seasonalReveal.visible ? 'is-visible' : ''} space-y-5`}
      >
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              {t('seasonalSectionTitle')}
            </h2>
            <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] mt-1">
              Warm morning brews, wholesome broths, and comforting bowls for slow evenings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onBrowseCategory('Beverages')}
            className="text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer shrink-0"
          >
            {translateCategory('Beverages')} →
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {seasonalComforts.map((r, idx) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              onSelect={onSelectRecipe}
              onToggleFavourite={onToggleFavourite}
              onToggleSave={onToggleSave}
              className="reveal-child"
              style={{ '--enter-delay': `${Math.min(idx, 5) * 65}ms` } as CSSProperties}
            />
          ))}
        </div>
      </section>

      {/* Traditional Family Favourites */}
      <section
        ref={traditionalReveal.ref}
        className={`reveal-section ${traditionalReveal.visible ? 'is-visible' : ''} space-y-5`}
      >
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              {t('traditionalFavTitle')}
            </h2>
            <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] mt-1">
              {t('traditionalSub')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onBrowseCategory('Traditional')}
            className="text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer shrink-0"
          >
            {translateCategory('Traditional')} →
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {traditionalFavs.map((r, idx) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              onSelect={onSelectRecipe}
              onToggleFavourite={onToggleFavourite}
              onToggleSave={onToggleSave}
              className="reveal-child"
              style={{ '--enter-delay': `${Math.min(idx, 5) * 65}ms` } as CSSProperties}
            />
          ))}
        </div>
      </section>

      {/* Special Cookbook Collections */}
      {cookbooks.length > 0 && (
        <section
          ref={collectionsReveal.ref}
          className={`reveal-section ${collectionsReveal.visible ? 'is-visible' : ''} space-y-5`}
        >
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
            {t('curatedCollectionsTitle')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {cookbooks.map((cb, idx) => (
              <article
                key={cb.id}
                style={{ '--enter-delay': `${Math.min(idx, 7) * 60}ms` } as CSSProperties}
                className="reveal-child rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] overflow-hidden">
                  <SafeImage src={cb.coverImage} alt={cb.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <p className="text-[11px] text-[#C47752] font-medium">
                      {cb.authorName} · {cb.recipeCount} dishes
                    </p>
                    <h3 className="font-display font-semibold text-base mt-1 text-[#183426] dark:text-[#F4EFE4]">
                      {cb.title}
                    </h3>
                    <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] mt-1 line-clamp-2">
                      {cb.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const firstId = cb.recipeIds?.[0];
                      const match = recipes.find((r) => r.id === firstId) || recipes[0];
                      if (match) onSelectRecipe(match);
                    }}
                    className="text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline text-left cursor-pointer"
                  >
                    Open Collection →
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
