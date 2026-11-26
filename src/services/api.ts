import type {
  AiIngredientSuggestion,
  Cookbook,
  CookingActivityItem,
  FamilyStory,
  HandwrittenExtraction,
  PlatingGuide,
  Recipe,
  RecipeComment,
  ShoppingCategory,
  ShoppingListItem,
  User,
} from '../types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'fetch',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (inMemoryToken) {
    headers['Authorization'] = `Bearer ${inMemoryToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

  const text = await res.text();
  let data: any = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    throw new ApiError(data?.error || 'Request failed. Please try again.', res.status, data?.code);
  }

  return data as T;
}

export const api = {
  // Auth & Profile
  getMe: () => request<{ user: User | null }>('/api/auth/me'),
  register: (payload: { name: string; email: string; password: string; location?: string }) =>
    request<{ user: User; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  updateProfile: (payload: {
    name: string;
    bio: string;
    location: string;
    avatarUrl?: string;
    favoriteCuisines?: string[];
    dietaryPreferences?: string[];
    preferredLanguage?: 'en' | 'ta';
  }) =>
    request<{ user: User }>('/api/users/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getUserProfile: (userId: number) =>
    request<{ profile: User; recipes: Recipe[]; cookbooks: Cookbook[] }>(`/api/users/${userId}/profile`),
  getMyActivity: () =>
    request<{
      created: Recipe[];
      saved: Recipe[];
      favourites: Recipe[];
      cookbooks: Cookbook[];
      cookingActivity: CookingActivityItem[];
    }>('/api/users/me/activity'),

  // Uploads (free local disk storage)
  uploadImage: (dataUrl: string) =>
    request<{ url: string }>('/api/uploads/image', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    }),

  // Recipes
  getRecipes: (params?: {
    scope?: 'public' | 'mine' | 'favourites' | 'recent' | 'saved';
    q?: string;
    category?: string;
    mealType?: string;
    dietaryType?: string;
    cuisine?: string;
    difficulty?: string;
    sort?: string;
    maxTime?: number | null;
  }) => {
    const sp = new URLSearchParams();
    if (params?.scope) sp.set('scope', params.scope);
    if (params?.q) sp.set('q', params.q);
    if (params?.category) sp.set('category', params.category);
    if (params?.mealType) sp.set('mealType', params.mealType);
    if (params?.dietaryType) sp.set('dietaryType', params.dietaryType);
    if (params?.cuisine) sp.set('cuisine', params.cuisine);
    if (params?.difficulty) sp.set('difficulty', params.difficulty);
    if (params?.sort) sp.set('sort', params.sort);
    if (params?.maxTime) sp.set('maxTime', String(params.maxTime));
    const qs = sp.toString();
    return request<{ recipes: Recipe[] }>(`/api/recipes${qs ? `?${qs}` : ''}`);
  },
  getRecipe: (id: number) => request<{ recipe: Recipe; comments: RecipeComment[] }>(`/api/recipes/${id}`),
  createRecipe: (payload: any) =>
    request<{ recipe: Recipe }>('/api/recipes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateRecipe: (id: number, payload: any) =>
    request<{ recipe: Recipe }>(`/api/recipes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteRecipe: (id: number) => request<{ ok: boolean }>(`/api/recipes/${id}`, { method: 'DELETE' }),

  // Social & Activity
  toggleFavourite: (id: number) => request<{ isFavourited: boolean }>(`/api/recipes/${id}/favourite`, { method: 'POST' }),
  toggleSaveRecipe: (id: number) => request<{ isSaved: boolean }>(`/api/recipes/${id}/save`, { method: 'POST' }),
  markRecipeCooked: (id: number, note?: string) =>
    request<{ ok: boolean; cookedCount: number }>(`/api/recipes/${id}/cooked`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  toggleLike: (id: number) => request<{ isLiked: boolean; likesCount: number }>(`/api/recipes/${id}/like`, { method: 'POST' }),
  rateRecipe: (id: number, rating: number) =>
    request<{ userRating: number; avgRating: number | null; ratingCount: number }>(`/api/recipes/${id}/rate`, {
      method: 'POST',
      body: JSON.stringify({ rating }),
    }),
  addComment: (recipeId: number, content: string) =>
    request<{ comments: RecipeComment[] }>(`/api/recipes/${recipeId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  updateComment: (commentId: number, content: string) =>
    request<{ comments: RecipeComment[] }>(`/api/comments/${commentId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    }),
  deleteComment: (commentId: number) =>
    request<{ comments: RecipeComment[] }>(`/api/comments/${commentId}`, { method: 'DELETE' }),
  replyToComment: (commentId: number, content: string) =>
    request<{ comments: RecipeComment[] }>(`/api/comments/${commentId}/replies`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  reportContent: (payload: { targetType: 'recipe' | 'comment'; targetId: number; reason: string }) =>
    request<{ ok: boolean; message: string }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Cookbooks
  getCookbooks: (scope: 'public' | 'mine' = 'public') =>
    request<{ cookbooks: Cookbook[] }>(`/api/cookbooks?scope=${scope}`),
  createCookbook: (payload: { title: string; description: string; isPublic: boolean; coverImage?: string }) =>
    request<{ cookbook: Cookbook }>('/api/cookbooks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addRecipeToCookbook: (cookbookId: number, recipeId: number) =>
    request<{ ok: boolean }>(`/api/cookbooks/${cookbookId}/recipes`, {
      method: 'POST',
      body: JSON.stringify({ recipeId }),
    }),
  removeRecipeFromCookbook: (cookbookId: number, recipeId: number) =>
    request<{ ok: boolean }>(`/api/cookbooks/${cookbookId}/recipes/${recipeId}`, { method: 'DELETE' }),

  // Stories
  getStories: () => request<{ stories: FamilyStory[] }>('/api/stories'),
  createStory: (payload: {
    title: string;
    storyText: string;
    familyMember: string;
    occasion: string;
    region: string;
    imageUrl?: string;
    recipeId?: number | null;
    isPublic: boolean;
  }) =>
    request<{ story: FamilyStory }>('/api/stories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Shopping List
  getShoppingList: () => request<{ listId: number; items: ShoppingListItem[] }>('/api/shopping-list'),
  addShoppingItems: (
    items: { name: string; quantity?: string; unit?: string; category?: ShoppingCategory; recipeId?: number | null }[]
  ) =>
    request<{ items: ShoppingListItem[] }>('/api/shopping-list/items', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
  toggleShoppingItem: (id: number, purchased: boolean) =>
    request<{ ok: boolean; purchased: boolean }>(`/api/shopping-list/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ purchased }),
    }),
  deleteShoppingItem: (id: number) =>
    request<{ ok: boolean }>(`/api/shopping-list/items/${id}`, { method: 'DELETE' }),
  clearCompletedShoppingItems: () =>
    request<{ ok: boolean }>('/api/shopping-list/completed', { method: 'DELETE' }),

  // Free-Tier Gemini AI Endpoints
  aiCookWithIngredients: (payload: {
    ingredients: string[];
    mealType: string;
    dietaryPreference: string;
    maxPrepTime: number;
    allergies: string[];
  }) =>
    request<{ recommendations: AiIngredientSuggestion[] }>('/api/ai/cook-with-ingredients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiStructureRecipe: (payload: { rawText: string; languageHint: string }) =>
    request<{ structured: any }>('/api/ai/structure-recipe', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiDigitizeHandwriting: (payload: { imageDataUrl: string; languageHint: string }) =>
    request<{ extracted: HandwrittenExtraction }>('/api/ai/digitize-handwriting', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiSubstitutions: (payload: { recipeTitle: string; ingredient: string; dietaryNotes?: string }) =>
    request<{ substitutions: { substitute: string; ratio: string; flavorNote: string }[] }>(
      '/api/ai/substitutions',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  aiPlating: (payload: {
    title: string;
    cuisine: string;
    mealType: string;
    ingredients: string[];
    servingStyle: 'banana_leaf' | 'modern_plate' | 'brass_thali';
  }) =>
    request<{ guide: PlatingGuide }>('/api/ai/plating', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiRefineStory: (payload: { draftStory: string; familyMember?: string; occasion?: string; dishName?: string }) =>
    request<{ refinedStory: string }>('/api/ai/refine-story', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
