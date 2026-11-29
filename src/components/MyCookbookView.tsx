import { ArrowLeft, BookOpen, FolderPlus, Lock, Plus, Search, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { api, ApiError } from '../services/api';
import type { Cookbook, Recipe, User } from '../types';
import { RecipeCard } from './RecipeCard';
import { SafeImage } from './SafeImage';

export type CookbookSubTab = 'mine' | 'cookbooks' | 'saved' | 'favourites' | 'recent' | 'private' | 'public';

interface MyCookbookViewProps {
  currentUser: User | null;
  myRecipes: Recipe[];
  savedRecipes?: Recipe[];
  myCookbooks: Cookbook[];
  favouriteRecipes: Recipe[];
  recentRecipes: Recipe[];
  sampleRecipes: Recipe[];
  allRecipes?: Recipe[];
  initialSubTab?: CookbookSubTab;
  onSelectRecipe: (recipe: Recipe) => void;
  onAddRecipe: () => void;
  onToggleFavourite: (recipeId: number, e: React.MouseEvent) => void;
  onToggleSave?: (recipeId: number, e: React.MouseEvent) => void;
  onCookbookCreated: (cookbook: Cookbook) => void;
  onCookbookUpdated?: () => void;
  onNotify?: (msg: string) => void;
  onOpenAuth: () => void;
}

export function MyCookbookView({
  currentUser,
  myRecipes,
  savedRecipes = [],
  myCookbooks,
  favouriteRecipes,
  recentRecipes,
  sampleRecipes,
  allRecipes = [],
  initialSubTab = 'mine',
  onSelectRecipe,
  onAddRecipe,
  onToggleFavourite,
  onToggleSave,
  onCookbookCreated,
  onCookbookUpdated,
  onNotify,
  onOpenAuth,
}: MyCookbookViewProps) {
  const [subTab, setSubTab] = useState<CookbookSubTab>(initialSubTab);
  const [selectedCookbookId, setSelectedCookbookId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [showNewCookbook, setShowNewCookbook] = useState(false);
  const [cbTitle, setCbTitle] = useState('');
  const [cbDesc, setCbDesc] = useState('');
  const [cbPublic, setCbPublic] = useState(true);
  const [creatingCb, setCreatingCb] = useState(false);
  const [cbError, setCbError] = useState<string | null>(null);
  const [removingRecipeId, setRemovingRecipeId] = useState<number | null>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
    setSelectedCookbookId(null);
  }, [initialSubTab]);

  // Rotating inspiration card from sample collection
  const inspirationRecipe = useMemo(() => {
    if (sampleRecipes.length === 0) return null;
    const daySeed = new Date().getDate() % sampleRecipes.length;
    return sampleRecipes[daySeed];
  }, [sampleRecipes]);

  const combinedRecipePool = useMemo(() => {
    const map = new Map<number, Recipe>();
    for (const r of [...allRecipes, ...myRecipes, ...savedRecipes, ...favouriteRecipes, ...recentRecipes, ...sampleRecipes]) {
      if (!map.has(r.id)) map.set(r.id, r);
    }
    return map;
  }, [allRecipes, myRecipes, savedRecipes, favouriteRecipes, recentRecipes, sampleRecipes]);

  const selectedCookbook = useMemo(
    () => myCookbooks.find((cb) => cb.id === selectedCookbookId) || null,
    [myCookbooks, selectedCookbookId]
  );

  const selectedCookbookRecipes = useMemo(() => {
    if (!selectedCookbook) return [];
    return (selectedCookbook.recipeIds || [])
      .map((id) => combinedRecipePool.get(id))
      .filter((r): r is Recipe => Boolean(r));
  }, [selectedCookbook, combinedRecipePool]);

  const displayedRecipes = useMemo(() => {
    let base: Recipe[] = [];
    if (subTab === 'mine') base = myRecipes;
    else if (subTab === 'saved') base = savedRecipes;
    else if (subTab === 'favourites') base = favouriteRecipes;
    else if (subTab === 'recent') base = recentRecipes;
    else if (subTab === 'private') base = myRecipes.filter((r) => !r.isPublic);
    else if (subTab === 'public') base = myRecipes.filter((r) => r.isPublic);

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(q))
    );
  }, [subTab, myRecipes, savedRecipes, favouriteRecipes, recentRecipes, query]);

  const handleCreateCookbook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cbTitle.trim().length < 2) {
      setCbError('Please enter a cookbook name with at least 2 characters.');
      return;
    }
    setCreatingCb(true);
    setCbError(null);
    try {
      const res = await api.createCookbook({
        title: cbTitle.trim(),
        description: cbDesc.trim(),
        isPublic: cbPublic,
      });
      onCookbookCreated(res.cookbook);
      setCbTitle('');
      setCbDesc('');
      setShowNewCookbook(false);
    } catch (err) {
      setCbError(err instanceof ApiError ? err.message : 'Unable to create cookbook right now.');
    } finally {
      setCreatingCb(false);
    }
  };

  const handleRemoveFromCookbook = async (cookbookId: number, recipeId: number) => {
    setRemovingRecipeId(recipeId);
    try {
      await api.removeRecipeFromCookbook(cookbookId, recipeId);
      onCookbookUpdated?.();
      onNotify?.('Recipe removed from cookbook.');
    } catch (err) {
      onNotify?.(err instanceof ApiError ? err.message : 'Unable to remove recipe from cookbook.');
    } finally {
      setRemovingRecipeId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="animate-enter">
          <p className="text-xs font-medium text-[#C47752] dark:text-[#D48763]">Personal Collection</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
            My Cookbook
          </h1>
          <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] mt-1">
            Organise heirloom recipes, private notes, cookbooks, and saved community favourites.
          </p>
        </div>

        <div className="animate-enter flex items-center gap-2" style={{ '--enter-delay': '90ms' } as CSSProperties}>
          {currentUser && (
            <button
              type="button"
              onClick={() => {
                setCbError(null);
                setShowNewCookbook(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4] text-xs font-medium cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" aria-hidden="true" />
              New Cookbook
            </button>
          )}
          <button
            type="button"
            onClick={onAddRecipe}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Family Recipe
          </button>
        </div>
      </div>

      {!currentUser ? (
        <div className="animate-enter-media rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              Save your family&apos;s dishes in your own private cookbook
            </h2>
            <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] leading-relaxed">
              Create an account in seconds to save handwritten memories, keep private family recipes, organise cookbooks, and sync your smart shopping list.
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2.5 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-sm font-semibold cursor-pointer"
            >
              Sign In or Create Account
            </button>
          </div>

          {inspirationRecipe && (
            <div className="md:col-span-5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] overflow-hidden">
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage
                  src={inspirationRecipe.imageUrl}
                  alt={inspirationRecipe.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 space-y-1.5">
                <p className="text-xs font-medium text-[#C47752]">A Taste of Home · Sample Inspiration</p>
                <p className="font-display font-semibold text-base">{inspirationRecipe.title}</p>
                <button
                  type="button"
                  onClick={() => onSelectRecipe(inspirationRecipe)}
                  className="text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
                >
                  Explore this dish →
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Navigation Tabs & Collection Search */}
          <div
            className="animate-enter flex flex-wrap items-center justify-between gap-4"
            style={{ '--enter-delay': '120ms' } as CSSProperties}
          >
            <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#EFE9DC] dark:bg-[#222D27]">
              {[
                { id: 'mine' as const, label: `My Recipes (${myRecipes.length})` },
                { id: 'cookbooks' as const, label: `My Cookbooks (${myCookbooks.length})` },
                { id: 'saved' as const, label: `Saved (${savedRecipes.length})` },
                { id: 'favourites' as const, label: `Favourites (${favouriteRecipes.length})` },
                { id: 'recent' as const, label: `Recently Viewed (${recentRecipes.length})` },
                { id: 'private' as const, label: 'Private' },
                { id: 'public' as const, label: 'Public' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSubTab(t.id);
                    setSelectedCookbookId(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    subTab === t.id
                      ? 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#183426] dark:text-[#F4EFE4] shadow-xs'
                      : 'text-[#5A625B] dark:text-[#B0B8AF]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {subTab !== 'cookbooks' && (
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#5A625B]" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Filter your cookbook recipes"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter my collection..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4] text-xs"
                />
              </div>
            )}
          </div>

          {/* Cookbooks Grid or Selected Cookbook Detail */}
          {subTab === 'cookbooks' ? (
            selectedCookbook ? (
              <div className="space-y-6">
                <div className="animate-enter flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-5">
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => setSelectedCookbookId(null)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      Back to My Cookbooks
                    </button>
                    <div className="flex items-center gap-2 pt-1">
                      <h2 className="font-display text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
                        {selectedCookbook.title}
                      </h2>
                      {!selectedCookbook.isPublic && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#C47752]">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          Private
                        </span>
                      )}
                    </div>
                    {selectedCookbook.description && (
                      <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF]">{selectedCookbook.description}</p>
                    )}
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[#C47752]">
                    {selectedCookbookRecipes.length} {selectedCookbookRecipes.length === 1 ? 'recipe' : 'recipes'}
                  </span>
                </div>

                {selectedCookbookRecipes.length === 0 ? (
                  <div className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-10 text-center space-y-2">
                    <p className="font-display text-xl font-semibold">This cookbook has no recipes yet</p>
                    <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF]">
                      Open any recipe and use &ldquo;Save to Cookbook&rdquo; to add dishes to {selectedCookbook.title}.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {selectedCookbookRecipes.map((r, idx) => (
                      <div
                        key={r.id}
                        style={{ '--enter-delay': `${Math.min(idx, 9) * 45}ms` } as CSSProperties}
                        className="animate-enter space-y-2"
                      >
                        <RecipeCard
                          recipe={r}
                          onSelect={onSelectRecipe}
                          onToggleFavourite={onToggleFavourite}
                          onToggleSave={onToggleSave}
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={removingRecipeId === r.id}
                            onClick={() => handleRemoveFromCookbook(selectedCookbook.id, r.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C47752] hover:underline cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            {removingRecipeId === r.id ? 'Removing...' : 'Remove from Cookbook'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : myCookbooks.length === 0 ? (
              <div className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-10 text-center space-y-3">
                <BookOpen className="w-8 h-8 mx-auto text-[#C47752]" aria-hidden="true" />
                <h2 className="font-display text-xl font-semibold">Organise your recipes into Cookbooks</h2>
                <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] max-w-md mx-auto">
                  Group dishes by occasion—like &ldquo;Sunday Specials&rdquo; or &ldquo;Paati&apos;s Festive Sweets&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCbError(null);
                    setShowNewCookbook(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#254735] text-white text-xs font-semibold cursor-pointer"
                >
                  Create First Cookbook
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {myCookbooks.map((cb, idx) => (
                  <button
                    key={cb.id}
                    type="button"
                    onClick={() => setSelectedCookbookId(cb.id)}
                    style={{ '--enter-delay': `${Math.min(idx, 9) * 50}ms` } as CSSProperties}
                    className="animate-enter group text-left rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] overflow-hidden hover:border-[#254735] dark:hover:border-[#D9AC56] transition-all cursor-pointer flex flex-col"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden">
                      <SafeImage
                        src={cb.coverImage}
                        alt={cb.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-5 space-y-2 flex-1 flex flex-col justify-between w-full">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-[#5A625B]">
                          <span className="font-mono-tabular">{cb.recipeCount} recipes</span>
                          {!cb.isPublic && (
                            <span className="inline-flex items-center gap-1 text-[#C47752]">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              Private
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-lg font-semibold text-[#183426] dark:text-[#F4EFE4] group-hover:text-[#254735] dark:group-hover:text-[#D9AC56]">
                          {cb.title}
                        </h3>
                        <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] line-clamp-2">{cb.description}</p>
                      </div>
                      <span className="text-xs font-semibold text-[#254735] dark:text-[#D9AC56] pt-2">
                        Open Cookbook →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )
          ) : displayedRecipes.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedRecipes.map((r, idx) => (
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
          ) : (
            /* Warm Empty State + Featured Inspiration Card */
            <div className="animate-enter grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-8 flex flex-col justify-center space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
                  {subTab === 'saved'
                    ? 'No saved recipes yet'
                    : subTab === 'favourites'
                    ? 'No favourites saved yet'
                    : subTab === 'recent'
                    ? 'You haven’t opened a recipe yet'
                    : 'Your personal kitchen notebook awaits'}
                </h2>
                <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] leading-relaxed">
                  Add your first family recipe by voice or text, or heart community dishes to build your personal collection.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={onAddRecipe}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#254735] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Save Your First Family Recipe
                  </button>
                </div>
              </div>

              {inspirationRecipe && (
                <div className="lg:col-span-5 rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] overflow-hidden flex flex-col">
                  <div className="aspect-[16/10] overflow-hidden">
                    <SafeImage
                      src={inspirationRecipe.imageUrl}
                      alt={inspirationRecipe.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-medium text-[#C47752]">A Taste of Home · Daily Inspiration</p>
                      <h3 className="font-display text-lg font-semibold mt-1">{inspirationRecipe.title}</h3>
                      <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] mt-1 line-clamp-2">
                        {inspirationRecipe.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectRecipe(inspirationRecipe)}
                      className="text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline text-left cursor-pointer"
                    >
                      Cook this sample dish →
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* New Cookbook Modal */}
      {showNewCookbook && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateCookbook}
            className="w-full max-w-md rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">Create New Cookbook</h2>
              <button
                type="button"
                onClick={() => setShowNewCookbook(false)}
                aria-label="Close"
                className="p-1.5 text-[#5A625B] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div>
              <label htmlFor="cb-title" className="block text-xs font-medium mb-1">
                Cookbook Name *
              </label>
              <input
                id="cb-title"
                type="text"
                required
                value={cbTitle}
                onChange={(e) => setCbTitle(e.target.value)}
                placeholder="e.g. Amma's Monsoon Snacks"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-sm"
              />
            </div>
            <div>
              <label htmlFor="cb-desc" className="block text-xs font-medium mb-1">
                Description
              </label>
              <textarea
                id="cb-desc"
                rows={2}
                value={cbDesc}
                onChange={(e) => setCbDesc(e.target.value)}
                placeholder="What connects the recipes in this book?"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={cbPublic} onChange={(e) => setCbPublic(e.target.checked)} />
              Make cookbook visible in public community
            </label>
            {cbError && (
              <p role="alert" className="text-xs font-medium text-[#C47752]">
                {cbError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewCookbook(false)}
                className="px-4 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] text-[#252A26] dark:text-[#F4EFE4] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingCb}
                className="px-4 py-2 rounded-xl bg-[#254735] text-white text-xs font-semibold cursor-pointer"
              >
                {creatingCb ? 'Creating...' : 'Create Cookbook'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
