export type AppLanguage = 'en' | 'ta';

export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks' | 'Desserts' | 'Beverages';
export type DietaryType = 'Vegetarian' | 'Non-vegetarian' | 'Vegan';
export type DifficultyLevel = 'Easy' | 'Medium' | 'Traditional';
export type ShoppingCategory =
  | 'Vegetables'
  | 'Fruits'
  | 'Dairy'
  | 'Meat and seafood'
  | 'Spices'
  | 'Grains'
  | 'Other';

export const FOOD_CATEGORIES = [
  'South Indian',
  'North Indian',
  'Chinese',
  'Italian',
  'Continental',
  'Breakfast',
  'Lunch',
  'Dinner',
  'Snacks',
  'Desserts',
  'Beverages',
  'Healthy food',
  'Traditional',
] as const;

export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

export interface User {
  id: number;
  name: string;
  email?: string;
  bio: string;
  location: string;
  avatarUrl: string;
  favoriteCuisines?: string[];
  dietaryPreferences?: string[];
  preferredLanguage?: AppLanguage;
  isDemo?: boolean;
  createdAt?: string;
}

export interface Ingredient {
  id?: number;
  name: string;
  quantity: string;
  unit: string;
  category: ShoppingCategory;
  sortOrder?: number;
  uncertain?: boolean;
  uncertainReason?: string;
}

export interface RecipeStep {
  id?: number;
  stepNumber: number;
  instruction: string;
  durationMinutes: number;
  tip?: string;
  uncertain?: boolean;
}

export interface PlatingZone {
  position: 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'side-bowl';
  label: string;
  item: string;
  description: string;
  tone: 'forest' | 'saffron' | 'terracotta' | 'cream' | 'spice';
}

export interface PlatingGuide {
  servingStyle: 'banana_leaf' | 'modern_plate' | 'brass_thali';
  title: string;
  zones: PlatingZone[];
  steps: string[];
  garnishes: string[];
  tips: string[];
  isAiGenerated?: boolean;
}

export interface Recipe {
  id: number;
  authorId: number;
  authorName: string;
  authorAvatar?: string;
  authorLocation?: string;
  title: string;
  tamilTitle?: string;
  slug: string;
  description: string;
  imageUrl: string;
  cuisine: string;
  mealType: MealType;
  dietaryType: DietaryType;
  difficulty: DifficultyLevel;
  prepTime: number;
  cookTime: number;
  servings: number;
  isPublic: boolean;
  isDemo: boolean;
  isFeatured?: boolean;
  categories?: string[];
  taughtBy?: string;
  recipeOwner?: string;
  occasion?: string;
  familyMemory?: string;
  specialNote?: string;
  platingNotes?: string;
  sourceHandwritingImage?: string;
  likesCount: number;
  viewsCount: number;
  cookedCount?: number;
  avgRating: number | null;
  ratingCount: number;
  commentsCount?: number;
  isFavourited?: boolean;
  isSaved?: boolean;
  isLiked?: boolean;
  userRating?: number | null;
  tags?: string[];
  ingredients: Ingredient[];
  steps: RecipeStep[];
  createdAt: string;
}

export interface Cookbook {
  id: number;
  userId: number;
  authorName?: string;
  title: string;
  description: string;
  coverImage: string;
  isPublic: boolean;
  isDemo: boolean;
  recipeCount: number;
  recipeIds?: number[];
  createdAt: string;
}

export interface CommentReply {
  id: number;
  commentId: number;
  userId: number;
  authorName: string;
  authorAvatar?: string;
  content: string;
  createdAt: string;
}

export interface RecipeComment {
  id: number;
  recipeId: number;
  userId: number;
  authorName: string;
  authorAvatar?: string;
  content: string;
  createdAt: string;
  replies: CommentReply[];
}

export interface FamilyStory {
  id: number;
  userId: number;
  authorName: string;
  title: string;
  storyText: string;
  familyMember: string;
  occasion: string;
  region: string;
  imageUrl: string;
  recipeId?: number | null;
  recipeTitle?: string;
  isPublic: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface ShoppingListItem {
  id: number;
  listId: number;
  name: string;
  quantity: string;
  unit: string;
  category: ShoppingCategory;
  purchased: boolean;
  recipeId?: number | null;
  createdAt: string;
}

export interface AiIngredientSuggestion {
  title: string;
  tamilTitle?: string;
  description: string;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  difficulty: DifficultyLevel;
  servings: number;
  availableIngredientsUsed: string[];
  missingIngredients: string[];
  steps: { stepNumber: number; instruction: string; durationMinutes: number }[];
  whyRecommended: string;
  safetyNote: string;
  mealType: MealType;
  dietaryType: DietaryType;
  cuisine: string;
}

export interface HandwrittenExtraction {
  title: string;
  tamilTitle?: string;
  description: string;
  cuisine: string;
  mealType: MealType;
  dietaryType: DietaryType;
  difficulty: DifficultyLevel;
  prepTime: number;
  cookTime: number;
  servings: number;
  taughtBy?: string;
  occasion?: string;
  familyMemory?: string;
  rawTranscription: string;
  confidenceSummary: string;
  uncertainFields: string[];
  ingredients: Ingredient[];
  steps: RecipeStep[];
}

export interface CookingActivityItem {
  id: number;
  recipeId: number;
  recipeTitle: string;
  recipeImage: string;
  cuisine: string;
  note: string;
  cookedAt: string;
}

export interface SearchFilters {
  query: string;
  category: string;
  mealType: string;
  dietaryType: string;
  cuisine: string;
  maxPrepTime: number | null;
  difficulty: string;
  sortBy?: 'popular' | 'rating' | 'quickest' | 'newest';
}
