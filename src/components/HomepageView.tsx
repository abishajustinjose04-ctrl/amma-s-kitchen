import { ArrowRight, BookOpen, Camera, Clock, Plus, Search, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';
import { useLanguage } from '../i18n/translations';
import {
  FOOD_CATEGORIES,
  type AiIngredientSuggestion,
  type Cookbook,
  type FamilyStory,
  type FoodCategory,
  type Recipe,
} from '../types';
import { CookWithWhatYouHave } from './CookWithWhatYouHave';
import { HorizontalCarousel } from './HorizontalCarousel';
import { HowItWorksSection } from './HowItWorksSection';
import { RecipeCard } from './RecipeCard';
import { SafeImage } from './SafeImage';
import { SteamOverlay } from './SteamOverlay';

const CATEGORY_THUMBS: Record<FoodCategory, string> = {
  'South Indian': '/src/assets/images/recipe_dosa_chutney_1795270946989.jpg',
  'North Indian': '/src/assets/images/recipe_paneer_masala_1795621762168.jpg',
  Chinese: '/src/assets/images/recipe_hakka_noodles_1795621763666.jpg',
  Italian: '/src/assets/images/recipe_italian_pasta_1795621764922.jpg',
  Continental: '/src/assets/images/recipe_club_sandwich_1795621765747.jpg',
  Breakfast: '/src/assets/images/recipe_idli_sambar_1795270945922.jpg',
  Lunch: '/src/assets/images/recipe_lemon_rice_1795270947802.jpg',
  Dinner: '/src/assets/images/recipe_chicken_biryani_1795270947409.jpg',
  Snacks: '/src/assets/images/recipe_crispy_snacks_1795621866596.jpg',
  Desserts: '/src/assets/images/recipe_payasam_sweet_1795270946883.jpg',
  Beverages: '/src/assets/images/recipe_filter_kaapi_1795621761157.jpg',
  'Healthy food': '/src/assets/images/recipe_healthy_bowl_1795621807853.jpg',
  Traditional: '/src/assets/images/recipe_fish_curry_1795270946976.jpg',
};

interface HomepageViewProps {
  recipes: Recipe[];
  cookbooks: Cookbook[];
  stories: FamilyStory[];
  onExploreRecipes: (initialQuery?: string, initialCategory?: string) => void;
  onAddFamilyRecipe: () => void;
  onOpenHandwrittenDigitizer: () => void;
  onOpenFeaturedHub: () => void;
  onSelectRecipe: (recipe: Recipe) => void;
  onToggleFavourite: (recipeId: number, e: React.MouseEvent) => void;
  onToggleSave: (recipeId: number, e: React.MouseEvent) => void;
  onOpenStories: () => void;
  onSaveAiSuggestion: (suggestion: AiIngredientSuggestion) => Promise<void>;
  onAddMissingToShoppingList: (items: string[]) => Promise<void>;
  onStartCookingSuggestion: (suggestion: AiIngredientSuggestion) => void;
  onOpenPlatingSuggestion: (suggestion: AiIngredientSuggestion) => void;
}

export function HomepageView({
  recipes,
  cookbooks: _cookbooks,
  stories,
  onExploreRecipes,
  onAddFamilyRecipe,
  onOpenHandwrittenDigitizer,
  onOpenFeaturedHub,
  onSelectRecipe,
  onToggleFavourite,
  onToggleSave,
  onOpenStories,
  onSaveAiSuggestion,
  onAddMissingToShoppingList,
  onStartCookingSuggestion,
  onOpenPlatingSuggestion,
}: HomepageViewProps) {
  const { language, t, translateCategory } = useLanguage();
  const [heroSearch, setHeroSearch] = useState('');
  const [steamActive, setSteamActive] = useState(false);
  const [steamDriftX, setSteamDriftX] = useState(0);

  const searchReveal = useRevealOnScroll<HTMLElement>(0.06);
  const categoriesReveal = useRevealOnScroll<HTMLElement>(0.06);
  const bannerReveal = useRevealOnScroll<HTMLElement>(0.06);
  const storyReveal = useRevealOnScroll<HTMLElement>(0.06);
  const ctaReveal = useRevealOnScroll<HTMLElement>(0.06);
  const footerReveal = useRevealOnScroll<HTMLElement>(0.04);

  const recipeOfDay = useMemo(() => {
    if (recipes.length === 0) return null;
    const featured = recipes.filter((r) => r.isFeatured);
    const pool = featured.length > 0 ? featured : recipes;
    const idx = new Date().getDate() % pool.length;
    return pool[idx];
  }, [recipes]);

  const featuredRecipes = useMemo(() => {
    const picked = recipes.filter((r) => r.isFeatured);
    return (picked.length > 0 ? picked : recipes).slice(0, 8);
  }, [recipes]);

  const trendingRecipes = useMemo(
    () => [...recipes].sort((a, b) => b.likesCount - a.likesCount).slice(0, 8),
    [recipes]
  );

  const recentRecipes = useMemo(
    () => [...recipes].sort((a, b) => b.id - a.id).slice(0, 8),
    [recipes]
  );

  const traditionalRecipes = useMemo(
    () => recipes.filter((r) => r.difficulty === 'Traditional' || (r.categories || []).includes('Traditional')).slice(0, 8),
    [recipes]
  );

  const spotlightStory = stories[0] || null;

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onExploreRecipes(heroSearch.trim());
  };

  return (
    <div className="space-y-16 sm:space-y-20 pb-24">
      {/* 1. Steaming Interactive Hero */}
      <section className="relative overflow-hidden border-b border-[#E3DDD0] dark:border-[#2C3A32]">
        {/* Subtle floating turmeric/saffron spice specks */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <span
            className="absolute top-12 left-[8%] w-2 h-2 rounded-full bg-[#D9AC56]/40 animate-spice-float"
            style={{ animationDelay: '0s' }}
          />
          <span
            className="absolute top-28 left-[42%] w-1.5 h-1.5 rounded-full bg-[#C47752]/35 animate-spice-float"
            style={{ animationDelay: '1.6s' }}
          />
          <span
            className="absolute bottom-16 left-[18%] w-2 h-2 rounded-full bg-[#D9AC56]/35 animate-spice-float"
            style={{ animationDelay: '3.1s' }}
          />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0, ease: [0.22, 1, 0.36, 1] }}
                className="text-xs font-medium text-[#C47752] dark:text-[#D48763]"
              >
                {t('heroKicker')}
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.09, ease: [0.22, 1, 0.36, 1] }}
                className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-[#183426] dark:text-[#F4EFE4] leading-[1.08] [text-wrap:balance]"
              >
                {t('heroHeadline')}
                <svg
                  viewBox="0 0 220 12"
                  className="mt-2 w-44 sm:w-56 h-3 text-[#D9AC56]"
                  aria-hidden="true"
                >
                  <path
                    d="M3 8 Q 62 2, 118 7 T 216 5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                </svg>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="text-base sm:text-lg text-[#5A625B] dark:text-[#B0B8AF] max-w-xl leading-relaxed"
              >
                {t('heroSub')}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.27, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                <button
                  type="button"
                  onClick={() => onExploreRecipes('')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#254735] hover:bg-[#183426] dark:bg-[#3E7356] dark:hover:bg-[#2B543E] text-[#FFFDF8] text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>{t('heroExplore')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onAddFamilyRecipe}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#183426] dark:text-[#F4EFE4] hover:border-[#254735] text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{t('heroAdd')}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenHandwrittenDigitizer}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-[#C47752]/50 bg-[#C47752]/10 text-[#9B4E2B] dark:text-[#E59B78] hover:bg-[#C47752]/15 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>{t('heroDigitize')}</span>
                </button>
              </motion.div>
            </div>

            {/* Right: Steaming Hot Dish Photography + Floating Recipe of the Day */}
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.72, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6 relative"
              onMouseEnter={() => setSteamActive(true)}
              onMouseLeave={() => {
                setSteamActive(false);
                setSteamDriftX(0);
              }}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = (e.clientX - rect.left) / rect.width - 0.5;
                setSteamDriftX(ratio * 24);
              }}
            >
              <div className="relative aspect-[16/11] rounded-2xl overflow-hidden border border-[#E3DDD0] dark:border-[#2C3A32] shadow-lg">
                <SafeImage
                  src="/src/assets/images/hero_ammas_feast_1795270946985.jpg"
                  alt="Steaming hot South Indian banana leaf meal served fresh"
                  className="w-full h-full object-cover animate-hero-zoom"
                />
                <SteamOverlay active={steamActive} driftX={steamDriftX} />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"
                />
              </div>

              {recipeOfDay && (
                <motion.button
                  type="button"
                  onClick={() => onSelectRecipe(recipeOfDay)}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.34, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-4 sm:mt-0 sm:absolute sm:-bottom-5 sm:left-5 sm:max-w-[330px] w-full text-left rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8]/95 dark:bg-[#1A231E]/95 backdrop-blur-sm p-3.5 shadow-lg flex items-center gap-3.5 hover:border-[#254735] transition-colors cursor-pointer"
                >
                  <SafeImage
                    src={recipeOfDay.imageUrl}
                    alt={recipeOfDay.title}
                    className="w-14 h-14 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#C47752] dark:text-[#D48763]">
                      {t('recipeOfDay')}
                    </p>
                    <p className="font-display font-semibold text-sm text-[#183426] dark:text-[#F4EFE4] truncate">
                      {language === 'ta' && recipeOfDay.tamilTitle ? recipeOfDay.tamilTitle : recipeOfDay.title}
                    </p>
                    <p className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF] inline-flex items-center gap-1 mt-0.5 font-mono-tabular">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {recipeOfDay.prepTime + recipeOfDay.cookTime}m · {translateCategory(recipeOfDay.cuisine)}
                    </p>
                  </div>
                </motion.button>
              )}
            </motion.div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16 sm:space-y-20">
        {/* 2. Prominent Recipe & Ingredient Search */}
        <section
          ref={searchReveal.ref}
          aria-label="Quick recipe search"
          className={`reveal-section ${searchReveal.visible ? 'is-visible' : ''} max-w-3xl mx-auto`}
        >
          <form
            onSubmit={handleHeroSearchSubmit}
            className="flex flex-col sm:flex-row gap-2.5 p-2 rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] shadow-xs"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A625B]" aria-hidden="true" />
              <input
                type="search"
                aria-label={t('searchPlaceholder')}
                value={heroSearch}
                onChange={(e) => setHeroSearch(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full pl-10 pr-4 py-3 text-sm bg-transparent text-[#252A26] dark:text-[#F4EFE4] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              {t('findRecipes')}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-[#5A625B] dark:text-[#B0B8AF]">
            <span>{t('popularSearches')}</span>
            {['Idli', 'Paneer', 'Pasta', 'Hakka Noodles', 'Filter Kaapi', 'Biryani'].map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => onExploreRecipes(term)}
                className="hover:text-[#183426] dark:hover:text-[#F4EFE4] underline decoration-[#E3DDD0] underline-offset-4 cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>
        </section>

        {/* 3. Explore All 13 Kitchen Categories */}
        <section
          ref={categoriesReveal.ref}
          className={`reveal-section ${categoriesReveal.visible ? 'is-visible' : ''} space-y-5`}
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
                {t('exploreCategoriesTitle')}
              </h2>
              <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] mt-1">
                {t('exploreCategoriesSub')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {FOOD_CATEGORIES.map((category, idx) => (
              <button
                key={category}
                type="button"
                onClick={() => onExploreRecipes('', category)}
                style={{ '--enter-delay': `${Math.min(idx, 12) * 35}ms` } as React.CSSProperties}
                className="reveal-child group text-left rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-2.5 flex items-center gap-3 hover:border-[#254735] dark:hover:border-[#D9AC56] transition-colors cursor-pointer"
              >
                <SafeImage
                  src={CATEGORY_THUMBS[category]}
                  alt={category}
                  className="w-12 h-12 rounded-lg object-cover shrink-0 group-hover:scale-105 transition-transform"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-[#183426] dark:text-[#F4EFE4] truncate">
                    {translateCategory(category)}
                  </p>
                  {language === 'ta' && (
                    <p className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF] truncate">{category}</p>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 4. Bring Amma's Recipe to Life Banner */}
        <section
          ref={bannerReveal.ref}
          className={`reveal-section ${bannerReveal.visible ? 'is-visible' : ''} rounded-2xl border border-[#C47752]/40 bg-gradient-to-br from-[#FFFDF8] via-[#F7F3EA] to-[#EFE5D2] dark:from-[#1A231E] dark:via-[#18211C] dark:to-[#121915] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center`}
        >
          <div className="lg:col-span-7 space-y-3 reveal-child" style={{ '--enter-delay': '40ms' } as React.CSSProperties}>
            <p className="text-xs font-semibold text-[#C47752] dark:text-[#D9AC56]">
              {t('handwrittenBannerKicker')}
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#183426] dark:text-[#F4EFE4] [text-wrap:balance]">
              {t('handwrittenBannerTitle')}
            </h2>
            <p className="text-sm sm:text-base text-[#5A625B] dark:text-[#B0B8AF] leading-relaxed max-w-2xl">
              {t('handwrittenBannerDesc')}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenHandwrittenDigitizer}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C47752] hover:bg-[#b06743] text-[#FFFDF8] text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>{t('handwrittenBannerBtn')}</span>
              </button>
            </div>
          </div>
          <div
            className="lg:col-span-5 rounded-xl overflow-hidden border border-[#E3DDD0] dark:border-[#2C3A32] aspect-[16/10] reveal-child"
            style={{ '--enter-delay': '140ms' } as React.CSSProperties}
          >
            <SafeImage
              src="/src/assets/images/story_family_kitchen_1795270947475.jpg"
              alt="Handwritten family recipe notebook alongside traditional spices"
              className="w-full h-full object-cover"
            />
          </div>
        </section>

        {/* 5. Featured Family Recipes */}
        <HorizontalCarousel
          title={t('featuredRecipesTitle')}
          subtitle={t('featuredRecipesSub')}
          actionLabel={t('featuredSeeAll')}
          onAction={onOpenFeaturedHub}
        >
          {featuredRecipes.map((r, idx) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              onSelect={onSelectRecipe}
              onToggleFavourite={onToggleFavourite}
              onToggleSave={onToggleSave}
              style={{ '--enter-delay': `${Math.min(idx, 6) * 65}ms` } as React.CSSProperties}
              className="reveal-child snap-start shrink-0 w-[275px] sm:w-[320px]"
            />
          ))}
        </HorizontalCarousel>

        {/* 5b. How Amma's Kitchen Works */}
        <HowItWorksSection
          onOpenVoiceCreator={onAddFamilyRecipe}
          onOpenHandwrittenDigitizer={onOpenHandwrittenDigitizer}
          onExploreRecipes={() => onExploreRecipes('')}
        />

        {/* 6. "Cook with What You Have" AI Pantry Companion */}
        <CookWithWhatYouHave
          availableRecipes={recipes}
          onSaveSuggestionToCookbook={onSaveAiSuggestion}
          onAddMissingToShoppingList={onAddMissingToShoppingList}
          onStartCookingSuggestion={onStartCookingSuggestion}
          onOpenPlatingSuggestion={onOpenPlatingSuggestion}
          onSelectExistingRecipe={onSelectRecipe}
        />

        {/* 7. Trending Recipes */}
        <HorizontalCarousel
          title={t('trendingTitle')}
          subtitle={t('trendingSub')}
          actionLabel={t('heroExplore')}
          onAction={() => onExploreRecipes('')}
        >
          {trendingRecipes.map((r, idx) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              onSelect={onSelectRecipe}
              onToggleFavourite={onToggleFavourite}
              onToggleSave={onToggleSave}
              style={{ '--enter-delay': `${Math.min(idx, 6) * 65}ms` } as React.CSSProperties}
              className="reveal-child snap-start shrink-0 w-[275px] sm:w-[320px]"
            />
          ))}
        </HorizontalCarousel>

        {/* 8. Recently Added Recipes */}
        <HorizontalCarousel
          title={t('recentTitle')}
          subtitle={t('recentSub')}
          actionLabel={t('heroExplore')}
          onAction={() => onExploreRecipes('')}
        >
          {recentRecipes.map((r, idx) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              onSelect={onSelectRecipe}
              onToggleFavourite={onToggleFavourite}
              onToggleSave={onToggleSave}
              style={{ '--enter-delay': `${Math.min(idx, 6) * 65}ms` } as React.CSSProperties}
              className="reveal-child snap-start shrink-0 w-[275px] sm:w-[320px]"
            />
          ))}
        </HorizontalCarousel>

        {/* 9. Traditional Heirloom Dishes */}
        <HorizontalCarousel
          title={t('traditionalTitle')}
          subtitle={t('traditionalSub')}
          actionLabel={translateCategory('Traditional')}
          onAction={() => onExploreRecipes('', 'Traditional')}
        >
          {(traditionalRecipes.length > 0 ? traditionalRecipes : recentRecipes).map((r, idx) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              onSelect={onSelectRecipe}
              onToggleFavourite={onToggleFavourite}
              onToggleSave={onToggleSave}
              style={{ '--enter-delay': `${Math.min(idx, 6) * 65}ms` } as React.CSSProperties}
              className="reveal-child snap-start shrink-0 w-[275px] sm:w-[320px]"
            />
          ))}
        </HorizontalCarousel>

        {/* 10. From Amma's Memories Spotlight */}
        {spotlightStory && (
          <section
            ref={storyReveal.ref}
            className={`reveal-section ${storyReveal.visible ? 'is-visible' : ''} rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch`}
          >
            <div className="lg:col-span-6 min-h-[280px] reveal-child" style={{ '--enter-delay': '40ms' } as React.CSSProperties}>
              <SafeImage
                src={spotlightStory.imageUrl}
                alt={spotlightStory.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div
              className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center space-y-5 reveal-child"
              style={{ '--enter-delay': '140ms' } as React.CSSProperties}
            >
              <p className="text-xs font-medium text-[#C47752] dark:text-[#D48763]">
                {t('memoriesSpotlightKicker')}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#183426] dark:text-[#F4EFE4] [text-wrap:balance]">
                {spotlightStory.title}
              </h2>
              <p className="text-sm sm:text-base text-[#5A625B] dark:text-[#B0B8AF] leading-relaxed">
                {spotlightStory.storyText}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={onOpenStories}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  {t('readMemories')}
                </button>
                <span className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">
                  {spotlightStory.familyMember} · {spotlightStory.region}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* 11. Preserve Heritage CTA */}
        <section
          ref={ctaReveal.ref}
          className={`reveal-section ${ctaReveal.visible ? 'is-visible' : ''} rounded-2xl bg-[#183426] dark:bg-[#1A231E] border border-[#2C3A32] text-[#F7F3EA] p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6`}
        >
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-medium text-[#D9AC56]">Amma&apos;s Kitchen · {t('brandTamil')}</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold [text-wrap:balance]">
              {t('ctaHeadline')}
            </h2>
            <p className="text-sm text-[#B0B8AF]">{t('ctaSub')}</p>
          </div>
          <button
            type="button"
            onClick={onAddFamilyRecipe}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D9AC56] hover:bg-[#e5ba67] text-[#183426] text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            {t('heroAdd')}
          </button>
        </section>
      </div>

      {/* 12. Meaningful Bilingual Footer */}
      <footer
        ref={footerReveal.ref}
        className={`reveal-section ${footerReveal.visible ? 'is-visible' : ''} border-t border-[#E3DDD0] dark:border-[#2C3A32] pt-10 pb-8`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-12 gap-8 text-xs text-[#5A625B] dark:text-[#B0B8AF]">
          <div className="md:col-span-5 space-y-2">
            <p className="font-display text-lg font-semibold text-[#183426] dark:text-[#F4EFE4]">
              {t('brand')} · {t('brandTamil')}
            </p>
            <p className="leading-relaxed">{t('footerTagline')}</p>
          </div>

          <div className="md:col-span-3 space-y-2">
            <p className="font-semibold text-[#183426] dark:text-[#F4EFE4]">{t('footerNav')}</p>
            <div className="flex flex-col items-start gap-1.5">
              <button type="button" onClick={onOpenFeaturedHub} className="hover:underline cursor-pointer">
                {t('navFeatured')}
              </button>
              <button type="button" onClick={() => onExploreRecipes('')} className="hover:underline cursor-pointer">
                {t('navDiscover')}
              </button>
              <button type="button" onClick={onOpenStories} className="hover:underline cursor-pointer">
                {t('navMemories')}
              </button>
              <button type="button" onClick={onOpenHandwrittenDigitizer} className="hover:underline cursor-pointer">
                {t('heroDigitize')}
              </button>
            </div>
          </div>

          <div className="md:col-span-4 space-y-2">
            <p className="font-semibold text-[#183426] dark:text-[#F4EFE4]">{t('footerZeroBudget')}</p>
            <p className="leading-relaxed">{t('footerFreeNotice')}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
