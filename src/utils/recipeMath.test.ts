import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlatingGuide,
  categorizeIngredient,
  filterRecipes,
  formatDuration,
  matchStudioPhotosForDish,
  normalizeAiRecommendations,
  normalizePlatingGuide,
  parseQuantityValue,
  recipeMatchesCategory,
  scaleQuantity,
  validateHandwrittenExtractionResponse,
  validateStructuredRecipeResponse,
} from './recipeMath';
import type { Recipe } from '../types';

test('parseQuantityValue handles integers, decimals, fractions, and mixed numbers', () => {
  assert.equal(parseQuantityValue('2'), 2);
  assert.equal(parseQuantityValue('1.5'), 1.5);
  assert.equal(parseQuantityValue('1/2'), 0.5);
  assert.equal(parseQuantityValue('1 1/2'), 1.5);
  assert.equal(parseQuantityValue('½'), 0.5);
  assert.equal(parseQuantityValue('to taste'), null);
});

test('scaleQuantity scales numbers proportionally and preserves non-numeric text', () => {
  assert.equal(scaleQuantity('2', 4, 8), '4');
  assert.equal(scaleQuantity('1/2', 2, 4), '1');
  assert.equal(scaleQuantity('1', 4, 2), '1/2');
  assert.equal(scaleQuantity('2-3', 2, 4), '4-6');
  assert.equal(scaleQuantity('to taste', 2, 6), 'to taste');
});

test('categorizeIngredient assigns accurate shopping categories', () => {
  assert.equal(categorizeIngredient('Fresh Curry Leaves'), 'Vegetables');
  assert.equal(categorizeIngredient('Ghee'), 'Dairy');
  assert.equal(categorizeIngredient('Seer Fish Steaks'), 'Meat and seafood');
  assert.equal(categorizeIngredient('Turmeric Powder'), 'Spices');
  assert.equal(categorizeIngredient('Seeraga Samba Rice'), 'Grains');
});

test('formatDuration formats timers cleanly', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(3661), '1:01:01');
});

test('filterRecipes matches text, categories, dietary type, prep time, and sorting', () => {
  const sample: Recipe[] = [
    {
      id: 1,
      authorId: 1,
      authorName: 'Meenakshi Amma',
      title: 'Lemon Rice',
      tamilTitle: 'எலுமிச்சை சாதம்',
      slug: 'lemon-rice',
      description: 'Bright tangy rice',
      imageUrl: '/img.jpg',
      cuisine: 'Tamil',
      mealType: 'Lunch',
      categories: ['South Indian', 'Lunch', 'Traditional'],
      dietaryType: 'Vegan',
      difficulty: 'Easy',
      prepTime: 10,
      cookTime: 15,
      servings: 2,
      isPublic: true,
      isDemo: true,
      likesCount: 5,
      viewsCount: 10,
      avgRating: 4.8,
      ratingCount: 3,
      ingredients: [{ name: 'Ponni Rice', quantity: '1', unit: 'cup', category: 'Grains' }],
      steps: [{ stepNumber: 1, instruction: 'Cook rice', durationMinutes: 15 }],
      createdAt: '2026-01-01',
    },
    {
      id: 2,
      authorId: 1,
      authorName: 'Selvi',
      title: 'Chicken Biryani',
      slug: 'chicken-biryani',
      description: 'Aromatic festive rice',
      imageUrl: '/img2.jpg',
      cuisine: 'Tamil',
      mealType: 'Dinner',
      categories: ['South Indian', 'Dinner', 'Traditional'],
      dietaryType: 'Non-vegetarian',
      difficulty: 'Traditional',
      prepTime: 30,
      cookTime: 45,
      servings: 4,
      isPublic: true,
      isDemo: true,
      likesCount: 9,
      viewsCount: 20,
      avgRating: 4.9,
      ratingCount: 5,
      ingredients: [{ name: 'Chicken', quantity: '500', unit: 'g', category: 'Meat and seafood' }],
      steps: [{ stepNumber: 1, instruction: 'Marinate', durationMinutes: 30 }],
      createdAt: '2026-01-02',
    },
  ];

  assert.equal(recipeMatchesCategory(sample[0], 'South Indian'), true);
  assert.equal(recipeMatchesCategory(sample[0], 'Chinese'), false);

  assert.equal(
    filterRecipes(sample, {
      query: 'ponni',
      category: 'All',
      mealType: 'All',
      dietaryType: 'All',
      cuisine: 'All',
      maxPrepTime: null,
      difficulty: 'All',
    }).length,
    1
  );
  assert.equal(
    filterRecipes(sample, {
      query: '',
      category: 'Traditional',
      mealType: 'Dinner',
      dietaryType: 'Non-vegetarian',
      cuisine: 'Tamil',
      maxPrepTime: 90,
      difficulty: 'All',
      sortBy: 'quickest',
    })[0].id,
    2
  );
});

test('matchStudioPhotosForDish ranks relevant dish photo first without paid APIs', () => {
  const pastaMatch = matchStudioPhotosForDish({
    title: 'Creamy Penne Pasta',
    cuisine: 'Italian',
    mealType: 'Dinner',
    ingredients: ['penne pasta', 'tomato', 'basil'],
  });
  assert.ok(pastaMatch[0].url.includes('recipe_italian_pasta'));

  const dosaMatch = matchStudioPhotosForDish({
    title: 'Crispy Masala Dosa',
    cuisine: 'South Indian',
    mealType: 'Breakfast',
  });
  assert.ok(dosaMatch[0].url.includes('recipe_dosa_chutney'));
});

test('buildPlatingGuide returns structured visual plate zones', () => {
  const guide = buildPlatingGuide(
    {
      title: 'Ghee Roast Dosa',
      mealType: 'Breakfast',
      cuisine: 'Tamil',
      dietaryType: 'Vegetarian',
    },
    'banana_leaf'
  );
  assert.ok(guide.zones.length >= 4);
  assert.ok(guide.steps.length >= 3);
});

test('normalizeAiRecommendations filters out incomplete items without inventing fake steps', () => {
  assert.deepEqual(normalizeAiRecommendations(undefined), []);
  assert.deepEqual(normalizeAiRecommendations(null), []);
  assert.deepEqual(normalizeAiRecommendations([{ title: 'Incomplete Dish' }]), []);

  const normalized = normalizeAiRecommendations([
    {
      title: 'Tomato Rice',
      steps: [{ stepNumber: 1, instruction: 'Temper spices and simmer tomato masala.', durationMinutes: 10 }],
    },
  ]);

  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].title, 'Tomato Rice');
  assert.ok(Array.isArray(normalized[0].availableIngredientsUsed));
  assert.ok(Array.isArray(normalized[0].missingIngredients));
  assert.equal(normalized[0].steps.length, 1);
});

test('validateStructuredRecipeResponse and validateHandwrittenExtractionResponse reject empty data', () => {
  assert.throws(() => validateStructuredRecipeResponse({}));
  assert.throws(() => validateHandwrittenExtractionResponse({}));

  const structured = validateStructuredRecipeResponse({
    title: 'Pepper Rasam',
    ingredients: [{ name: 'Black Pepper', quantity: '1', unit: 'tsp' }],
    steps: ['Crush pepper and cumin'],
  });
  assert.equal(structured.title, 'Pepper Rasam');
  assert.equal(structured.ingredients[0].category, 'Spices');

  const extracted = validateHandwrittenExtractionResponse({
    title: 'Amma Chutney',
    rawTranscription: 'Coconut 1 cup',
    uncertainFields: undefined,
    ingredients: [{ name: 'Coconut', quantity: '1', unit: 'cup', uncertain: false }],
    steps: [{ stepNumber: 1, instruction: 'Grind smoothly', durationMinutes: 5 }],
  });
  assert.deepEqual(extracted.uncertainFields, []);
  assert.equal(extracted.ingredients.length, 1);
});

test('normalizePlatingGuide falls back cleanly when AI plating fields are missing', () => {
  const guide = normalizePlatingGuide(
    { title: 'AI Layout', zones: [{ item: 'Pongal' }] },
    { title: 'Ven Pongal', mealType: 'Breakfast', cuisine: 'Tamil', dietaryType: 'Vegetarian' },
    'brass_thali'
  );
  assert.equal(guide.title, 'AI Layout');
  assert.equal(guide.servingStyle, 'brass_thali');
  assert.ok(guide.zones.length >= 1);
  assert.ok(guide.steps.length >= 3);
  assert.ok(guide.garnishes.length >= 1);
  assert.ok(guide.tips.length >= 1);
});
