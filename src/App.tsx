import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { CommunityView } from './components/CommunityView';
import { CookingModeOverlay } from './components/CookingModeOverlay';
import { DiscoverView } from './components/DiscoverView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FamilyStoriesView } from './components/FamilyStoriesView';
import { FeaturedView } from './components/FeaturedView';
import { HomepageView } from './components/HomepageView';
import { MyCookbookView, type CookbookSubTab } from './components/MyCookbookView';
import { Navbar, type NavTab } from './components/Navbar';
import { PlatingAssistantModal } from './components/PlatingAssistantModal';
import { ProfileModal } from './components/ProfileModal';
import { ProfileView } from './components/ProfileView';
import { RecipeCreatorView } from './components/RecipeCreatorView';
import { RecipeDetailView } from './components/RecipeDetailView';
import { ShareRecipeModal } from './components/ShareRecipeModal';
import { ShoppingListDrawer } from './components/ShoppingListDrawer';
import { useLanguage } from './i18n/translations';
import { api, ApiError } from './services/api';
import type {
  AiIngredientSuggestion,
  Cookbook,
  FamilyStory,
  Recipe,
  ShoppingCategory,
  ShoppingListItem,
  User,
} from './types';
import { categorizeIngredient } from './utils/recipeMath';

export default function App() {
  const { setLanguage } = useLanguage();

  // Theme persistence
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = window.localStorage.getItem('ammas_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('ammas_theme', theme);
  }, [theme]);

  // Core data & navigation state
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [cookbookSubTab, setCookbookSubTab] = useState<CookbookSubTab>('mine');
  const [discoverInitialQuery, setDiscoverInitialQuery] = useState('');
  const [discoverInitialCategory, setDiscoverInitialCategory] = useState('All');
  const [creatorInitialMode, setCreatorInitialMode] = useState<'voice-text' | 'handwriting' | 'manual'>('voice-text');

  const [selectedRecipeId, setSelectedRecipeId] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const param = new URLSearchParams(window.location.search).get('recipe');
    return param && Number(param) > 0 ? Number(param) : null;
  });
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [publicRecipes, setPublicRecipes] = useState<Recipe[]>([]);
  const [publicCookbooks, setPublicCookbooks] = useState<Cookbook[]>([]);
  const [myRecipes, setMyRecipes] = useState<Recipe[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [myCookbooks, setMyCookbooks] = useState<Cookbook[]>([]);
  const [favouriteRecipes, setFavouriteRecipes] = useState<Recipe[]>([]);
  const [recentRecipes, setRecentRecipes] = useState<Recipe[]>([]);
  const [stories, setStories] = useState<FamilyStory[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingListItem[]>([]);

  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  // Modals & Overlays
  const [authOpen, setAuthOpen] = useState(false);
  const [profileUserId, setProfileUserId] = useState<number | null>(null);
  const [shoppingOpen, setShoppingOpen] = useState(false);
  const [shareRecipe, setShareRecipe] = useState<Recipe | null>(null);
  const [platingTarget, setPlatingTarget] = useState<Pick<
    Recipe,
    'title' | 'mealType' | 'cuisine' | 'dietaryType' | 'platingNotes' | 'ingredients'
  > | null>(null);
  const [cookingTarget, setCookingTarget] = useState<{
    recipe: Pick<Recipe, 'title' | 'tamilTitle' | 'servings' | 'ingredients' | 'steps'>;
    servings: number;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const allKnownRecipes = useMemo(() => {
    const map = new Map<number, Recipe>();
    for (const r of [...myRecipes, ...savedRecipes, ...favouriteRecipes, ...recentRecipes, ...publicRecipes]) {
      if (!map.has(r.id)) map.set(r.id, r);
    }
    return Array.from(map.values());
  }, [myRecipes, savedRecipes, favouriteRecipes, recentRecipes, publicRecipes]);

  // Sync ?recipe= query param with browser history
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const currentParam = url.searchParams.get('recipe');
    const desiredParam = selectedRecipeId !== null ? String(selectedRecipeId) : null;
    if (currentParam !== desiredParam) {
      if (desiredParam) {
        url.searchParams.set('recipe', desiredParam);
      } else {
        url.searchParams.delete('recipe');
      }
      window.history.pushState({ recipeId: selectedRecipeId }, '', url.toString());
    }
  }, [selectedRecipeId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const param = new URLSearchParams(window.location.search).get('recipe');
      setSelectedRecipeId(param && Number(param) > 0 ? Number(param) : null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshUserCollections = useCallback(async (signedInUser: User | null) => {
    if (!signedInUser) {
      setMyRecipes([]);
      setSavedRecipes([]);
      setMyCookbooks([]);
      setFavouriteRecipes([]);
      setRecentRecipes([]);
      return;
    }
    try {
      const [mineRes, savedRes, myCbRes, favRes, recentRes, shopRes] = await Promise.all([
        api.getRecipes({ scope: 'mine' }),
        api.getRecipes({ scope: 'saved' }),
        api.getCookbooks('mine'),
        api.getRecipes({ scope: 'favourites' }),
        api.getRecipes({ scope: 'recent' }),
        api.getShoppingList(),
      ]);
      setMyRecipes(mineRes.recipes);
      setSavedRecipes(savedRes.recipes);
      setMyCookbooks(myCbRes.cookbooks);
      setFavouriteRecipes(favRes.recipes);
      setRecentRecipes(recentRes.recipes);
      setShoppingItems(shopRes.items);
    } catch {
      // ignore transient refresh failure
    }
  }, []);

  const loadAll = useCallback(async () => {
    setBootLoading(true);
    setBootError(null);
    try {
      const [meRes, recRes, cbRes, stRes] = await Promise.all([
        api.getMe(),
        api.getRecipes({ scope: 'public' }),
        api.getCookbooks('public'),
        api.getStories(),
      ]);
      setUser(meRes.user);
      setPublicRecipes(recRes.recipes);
      setPublicCookbooks(cbRes.cookbooks);
      setStories(stRes.stories);
      await refreshUserCollections(meRes.user);
    } catch (err) {
      setBootError(err instanceof ApiError ? err.message : "Unable to load Amma's Kitchen right now.");
    } finally {
      setBootLoading(false);
    }
  }, [refreshUserCollections]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const navigateToTab = (tab: NavTab) => {
    setSelectedRecipeId(null);
    setEditingRecipe(null);
    if (tab === 'create') {
      setCreatorInitialMode('voice-text');
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCreator = (mode: 'voice-text' | 'handwriting' | 'manual' = 'voice-text') => {
    setSelectedRecipeId(null);
    setEditingRecipe(null);
    setCreatorInitialMode(mode);
    setActiveTab('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenRecipe = (recipe: Recipe) => {
    setSelectedRecipeId(recipe.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleFavourite = async (recipeId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      setAuthOpen(true);
      showToast('Sign in to save favourite recipes.');
      return;
    }
    try {
      const res = await api.toggleFavourite(recipeId);
      setPublicRecipes((prev) =>
        prev.map((r) => (r.id === recipeId ? { ...r, isFavourited: res.isFavourited } : r))
      );
      setMyRecipes((prev) =>
        prev.map((r) => (r.id === recipeId ? { ...r, isFavourited: res.isFavourited } : r))
      );
      setSavedRecipes((prev) =>
        prev.map((r) => (r.id === recipeId ? { ...r, isFavourited: res.isFavourited } : r))
      );
      await refreshUserCollections(user);
      showToast(res.isFavourited ? 'Added to Favourites.' : 'Removed from Favourites.');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not update favourites.');
    }
  };

  const handleToggleSave = async (recipeId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      setAuthOpen(true);
      showToast('Sign in to save recipes to your collection.');
      return;
    }
    try {
      const res = await api.toggleSaveRecipe(recipeId);
      setPublicRecipes((prev) =>
        prev.map((r) => (r.id === recipeId ? { ...r, isSaved: res.isSaved } : r))
      );
      setMyRecipes((prev) =>
        prev.map((r) => (r.id === recipeId ? { ...r, isSaved: res.isSaved } : r))
      );
      await refreshUserCollections(user);
      showToast(res.isSaved ? 'Saved to your collection.' : 'Removed from saved recipes.');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not update saved recipes.');
    }
  };

  const handleRecipeSaved = async (saved: Recipe) => {
    setEditingRecipe(null);
    setSelectedRecipeId(saved.id);
    const [pubRes] = await Promise.all([api.getRecipes({ scope: 'public' }), refreshUserCollections(user)]);
    setPublicRecipes(pubRes.recipes);
    showToast('Family recipe saved to your cookbook.');
  };

  const handleDeleteRecipe = async (recipeId: number) => {
    try {
      await api.deleteRecipe(recipeId);
      setSelectedRecipeId(null);
      setActiveTab('cookbook');
      const [pubRes] = await Promise.all([api.getRecipes({ scope: 'public' }), refreshUserCollections(user)]);
      setPublicRecipes(pubRes.recipes);
      showToast('Recipe deleted.');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to delete recipe.');
    }
  };

  const handleSaveAiSuggestionToCookbook = async (suggestion: AiIngredientSuggestion) => {
    if (!user) {
      setAuthOpen(true);
      showToast('Sign in to save AI-recommended dishes to your cookbook.');
      return;
    }

    const available = Array.isArray(suggestion.availableIngredientsUsed)
      ? suggestion.availableIngredientsUsed
      : [];
    const missing = Array.isArray(suggestion.missingIngredients) ? suggestion.missingIngredients : [];
    const steps = Array.isArray(suggestion.steps) ? suggestion.steps : [];

    const allIngs = [
      ...available.map((name) => ({
        name,
        quantity: 'as needed',
        unit: '',
        category: categorizeIngredient(name),
      })),
      ...missing.map((name) => ({
        name,
        quantity: 'to taste',
        unit: '',
        category: categorizeIngredient(name),
      })),
    ];

    try {
      const res = await api.createRecipe({
        title: suggestion.title,
        tamilTitle: suggestion.tamilTitle || '',
        description: suggestion.description,
        cuisine: suggestion.cuisine || 'Tamil',
        mealType: suggestion.mealType || 'Lunch',
        dietaryType: suggestion.dietaryType || 'Vegetarian',
        difficulty: suggestion.difficulty || 'Easy',
        prepTime: suggestion.prepTimeMinutes || 15,
        cookTime: suggestion.cookTimeMinutes || 20,
        servings: suggestion.servings || 2,
        isPublic: false,
        specialNote: suggestion.whyRecommended,
        ingredients: allIngs,
        steps,
      });
      await refreshUserCollections(user);
      setSelectedRecipeId(res.recipe.id);
      showToast(`Saved "${suggestion.title}" privately to My Cookbook.`);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to save recipe.');
    }
  };

  const handleAddMissingToShoppingList = async (items: string[]) => {
    if (!items || items.length === 0) return;
    const formatted = items.map((name) => ({
      name,
      quantity: '',
      unit: '',
      category: categorizeIngredient(name),
    }));

    try {
      if (user) {
        const res = await api.addShoppingItems(formatted);
        setShoppingItems(res.items);
      } else {
        const localAdded: ShoppingListItem[] = formatted.map((it, idx) => ({
          id: Date.now() + idx,
          listId: 0,
          name: it.name,
          quantity: it.quantity,
          unit: it.unit,
          category: it.category,
          purchased: false,
          createdAt: new Date().toISOString(),
        }));
        setShoppingItems((prev) => [...localAdded, ...prev]);
      }
      setShoppingOpen(true);
      showToast(`Added ${items.length} item(s) to Smart Shopping List.`);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to update shopping list.');
    }
  };

  const handleAddIngredientsFromDetail = async (
    items: { name: string; quantity: string; unit: string; category: ShoppingCategory; recipeId: number }[]
  ) => {
    try {
      if (user) {
        const res = await api.addShoppingItems(items);
        setShoppingItems(res.items);
      } else {
        const localAdded: ShoppingListItem[] = items.map((it, idx) => ({
          id: Date.now() + idx,
          listId: 0,
          name: it.name,
          quantity: it.quantity,
          unit: it.unit,
          category: it.category,
          purchased: false,
          recipeId: it.recipeId,
          createdAt: new Date().toISOString(),
        }));
        setShoppingItems((prev) => [...localAdded, ...prev]);
      }
      setShoppingOpen(true);
      showToast('Ingredients added to your shopping list.');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to add ingredients to shopping list.');
    }
  };

  const handleAddManualShoppingItem = async (item: {
    name: string;
    quantity: string;
    unit: string;
    category: ShoppingCategory;
  }) => {
    try {
      if (user) {
        const res = await api.addShoppingItems([item]);
        setShoppingItems(res.items);
      } else {
        setShoppingItems((prev) => [
          {
            id: Date.now(),
            listId: 0,
            name: item.name,
            quantity: item.quantity,
            unit: item.unit,
            category: item.category,
            purchased: false,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to add shopping item.');
    }
  };

  const handleToggleShoppingItem = async (id: number, purchased: boolean) => {
    setShoppingItems((prev) => prev.map((it) => (it.id === id ? { ...it, purchased } : it)));
    if (user) {
      try {
        await api.toggleShoppingItem(id, purchased);
      } catch (err) {
        setShoppingItems((prev) => prev.map((it) => (it.id === id ? { ...it, purchased: !purchased } : it)));
        showToast(err instanceof ApiError ? err.message : 'Could not update shopping item.');
      }
    }
  };

  const handleDeleteShoppingItem = async (id: number) => {
    const previous = shoppingItems;
    setShoppingItems((prev) => prev.filter((it) => it.id !== id));
    if (user) {
      try {
        await api.deleteShoppingItem(id);
      } catch (err) {
        setShoppingItems(previous);
        showToast(err instanceof ApiError ? err.message : 'Could not delete shopping item.');
      }
    }
  };

  const handleClearCompletedShopping = async () => {
    const previous = shoppingItems;
    setShoppingItems((prev) => prev.filter((it) => !it.purchased));
    if (user) {
      try {
        await api.clearCompletedShoppingItems();
      } catch (err) {
        setShoppingItems(previous);
        showToast(err instanceof ApiError ? err.message : 'Could not clear completed items.');
      }
    }
  };

  const convertSuggestionToCookable = (s: AiIngredientSuggestion) => ({
    title: s.title,
    tamilTitle: s.tamilTitle,
    servings: s.servings || 2,
    ingredients: [
      ...(s.availableIngredientsUsed || []).map((name) => ({
        name,
        quantity: '1',
        unit: 'portion',
        category: categorizeIngredient(name),
      })),
      ...(s.missingIngredients || []).map((name) => ({
        name,
        quantity: 'to taste',
        unit: '',
        category: categorizeIngredient(name),
      })),
    ],
    steps: Array.isArray(s.steps) ? s.steps : [],
  });

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4]">
        <Navbar
          activeTab={activeTab}
          onNavigate={navigateToTab}
          user={user}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          shoppingCount={shoppingItems.filter((i) => !i.purchased).length}
          onOpenShopping={() => setShoppingOpen(true)}
          onOpenAuth={() => setAuthOpen(true)}
          onOpenProfile={() => (user ? navigateToTab('profile') : setAuthOpen(true))}
          onOpenFavourites={() => {
            setSelectedRecipeId(null);
            setCookbookSubTab('favourites');
            setActiveTab('cookbook');
          }}
        />

        <main>
          <ErrorBoundary onReset={() => navigateToTab('home')}>
            {bootLoading ? (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8 animate-pulse">
                <div className="h-12 w-2/3 rounded-xl bg-[#E3DDD0] dark:bg-[#2C3A32]" />
                <div className="aspect-[16/9] max-h-[420px] rounded-2xl bg-[#E3DDD0] dark:bg-[#2C3A32]" />
              </div>
            ) : bootError ? (
              <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
                <h1 className="font-display text-2xl font-semibold">Unable to connect right now</h1>
                <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF]">{bootError}</p>
                <button
                  type="button"
                  onClick={loadAll}
                  className="px-5 py-2.5 rounded-xl bg-[#254735] text-white text-sm font-semibold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : selectedRecipeId !== null ? (
              <RecipeDetailView
                recipeId={selectedRecipeId}
                currentUser={user}
                userCookbooks={myCookbooks}
                onBack={() => setSelectedRecipeId(null)}
                onEditRecipe={(rec) => {
                  setEditingRecipe(rec);
                  setSelectedRecipeId(null);
                  setActiveTab('create');
                }}
                onDeleteRecipe={handleDeleteRecipe}
                onOpenCookingMode={(rec, targetServings) =>
                  setCookingTarget({ recipe: rec, servings: targetServings })
                }
                onOpenPlating={(rec) => setPlatingTarget(rec)}
                onOpenShare={(rec) => setShareRecipe(rec)}
                onOpenAuthorProfile={(authorId) => setProfileUserId(authorId)}
                onAddIngredientsToShopping={handleAddIngredientsFromDetail}
                onRequireAuth={() => setAuthOpen(true)}
                onNotify={showToast}
                onCookbookAssigned={() => refreshUserCollections(user)}
                onRecipeMutated={(updated) => {
                  setPublicRecipes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
                  setMyRecipes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
                  setSavedRecipes((prev) => {
                    if (updated.isSaved) {
                      return prev.some((r) => r.id === updated.id)
                        ? prev.map((r) => (r.id === updated.id ? updated : r))
                        : [updated, ...prev];
                    }
                    return prev.filter((r) => r.id !== updated.id);
                  });
                  setFavouriteRecipes((prev) => {
                    if (updated.isFavourited) {
                      return prev.some((r) => r.id === updated.id)
                        ? prev.map((r) => (r.id === updated.id ? updated : r))
                        : [updated, ...prev];
                    }
                    return prev.filter((r) => r.id !== updated.id);
                  });
                  void refreshUserCollections(user);
                }}
              />
            ) : activeTab === 'home' ? (
              <HomepageView
                recipes={publicRecipes}
                cookbooks={publicCookbooks}
                stories={stories}
                onExploreRecipes={(q, cat) => {
                  setDiscoverInitialQuery(q || '');
                  setDiscoverInitialCategory(cat || 'All');
                  setActiveTab('discover');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onAddFamilyRecipe={() => openCreator('voice-text')}
                onOpenHandwrittenDigitizer={() => openCreator('handwriting')}
                onOpenFeaturedHub={() => navigateToTab('featured')}
                onSelectRecipe={handleOpenRecipe}
                onToggleFavourite={handleToggleFavourite}
                onToggleSave={handleToggleSave}
                onOpenStories={() => navigateToTab('stories')}
                onSaveAiSuggestion={handleSaveAiSuggestionToCookbook}
                onAddMissingToShoppingList={handleAddMissingToShoppingList}
                onStartCookingSuggestion={(s) =>
                  setCookingTarget({ recipe: convertSuggestionToCookable(s), servings: s.servings || 2 })
                }
                onOpenPlatingSuggestion={(s) =>
                  setPlatingTarget({
                    title: s.title,
                    mealType: s.mealType || 'Lunch',
                    cuisine: s.cuisine || 'Tamil',
                    dietaryType: s.dietaryType || 'Vegetarian',
                    platingNotes: s.whyRecommended,
                    ingredients: [
                      ...(s.availableIngredientsUsed || []),
                      ...(s.missingIngredients || []),
                    ].map((n) => ({
                      name: n,
                      quantity: '',
                      unit: '',
                      category: categorizeIngredient(n),
                    })),
                  })
                }
              />
            ) : activeTab === 'featured' ? (
              <FeaturedView
                recipes={publicRecipes}
                cookbooks={publicCookbooks}
                onSelectRecipe={handleOpenRecipe}
                onToggleFavourite={handleToggleFavourite}
                onToggleSave={handleToggleSave}
                onBrowseCategory={(category) => {
                  setDiscoverInitialQuery('');
                  setDiscoverInitialCategory(category);
                  setActiveTab('discover');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            ) : activeTab === 'discover' ? (
              <DiscoverView
                recipes={publicRecipes}
                cookbooks={publicCookbooks}
                initialQuery={discoverInitialQuery}
                initialCategory={discoverInitialCategory}
                onSelectRecipe={handleOpenRecipe}
                onToggleFavourite={handleToggleFavourite}
                onToggleSave={handleToggleSave}
              />
            ) : activeTab === 'cookbook' ? (
              <MyCookbookView
                currentUser={user}
                myRecipes={myRecipes}
                savedRecipes={savedRecipes}
                myCookbooks={myCookbooks}
                favouriteRecipes={favouriteRecipes}
                recentRecipes={recentRecipes}
                sampleRecipes={publicRecipes}
                allRecipes={allKnownRecipes}
                initialSubTab={cookbookSubTab}
                onSelectRecipe={handleOpenRecipe}
                onAddRecipe={() => openCreator('voice-text')}
                onToggleFavourite={handleToggleFavourite}
                onToggleSave={handleToggleSave}
                onCookbookCreated={(cb) => {
                  setMyCookbooks((prev) => [cb, ...prev]);
                  if (cb.isPublic) setPublicCookbooks((prev) => [cb, ...prev]);
                  showToast(`Created cookbook "${cb.title}".`);
                }}
                onCookbookUpdated={() => refreshUserCollections(user)}
                onNotify={showToast}
                onOpenAuth={() => setAuthOpen(true)}
              />
            ) : activeTab === 'profile' ? (
              <ProfileView
                currentUser={user}
                allRecipes={allKnownRecipes}
                onProfileUpdated={(updated) => setUser(updated)}
                onLoggedOut={() => {
                  setUser(null);
                  setMyRecipes([]);
                  setSavedRecipes([]);
                  setMyCookbooks([]);
                  setFavouriteRecipes([]);
                  setRecentRecipes([]);
                  setShoppingItems([]);
                  navigateToTab('home');
                  showToast('Signed out.');
                }}
                onOpenAuth={() => setAuthOpen(true)}
                onSelectRecipe={handleOpenRecipe}
                onAddRecipe={() => openCreator('voice-text')}
                onToggleFavourite={handleToggleFavourite}
                onToggleSave={handleToggleSave}
                onNotify={showToast}
              />
            ) : activeTab === 'community' ? (
              <CommunityView
                recipes={publicRecipes}
                cookbooks={publicCookbooks}
                onSelectRecipe={handleOpenRecipe}
                onToggleFavourite={handleToggleFavourite}
                onToggleSave={handleToggleSave}
                onAddRecipe={() => openCreator('voice-text')}
              />
            ) : activeTab === 'stories' ? (
              <FamilyStoriesView
                stories={stories}
                recipes={publicRecipes}
                currentUser={user}
                onStoryAdded={(st) => {
                  setStories((prev) => [st, ...prev]);
                  showToast('Family story preserved.');
                }}
                onSelectRecipeId={(rid) => setSelectedRecipeId(rid)}
                onRequireAuth={() => setAuthOpen(true)}
              />
            ) : (
              <RecipeCreatorView
                currentUser={user}
                userCookbooks={myCookbooks}
                editingRecipe={editingRecipe}
                initialMode={creatorInitialMode}
                onSaved={handleRecipeSaved}
                onCancel={() => {
                  setEditingRecipe(null);
                  navigateToTab('cookbook');
                }}
                onRequireAuth={() => setAuthOpen(true)}
              />
            )}
          </ErrorBoundary>
        </main>

        {/* Modals & Drawers */}
        <AuthModal
          open={authOpen}
          onClose={() => setAuthOpen(false)}
          onSuccess={async (signedUser) => {
            setUser(signedUser);
            if (
              typeof window !== 'undefined' &&
              !window.localStorage.getItem('ammas_lang') &&
              (signedUser.preferredLanguage === 'en' || signedUser.preferredLanguage === 'ta')
            ) {
              setLanguage(signedUser.preferredLanguage);
            }
            await refreshUserCollections(signedUser);
            showToast(`Welcome to Amma's Kitchen, ${signedUser.name.split(' ')[0]}!`);
          }}
        />

        <ProfileModal
          userId={profileUserId}
          currentUser={user}
          onClose={() => setProfileUserId(null)}
          onProfileUpdated={(updated) => setUser(updated)}
          onLoggedOut={() => {
            setUser(null);
            setMyRecipes([]);
            setSavedRecipes([]);
            setMyCookbooks([]);
            setFavouriteRecipes([]);
            setRecentRecipes([]);
            setShoppingItems([]);
            showToast('Signed out.');
          }}
          onSelectRecipe={handleOpenRecipe}
        />

        <ShoppingListDrawer
          open={shoppingOpen}
          items={shoppingItems}
          onClose={() => setShoppingOpen(false)}
          onAddItem={handleAddManualShoppingItem}
          onToggleItem={handleToggleShoppingItem}
          onDeleteItem={handleDeleteShoppingItem}
          onClearCompleted={handleClearCompletedShopping}
        />

        {shareRecipe && <ShareRecipeModal recipe={shareRecipe} onClose={() => setShareRecipe(null)} />}

        {platingTarget && (
          <PlatingAssistantModal recipe={platingTarget} onClose={() => setPlatingTarget(null)} />
        )}

        {cookingTarget && (
          <CookingModeOverlay
            recipe={cookingTarget.recipe}
            targetServings={cookingTarget.servings}
            onClose={() => setCookingTarget(null)}
          />
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 rounded-xl bg-[#183426] dark:bg-[#F4EFE4] text-[#F4EFE4] dark:text-[#183426] px-4 py-3 text-xs font-semibold shadow-xl border border-[#2C3A32]/30"
          >
            {toast}
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
