import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useLanguage } from '../i18n/translations';
import { FOOD_CATEGORIES, type Cookbook, type Recipe, type SearchFilters } from '../types';
import { filterRecipes } from '../utils/recipeMath';
import { RecipeCard } from './RecipeCard';
import { SafeImage } from './SafeImage';

const SEARCH_SUGGESTIONS = ['Idli', 'Fish Curry', 'Paneer', 'Pasta', 'Hakka Noodles', 'Masala Chai', 'Payasam'];

interface DiscoverViewProps {
  recipes: Recipe[];
  cookbooks: Cookbook[];
  initialQuery?: string;
  initialCategory?: string;
  onSelectRecipe: (recipe: Recipe) => void;
  onToggleFavourite: (recipeId: number, e: React.MouseEvent) => void;
  onToggleSave: (recipeId: number, e: React.MouseEvent) => void;
}

export function DiscoverView({
  recipes,
  cookbooks,
  initialQuery = '',
  initialCategory = 'All',
  onSelectRecipe,
  onToggleFavourite,
  onToggleSave,
}: DiscoverViewProps) {
  const { t, translateCategory } = useLanguage();
  const [filters, setFilters] = useState<SearchFilters>({
    query: initialQuery,
    category: initialCategory || 'All',
    mealType: 'All',
    dietaryType: 'All',
    cuisine: 'All',
    maxPrepTime: null,
    difficulty: 'All',
    sortBy: 'popular',
  });
  const [recentSearches, setRecentSearches] = useState<string[]>(['Sambar', 'Chicken Biryani']);

  useEffect(() => {
    setFilters((f) => ({
      ...f,
      query: initialQuery,
      category: initialCategory || 'All',
    }));
  }, [initialQuery, initialCategory]);

  const filtered = useMemo(() => filterRecipes(recipes, filters), [recipes, filters]);

  const matchingCookbooks = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    if (!q) return [];
    return cookbooks.filter(
      (c) => c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)
    );
  }, [cookbooks, filters.query]);

  const commitSearch = (term: string) => {
    setFilters((f) => ({ ...f, query: term }));
    const clean = term.trim();
    if (clean && !recentSearches.includes(clean)) {
      setRecentSearches((prev) => [clean, ...prev].slice(0, 5));
    }
  };

  const clearAll = () => {
    setFilters({
      query: '',
      category: 'All',
      mealType: 'All',
      dietaryType: 'All',
      cuisine: 'All',
      maxPrepTime: null,
      difficulty: 'All',
      sortBy: 'popular',
    });
  };

  const hasActiveFilters =
    filters.query !== '' ||
    filters.category !== 'All' ||
    filters.mealType !== 'All' ||
    filters.dietaryType !== 'All' ||
    filters.cuisine !== 'All' ||
    filters.maxPrepTime !== null ||
    filters.difficulty !== 'All';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <p className="animate-enter text-xs font-medium text-[#C47752] dark:text-[#D48763]">
          {t('discoverKicker')}
        </p>
        <h1
          className="animate-enter font-display text-3xl sm:text-4xl font-semibold text-[#183426] dark:text-[#F4EFE4]"
          style={{ '--enter-delay': '80ms' } as CSSProperties}
        >
          {t('discoverTitle')}
        </h1>
        <p
          className="animate-enter text-sm text-[#5A625B] dark:text-[#B0B8AF]"
          style={{ '--enter-delay': '150ms' } as CSSProperties}
        >
          {t('discoverSub')}
        </p>
      </div>

      {/* 13 Food Category Tabs */}
      <div
        className="animate-enter flex flex-wrap gap-2"
        style={{ '--enter-delay': '140ms' } as CSSProperties}
        role="tablist"
        aria-label="Food categories"
      >
        <button
          type="button"
          role="tab"
          aria-selected={filters.category === 'All'}
          onClick={() => setFilters((f) => ({ ...f, category: 'All' }))}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            filters.category === 'All'
              ? 'bg-[#254735] text-[#FFFDF8]'
              : 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#5A625B] dark:text-[#B0B8AF] border border-[#E3DDD0] dark:border-[#2C3A32] hover:border-[#254735]'
          }`}
        >
          {t('all')} ({recipes.length})
        </button>

        {FOOD_CATEGORIES.map((category) => {
          const active = filters.category === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilters((f) => ({ ...f, category }))}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#254735] text-[#FFFDF8]'
                  : 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#5A625B] dark:text-[#B0B8AF] border border-[#E3DDD0] dark:border-[#2C3A32] hover:border-[#254735]'
              }`}
            >
              {translateCategory(category)}
            </button>
          );
        })}
      </div>

      {/* Search Bar & Fine-Grained Filters */}
      <div
        className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-5 space-y-4"
        style={{ '--enter-delay': '200ms' } as CSSProperties}
      >
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A625B]" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search recipes, ingredients, or cookbooks"
              value={filters.query}
              onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitSearch(filters.query);
              }}
              placeholder={t('searchPlaceholder')}
              className="w-full pl-10 pr-10 py-3 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm focus:outline-none focus:ring-2 focus:ring-[#254735]"
            />
            {filters.query && (
              <button
                type="button"
                onClick={() => setFilters((f) => ({ ...f, query: '' }))}
                aria-label="Clear search query"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A625B] hover:text-[#183426] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="px-4 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] text-[#252A26] dark:text-[#F4EFE4] text-xs font-medium hover:bg-[#EFE9DC] dark:hover:bg-[#222D27] whitespace-nowrap cursor-pointer"
            >
              Reset All
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#5A625B] dark:text-[#B0B8AF] font-medium">Try:</span>
          {SEARCH_SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => commitSearch(s)}
              className="px-2.5 py-1 rounded-md bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] border border-[#E3DDD0] dark:border-[#2C3A32] hover:border-[#254735] cursor-pointer"
            >
              {s}
            </button>
          ))}
          {recentSearches.length > 0 && (
            <>
              <span className="text-[#5A625B] dark:text-[#B0B8AF] ml-2 font-medium">Recent:</span>
              {recentSearches.map((rs) => (
                <button
                  key={rs}
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, query: rs }))}
                  className="text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
                >
                  {rs}
                </button>
              ))}
            </>
          )}
        </div>

        {/* Filter Controls & Sorting */}
        <div className="pt-3 border-t border-[#E3DDD0] dark:border-[#2C3A32] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A625B] dark:text-[#B0B8AF]">
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Filters:
            </span>

            <select
              aria-label="Filter by dietary preference"
              value={filters.dietaryType}
              onChange={(e) => setFilters((f) => ({ ...f, dietaryType: e.target.value }))}
              className="px-3 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-xs"
            >
              <option value="All">All Diets</option>
              <option value="Vegetarian">Vegetarian</option>
              <option value="Vegan">Vegan</option>
              <option value="Non-vegetarian">Non-vegetarian</option>
            </select>

            <select
              aria-label="Filter by cuisine"
              value={filters.cuisine}
              onChange={(e) => setFilters((f) => ({ ...f, cuisine: e.target.value }))}
              className="px-3 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-xs"
            >
              <option value="All">All Cuisines</option>
              <option value="South Indian">South Indian / Tamil</option>
              <option value="North Indian">North Indian</option>
              <option value="Chinese">Chinese</option>
              <option value="Italian">Italian</option>
              <option value="Continental">Continental</option>
            </select>

            <select
              aria-label="Filter by difficulty"
              value={filters.difficulty}
              onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}
              className="px-3 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-xs"
            >
              <option value="All">Any Difficulty</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Traditional">Traditional</option>
            </select>

            <select
              aria-label="Filter by total time"
              value={filters.maxPrepTime ?? ''}
              onChange={(e) =>
                setFilters((f) => ({ ...f, maxPrepTime: e.target.value ? Number(e.target.value) : null }))
              }
              className="px-3 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-xs"
            >
              <option value="">Any Time</option>
              <option value="20">Under 20 mins</option>
              <option value="30">Under 30 mins</option>
              <option value="45">Under 45 mins</option>
              <option value="60">Under 60 mins</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="discover-sort" className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">
              Sort:
            </label>
            <select
              id="discover-sort"
              value={filters.sortBy || 'popular'}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  sortBy: e.target.value as SearchFilters['sortBy'],
                }))
              }
              className="px-3 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-xs font-medium"
            >
              <option value="popular">{t('sortPopular')}</option>
              <option value="rating">{t('sortRating')}</option>
              <option value="quickest">{t('sortQuickest')}</option>
              <option value="newest">{t('sortNewest')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Matching Cookbooks */}
      {matchingCookbooks.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
            Matching Cookbooks
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {matchingCookbooks.map((cb, idx) => (
              <div
                key={cb.id}
                style={{ '--enter-delay': `${Math.min(idx, 5) * 55}ms` } as CSSProperties}
                className="animate-enter rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-4 flex items-center gap-4"
              >
                <SafeImage
                  src={cb.coverImage}
                  alt={cb.title}
                  className="w-16 h-16 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display font-semibold text-base truncate">{cb.title}</p>
                  <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] line-clamp-2">{cb.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Results Grid */}
      <div className="space-y-4">
        <p className="animate-enter text-sm text-[#5A625B] dark:text-[#B0B8AF] font-mono-tabular" style={{ '--enter-delay': '220ms' } as CSSProperties}>
          Showing {filtered.length} {filtered.length === 1 ? 'recipe' : 'recipes'}
          {filters.category !== 'All' ? ` · ${translateCategory(filters.category)}` : ''}
        </p>

        {filtered.length === 0 ? (
          <div className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-10 text-center space-y-4">
            <h3 className="font-display text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              No matching recipes found
            </h3>
            <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] max-w-md mx-auto">
              Try clearing a filter or searching by staple ingredients like &ldquo;rice&rdquo;, &ldquo;paneer&rdquo;, or &ldquo;sambar&rdquo;.
            </p>
            <button
              type="button"
              onClick={clearAll}
              className="px-4 py-2 rounded-xl bg-[#254735] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
            >
              Show All Public Recipes
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((recipe, idx) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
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
    </div>
  );
}
