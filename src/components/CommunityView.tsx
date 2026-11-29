import { ArrowLeft, Plus } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';
import type { Cookbook, Recipe } from '../types';
import { RecipeCard } from './RecipeCard';
import { SafeImage } from './SafeImage';

interface CommunityViewProps {
  recipes: Recipe[];
  cookbooks: Cookbook[];
  onSelectRecipe: (recipe: Recipe) => void;
  onToggleFavourite: (recipeId: number, e: React.MouseEvent) => void;
  onToggleSave?: (recipeId: number, e: React.MouseEvent) => void;
  onAddRecipe: () => void;
}

export function CommunityView({
  recipes,
  cookbooks,
  onSelectRecipe,
  onToggleFavourite,
  onToggleSave,
  onAddRecipe,
}: CommunityViewProps) {
  const [sortBy, setSortBy] = useState<'trending' | 'newest'>('trending');
  const [selectedCookbookId, setSelectedCookbookId] = useState<number | null>(null);
  const cookbooksReveal = useRevealOnScroll<HTMLElement>(0.06);

  const selectedCookbook = useMemo(
    () => cookbooks.find((cb) => cb.id === selectedCookbookId) || null,
    [cookbooks, selectedCookbookId]
  );

  const sortedRecipes = useMemo(() => {
    const base = selectedCookbook
      ? recipes.filter((r) => (selectedCookbook.recipeIds || []).includes(r.id))
      : recipes;
    const list = [...base];
    if (sortBy === 'newest') {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else {
      list.sort((a, b) => b.likesCount - a.likesCount);
    }
    return list;
  }, [recipes, sortBy, selectedCookbook]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="animate-enter">
          <p className="text-xs font-medium text-[#C47752] dark:text-[#D48763]">Shared Tables</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
            Community Kitchen
          </h1>
          <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] mt-1">
            Explore heirloom dishes and everyday home cooking shared openly by families.
          </p>
        </div>

        <div className="animate-enter flex items-center gap-3" style={{ '--enter-delay': '100ms' } as CSSProperties}>
          <div className="inline-flex rounded-lg p-1 bg-[#EFE9DC] dark:bg-[#222D27]">
            <button
              type="button"
              onClick={() => setSortBy('trending')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                sortBy === 'trending'
                  ? 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#183426] dark:text-[#F4EFE4]'
                  : 'text-[#5A625B]'
              }`}
            >
              Most Loved
            </button>
            <button
              type="button"
              onClick={() => setSortBy('newest')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                sortBy === 'newest'
                  ? 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#183426] dark:text-[#F4EFE4]'
                  : 'text-[#5A625B]'
              }`}
            >
              Recently Shared
            </button>
          </div>

          <button
            type="button"
            onClick={onAddRecipe}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#254735] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Share a Recipe
          </button>
        </div>
      </div>

      {/* Public Cookbooks Strip */}
      {cookbooks.length > 0 && (
        <section
          ref={cookbooksReveal.ref}
          className={`reveal-section ${cookbooksReveal.visible ? 'is-visible' : ''} space-y-4`}
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              Community Cookbooks
            </h2>
            {selectedCookbook && (
              <button
                type="button"
                onClick={() => setSelectedCookbookId(null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Show all community dishes
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {cookbooks.slice(0, 3).map((cb, idx) => {
              const isSelected = selectedCookbookId === cb.id;
              return (
                <button
                  key={cb.id}
                  type="button"
                  onClick={() => setSelectedCookbookId(isSelected ? null : cb.id)}
                  style={{ '--enter-delay': `${idx * 70}ms` } as CSSProperties}
                  className={`reveal-child text-left rounded-xl border p-4 flex items-center gap-4 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#254735] dark:border-[#D9AC56] bg-[#FFFDF8] dark:bg-[#1A231E] ring-1 ring-[#254735]/30 dark:ring-[#D9AC56]/30'
                      : 'border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] hover:border-[#254735] dark:hover:border-[#D9AC56]'
                  }`}
                >
                  <SafeImage
                    src={cb.coverImage}
                    alt={cb.title}
                    className="w-20 h-20 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#C47752] font-medium">
                      {cb.isDemo ? 'Sample Collection' : `By ${cb.authorName}`} · {cb.recipeCount} dishes
                    </p>
                    <h3 className="font-display font-semibold text-base truncate">{cb.title}</h3>
                    <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] line-clamp-2 mt-0.5">{cb.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Selected Cookbook Header Banner */}
      {selectedCookbook && (
        <div className="animate-enter rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-[#183426] dark:text-[#F4EFE4]">
            Showing recipes in <span className="font-display font-semibold">{selectedCookbook.title}</span> ({sortedRecipes.length})
          </p>
          <button
            type="button"
            onClick={() => setSelectedCookbookId(null)}
            className="text-xs font-semibold text-[#C47752] hover:underline cursor-pointer"
          >
            Clear filter
          </button>
        </div>
      )}

      {/* Public Recipes Grid */}
      {sortedRecipes.length === 0 ? (
        <div className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-10 text-center space-y-2">
          <p className="font-display text-xl font-semibold">No dishes found in this cookbook yet</p>
          <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF]">
            Browse all shared recipes or share your own family favourite.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedRecipes.map((r, idx) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              onSelect={onSelectRecipe}
              onToggleFavourite={onToggleFavourite}
              onToggleSave={onToggleSave}
              className="animate-enter"
              style={{ '--enter-delay': `${Math.min(idx, 9) * 45}ms` } as CSSProperties}
            />
          ))}
        </div>
      )}
    </div>
  );
}
