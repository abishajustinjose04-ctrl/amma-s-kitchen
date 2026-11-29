import { AlertCircle, BookmarkPlus, ChefHat, Clock, Plus, Search, ShoppingBag, Sparkles, Utensils, X } from 'lucide-react';
import { useState } from 'react';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';
import { api, ApiError } from '../services/api';
import type { AiIngredientSuggestion, Recipe } from '../types';
import { normalizeAiRecommendations } from '../utils/recipeMath';
import { SteamLoader } from './SteamLoader';

const COMMON_INGREDIENTS = [
  'Rice',
  'Tomato',
  'Onion',
  'Egg',
  'Potato',
  'Coconut',
  'Green Chilli',
  'Curry Leaves',
  'Toor Dal',
  'Garlic',
  'Ginger',
  'Tamarind',
  'Lemon',
  'Curd',
  'Chicken',
  'Fish',
];

interface CookWithWhatYouHaveProps {
  availableRecipes: Recipe[];
  onSaveSuggestionToCookbook: (suggestion: AiIngredientSuggestion) => Promise<void>;
  onAddMissingToShoppingList: (items: string[]) => Promise<void>;
  onStartCookingSuggestion: (suggestion: AiIngredientSuggestion) => void;
  onOpenPlatingSuggestion: (suggestion: AiIngredientSuggestion) => void;
  onSelectExistingRecipe: (recipe: Recipe) => void;
}

export function CookWithWhatYouHave({
  availableRecipes,
  onSaveSuggestionToCookbook,
  onAddMissingToShoppingList,
  onStartCookingSuggestion,
  onOpenPlatingSuggestion,
  onSelectExistingRecipe,
}: CookWithWhatYouHaveProps) {
  const { ref: sectionRef, visible } = useRevealOnScroll<HTMLElement>(0.06);
  const [selectedIngredients, setSelectedIngredients] = useState<string[]>(['Rice', 'Tomato', 'Onion', 'Egg']);
  const [customInput, setCustomInput] = useState('');
  const [ingredientSearch, setIngredientSearch] = useState('');
  const [mealType, setMealType] = useState('Any');
  const [dietaryPreference, setDietaryPreference] = useState('Any');
  const [maxPrepTime, setMaxPrepTime] = useState(40);
  const [allergyInput, setAllergyInput] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<AiIngredientSuggestion[]>([]);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);
  const [savingIdx, setSavingIdx] = useState<number | null>(null);

  const toggleIngredient = (ing: string) => {
    setSelectedIngredients((prev) =>
      prev.includes(ing) ? prev.filter((item) => item !== ing) : [...prev, ing]
    );
  };

  const addCustomIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customInput.trim();
    if (!cleaned) return;
    if (!selectedIngredients.some((i) => i.toLowerCase() === cleaned.toLowerCase())) {
      setSelectedIngredients((prev) => [...prev, cleaned]);
    }
    setCustomInput('');
  };

  const filteredCommon = COMMON_INGREDIENTS.filter((ing) =>
    ing.toLowerCase().includes(ingredientSearch.trim().toLowerCase())
  );

  // Matching existing community recipes as reliable companion matches
  const matchingCatalogRecipes = availableRecipes
    .filter((r) => {
      if (selectedIngredients.length === 0) return false;
      const hitCount = selectedIngredients.filter((sel) =>
        r.ingredients.some((ri) => ri.name.toLowerCase().includes(sel.toLowerCase()))
      ).length;
      return hitCount >= 1;
    })
    .slice(0, 3);

  const handleSubmit = async () => {
    if (selectedIngredients.length === 0) {
      setErrorMsg('Please select or enter at least one ingredient in your kitchen.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);

    try {
      const allergies = allergyInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.aiCookWithIngredients({
        ingredients: selectedIngredients,
        mealType,
        dietaryPreference,
        maxPrepTime,
        allergies,
      });
      const validated = normalizeAiRecommendations(res?.recommendations);
      if (validated.length === 0) {
        setRecommendations([]);
        setErrorMsg('Gemini AI did not return complete dish suggestions for this combination. Try selecting fewer constraints or retrying.');
        return;
      }
      setRecommendations(validated);
      setExpandedIdx(0);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to reach the cooking assistant right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      ref={sectionRef}
      id="cook-with-what-you-have"
      className={`reveal-section ${visible ? 'is-visible' : ''} rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 sm:p-10`}
    >
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#C47752] dark:text-[#D48763] mb-2">
          AI Kitchen Assistant
        </p>
        <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#183426] dark:text-[#F4EFE4] [text-wrap:balance]">
          What Can I Cook Today?
        </h2>
        <p className="text-base text-[#5A625B] dark:text-[#B0B8AF] mt-2">
          Tell us what&apos;s in your kitchen. We&apos;ll help you turn it into something delicious.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Ingredient Picker & Constraints */}
        <div className="lg:col-span-5 space-y-5">
          <div>
            <label
              htmlFor="pantry-filter"
              className="block text-sm font-medium text-[#252A26] dark:text-[#F4EFE4] mb-2"
            >
              1. Pick ingredients on hand
            </label>
            <div className="relative mb-3">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#5A625B]" aria-hidden="true" />
              <input
                id="pantry-filter"
                type="text"
                value={ingredientSearch}
                onChange={(e) => setIngredientSearch(e.target.value)}
                placeholder="Filter common ingredients..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] focus:outline-none focus:ring-2 focus:ring-[#254735]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {filteredCommon.map((ing) => {
                const active = selectedIngredients.includes(ing);
                return (
                  <button
                    key={ing}
                    type="button"
                    onClick={() => toggleIngredient(ing)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#254735] dark:bg-[#3E7356] text-[#FFFDF8]'
                        : 'bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] border border-[#E3DDD0] dark:border-[#2C3A32] hover:border-[#254735]'
                    }`}
                  >
                    {ing}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={addCustomIngredient} className="flex gap-2">
            <label htmlFor="custom-ing-input" className="sr-only">
              Add custom ingredient
            </label>
            <input
              id="custom-ing-input"
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="Add any custom ingredient (e.g. drumstick)"
              className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] focus:outline-none focus:ring-2 focus:ring-[#254735]"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm font-medium text-[#252A26] dark:text-[#F4EFE4] hover:border-[#254735] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add
            </button>
          </form>

          {selectedIngredients.length > 0 && (
            <div className="pt-2">
              <p className="text-xs font-medium text-[#5A625B] dark:text-[#B0B8AF] mb-2">
                Selected ({selectedIngredients.length}):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedIngredients.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleIngredient(item)}
                    aria-label={`Remove ${item}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EFE9DC] dark:bg-[#222D27] text-xs font-medium text-[#183426] dark:text-[#F4EFE4] hover:bg-[#C47752]/20 cursor-pointer"
                  >
                    <span>{item}</span>
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div>
              <label htmlFor="ai-meal-type" className="block text-xs font-medium text-[#5A625B] dark:text-[#B0B8AF] mb-1">
                Meal type
              </label>
              <select
                id="ai-meal-type"
                value={mealType}
                onChange={(e) => setMealType(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4]"
              >
                <option value="Any">Any Meal</option>
                <option value="Breakfast">Breakfast</option>
                <option value="Lunch">Lunch</option>
                <option value="Dinner">Dinner</option>
                <option value="Snacks">Snacks</option>
              </select>
            </div>

            <div>
              <label htmlFor="ai-diet" className="block text-xs font-medium text-[#5A625B] dark:text-[#B0B8AF] mb-1">
                Dietary preference
              </label>
              <select
                id="ai-diet"
                value={dietaryPreference}
                onChange={(e) => setDietaryPreference(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4]"
              >
                <option value="Any">No Preference</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Vegan">Vegan</option>
                <option value="Non-vegetarian">Non-vegetarian</option>
              </select>
            </div>

            <div>
              <label htmlFor="ai-time" className="block text-xs font-medium text-[#5A625B] dark:text-[#B0B8AF] mb-1">
                Time available (mins)
              </label>
              <select
                id="ai-time"
                value={maxPrepTime}
                onChange={(e) => setMaxPrepTime(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4]"
              >
                <option value={20}>Under 20 mins</option>
                <option value={35}>Under 35 mins</option>
                <option value={45}>Under 45 mins</option>
                <option value={90}>Up to 90 mins</option>
              </select>
            </div>

            <div>
              <label htmlFor="ai-allergies" className="block text-xs font-medium text-[#5A625B] dark:text-[#B0B8AF] mb-1">
                Allergies / avoid
              </label>
              <input
                id="ai-allergies"
                type="text"
                value={allergyInput}
                onChange={(e) => setAllergyInput(e.target.value)}
                placeholder="e.g. peanuts, shellfish"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="w-full py-3 px-5 rounded-xl bg-[#254735] hover:bg-[#183426] dark:bg-[#3E7356] dark:hover:bg-[#2B543E] text-[#FFFDF8] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            {loading ? 'Finding dishes for your kitchen...' : 'Suggest Dishes with AI'}
          </button>
        </div>

        {/* Right: AI Results or Matching Catalog Dishes */}
        <div className="lg:col-span-7 space-y-4">
          {errorMsg && (
            <div className="rounded-xl border border-[#C47752]/50 bg-[#C47752]/10 p-4 flex items-start gap-3 text-sm text-[#252A26] dark:text-[#F4EFE4]">
              <AlertCircle className="w-5 h-5 text-[#C47752] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-2">
                <p className="font-medium">{errorMsg}</p>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="text-xs font-semibold text-[#254735] dark:text-[#D9AC56] underline cursor-pointer"
                >
                  Try again
                </button>
              </div>
            </div>
          )}

          {loading && (
            <SteamLoader
              label="Finding dishes for your pantry..."
              sublabel="Matching ingredients with free-tier Gemini AI"
            />
          )}

          {!loading && recommendations.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
                  AI Suggestions for Your Pantry
                </h3>
                <span className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">
                  AI-generated · Review before cooking
                </span>
              </div>

              {recommendations.map((rec, idx) => {
                const isOpen = expandedIdx === idx;
                return (
                  <article
                    key={`${rec.title}-${idx}`}
                    className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#5A625B] dark:text-[#B0B8AF] mb-1">
                          <span>{rec.cuisine}</span>
                          <span aria-hidden="true">·</span>
                          <span>{rec.mealType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono-tabular">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {rec.prepTimeMinutes + rec.cookTimeMinutes}m
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{rec.difficulty}</span>
                        </div>
                        <h4 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
                          {rec.title}
                        </h4>
                        {rec.tamilTitle && (
                          <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] mt-0.5">{rec.tamilTitle}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedIdx(isOpen ? null : idx)}
                        className="px-3 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-xs font-medium text-[#252A26] dark:text-[#F4EFE4] cursor-pointer"
                      >
                        {isOpen ? 'Hide Steps' : 'View Full Recipe'}
                      </button>
                    </div>

                    <p className="text-sm text-[#252A26] dark:text-[#F4EFE4] leading-relaxed">{rec.description}</p>

                    <div className="rounded-lg bg-[#FFFDF8] dark:bg-[#1A231E] border border-[#E3DDD0] dark:border-[#2C3A32] p-3.5 text-xs space-y-1.5">
                      <p className="font-medium text-[#254735] dark:text-[#D9AC56]">Why this fits your kitchen</p>
                      <p className="text-[#5A625B] dark:text-[#B0B8AF]">{rec.whyRecommended}</p>
                      {rec.safetyNote && (
                        <p className="text-[#5A625B] dark:text-[#B0B8AF] pt-1">
                          Safety check: {rec.safetyNote}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#254735] dark:text-[#4B8B68] mb-1">
                          Already in your kitchen ({(rec.availableIngredientsUsed || []).length})
                        </p>
                        <p className="text-[#5A625B] dark:text-[#B0B8AF]">
                          {(rec.availableIngredientsUsed || []).join(', ') || 'None specified'}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#C47752] dark:text-[#D48763] mb-1">
                          Still needed ({(rec.missingIngredients || []).length})
                        </p>
                        <p className="text-[#5A625B] dark:text-[#B0B8AF]">
                          {(rec.missingIngredients || []).length > 0
                            ? (rec.missingIngredients || []).join(', ')
                            : 'You have everything!'}
                        </p>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="pt-3 border-t border-[#E3DDD0] dark:border-[#2C3A32] space-y-3">
                        <p className="text-xs font-semibold text-[#183426] dark:text-[#F4EFE4]">
                          Step-by-step preparation ({rec.servings} servings)
                        </p>
                        <ol className="space-y-2 text-sm text-[#252A26] dark:text-[#F4EFE4]">
                          {(rec.steps || []).map((st) => (
                            <li key={st.stepNumber} className="flex gap-3">
                              <span className="font-mono-tabular text-xs font-semibold text-[#C47752] mt-0.5">
                                {String(st.stepNumber).padStart(2, '0')}
                              </span>
                              <span>{st.instruction}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="button"
                        onClick={async () => {
                          setSavingIdx(idx);
                          try {
                            await onSaveSuggestionToCookbook(rec);
                          } finally {
                            setSavingIdx(null);
                          }
                        }}
                        disabled={savingIdx === idx}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#254735] dark:bg-[#3E7356] text-[#FFFDF8] text-xs font-medium cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        {savingIdx === idx ? 'Saving...' : 'Save to Cookbook'}
                      </button>

                      {(rec.missingIngredients || []).length > 0 && (
                        <button
                          type="button"
                          onClick={() => onAddMissingToShoppingList(rec.missingIngredients || [])}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-xs font-medium text-[#252A26] dark:text-[#F4EFE4] cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                          Add Missing to Shopping List
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onStartCookingSuggestion(rec)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-xs font-medium text-[#252A26] dark:text-[#F4EFE4] cursor-pointer"
                      >
                        <ChefHat className="w-3.5 h-3.5" aria-hidden="true" />
                        Start Cooking Mode
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenPlatingSuggestion(rec)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-xs font-medium text-[#252A26] dark:text-[#F4EFE4] cursor-pointer"
                      >
                        <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
                        View Plating
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {!loading && recommendations.length === 0 && (
            <div className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-6 space-y-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#183426] dark:text-[#F4EFE4]">
                  Matching Family Recipes in Our Collection
                </h3>
                <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] mt-1">
                  Click &ldquo;Suggest Dishes with AI&rdquo; for custom recommendations, or open a matching cookbook recipe right away:
                </p>
              </div>

              {matchingCatalogRecipes.length > 0 ? (
                <div className="space-y-3">
                  {matchingCatalogRecipes.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onSelectExistingRecipe(r)}
                      className="w-full text-left p-3.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] hover:border-[#254735] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <div>
                        <p className="font-display font-semibold text-sm text-[#183426] dark:text-[#F4EFE4]">{r.title}</p>
                        <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] mt-0.5">
                          {r.prepTime + r.cookTime}m · {r.dietaryType} · {r.cuisine}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-[#254735] dark:text-[#D9AC56] shrink-0">
                        View Recipe →
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF]">
                  Select ingredients on the left to see matching dishes or generate tailored ideas with Gemini AI.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
