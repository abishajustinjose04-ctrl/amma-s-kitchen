import { STUDIO_DISH_GALLERY, type StudioPhotoItem } from '../data/studioGallery';
import type {
  AiIngredientSuggestion,
  PlatingGuide,
  PlatingZone,
  Recipe,
  RecipeStep,
  SearchFilters,
  ShoppingCategory,
} from '../types';

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '¼': 0.25,
  '¾': 0.75,
  '⅛': 0.125,
};

export function parseQuantityValue(raw: string | number): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;

  if (UNICODE_FRACTIONS[trimmed] !== undefined) {
    return UNICODE_FRACTIONS[trimmed];
  }

  for (const [sym, val] of Object.entries(UNICODE_FRACTIONS)) {
    if (trimmed.endsWith(sym)) {
      const wholePart = trimmed.slice(0, -1).trim();
      const whole = wholePart ? Number(wholePart) : 0;
      if (Number.isFinite(whole)) return whole + val;
    }
  }

  const mixedMatch = trimmed.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den > 0) return whole + num / den;
  }

  const fracMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den > 0) return num / den;
  }

  const num = Number(trimmed);
  if (Number.isFinite(num) && num > 0) {
    return num;
  }

  return null;
}

export function formatScaledNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  const whole = Math.floor(value);
  const remainder = value - whole;

  const closeTo = (target: number) => Math.abs(remainder - target) < 0.04;

  if (remainder < 0.04) return String(whole);
  if (remainder > 0.96) return String(whole + 1);
  if (closeTo(0.25)) return whole > 0 ? `${whole} 1/4` : '1/4';
  if (closeTo(0.5)) return whole > 0 ? `${whole} 1/2` : '1/2';
  if (closeTo(0.75)) return whole > 0 ? `${whole} 3/4` : '3/4';
  if (closeTo(1 / 3)) return whole > 0 ? `${whole} 1/3` : '1/3';
  if (closeTo(2 / 3)) return whole > 0 ? `${whole} 2/3` : '2/3';

  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace(/\.0$/, '');
}

export function scaleQuantity(
  rawQuantity: string | number,
  originalServings: number,
  targetServings: number
): string {
  const str = String(rawQuantity ?? '').trim();
  if (!str) return '';
  if (originalServings <= 0 || targetServings <= 0 || originalServings === targetServings) {
    return str;
  }

  const rangeMatch = str.match(/^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)$/);
  if (rangeMatch) {
    const factor = targetServings / originalServings;
    const low = formatScaledNumber(Number(rangeMatch[1]) * factor);
    const high = formatScaledNumber(Number(rangeMatch[2]) * factor);
    return `${low}-${high}`;
  }

  const parsed = parseQuantityValue(str);
  if (parsed === null) {
    return str;
  }

  const scaled = (parsed * targetServings) / originalServings;
  return formatScaledNumber(scaled);
}

export function categorizeIngredient(name: string): ShoppingCategory {
  const lower = name.toLowerCase();

  if (
    /\b(tomato|onion|shallot|potato|carrot|beans|drumstick|brinjal|eggplant|okra|spinach|chilli|chili|ginger|garlic|coriander|cilantro|curry leave|mint|chow chow|chayote|cabbage|pea|lemon|lime|avocado|basil|broccoli|capsicum|bell pepper|cucumber)\b/.test(
      lower
    ) ||
    /(tomato|onion|shallot|potato|carrot|drumstick|curry leave)/.test(lower)
  ) {
    if (/\b(coconut|mango|banana|apple|orange)\b/.test(lower) && !/(curry leave|lemon rice)/.test(lower)) {
      return 'Fruits';
    }
    return 'Vegetables';
  }

  if (/\b(banana|apple|mango|orange|coconut|raisin|raisins|dates|pomegranate|pineapple|grape|grapes)\b/.test(lower)) {
    return 'Fruits';
  }

  if (/\b(milk|curd|yogurt|ghee|butter|paneer|cheese|mozzarella|cream)\b/.test(lower)) {
    return 'Dairy';
  }

  if (/\b(chicken|fish|mutton|lamb|prawn|prawns|shrimp|crab|egg|eggs|seer|pomfret|anchovy)\b/.test(lower)) {
    return 'Meat and seafood';
  }

  if (
    /\b(turmeric|cumin|mustard|fenugreek|cardamom|clove|cloves|cinnamon|pepper|asafoetida|hing|masala|fennel|star anise|bay leaf|tamarind|salt|jaggery|sugar|oregano|saffron|cocoa)\b/.test(
      lower
    ) ||
    /(chilli powder|chili powder|sambar powder|coriander powder)/.test(lower)
  ) {
    return 'Spices';
  }

  if (
    /\b(rice|dal|lentil|lentils|urad|toor|moong|chana|semiya|vermicelli|flour|atta|rava|semolina|wheat|millet|poha|oats|pasta|penne|noodles|quinoa|bread|maida)\b/.test(
      lower
    )
  ) {
    return 'Grains';
  }

  return 'Other';
}

export function recipeMatchesCategory(recipe: Recipe, category: string): boolean {
  if (!category || category === 'All') return true;
  const target = category.trim().toLowerCase();

  if (recipe.mealType.toLowerCase() === target) return true;
  if (recipe.cuisine.toLowerCase().includes(target)) return true;
  if (
    target === 'south indian' &&
    (recipe.cuisine.toLowerCase().includes('tamil') || recipe.cuisine.toLowerCase().includes('south indian'))
  ) {
    return true;
  }
  if (target === 'traditional' && recipe.difficulty === 'Traditional') return true;
  if (
    Array.isArray(recipe.categories) &&
    recipe.categories.some((c) => c.toLowerCase() === target || c.toLowerCase().includes(target))
  ) {
    return true;
  }
  if (Array.isArray(recipe.tags) && recipe.tags.some((t) => t.toLowerCase().includes(target))) {
    return true;
  }
  return false;
}

export function filterRecipes(recipes: Recipe[], filters: SearchFilters): Recipe[] {
  const q = filters.query.trim().toLowerCase();

  const filtered = recipes.filter((recipe) => {
    if (q) {
      const inTitle = recipe.title.toLowerCase().includes(q);
      const inTamil = (recipe.tamilTitle || '').toLowerCase().includes(q);
      const inDesc = recipe.description.toLowerCase().includes(q);
      const inCuisine = recipe.cuisine.toLowerCase().includes(q);
      const inCats = (recipe.categories || []).some((c) => c.toLowerCase().includes(q));
      const inIngredients = recipe.ingredients.some((ing) => ing.name.toLowerCase().includes(q));
      const inAuthor = recipe.authorName.toLowerCase().includes(q);
      if (!inTitle && !inTamil && !inDesc && !inCuisine && !inCats && !inIngredients && !inAuthor) {
        return false;
      }
    }

    if (filters.category && filters.category !== 'All' && !recipeMatchesCategory(recipe, filters.category)) {
      return false;
    }

    if (filters.mealType && filters.mealType !== 'All' && recipe.mealType !== filters.mealType) {
      return false;
    }

    if (filters.dietaryType && filters.dietaryType !== 'All' && recipe.dietaryType !== filters.dietaryType) {
      return false;
    }

    if (
      filters.cuisine &&
      filters.cuisine !== 'All' &&
      !recipe.cuisine.toLowerCase().includes(filters.cuisine.toLowerCase()) &&
      !(recipe.categories || []).some((c) => c.toLowerCase().includes(filters.cuisine.toLowerCase()))
    ) {
      return false;
    }

    if (filters.difficulty && filters.difficulty !== 'All' && recipe.difficulty !== filters.difficulty) {
      return false;
    }

    if (filters.maxPrepTime !== null && recipe.prepTime + recipe.cookTime > filters.maxPrepTime) {
      return false;
    }

    return true;
  });

  if (filters.sortBy === 'rating') {
    return [...filtered].sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0) || b.likesCount - a.likesCount);
  }
  if (filters.sortBy === 'quickest') {
    return [...filtered].sort((a, b) => a.prepTime + a.cookTime - (b.prepTime + b.cookTime));
  }
  if (filters.sortBy === 'newest') {
    return [...filtered].sort((a, b) => b.id - a.id);
  }
  if (filters.sortBy === 'popular') {
    return [...filtered].sort((a, b) => b.likesCount + b.viewsCount * 0.1 - (a.likesCount + a.viewsCount * 0.1));
  }

  return filtered;
}

export function matchStudioPhotosForDish(params: {
  title?: string;
  cuisine?: string;
  mealType?: string;
  ingredients?: string[];
}): StudioPhotoItem[] {
  const titleLower = (params.title || '').toLowerCase();
  const titleTokens = titleLower
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !['the', 'and', 'with', 'style', 'homemade', 'ammas', 'amma'].includes(t));
  const haystack = [
    titleLower,
    (params.cuisine || '').toLowerCase(),
    (params.mealType || '').toLowerCase(),
    ...(params.ingredients || []).map((i) => i.toLowerCase()),
  ].join(' ');

  const scored = STUDIO_DISH_GALLERY.map((item) => {
    let score = 0;
    const labelLower = item.label.toLowerCase();
    for (const token of titleTokens) {
      if (labelLower.includes(token)) {
        score += 8;
      }
    }
    for (const kw of item.keywords) {
      if (haystack.includes(kw)) {
        score += kw.includes(' ') ? 7 : 4;
      }
    }
    if (params.cuisine && item.cuisine.toLowerCase().includes(params.cuisine.toLowerCase())) {
      score += 2;
    }
    if (params.mealType && item.keywords.includes(params.mealType.toLowerCase())) {
      score += 2;
    }
    return { item, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}

export function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function buildPlatingGuide(
  recipe: Pick<Recipe, 'title' | 'mealType' | 'cuisine' | 'dietaryType' | 'platingNotes'>,
  servingStyle: 'banana_leaf' | 'modern_plate' | 'brass_thali' = 'banana_leaf'
): PlatingGuide {
  const isDessert = recipe.mealType === 'Desserts';
  const isBreakfast = recipe.mealType === 'Breakfast';

  if (isDessert) {
    return {
      servingStyle,
      title: `Festive Presentation for ${recipe.title}`,
      zones: [
        {
          position: 'center',
          label: 'Warm Brass Uruli / Bowl',
          item: recipe.title,
          description: 'Serve warm in a shallow brass or matte ceramic bowl so golden sheen catches light.',
          tone: 'saffron',
        },
        {
          position: 'top-left',
          label: 'Crisp Garnish Cluster',
          item: 'Toasted cashews & raisins',
          description: 'Float ghee-roasted cashews and plump raisins in the center rather than stirring them under.',
          tone: 'terracotta',
        },
        {
          position: 'top-right',
          label: 'Aromatic Finish',
          item: 'Crushed green cardamom',
          description: 'Pinch freshly pounded cardamom seeds across the top just before bringing to the table.',
          tone: 'forest',
        },
        {
          position: 'bottom-right',
          label: 'Accompaniment',
          item: 'Crisp appalam or banana slice',
          description: 'Pair with a small roasted papad or ripe elaichi banana on the side for festive balance.',
          tone: 'cream',
        },
      ],
      steps: [
        'Warm the serving bowl briefly so the sweet stays silky without thickening at the edges.',
        'Ladle carefully into the center, leaving a clean 1.5 cm rim around the bowl.',
        'Arrange toasted cashews and golden raisins in a tight central rosette.',
        'Dust lightly with freshly crushed cardamom and serve immediately with a brass spoon.',
      ],
      garnishes: ['Ghee-roasted split cashews', 'Golden raisins', 'Crushed green cardamom', 'Saffron strands'],
      tips: [
        recipe.platingNotes || 'Contrast warm golden hues against dark teak wood or muted stoneware.',
        'Keep extra roasted nuts in a small pinch bowl at the table for second helpings.',
      ],
      isAiGenerated: false,
    };
  }

  if (isBreakfast) {
    return {
      servingStyle,
      title: `Morning Tiffin Arrangement for ${recipe.title}`,
      zones: [
        {
          position: 'center',
          label: 'Primary Focus',
          item: recipe.title,
          description: 'Fold or fan the main tiffin piece slightly off-center toward the left edge for visual movement.',
          tone: 'saffron',
        },
        {
          position: 'top-left',
          label: 'Hot Pour',
          item: 'Steaming Vegetable Sambar',
          description: 'Serve piping hot in a deep katori bowl with tempered curry leaves visible on top.',
          tone: 'terracotta',
        },
        {
          position: 'top-right',
          label: 'Cooling Contrast',
          item: 'Fresh Coconut Chutney',
          description: 'Spoon thick white coconut chutney topped with crackled mustard seeds and red chilli.',
          tone: 'cream',
        },
        {
          position: 'bottom-right',
          label: 'Spice Accent',
          item: 'Idli Milagai Podi & Gingelly Oil',
          description: 'Make a small well in roasted podi mixed with sesame oil on the lower right rim.',
          tone: 'spice',
        },
      ],
      steps: [
        'Wipe the banana leaf or stoneware plate gently with warm water before arranging.',
        'Place the folded dosa or stacked idlis on the lower-left two-thirds of the surface.',
        'Line the three chutney and sambar bowls along the upper arc for effortless dipping.',
        'Finish the sambar surface with one crisp sprig of fried curry leaves.',
      ],
      garnishes: ['Tempered curry leaves', 'Mustard & urad dal tadka', 'Pinch of sesame oil'],
      tips: [
        recipe.platingNotes || 'Serve chutneys at cool room temperature to contrast the steaming main dish.',
        'Keep sambar in a separate small bowl so crispy edges stay crunchy until the last bite.',
      ],
      isAiGenerated: false,
    };
  }

  return {
    servingStyle,
    title: `Traditional Family Meal Layout for ${recipe.title}`,
    zones: [
      {
        position: 'center',
        label: 'Anchor Centerpiece',
        item: recipe.title,
        description: 'Mound steamed rice or ladle the signature main dish cleanly into the lower-center zone.',
        tone: 'cream',
      },
      {
        position: 'top-left',
        label: 'Primary Gravy / Curry',
        item: 'Kuzhambu or Rasam Bowl',
        description: 'Position rich, vibrant gravy in a small brass katori on the upper left for easy pouring.',
        tone: 'terracotta',
      },
      {
        position: 'top-right',
        label: 'Vegetable Balance',
        item: 'Stir-fried Poriyal / Kootu',
        description: 'Place bright green or golden vegetable sides on the upper right for color contrast.',
        tone: 'forest',
      },
      {
        position: 'bottom-left',
        label: 'Crisp & Tangy',
        item: 'Appalam & Mango Pickle',
        description: 'Add a dot of homemade pickle and a crisp roasted papad along the outer edge.',
        tone: 'saffron',
      },
      {
        position: 'bottom-right',
        label: 'Cooling Finish',
        item: 'Fresh Curd / Raita',
        description: 'End the meal on a soothing note with chilled curd or onion raita on the lower right.',
        tone: 'spice',
      },
    ],
    steps: [
      'Orient the banana leaf tip toward the left (traditional South Indian family seating).',
      'Arrange small side accompaniments—pickle, poriyal, and kootu—along the top arc first.',
      'Place the warm centerpiece dish or steamed rice mound at the lower center.',
      'Garnish the main curry with fresh coriander or tempered curry leaves right before serving.',
    ],
    garnishes: ['Fresh coriander leaves', 'Crispy curry leaf sprig', 'Pinch of roasted cumin or ghee drizzle'],
    tips: [
      recipe.platingNotes || 'Leave breathing room between components on the leaf or plate so flavors stay distinct.',
      'Warm clay or brass serving vessels keep aromatic curries inviting throughout the meal.',
    ],
    isAiGenerated: false,
  };
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? '').trim()).filter(Boolean);
}

function toSafeNumber(value: unknown, fallback: number, min = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(min, Math.round(num)) : fallback;
}

function normalizeStepsList(rawSteps: unknown): RecipeStep[] {
  if (!Array.isArray(rawSteps)) return [];
  return rawSteps
    .map((step, idx): RecipeStep | null => {
      if (typeof step === 'string') {
        const text = step.trim();
        return text ? { stepNumber: idx + 1, instruction: text, durationMinutes: 5 } : null;
      }
      if (step && typeof step === 'object') {
        const st = step as Record<string, unknown>;
        const instruction = String(st.instruction ?? '').trim();
        if (!instruction) return null;
        return {
          stepNumber: toSafeNumber(st.stepNumber, idx + 1, 1),
          instruction,
          durationMinutes: toSafeNumber(st.durationMinutes, 5, 0),
          ...(st.tip ? { tip: String(st.tip).trim() } : {}),
          ...(st.uncertain !== undefined ? { uncertain: Boolean(st.uncertain) } : {}),
        };
      }
      return null;
    })
    .filter((st): st is RecipeStep => st !== null);
}

export function normalizeAiRecommendations(raw: unknown): AiIngredientSuggestion[] {
  const source = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { recommendations?: unknown }).recommendations)
    ? (raw as { recommendations: unknown[] }).recommendations
    : [];

  return source
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item): AiIngredientSuggestion | null => {
      const title = String(item.title ?? '').trim();
      const description = String(item.description ?? '').trim();
      const steps = normalizeStepsList(item.steps);
      if (!title || steps.length === 0) {
        return null;
      }

      const difficultyRaw = String(item.difficulty ?? 'Easy').trim();
      const difficulty: AiIngredientSuggestion['difficulty'] =
        difficultyRaw === 'Medium' || difficultyRaw === 'Traditional' ? difficultyRaw : 'Easy';

      const mealRaw = String(item.mealType ?? 'Lunch').trim();
      const mealType: AiIngredientSuggestion['mealType'] =
        mealRaw === 'Breakfast' ||
        mealRaw === 'Dinner' ||
        mealRaw === 'Snacks' ||
        mealRaw === 'Desserts' ||
        mealRaw === 'Beverages'
          ? mealRaw
          : 'Lunch';

      const dietRaw = String(item.dietaryType ?? 'Vegetarian').trim();
      const dietaryType: AiIngredientSuggestion['dietaryType'] =
        dietRaw === 'Non-vegetarian' || dietRaw === 'Vegan' ? dietRaw : 'Vegetarian';

      return {
        title,
        ...(item.tamilTitle ? { tamilTitle: String(item.tamilTitle).trim() } : {}),
        description: description || String(item.whyRecommended ?? '').trim(),
        prepTimeMinutes: toSafeNumber(item.prepTimeMinutes, 15, 0),
        cookTimeMinutes: toSafeNumber(item.cookTimeMinutes, 20, 0),
        difficulty,
        servings: toSafeNumber(item.servings, 2, 1),
        availableIngredientsUsed: toStringList(item.availableIngredientsUsed),
        missingIngredients: toStringList(item.missingIngredients),
        steps,
        whyRecommended: String(item.whyRecommended ?? '').trim(),
        safetyNote: String(item.safetyNote ?? '').trim(),
        mealType,
        dietaryType,
        cuisine: String(item.cuisine ?? 'Tamil').trim() || 'Tamil',
      };
    })
    .filter((item): item is AiIngredientSuggestion => item !== null);
}

export function validateStructuredRecipeResponse(raw: unknown) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('AI returned an empty recipe structure.');
  }
  const obj = raw as Record<string, unknown>;
  const title = String(obj.title ?? '').trim();
  const rawIngs = Array.isArray(obj.ingredients) ? obj.ingredients : [];
  const ingredients = rawIngs
    .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
    .map((i) => ({
      name: String(i.name ?? '').trim(),
      quantity: String(i.quantity ?? '').trim(),
      unit: String(i.unit ?? '').trim(),
      category: String(i.category ?? '').trim() || categorizeIngredient(String(i.name ?? '')),
    }))
    .filter((i) => i.name.length > 0);
  const steps = normalizeStepsList(obj.steps);

  if (!title || (ingredients.length === 0 && steps.length === 0)) {
    throw new Error('AI could not extract enough recipe details. Please edit manually below.');
  }

  return {
    ...obj,
    title,
    tamilTitle: obj.tamilTitle ? String(obj.tamilTitle).trim() : '',
    description: String(obj.description ?? '').trim(),
    cuisine: String(obj.cuisine ?? 'South Indian').trim() || 'South Indian',
    mealType: String(obj.mealType ?? 'Lunch').trim(),
    dietaryType: String(obj.dietaryType ?? 'Vegetarian').trim(),
    difficulty: String(obj.difficulty ?? 'Medium').trim(),
    prepTime: toSafeNumber(obj.prepTime, 15, 0),
    cookTime: toSafeNumber(obj.cookTime, 20, 0),
    servings: toSafeNumber(obj.servings, 4, 1),
    taughtBy: obj.taughtBy ? String(obj.taughtBy).trim() : '',
    occasion: obj.occasion ? String(obj.occasion).trim() : '',
    familyMemory: obj.familyMemory ? String(obj.familyMemory).trim() : '',
    tags: toStringList(obj.tags),
    ingredients,
    steps,
  };
}

export function validateHandwrittenExtractionResponse(raw: unknown) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('AI returned an empty handwriting extraction.');
  }
  const obj = raw as Record<string, unknown>;
  const title = String(obj.title ?? '').trim();
  const rawTranscription = String(obj.rawTranscription ?? '').trim();
  const rawIngs = Array.isArray(obj.ingredients) ? obj.ingredients : [];
  const ingredients = rawIngs
    .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
    .map((i) => ({
      name: String(i.name ?? '').trim(),
      quantity: String(i.quantity ?? '').trim(),
      unit: String(i.unit ?? '').trim(),
      category: String(i.category ?? '').trim() || categorizeIngredient(String(i.name ?? '')),
      uncertain: Boolean(i.uncertain),
      ...(i.uncertainReason ? { uncertainReason: String(i.uncertainReason).trim() } : {}),
    }))
    .filter((i) => i.name.length > 0);
  const steps = normalizeStepsList(obj.steps);

  if (!title && !rawTranscription && ingredients.length === 0 && steps.length === 0) {
    throw new Error('Could not read text from this image. Try a clearer photo or transcribe manually.');
  }

  return {
    title: title || 'Handwritten Recipe Draft',
    ...(obj.tamilTitle ? { tamilTitle: String(obj.tamilTitle).trim() } : {}),
    description: String(obj.description ?? '').trim(),
    cuisine: String(obj.cuisine ?? 'South Indian').trim() || 'South Indian',
    mealType: String(obj.mealType ?? 'Lunch').trim(),
    dietaryType: String(obj.dietaryType ?? 'Vegetarian').trim(),
    difficulty: String(obj.difficulty ?? 'Traditional').trim(),
    prepTime: toSafeNumber(obj.prepTime, 15, 0),
    cookTime: toSafeNumber(obj.cookTime, 25, 0),
    servings: toSafeNumber(obj.servings, 4, 1),
    ...(obj.taughtBy ? { taughtBy: String(obj.taughtBy).trim() } : {}),
    ...(obj.occasion ? { occasion: String(obj.occasion).trim() } : {}),
    ...(obj.familyMemory ? { familyMemory: String(obj.familyMemory).trim() } : {}),
    rawTranscription,
    confidenceSummary: String(obj.confidenceSummary ?? '').trim(),
    uncertainFields: toStringList(obj.uncertainFields),
    ingredients,
    steps,
  };
}

const VALID_POSITIONS: ReadonlySet<PlatingZone['position']> = new Set([
  'center',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
  'side-bowl',
]);

const VALID_TONES: ReadonlySet<PlatingZone['tone']> = new Set([
  'forest',
  'saffron',
  'terracotta',
  'cream',
  'spice',
]);

export function normalizePlatingGuide(
  raw: unknown,
  fallbackRecipe: Pick<Recipe, 'title' | 'mealType' | 'cuisine' | 'dietaryType' | 'platingNotes'>,
  servingStyle: 'banana_leaf' | 'modern_plate' | 'brass_thali' = 'banana_leaf'
): PlatingGuide {
  const fallback = buildPlatingGuide(fallbackRecipe, servingStyle);
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const rawZones = Array.isArray(obj.zones) ? obj.zones : [];
  const zones: PlatingZone[] = rawZones
    .filter((z): z is Record<string, unknown> => Boolean(z && typeof z === 'object'))
    .map((z, idx) => {
      const pos = String(z.position ?? '').trim() as PlatingZone['position'];
      const tone = String(z.tone ?? '').trim() as PlatingZone['tone'];
      const fallbackZone = fallback.zones[idx % fallback.zones.length];
      return {
        position: VALID_POSITIONS.has(pos) ? pos : fallbackZone.position,
        label: String(z.label ?? fallbackZone.label).trim() || fallbackZone.label,
        item: String(z.item ?? fallbackZone.item).trim() || fallbackZone.item,
        description: String(z.description ?? fallbackZone.description).trim() || fallbackZone.description,
        tone: VALID_TONES.has(tone) ? tone : fallbackZone.tone,
      };
    });

  const steps = toStringList(obj.steps);
  const garnishes = toStringList(obj.garnishes);
  const tips = toStringList(obj.tips);

  return {
    servingStyle,
    title: String(obj.title ?? fallback.title).trim() || fallback.title,
    zones: zones.length > 0 ? zones : fallback.zones,
    steps: steps.length > 0 ? steps : fallback.steps,
    garnishes: garnishes.length > 0 ? garnishes : fallback.garnishes,
    tips: tips.length > 0 ? tips : fallback.tips,
    isAiGenerated: Boolean(obj.isAiGenerated ?? true),
  };
}
