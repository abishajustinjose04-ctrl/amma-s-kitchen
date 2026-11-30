import 'dotenv/config';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  attachUser,
  clearSessionCookie,
  createSession,
  deleteSession,
  extractRawToken,
  hashPassword,
  rateLimit,
  requireAuth,
  setSessionCookie,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';
import { db, initDatabase, uploadsDir } from './server/db.ts';
import {
  AiServiceError,
  extractHandwrittenRecipeFromImage,
  generateIngredientRecommendations,
  generateIngredientSubstitutions,
  generatePlatingGuide,
  refineFamilyStory,
  structureNaturalRecipe,
} from './server/gemini.ts';
import { getCommentsForRecipe, getRecipeByIdForViewer, hydrateRecipes } from './server/recipesRepo.ts';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '12mb' }));
app.use('/uploads', express.static(uploadsDir, { fallthrough: false, maxAge: '7d' }));
app.use(attachUser);

const DEFAULT_IMAGES: Record<string, string> = {
  Breakfast: '/src/assets/images/recipe_idli_sambar_1795270945922.jpg',
  Lunch: '/src/assets/images/recipe_lemon_rice_1795270947802.jpg',
  Dinner: '/src/assets/images/recipe_chicken_biryani_1795270947409.jpg',
  Snacks: '/src/assets/images/recipe_dosa_chutney_1795270946989.jpg',
  Desserts: '/src/assets/images/recipe_payasam_sweet_1795270946883.jpg',
  Beverages: '/src/assets/images/recipe_filter_kaapi_1795621761157.jpg',
};

function safeJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function sanitizeImageUrl(url: unknown, mealType = 'Lunch'): string {
  const fallback = DEFAULT_IMAGES[mealType] || '/src/assets/images/hero_ammas_feast_1795270946985.jpg';
  if (typeof url !== 'string' || !url.trim()) return fallback;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/')) return trimmed;
  if (/^\/uploads\/[a-f0-9]+\.(jpg|png|webp)$/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    // ignore invalid URL
  }
  return fallback;
}

function sanitizeOptionalUploadUrl(url: unknown): string {
  if (typeof url !== 'string' || !url.trim()) return '';
  const trimmed = url.trim();
  if (/^\/uploads\/[a-f0-9]+\.(jpg|png|webp)$/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/src/assets/images/')) return trimmed;
  return '';
}

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${base || 'family-recipe'}-${Date.now().toString(36)}`;
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: "Amma's Kitchen" });
});

// ========================
// AUTH & USER PROFILE ROUTES
// ========================
app.post('/api/auth/register', rateLimit('auth', 20, 60_000), (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const location = typeof req.body?.location === 'string' ? req.body.location.trim() : '';

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Please enter your name (2 to 80 characters).' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const info = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, bio, location, avatar_url, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      name,
      email,
      passwordHash,
      'Preserving family recipes and everyday kitchen stories.',
      location || 'Home Kitchen',
      '/src/assets/images/story_family_kitchen_1795270947475.jpg'
    );

  const userId = info.lastInsertRowid as number;
  // Create default shopping list for user
  db.prepare('INSERT INTO shopping_lists (user_id, name) VALUES (?, ?)').run(userId, 'My Kitchen List');

  const token = createSession(userId);
  setSessionCookie(res, token);

  const userRow = db
    .prepare(
      'SELECT id, name, email, bio, location, avatar_url as avatarUrl, favorite_cuisines_json, dietary_preferences_json, preferred_language FROM users WHERE id = ?'
    )
    .get(userId) as any;

  res.status(201).json({
    user: {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      bio: userRow.bio,
      location: userRow.location,
      avatarUrl: userRow.avatarUrl,
      favoriteCuisines: safeJsonArray(userRow.favorite_cuisines_json),
      dietaryPreferences: safeJsonArray(userRow.dietary_preferences_json),
      preferredLanguage: userRow.preferred_language === 'ta' ? 'ta' : 'en',
    },
    token,
  });
});

app.post('/api/auth/login', rateLimit('auth', 25, 60_000), (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const row = db
    .prepare(
      'SELECT id, name, email, password_hash, bio, location, avatar_url as avatarUrl, favorite_cuisines_json, dietary_preferences_json, preferred_language, is_demo FROM users WHERE email = ?'
    )
    .get(email) as any;

  if (!row || row.is_demo === 1 || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Incorrect email or password.' });
    return;
  }

  const token = createSession(row.id);
  setSessionCookie(res, token);

  res.json({
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      bio: row.bio,
      location: row.location,
      avatarUrl: row.avatarUrl,
      favoriteCuisines: safeJsonArray(row.favorite_cuisines_json),
      dietaryPreferences: safeJsonArray(row.dietary_preferences_json),
      preferredLanguage: row.preferred_language === 'ta' ? 'ta' : 'en',
    },
    token,
  });
});

app.post('/api/auth/logout', (req, res) => {
  const rawToken = extractRawToken(req);
  if (rawToken) deleteSession(rawToken);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req: AuthedRequest, res) => {
  if (!req.user) {
    res.json({ user: null });
    return;
  }
  res.json({ user: req.user });
});

app.put('/api/users/me', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : req.user!.name;
  const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 400) : req.user!.bio;
  const location =
    typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 120) : req.user!.location;
  const avatarUrl = sanitizeImageUrl(req.body?.avatarUrl || req.user!.avatarUrl, 'Lunch');
  const favoriteCuisines = Array.isArray(req.body?.favoriteCuisines)
    ? req.body.favoriteCuisines.map(String).slice(0, 10)
    : req.user!.favoriteCuisines;
  const dietaryPreferences = Array.isArray(req.body?.dietaryPreferences)
    ? req.body.dietaryPreferences.map(String).slice(0, 10)
    : req.user!.dietaryPreferences;
  const preferredLanguage = req.body?.preferredLanguage === 'ta' ? 'ta' : req.body?.preferredLanguage === 'en' ? 'en' : req.user!.preferredLanguage;

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    return;
  }

  db.prepare(
    `UPDATE users
     SET name = ?, bio = ?, location = ?, avatar_url = ?,
         favorite_cuisines_json = ?, dietary_preferences_json = ?, preferred_language = ?
     WHERE id = ?`
  ).run(
    name,
    bio,
    location,
    avatarUrl,
    JSON.stringify(favoriteCuisines),
    JSON.stringify(dietaryPreferences),
    preferredLanguage,
    userId
  );

  const row = db
    .prepare(
      'SELECT id, name, email, bio, location, avatar_url as avatarUrl, favorite_cuisines_json, dietary_preferences_json, preferred_language FROM users WHERE id = ?'
    )
    .get(userId) as any;

  res.json({
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      bio: row.bio,
      location: row.location,
      avatarUrl: row.avatarUrl,
      favoriteCuisines: safeJsonArray(row.favorite_cuisines_json),
      dietaryPreferences: safeJsonArray(row.dietary_preferences_json),
      preferredLanguage: row.preferred_language === 'ta' ? 'ta' : 'en',
    },
  });
});

app.get('/api/users/me/activity', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;

  const createdRows = db
    .prepare(
      `SELECT r.*, u.name as authorName, u.avatar_url as authorAvatar, u.location as authorLocation
       FROM recipes r JOIN users u ON u.id = r.author_id
       WHERE r.author_id = ?
       ORDER BY r.created_at DESC, r.id DESC`
    )
    .all(userId) as any[];

  const savedRows = db
    .prepare(
      `SELECT r.*, u.name as authorName, u.avatar_url as authorAvatar, u.location as authorLocation
       FROM saved_recipes sr
       JOIN recipes r ON r.id = sr.recipe_id
       JOIN users u ON u.id = r.author_id
       WHERE sr.user_id = ? AND (r.is_public = 1 OR r.author_id = ?)
       ORDER BY sr.created_at DESC`
    )
    .all(userId, userId) as any[];

  const favRows = db
    .prepare(
      `SELECT r.*, u.name as authorName, u.avatar_url as authorAvatar, u.location as authorLocation
       FROM favourites f
       JOIN recipes r ON r.id = f.recipe_id
       JOIN users u ON u.id = r.author_id
       WHERE f.user_id = ? AND (r.is_public = 1 OR r.author_id = ?)
       ORDER BY f.created_at DESC`
    )
    .all(userId, userId) as any[];

  const cookbooks = db
    .prepare(
      `SELECT c.id, c.user_id as userId, u.name as authorName, c.title, c.description,
              c.cover_image as coverImage, c.is_public as isPublic, c.is_demo as isDemo, c.created_at as createdAt,
              (SELECT COUNT(*) FROM cookbook_recipes cr WHERE cr.cookbook_id = c.id) as recipeCount
       FROM cookbooks c
       JOIN users u ON u.id = c.user_id
       WHERE c.user_id = ?
       ORDER BY c.created_at DESC`
    )
    .all(userId) as any[];

  const activity = db
    .prepare(
      `SELECT ca.id, ca.recipe_id as recipeId, r.title as recipeTitle, r.image_url as recipeImage,
              r.cuisine, ca.note, ca.cooked_at as cookedAt
       FROM cooking_activity ca
       JOIN recipes r ON r.id = ca.recipe_id
       WHERE ca.user_id = ?
       ORDER BY ca.cooked_at DESC, ca.id DESC
       LIMIT 30`
    )
    .all(userId) as any[];

  res.json({
    created: hydrateRecipes(createdRows, userId),
    saved: hydrateRecipes(savedRows, userId),
    favourites: hydrateRecipes(favRows, userId),
    cookbooks: cookbooks.map((c) => ({ ...c, isPublic: Boolean(c.isPublic), isDemo: Boolean(c.isDemo) })),
    cookingActivity: activity,
  });
});

// Safe binary image upload endpoint (JPEG/PNG/WebP up to 8MB)
app.post('/api/uploads/image', requireAuth, rateLimit('upload', 30, 60_000), (req: AuthedRequest, res) => {
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP image.' });
    return;
  }

  const mime = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
    res.status(400).json({ error: 'Image file must be under 8 MB.' });
    return;
  }

  // Magic-byte validation
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  let ext = '';
  if ((mime === 'image/jpeg' || mime === 'image/jpg') && isJpeg) ext = 'jpg';
  else if (mime === 'image/png' && isPng) ext = 'png';
  else if (mime === 'image/webp' && isWebp) ext = 'webp';

  if (!ext) {
    res.status(400).json({ error: 'Image binary signature does not match JPEG, PNG, or WebP.' });
    return;
  }

  const fileName = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
  const resolved = path.resolve(uploadsDir, fileName);
  if (!resolved.startsWith(path.resolve(uploadsDir) + path.sep)) {
    res.status(400).json({ error: 'Invalid upload destination.' });
    return;
  }

  fs.writeFileSync(resolved, buffer);
  res.status(201).json({ url: `/uploads/${fileName}` });
});

app.get('/api/users/:id/profile', (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }

  const profile = db
    .prepare('SELECT id, name, bio, location, avatar_url as avatarUrl, is_demo as isDemo, created_at as createdAt FROM users WHERE id = ?')
    .get(targetId) as any;

  if (!profile) {
    res.status(404).json({ error: 'Cook profile not found.' });
    return;
  }

  const viewerId = req.user?.id ?? null;
  const recipeRows = db
    .prepare(
      `SELECT r.*, u.name as authorName, u.avatar_url as authorAvatar, u.location as authorLocation
       FROM recipes r
       JOIN users u ON u.id = r.author_id
       WHERE r.author_id = ? AND (r.is_public = 1 OR r.author_id = ?)
       ORDER BY r.created_at DESC`
    )
    .all(targetId, viewerId ?? -1) as any[];

  const cookbooks = db
    .prepare(
      `SELECT c.id, c.user_id as userId, u.name as authorName, c.title, c.description,
              c.cover_image as coverImage, c.is_public as isPublic, c.is_demo as isDemo, c.created_at as createdAt,
              (SELECT COUNT(*) FROM cookbook_recipes cr WHERE cr.cookbook_id = c.id) as recipeCount
       FROM cookbooks c
       JOIN users u ON u.id = c.user_id
       WHERE c.user_id = ? AND (c.is_public = 1 OR c.user_id = ?)
       ORDER BY c.created_at DESC`
    )
    .all(targetId, viewerId ?? -1);

  res.json({
    profile: { ...profile, isDemo: Boolean(profile.isDemo) },
    recipes: hydrateRecipes(recipeRows, viewerId),
    cookbooks,
  });
});

// ========================
// RECIPES ROUTES
// ========================
app.get('/api/recipes', (req: AuthedRequest, res) => {
  const viewerId = req.user?.id ?? null;
  const scope = String(req.query.scope || 'public');
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const mealType = typeof req.query.mealType === 'string' ? req.query.mealType : '';
  const dietaryType = typeof req.query.dietaryType === 'string' ? req.query.dietaryType : '';
  const cuisine = typeof req.query.cuisine === 'string' ? req.query.cuisine : '';
  const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty : '';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : '';
  const maxTime = req.query.maxTime ? Number(req.query.maxTime) : null;

  let rows: any[] = [];

  if (scope === 'mine') {
    if (!viewerId) {
      res.status(401).json({ error: 'Sign in to view your personal recipes.' });
      return;
    }
    rows = db
      .prepare(
        `SELECT r.*, u.name as authorName, u.avatar_url as authorAvatar, u.location as authorLocation
         FROM recipes r
         JOIN users u ON u.id = r.author_id
         WHERE r.author_id = ?
         ORDER BY r.created_at DESC, r.id DESC`
      )
      .all(viewerId);
  } else if (scope === 'saved') {
    if (!viewerId) {
      res.status(401).json({ error: 'Sign in to view saved recipes.' });
      return;
    }
    rows = db
      .prepare(
        `SELECT r.*, u.name as authorName, u.avatar_url as authorAvatar, u.location as authorLocation
         FROM saved_recipes sr
         JOIN recipes r ON r.id = sr.recipe_id
         JOIN users u ON u.id = r.author_id
         WHERE sr.user_id = ? AND (r.is_public = 1 OR r.author_id = ?)
         ORDER BY sr.created_at DESC`
      )
      .all(viewerId, viewerId);
  } else if (scope === 'favourites') {
    if (!viewerId) {
      res.status(401).json({ error: 'Sign in to view saved favourites.' });
      return;
    }
    rows = db
      .prepare(
        `SELECT r.*, u.name as authorName, u.avatar_url as authorAvatar, u.location as authorLocation
         FROM favourites f
         JOIN recipes r ON r.id = f.recipe_id
         JOIN users u ON u.id = r.author_id
         WHERE f.user_id = ? AND (r.is_public = 1 OR r.author_id = ?)
         ORDER BY f.created_at DESC`
      )
      .all(viewerId, viewerId);
  } else if (scope === 'recent') {
    if (!viewerId) {
      res.json({ recipes: [] });
      return;
    }
    rows = db
      .prepare(
        `SELECT r.*, u.name as authorName, u.avatar_url as authorAvatar, u.location as authorLocation, MAX(rv.viewed_at) as lastViewed
         FROM recipe_views rv
         JOIN recipes r ON r.id = rv.recipe_id
         JOIN users u ON u.id = r.author_id
         WHERE rv.user_id = ? AND (r.is_public = 1 OR r.author_id = ?)
         GROUP BY r.id
         ORDER BY lastViewed DESC
         LIMIT 12`
      )
      .all(viewerId, viewerId);
  } else {
    rows = db
      .prepare(
        `SELECT r.*, u.name as authorName, u.avatar_url as authorAvatar, u.location as authorLocation
         FROM recipes r
         JOIN users u ON u.id = r.author_id
         WHERE r.is_public = 1
         ORDER BY r.likes_count DESC, r.created_at DESC`
      )
      .all();
  }

  let hydrated = hydrateRecipes(rows, viewerId);

  if (
    q ||
    (category && category !== 'All') ||
    (mealType && mealType !== 'All') ||
    (dietaryType && dietaryType !== 'All') ||
    (cuisine && cuisine !== 'All') ||
    (difficulty && difficulty !== 'All') ||
    maxTime
  ) {
    hydrated = hydrated.filter((r) => {
      if (q) {
        const match =
          r.title.toLowerCase().includes(q) ||
          (r.tamilTitle || '').toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.cuisine.toLowerCase().includes(q) ||
          r.authorName.toLowerCase().includes(q) ||
          (r.categories || []).some((c: string) => c.toLowerCase().includes(q)) ||
          r.ingredients.some((i: any) => i.name.toLowerCase().includes(q));
        if (!match) return false;
      }
      if (category && category !== 'All') {
        const target = category.toLowerCase();
        const catMatch =
          r.mealType.toLowerCase() === target ||
          r.cuisine.toLowerCase().includes(target) ||
          (target === 'south indian' && (r.cuisine.toLowerCase().includes('tamil') || r.cuisine.toLowerCase().includes('south indian'))) ||
          (target === 'traditional' && r.difficulty === 'Traditional') ||
          (r.categories || []).some((c: string) => c.toLowerCase() === target || c.toLowerCase().includes(target));
        if (!catMatch) return false;
      }
      if (mealType && mealType !== 'All' && r.mealType !== mealType) return false;
      if (dietaryType && dietaryType !== 'All' && r.dietaryType !== dietaryType) return false;
      if (
        cuisine &&
        cuisine !== 'All' &&
        !r.cuisine.toLowerCase().includes(cuisine.toLowerCase()) &&
        !(r.categories || []).some((c: string) => c.toLowerCase().includes(cuisine.toLowerCase()))
      ) {
        return false;
      }
      if (difficulty && difficulty !== 'All' && r.difficulty !== difficulty) return false;
      if (maxTime && Number.isFinite(maxTime) && r.prepTime + r.cookTime > maxTime) return false;
      return true;
    });
  }

  if (sort === 'rating') {
    hydrated.sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0) || b.likesCount - a.likesCount);
  } else if (sort === 'quickest') {
    hydrated.sort((a, b) => a.prepTime + a.cookTime - (b.prepTime + b.cookTime));
  } else if (sort === 'newest') {
    hydrated.sort((a, b) => b.id - a.id);
  } else if (sort === 'popular') {
    hydrated.sort((a, b) => b.likesCount - a.likesCount);
  }

  res.json({ recipes: hydrated });
});

app.get('/api/recipes/:id', (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  if (!Number.isInteger(recipeId) || recipeId <= 0) {
    res.status(400).json({ error: 'Invalid recipe ID.' });
    return;
  }

  const viewerId = req.user?.id ?? null;
  const recipe = getRecipeByIdForViewer(recipeId, viewerId);
  if (!recipe) {
    res.status(404).json({ error: 'Recipe not found or is private.' });
    return;
  }

  // Record view safely
  db.prepare('UPDATE recipes SET views_count = views_count + 1 WHERE id = ?').run(recipeId);
  if (viewerId) {
    db.prepare('INSERT INTO recipe_views (recipe_id, user_id) VALUES (?, ?)').run(recipeId, viewerId);
  }

  const comments = getCommentsForRecipe(recipeId);
  res.json({ recipe, comments });
});

app.post('/api/recipes', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const body = req.body || {};
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';

  if (title.length < 2) {
    res.status(400).json({ error: 'Recipe title is required.' });
    return;
  }
  if (description.length < 5) {
    res.status(400).json({ error: 'Please include a short recipe description.' });
    return;
  }

  const ingredients = Array.isArray(body.ingredients) ? body.ingredients : [];
  const steps = Array.isArray(body.steps) ? body.steps : [];
  if (ingredients.length === 0 || steps.length === 0) {
    res.status(400).json({ error: 'Please include at least one ingredient and one preparation step.' });
    return;
  }

  const mealType = ['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Desserts', 'Beverages'].includes(body.mealType)
    ? body.mealType
    : 'Lunch';
  const dietaryType = ['Vegetarian', 'Non-vegetarian', 'Vegan'].includes(body.dietaryType)
    ? body.dietaryType
    : 'Vegetarian';
  const difficulty = ['Easy', 'Medium', 'Traditional'].includes(body.difficulty) ? body.difficulty : 'Medium';
  const cuisine = typeof body.cuisine === 'string' && body.cuisine.trim() ? body.cuisine.trim() : 'Tamil';
  const categories = Array.isArray(body.categories) && body.categories.length > 0
    ? body.categories.slice(0, 8).map(String)
    : Array.from(new Set([cuisine, mealType, ...(difficulty === 'Traditional' ? ['Traditional'] : [])]));

  const insertTx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO recipes (
          author_id, title, tamil_title, slug, description, image_url,
          cuisine, meal_type, dietary_type, difficulty, prep_time, cook_time, servings,
          is_public, is_demo, is_featured, categories_json, taught_by, recipe_owner, occasion, family_memory,
          special_note, plating_notes, source_handwriting_image, tags_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        title,
        typeof body.tamilTitle === 'string' ? body.tamilTitle.trim() : '',
        slugify(title),
        description,
        sanitizeImageUrl(body.imageUrl, mealType),
        cuisine,
        mealType,
        dietaryType,
        difficulty,
        Math.max(0, Number(body.prepTime) || 15),
        Math.max(0, Number(body.cookTime) || 20),
        Math.max(1, Number(body.servings) || 4),
        body.isPublic === false ? 0 : 1,
        body.isFeatured ? 1 : 0,
        JSON.stringify(categories),
        typeof body.taughtBy === 'string' ? body.taughtBy.trim() : '',
        typeof body.recipeOwner === 'string' ? body.recipeOwner.trim() : '',
        typeof body.occasion === 'string' ? body.occasion.trim() : '',
        typeof body.familyMemory === 'string' ? body.familyMemory.trim() : '',
        typeof body.specialNote === 'string' ? body.specialNote.trim() : '',
        typeof body.platingNotes === 'string' ? body.platingNotes.trim() : '',
        sanitizeOptionalUploadUrl(body.sourceHandwritingImage),
        JSON.stringify(Array.isArray(body.tags) ? body.tags.slice(0, 8).map(String) : [])
      );

    const rid = info.lastInsertRowid as number;
    const ingStmt = db.prepare(
      'INSERT INTO ingredients (recipe_id, name, quantity, unit, category, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    ingredients.forEach((ing: any, idx: number) => {
      if (ing && typeof ing.name === 'string' && ing.name.trim()) {
        ingStmt.run(
          rid,
          ing.name.trim(),
          String(ing.quantity ?? '').trim(),
          String(ing.unit ?? '').trim(),
          String(ing.category || 'Other'),
          idx
        );
      }
    });

    const stepStmt = db.prepare(
      'INSERT INTO recipe_steps (recipe_id, step_number, instruction, duration_minutes, tip) VALUES (?, ?, ?, ?, ?)'
    );
    steps.forEach((st: any, idx: number) => {
      const instruction = typeof st === 'string' ? st.trim() : String(st?.instruction || '').trim();
      if (instruction) {
        stepStmt.run(rid, idx + 1, instruction, Math.max(0, Number(st?.durationMinutes) || 0), String(st?.tip || '').trim());
      }
    });

    if (body.cookbookId) {
      const cb = db.prepare('SELECT id FROM cookbooks WHERE id = ? AND user_id = ?').get(Number(body.cookbookId), userId);
      if (cb) {
        db.prepare('INSERT OR IGNORE INTO cookbook_recipes (cookbook_id, recipe_id) VALUES (?, ?)').run(
          Number(body.cookbookId),
          rid
        );
      }
    }

    return rid;
  });

  const newId = insertTx();
  const created = getRecipeByIdForViewer(newId, userId);
  res.status(201).json({ recipe: created });
});

app.put('/api/recipes/:id', requireAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const userId = req.user!.id;

  const existing = db.prepare('SELECT * FROM recipes WHERE id = ?').get(recipeId) as any;
  if (!existing) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }
  if (existing.author_id !== userId) {
    res.status(403).json({ error: 'You can only edit recipes you created.' });
    return;
  }

  const body = req.body || {};
  const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : existing.title;
  const description =
    typeof body.description === 'string' && body.description.trim() ? body.description.trim() : existing.description;
  const mealType = ['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Desserts', 'Beverages'].includes(body.mealType)
    ? body.mealType
    : existing.meal_type;

  const updateTx = db.transaction(() => {
    db.prepare(
      `UPDATE recipes SET
        title = ?, tamil_title = ?, description = ?, image_url = ?, cuisine = ?, meal_type = ?,
        dietary_type = ?, difficulty = ?, prep_time = ?, cook_time = ?, servings = ?,
        is_public = ?, categories_json = ?, taught_by = ?, recipe_owner = ?, occasion = ?, family_memory = ?,
        special_note = ?, plating_notes = ?, source_handwriting_image = ?, tags_json = ?, updated_at = datetime('now')
       WHERE id = ? AND author_id = ?`
    ).run(
      title,
      typeof body.tamilTitle === 'string' ? body.tamilTitle.trim() : existing.tamil_title,
      description,
      body.imageUrl ? sanitizeImageUrl(body.imageUrl, mealType) : existing.image_url,
      typeof body.cuisine === 'string' && body.cuisine.trim() ? body.cuisine.trim() : existing.cuisine,
      mealType,
      ['Vegetarian', 'Non-vegetarian', 'Vegan'].includes(body.dietaryType) ? body.dietaryType : existing.dietary_type,
      ['Easy', 'Medium', 'Traditional'].includes(body.difficulty) ? body.difficulty : existing.difficulty,
      body.prepTime !== undefined ? Math.max(0, Number(body.prepTime) || 0) : existing.prep_time,
      body.cookTime !== undefined ? Math.max(0, Number(body.cookTime) || 0) : existing.cook_time,
      body.servings !== undefined ? Math.max(1, Number(body.servings) || 1) : existing.servings,
      body.isPublic !== undefined ? (body.isPublic ? 1 : 0) : existing.is_public,
      Array.isArray(body.categories) ? JSON.stringify(body.categories.slice(0, 8).map(String)) : existing.categories_json,
      typeof body.taughtBy === 'string' ? body.taughtBy.trim() : existing.taught_by,
      typeof body.recipeOwner === 'string' ? body.recipeOwner.trim() : existing.recipe_owner,
      typeof body.occasion === 'string' ? body.occasion.trim() : existing.occasion,
      typeof body.familyMemory === 'string' ? body.familyMemory.trim() : existing.family_memory,
      typeof body.specialNote === 'string' ? body.specialNote.trim() : existing.special_note,
      typeof body.platingNotes === 'string' ? body.platingNotes.trim() : existing.plating_notes,
      body.sourceHandwritingImage !== undefined
        ? sanitizeOptionalUploadUrl(body.sourceHandwritingImage)
        : existing.source_handwriting_image,
      Array.isArray(body.tags) ? JSON.stringify(body.tags.slice(0, 8).map(String)) : existing.tags_json,
      recipeId,
      userId
    );

    if (Array.isArray(body.ingredients) && body.ingredients.length > 0) {
      db.prepare('DELETE FROM ingredients WHERE recipe_id = ?').run(recipeId);
      const ingStmt = db.prepare(
        'INSERT INTO ingredients (recipe_id, name, quantity, unit, category, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
      );
      body.ingredients.forEach((ing: any, idx: number) => {
        if (ing && typeof ing.name === 'string' && ing.name.trim()) {
          ingStmt.run(
            recipeId,
            ing.name.trim(),
            String(ing.quantity ?? '').trim(),
            String(ing.unit ?? '').trim(),
            String(ing.category || 'Other'),
            idx
          );
        }
      });
    }

    if (Array.isArray(body.steps) && body.steps.length > 0) {
      db.prepare('DELETE FROM recipe_steps WHERE recipe_id = ?').run(recipeId);
      const stepStmt = db.prepare(
        'INSERT INTO recipe_steps (recipe_id, step_number, instruction, duration_minutes, tip) VALUES (?, ?, ?, ?, ?)'
      );
      body.steps.forEach((st: any, idx: number) => {
        const instruction = typeof st === 'string' ? st.trim() : String(st?.instruction || '').trim();
        if (instruction) {
          stepStmt.run(
            recipeId,
            idx + 1,
            instruction,
            Math.max(0, Number(st?.durationMinutes) || 0),
            String(st?.tip || '').trim()
          );
        }
      });
    }
  });

  updateTx();
  res.json({ recipe: getRecipeByIdForViewer(recipeId, userId) });
});

app.delete('/api/recipes/:id', requireAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const userId = req.user!.id;

  const existing = db.prepare('SELECT author_id FROM recipes WHERE id = ?').get(recipeId) as any;
  if (!existing) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }
  if (existing.author_id !== userId) {
    res.status(403).json({ error: 'You can only delete your own recipes.' });
    return;
  }

  db.prepare('DELETE FROM recipes WHERE id = ? AND author_id = ?').run(recipeId, userId);
  res.json({ ok: true });
});

// ========================
// FAVOURITES, LIKES, RATINGS, COMMENTS
// ========================
app.post('/api/recipes/:id/favourite', requireAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const userId = req.user!.id;
  const visible = getRecipeByIdForViewer(recipeId, userId);
  if (!visible) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }

  const exists = db.prepare('SELECT 1 FROM favourites WHERE user_id = ? AND recipe_id = ?').get(userId, recipeId);
  if (exists) {
    db.prepare('DELETE FROM favourites WHERE user_id = ? AND recipe_id = ?').run(userId, recipeId);
    res.json({ isFavourited: false });
  } else {
    db.prepare('INSERT INTO favourites (user_id, recipe_id) VALUES (?, ?)').run(userId, recipeId);
    res.json({ isFavourited: true });
  }
});

app.post('/api/recipes/:id/save', requireAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const userId = req.user!.id;
  const visible = getRecipeByIdForViewer(recipeId, userId);
  if (!visible) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }

  const exists = db.prepare('SELECT 1 FROM saved_recipes WHERE user_id = ? AND recipe_id = ?').get(userId, recipeId);
  if (exists) {
    db.prepare('DELETE FROM saved_recipes WHERE user_id = ? AND recipe_id = ?').run(userId, recipeId);
    res.json({ isSaved: false });
  } else {
    db.prepare('INSERT INTO saved_recipes (user_id, recipe_id) VALUES (?, ?)').run(userId, recipeId);
    res.json({ isSaved: true });
  }
});

app.post('/api/recipes/:id/cooked', requireAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const userId = req.user!.id;
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';
  const visible = getRecipeByIdForViewer(recipeId, userId);
  if (!visible) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }

  db.prepare('INSERT INTO cooking_activity (user_id, recipe_id, note) VALUES (?, ?, ?)').run(userId, recipeId, note);
  const row = db.prepare('SELECT COUNT(*) as cnt FROM cooking_activity WHERE recipe_id = ?').get(recipeId) as { cnt: number };
  res.status(201).json({ ok: true, cookedCount: row.cnt });
});

app.post('/api/recipes/:id/like', requireAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const userId = req.user!.id;
  const visible = getRecipeByIdForViewer(recipeId, userId);
  if (!visible) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }

  const tx = db.transaction(() => {
    const exists = db.prepare('SELECT 1 FROM likes WHERE user_id = ? AND recipe_id = ?').get(userId, recipeId);
    if (exists) {
      db.prepare('DELETE FROM likes WHERE user_id = ? AND recipe_id = ?').run(userId, recipeId);
      db.prepare('UPDATE recipes SET likes_count = MAX(0, likes_count - 1) WHERE id = ?').run(recipeId);
      return false;
    } else {
      db.prepare('INSERT INTO likes (user_id, recipe_id) VALUES (?, ?)').run(userId, recipeId);
      db.prepare('UPDATE recipes SET likes_count = likes_count + 1 WHERE id = ?').run(recipeId);
      return true;
    }
  });

  const isLiked = tx();
  const row = db.prepare('SELECT likes_count as likesCount FROM recipes WHERE id = ?').get(recipeId) as any;
  res.json({ isLiked, likesCount: row?.likesCount ?? 0 });
});

app.post('/api/recipes/:id/rate', requireAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const userId = req.user!.id;
  const rating = Number(req.body?.rating);

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
    return;
  }

  const visible = getRecipeByIdForViewer(recipeId, userId);
  if (!visible) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }

  db.prepare(
    `INSERT INTO ratings (recipe_id, user_id, rating) VALUES (?, ?, ?)
     ON CONFLICT(recipe_id, user_id) DO UPDATE SET rating = excluded.rating`
  ).run(recipeId, userId, rating);

  const summary = db
    .prepare('SELECT AVG(rating) as avgRating, COUNT(*) as ratingCount FROM ratings WHERE recipe_id = ?')
    .get(recipeId) as any;

  res.json({
    userRating: rating,
    avgRating: summary.avgRating ? Math.round(summary.avgRating * 10) / 10 : null,
    ratingCount: summary.ratingCount || 0,
  });
});

app.post('/api/recipes/:id/comments', requireAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const userId = req.user!.id;
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

  if (content.length < 2 || content.length > 1000) {
    res.status(400).json({ error: 'Comment must be between 2 and 1000 characters.' });
    return;
  }

  const visible = getRecipeByIdForViewer(recipeId, userId);
  if (!visible || !visible.isPublic) {
    res.status(404).json({ error: 'Public recipe not found.' });
    return;
  }

  db.prepare('INSERT INTO comments (recipe_id, user_id, content) VALUES (?, ?, ?)').run(recipeId, userId, content);
  res.status(201).json({ comments: getCommentsForRecipe(recipeId) });
});

app.put('/api/comments/:id', requireAuth, (req: AuthedRequest, res) => {
  const commentId = Number(req.params.id);
  const userId = req.user!.id;
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

  if (content.length < 2 || content.length > 1000) {
    res.status(400).json({ error: 'Comment must be between 2 and 1000 characters.' });
    return;
  }

  const existing = db.prepare('SELECT recipe_id, user_id FROM comments WHERE id = ?').get(commentId) as any;
  if (!existing) {
    res.status(404).json({ error: 'Comment not found.' });
    return;
  }
  if (existing.user_id !== userId) {
    res.status(403).json({ error: 'You can only edit your own comments.' });
    return;
  }

  db.prepare("UPDATE comments SET content = ?, updated_at = datetime('now') WHERE id = ?").run(content, commentId);
  res.json({ comments: getCommentsForRecipe(existing.recipe_id) });
});

app.delete('/api/comments/:id', requireAuth, (req: AuthedRequest, res) => {
  const commentId = Number(req.params.id);
  const userId = req.user!.id;
  const existing = db.prepare('SELECT recipe_id, user_id FROM comments WHERE id = ?').get(commentId) as any;
  if (!existing) {
    res.status(404).json({ error: 'Comment not found.' });
    return;
  }
  if (existing.user_id !== userId) {
    res.status(403).json({ error: 'You can only delete your own comments.' });
    return;
  }

  db.prepare('DELETE FROM comments WHERE id = ?').run(commentId);
  res.json({ comments: getCommentsForRecipe(existing.recipe_id) });
});

app.post('/api/comments/:id/replies', requireAuth, (req: AuthedRequest, res) => {
  const commentId = Number(req.params.id);
  const userId = req.user!.id;
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

  if (content.length < 2 || content.length > 800) {
    res.status(400).json({ error: 'Reply must be between 2 and 800 characters.' });
    return;
  }

  const existing = db.prepare('SELECT recipe_id FROM comments WHERE id = ?').get(commentId) as any;
  if (!existing) {
    res.status(404).json({ error: 'Parent comment not found.' });
    return;
  }

  db.prepare('INSERT INTO comment_replies (comment_id, user_id, content) VALUES (?, ?, ?)').run(
    commentId,
    userId,
    content
  );
  res.status(201).json({ comments: getCommentsForRecipe(existing.recipe_id) });
});

// ========================
// COOKBOOKS ROUTES
// ========================
app.get('/api/cookbooks', (req: AuthedRequest, res) => {
  const viewerId = req.user?.id ?? null;
  const scope = String(req.query.scope || 'public');

  let rows: any[] = [];
  if (scope === 'mine') {
    if (!viewerId) {
      res.status(401).json({ error: 'Sign in to view your cookbooks.' });
      return;
    }
    rows = db
      .prepare(
        `SELECT c.id, c.user_id as userId, u.name as authorName, c.title, c.description,
                c.cover_image as coverImage, c.is_public as isPublic, c.is_demo as isDemo, c.created_at as createdAt
         FROM cookbooks c
         JOIN users u ON u.id = c.user_id
         WHERE c.user_id = ?
         ORDER BY c.created_at DESC`
      )
      .all(viewerId);
  } else {
    rows = db
      .prepare(
        `SELECT c.id, c.user_id as userId, u.name as authorName, c.title, c.description,
                c.cover_image as coverImage, c.is_public as isPublic, c.is_demo as isDemo, c.created_at as createdAt
         FROM cookbooks c
         JOIN users u ON u.id = c.user_id
         WHERE c.is_public = 1
         ORDER BY c.is_demo DESC, c.created_at DESC`
      )
      .all();
  }

  const enriched = rows.map((c) => {
    const recIds = db
      .prepare(
        `SELECT cr.recipe_id as id
         FROM cookbook_recipes cr
         JOIN recipes r ON r.id = cr.recipe_id
         WHERE cr.cookbook_id = ? AND (r.is_public = 1 OR r.author_id = ?)`
      )
      .all(c.id, viewerId ?? -1) as { id: number }[];
    return {
      ...c,
      isPublic: Boolean(c.isPublic),
      isDemo: Boolean(c.isDemo),
      recipeIds: recIds.map((x) => x.id),
      recipeCount: recIds.length,
    };
  });

  res.json({ cookbooks: enriched });
});

app.post('/api/cookbooks', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const isPublic = req.body?.isPublic === false ? 0 : 1;
  const coverImage = sanitizeImageUrl(req.body?.coverImage, 'Breakfast');

  if (title.length < 2 || title.length > 100) {
    res.status(400).json({ error: 'Cookbook title must be between 2 and 100 characters.' });
    return;
  }

  const info = db
    .prepare(
      'INSERT INTO cookbooks (user_id, title, description, cover_image, is_public, is_demo) VALUES (?, ?, ?, ?, ?, 0)'
    )
    .run(userId, title, description, coverImage, isPublic);

  const created = db
    .prepare(
      `SELECT c.id, c.user_id as userId, u.name as authorName, c.title, c.description,
              c.cover_image as coverImage, c.is_public as isPublic, c.is_demo as isDemo, c.created_at as createdAt
       FROM cookbooks c JOIN users u ON u.id = c.user_id WHERE c.id = ?`
    )
    .get(info.lastInsertRowid) as any;

  res.status(201).json({
    cookbook: { ...created, isPublic: Boolean(created.isPublic), isDemo: false, recipeIds: [], recipeCount: 0 },
  });
});

app.post('/api/cookbooks/:id/recipes', requireAuth, (req: AuthedRequest, res) => {
  const cookbookId = Number(req.params.id);
  const recipeId = Number(req.body?.recipeId);
  const userId = req.user!.id;

  const cb = db.prepare('SELECT user_id FROM cookbooks WHERE id = ?').get(cookbookId) as any;
  if (!cb || cb.user_id !== userId) {
    res.status(403).json({ error: 'Cookbook not found or access denied.' });
    return;
  }

  const recipe = getRecipeByIdForViewer(recipeId, userId);
  if (!recipe) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }

  db.prepare('INSERT OR IGNORE INTO cookbook_recipes (cookbook_id, recipe_id) VALUES (?, ?)').run(cookbookId, recipeId);
  res.json({ ok: true });
});

app.delete('/api/cookbooks/:id/recipes/:recipeId', requireAuth, (req: AuthedRequest, res) => {
  const cookbookId = Number(req.params.id);
  const recipeId = Number(req.params.recipeId);
  const userId = req.user!.id;

  const cb = db.prepare('SELECT user_id FROM cookbooks WHERE id = ?').get(cookbookId) as any;
  if (!cb || cb.user_id !== userId) {
    res.status(403).json({ error: 'Cookbook not found or access denied.' });
    return;
  }

  db.prepare('DELETE FROM cookbook_recipes WHERE cookbook_id = ? AND recipe_id = ?').run(cookbookId, recipeId);
  res.json({ ok: true });
});

// ========================
// FAMILY STORIES ROUTES
// ========================
app.get('/api/stories', (req: AuthedRequest, res) => {
  const viewerId = req.user?.id ?? null;
  const rows = db
    .prepare(
      `SELECT fs.id, fs.user_id as userId, u.name as authorName, fs.title, fs.story_text as storyText,
              fs.family_member as familyMember, fs.occasion, fs.region, fs.image_url as imageUrl,
              fs.recipe_id as recipeId, r.title as recipeTitle, fs.is_public as isPublic,
              fs.is_demo as isDemo, fs.created_at as createdAt
       FROM family_stories fs
       JOIN users u ON u.id = fs.user_id
       LEFT JOIN recipes r ON r.id = fs.recipe_id
       WHERE fs.is_public = 1 OR fs.user_id = ?
       ORDER BY fs.created_at DESC, fs.id DESC`
    )
    .all(viewerId ?? -1) as any[];

  res.json({
    stories: rows.map((s) => ({ ...s, isPublic: Boolean(s.isPublic), isDemo: Boolean(s.isDemo) })),
  });
});

app.post('/api/stories', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const storyText = typeof req.body?.storyText === 'string' ? req.body.storyText.trim() : '';
  const familyMember = typeof req.body?.familyMember === 'string' ? req.body.familyMember.trim() : '';
  const occasion = typeof req.body?.occasion === 'string' ? req.body.occasion.trim() : '';
  const region = typeof req.body?.region === 'string' ? req.body.region.trim() : '';
  const recipeId = req.body?.recipeId ? Number(req.body.recipeId) : null;
  const isPublic = req.body?.isPublic === false ? 0 : 1;

  if (title.length < 3 || storyText.length < 15) {
    res.status(400).json({ error: 'Please include a story title and at least a short family memory.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO family_stories (
        user_id, title, story_text, family_member, occasion, region, image_url, recipe_id, is_public, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      userId,
      title,
      storyText,
      familyMember || 'Family Elder',
      occasion || 'Family Gathering',
      region || 'Home Kitchen',
      sanitizeImageUrl(req.body?.imageUrl || '/src/assets/images/story_family_kitchen_1795270947475.jpg', 'Lunch'),
      recipeId,
      isPublic
    );

  const created = db
    .prepare(
      `SELECT fs.id, fs.user_id as userId, u.name as authorName, fs.title, fs.story_text as storyText,
              fs.family_member as familyMember, fs.occasion, fs.region, fs.image_url as imageUrl,
              fs.recipe_id as recipeId, r.title as recipeTitle, fs.is_public as isPublic,
              fs.is_demo as isDemo, fs.created_at as createdAt
       FROM family_stories fs
       JOIN users u ON u.id = fs.user_id
       LEFT JOIN recipes r ON r.id = fs.recipe_id
       WHERE fs.id = ?`
    )
    .get(info.lastInsertRowid) as any;

  res.status(201).json({ story: { ...created, isPublic: Boolean(created.isPublic), isDemo: false } });
});

// ========================
// SHOPPING LIST ROUTES
// ========================
function getOrCreateUserListId(userId: number): number {
  const existing = db.prepare('SELECT id FROM shopping_lists WHERE user_id = ? ORDER BY id ASC LIMIT 1').get(userId) as
    | { id: number }
    | undefined;
  if (existing) return existing.id;
  const res = db.prepare('INSERT INTO shopping_lists (user_id, name) VALUES (?, ?)').run(userId, 'My Kitchen List');
  return res.lastInsertRowid as number;
}

app.get('/api/shopping-list', requireAuth, (req: AuthedRequest, res) => {
  const listId = getOrCreateUserListId(req.user!.id);
  const items = db
    .prepare(
      `SELECT id, list_id as listId, name, quantity, unit, category, purchased, recipe_id as recipeId, created_at as createdAt
       FROM shopping_list_items WHERE list_id = ?
       ORDER BY purchased ASC, id DESC`
    )
    .all(listId) as any[];
  res.json({ listId, items: items.map((i) => ({ ...i, purchased: Boolean(i.purchased) })) });
});

app.post('/api/shopping-list/items', requireAuth, (req: AuthedRequest, res) => {
  const listId = getOrCreateUserListId(req.user!.id);
  const incoming = Array.isArray(req.body?.items) ? req.body.items : [req.body];

  const insertStmt = db.prepare(
    'INSERT INTO shopping_list_items (list_id, name, quantity, unit, category, purchased, recipe_id) VALUES (?, ?, ?, ?, ?, 0, ?)'
  );

  let added = 0;
  for (const item of incoming) {
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    if (!name) continue;
    insertStmt.run(
      listId,
      name,
      String(item.quantity ?? '').trim(),
      String(item.unit ?? '').trim(),
      String(item.category || 'Other'),
      item.recipeId ? Number(item.recipeId) : null
    );
    added += 1;
  }

  if (added === 0) {
    res.status(400).json({ error: 'Please enter an ingredient name.' });
    return;
  }

  const items = db
    .prepare(
      `SELECT id, list_id as listId, name, quantity, unit, category, purchased, recipe_id as recipeId, created_at as createdAt
       FROM shopping_list_items WHERE list_id = ?
       ORDER BY purchased ASC, id DESC`
    )
    .all(listId) as any[];
  res.status(201).json({ items: items.map((i) => ({ ...i, purchased: Boolean(i.purchased) })) });
});

app.patch('/api/shopping-list/items/:id', requireAuth, (req: AuthedRequest, res) => {
  const itemId = Number(req.params.id);
  const listId = getOrCreateUserListId(req.user!.id);
  const purchased = req.body?.purchased ? 1 : 0;

  const info = db
    .prepare('UPDATE shopping_list_items SET purchased = ? WHERE id = ? AND list_id = ?')
    .run(purchased, itemId, listId);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Shopping item not found.' });
    return;
  }
  res.json({ ok: true, purchased: Boolean(purchased) });
});

app.delete('/api/shopping-list/items/:id', requireAuth, (req: AuthedRequest, res) => {
  const itemId = Number(req.params.id);
  const listId = getOrCreateUserListId(req.user!.id);
  db.prepare('DELETE FROM shopping_list_items WHERE id = ? AND list_id = ?').run(itemId, listId);
  res.json({ ok: true });
});

app.delete('/api/shopping-list/completed', requireAuth, (req: AuthedRequest, res) => {
  const listId = getOrCreateUserListId(req.user!.id);
  db.prepare('DELETE FROM shopping_list_items WHERE list_id = ? AND purchased = 1').run(listId);
  res.json({ ok: true });
});

// ========================
// MODERATION / REPORTING
// ========================
app.post('/api/reports', requireAuth, (req: AuthedRequest, res) => {
  const targetType = req.body?.targetType;
  const targetId = Number(req.body?.targetId);
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';

  if (!['recipe', 'comment'].includes(targetType) || !Number.isInteger(targetId) || reason.length < 4) {
    res.status(400).json({ error: 'Please specify a valid target and reason.' });
    return;
  }

  db.prepare('INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES (?, ?, ?, ?)').run(
    req.user!.id,
    targetType,
    targetId,
    reason.slice(0, 500)
  );
  res.status(201).json({ ok: true, message: 'Thank you. Your report has been recorded for review.' });
});

// ========================
// GEMINI AI ROUTES
// ========================
app.post('/api/ai/cook-with-ingredients', rateLimit('ai', 20, 60_000), async (req, res) => {
  const ingredients = Array.isArray(req.body?.ingredients)
    ? req.body.ingredients.map((x: unknown) => String(x).trim()).filter(Boolean)
    : [];

  if (ingredients.length === 0) {
    res.status(400).json({ error: 'Please add at least one ingredient from your kitchen.' });
    return;
  }

  try {
    const recommendations = await generateIngredientRecommendations({
      ingredients: ingredients.slice(0, 20),
      mealType: String(req.body?.mealType || 'Any'),
      dietaryPreference: String(req.body?.dietaryPreference || 'Any'),
      maxPrepTime: Number(req.body?.maxPrepTime) || 45,
      allergies: Array.isArray(req.body?.allergies)
        ? req.body.allergies.map((x: unknown) => String(x).trim()).filter(Boolean)
        : [],
    });
    res.json({ recommendations });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Failed to generate recipe recommendations.', code: 'AI_ERROR' });
  }
});

app.post('/api/ai/structure-recipe', rateLimit('ai', 20, 60_000), async (req, res) => {
  const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';
  const languageHint = typeof req.body?.languageHint === 'string' ? req.body.languageHint : 'en';

  if (rawText.length < 10) {
    res.status(400).json({ error: 'Please share a bit more detail about your dish (at least 10 characters).' });
    return;
  }

  try {
    const structured = await structureNaturalRecipe(rawText.slice(0, 4000), languageHint);
    res.json({ structured });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Failed to structure recipe.', code: 'AI_ERROR' });
  }
});

app.post('/api/ai/substitutions', rateLimit('ai', 20, 60_000), async (req, res) => {
  const recipeTitle = typeof req.body?.recipeTitle === 'string' ? req.body.recipeTitle.trim() : '';
  const ingredient = typeof req.body?.ingredient === 'string' ? req.body.ingredient.trim() : '';
  const dietaryNotes = typeof req.body?.dietaryNotes === 'string' ? req.body.dietaryNotes.trim() : '';

  if (!recipeTitle || !ingredient) {
    res.status(400).json({ error: 'Recipe title and ingredient are required.' });
    return;
  }

  try {
    const substitutions = await generateIngredientSubstitutions({ recipeTitle, ingredient, dietaryNotes });
    res.json({ substitutions });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Failed to suggest substitutions.', code: 'AI_ERROR' });
  }
});

app.post('/api/ai/plating', rateLimit('ai', 20, 60_000), async (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const cuisine = typeof req.body?.cuisine === 'string' ? req.body.cuisine.trim() : 'Tamil';
  const mealType = typeof req.body?.mealType === 'string' ? req.body.mealType.trim() : 'Lunch';
  const ingredients = Array.isArray(req.body?.ingredients) ? req.body.ingredients.map(String) : [];
  const servingStyle = ['banana_leaf', 'modern_plate', 'brass_thali'].includes(req.body?.servingStyle)
    ? req.body.servingStyle
    : 'banana_leaf';

  if (!title) {
    res.status(400).json({ error: 'Dish title is required for plating guidance.' });
    return;
  }

  try {
    const guide = await generatePlatingGuide({ title, cuisine, mealType, ingredients, servingStyle });
    res.json({ guide });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Failed to generate plating guide.', code: 'AI_ERROR' });
  }
});

app.post('/api/ai/refine-story', rateLimit('ai', 20, 60_000), async (req, res) => {
  const draftStory = typeof req.body?.draftStory === 'string' ? req.body.draftStory.trim() : '';
  if (draftStory.length < 15) {
    res.status(400).json({ error: 'Please write a short draft memory first.' });
    return;
  }

  try {
    const refinedStory = await refineFamilyStory({
      draftStory: draftStory.slice(0, 3000),
      familyMember: String(req.body?.familyMember || ''),
      occasion: String(req.body?.occasion || ''),
      dishName: String(req.body?.dishName || ''),
    });
    res.json({ refinedStory });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Failed to refine family story.', code: 'AI_ERROR' });
  }
});

app.post('/api/ai/digitize-handwriting', rateLimit('ai', 15, 60_000), async (req, res) => {
  const imageDataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl.trim() : '';
  const languageHint = typeof req.body?.languageHint === 'string' ? req.body.languageHint : 'mixed';
  const match = imageDataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);

  if (!match) {
    res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP handwritten recipe image.' });
    return;
  }

  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64Data = match[2];
  const byteSize = Buffer.byteLength(base64Data, 'base64');
  if (byteSize === 0 || byteSize > 8 * 1024 * 1024) {
    res.status(400).json({ error: 'Handwritten image must be under 8 MB.' });
    return;
  }

  try {
    const extracted = await extractHandwrittenRecipeFromImage({
      base64Data,
      mimeType,
      languageHint,
    });
    res.json({ extracted });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Failed to read handwritten recipe.', code: 'AI_ERROR' });
  }
});

// ========================
// DEMO MEDIA DOWNLOADS (READ-ONLY ARTIFACT STREAMING)
// ========================
const DEMO_ARTIFACTS_DIR = path.resolve(
  process.cwd(),
  '.aistudio',
  'artifacts',
  'brain',
  '7d20ad3c-07ef-47e9-ac90-1364788b51b9'
);

const DEMO_DOWNLOAD_FILES = new Map<string, { contentType: string; label: string; description: string }>([
  [
    'ammas_kitchen_demo_1080p.mp4',
    {
      contentType: 'video/mp4',
      label: '16:9 Landscape Demo Video (1080p)',
      description: '1920×1080 · H.264 + AAC · Parts 1–6 full widescreen walkthrough',
    },
  ],
  [
    'ammas_kitchen_reels_1080x1920.mp4',
    {
      contentType: 'video/mp4',
      label: '9:16 Vertical Reels / Shorts Video (1080×1920)',
      description: '1080×1920 · H.264 + AAC · Mobile layout for Instagram Reels & YouTube Shorts',
    },
  ],
  [
    'voiceover_script.md',
    {
      contentType: 'text/markdown; charset=utf-8',
      label: 'Timed English Voice-Over Script',
      description: 'Time-coded narration script + one-line ffmpeg voice mixing command',
    },
  ],
  [
    'ammas_kitchen_captions.srt',
    {
      contentType: 'application/x-subrip; charset=utf-8',
      label: 'Synchronized Subtitles (.srt)',
      description: 'SubRip caption track aligned to the demonstration video',
    },
  ],
]);

app.post(
  '/demo-downloads/merge-voice',
  express.raw({ type: 'application/octet-stream', limit: '25mb' }),
  (req, res) => {
    const target = req.header('x-target-video') === '9x16' ? '9x16' : '16x9';
    const rawExt = String(req.header('x-audio-ext') || 'webm').toLowerCase().replace(/[^a-z0-9]/g, '');
    const allowedExt = new Set(['mp3', 'wav', 'm4a', 'webm', 'ogg', 'aac']);
    const ext = allowedExt.has(rawExt) ? rawExt : 'webm';
    const audioBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);

    if (audioBuf.length < 256) {
      res.status(400).json({ error: 'Please record or choose a valid audio file first.' });
      return;
    }

    const baseName = target === '9x16' ? 'ammas_kitchen_reels_1080x1920.mp4' : 'ammas_kitchen_demo_1080p.mp4';
    const outName = target === '9x16' ? 'ammas_kitchen_reels_1080x1920_voiced.mp4' : 'ammas_kitchen_demo_1080p_voiced.mp4';
    const videoPath = path.resolve(DEMO_ARTIFACTS_DIR, baseName);
    if (!fs.existsSync(videoPath)) {
      res.status(404).json({ error: 'Target video file is not available.' });
      return;
    }

    const id = crypto.randomUUID();
    const tmpAudio = path.join(os.tmpdir(), `voice-${id}.${ext}`);
    const tmpOut = path.join(os.tmpdir(), `merged-${id}.mp4`);

    const cleanup = () => {
      try { if (fs.existsSync(tmpAudio)) fs.unlinkSync(tmpAudio); } catch {}
      try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch {}
    };

    try {
      fs.writeFileSync(tmpAudio, audioBuf);
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-i',
          videoPath,
          '-i',
          tmpAudio,
          '-filter_complex',
          '[0:a]volume=0.7[bg];[1:a]volume=1.2[vo];[bg][vo]amix=inputs=2:duration=first:dropout_transition=2[aout]',
          '-map',
          '0:v',
          '-map',
          '[aout]',
          '-c:v',
          'copy',
          '-c:a',
          'aac',
          '-b:a',
          '192k',
          '-movflags',
          '+faststart',
          tmpOut,
        ],
        { stdio: 'pipe', timeout: 60000 }
      );
      res.download(tmpOut, outName, () => cleanup());
    } catch {
      cleanup();
      res.status(422).json({ error: 'Could not merge that audio file. Please try an MP3, WAV, M4A, or browser recording.' });
    }
  }
);

app.get('/demo-downloads/:filename', (req, res) => {
  const filename = String(req.params.filename || '');
  const meta = DEMO_DOWNLOAD_FILES.get(filename);
  if (!meta) {
    res.status(404).json({ error: 'Requested file not found.' });
    return;
  }

  const filePath = path.resolve(DEMO_ARTIFACTS_DIR, filename);
  if (!filePath.startsWith(DEMO_ARTIFACTS_DIR + path.sep) || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'File has not been generated yet.' });
    return;
  }

  res.setHeader('Content-Type', meta.contentType);
  if (req.query.download === '1') {
    res.download(filePath, filename);
    return;
  }
  res.sendFile(filePath);
});

app.get('/demo-downloads', (_req, res) => {
  const entries = Array.from(DEMO_DOWNLOAD_FILES.entries()).map(([filename, meta]) => {
    const filePath = path.resolve(DEMO_ARTIFACTS_DIR, filename);
    const exists = fs.existsSync(filePath);
    const sizeBytes = exists ? fs.statSync(filePath).size : 0;
    const sizeLabel =
      sizeBytes >= 1024 * 1024
        ? `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`
        : `${(sizeBytes / 1024).toFixed(1)} KB`;
    return { filename, ...meta, exists, sizeLabel };
  });

  const cardsHtml = entries
    .map((item) => {
      const isVideo = item.filename.endsWith('.mp4');
      const playerHtml =
        isVideo && item.exists
          ? `<video controls preload="metadata" playsinline style="width:100%;max-height:${
              item.filename.includes('1080x1920') ? '440px' : '320px'
            };border-radius:12px;background:#0e1812;margin-top:12px;"><source src="/demo-downloads/${item.filename}" type="video/mp4" /></video>`
          : '';
      return `
        <section style="background:#fffdf8;border:1px solid #e3ddd0;border-radius:16px;padding:20px;margin-bottom:20px;box-shadow:0 6px 20px rgba(24,52,38,0.06);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <h2 style="margin:0;font-size:18px;color:#183426;">${item.label}</h2>
              <p style="margin:4px 0 0;font-size:13px;color:#5a625b;">${item.filename} · ${item.exists ? item.sizeLabel : 'Missing'} · ${item.description}</p>
            </div>
            ${
              item.exists
                ? `<a href="/demo-downloads/${item.filename}?download=1" download="${item.filename}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#254735;color:#fffdf8;text-decoration:none;font-weight:600;font-size:14px;">Download File</a>`
                : `<span style="color:#b44332;font-weight:600;font-size:13px;">Unavailable</span>`
            }
          </div>
          ${playerHtml}
        </section>`;
    })
    .join('');

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Amma's Kitchen — Demo Videos & Script Downloads</title>
</head>
<body style="margin:0;background:#f7f3ea;color:#183426;font-family:system-ui,-apple-system,sans-serif;padding:32px 16px;">
  <main style="max-width:860px;margin:0 auto;">
    <div style="margin-bottom:24px;">
      <a href="/" style="color:#254735;font-size:14px;font-weight:600;text-decoration:none;">&larr; Back to Amma's Kitchen</a>
      <h1 style="margin:10px 0 6px;font-size:28px;">Amma's Kitchen — Demonstration Video Downloads</h1>
      <p style="margin:0;color:#5a625b;font-size:15px;">Preview both rendered MP4 demonstration videos below or save all four files directly to your computer.</p>
    </div>

    <section style="background:#fffdf8;border:1.5px solid #d9ac56;border-radius:16px;padding:20px;margin-bottom:24px;box-shadow:0 8px 24px rgba(24,52,38,0.08);">
      <h2 style="margin:0 0 6px;font-size:18px;color:#183426;">Merge Your Voice-Over with Video</h2>
      <p style="margin:0 0 14px;font-size:13px;color:#5a625b;">Record your voice right here or upload an audio file (MP3, WAV, M4A, WebM). The server merges your voice cleanly over the background music and downloads the finished MP4.</p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px;">
        <select id="targetVideo" style="padding:9px 12px;border-radius:10px;border:1px solid #d4cbb8;background:#fff;font-size:14px;color:#183426;">
          <option value="16x9">16:9 Landscape (ammas_kitchen_demo_1080p.mp4)</option>
          <option value="9x16">9:16 Vertical Reels (ammas_kitchen_reels_1080x1920.mp4)</option>
        </select>
        <button id="recBtn" type="button" style="padding:9px 16px;border-radius:10px;border:none;background:#c47752;color:#fffdf8;font-weight:600;font-size:14px;cursor:pointer;">Start Mic Recording</button>
        <label style="padding:9px 14px;border-radius:10px;border:1px solid #d4cbb8;background:#f7f3ea;font-size:13px;font-weight:600;cursor:pointer;">
          Choose Audio File
          <input id="audioFile" type="file" accept="audio/*" style="display:none;" />
        </label>
        <button id="mergeBtn" type="button" disabled style="padding:9px 18px;border-radius:10px;border:none;background:#254735;color:#fffdf8;font-weight:600;font-size:14px;cursor:pointer;opacity:0.5;">Merge & Download MP4</button>
      </div>
      <div id="voiceStatus" style="font-size:13px;color:#5a625b;">No voice audio selected yet.</div>
      <audio id="voicePreview" controls style="display:none;width:100%;margin-top:10px;"></audio>
    </section>

    ${cardsHtml}
  </main>
  <script>
    (function(){
      let mediaRec = null;
      let chunks = [];
      let audioBlob = null;
      let audioExt = 'webm';
      const recBtn = document.getElementById('recBtn');
      const audioInput = document.getElementById('audioFile');
      const mergeBtn = document.getElementById('mergeBtn');
      const statusEl = document.getElementById('voiceStatus');
      const previewEl = document.getElementById('voicePreview');
      const targetEl = document.getElementById('targetVideo');

      function setReady(blob, ext, label) {
        audioBlob = blob;
        audioExt = ext;
        previewEl.src = URL.createObjectURL(blob);
        previewEl.style.display = 'block';
        mergeBtn.disabled = false;
        mergeBtn.style.opacity = '1';
        statusEl.textContent = label;
      }

      recBtn.addEventListener('click', async () => {
        if (mediaRec && mediaRec.state === 'recording') {
          mediaRec.stop();
          recBtn.textContent = 'Start Mic Recording';
          return;
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          chunks = [];
          mediaRec = new MediaRecorder(stream);
          mediaRec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
          mediaRec.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            const blob = new Blob(chunks, { type: mediaRec.mimeType || 'audio/webm' });
            const ext = (mediaRec.mimeType || '').includes('ogg') ? 'ogg' : 'webm';
            setReady(blob, ext, 'Recorded ' + (blob.size / 1024).toFixed(1) + ' KB — ready to merge.');
          };
          mediaRec.start();
          recBtn.textContent = 'Stop Recording';
          statusEl.textContent = 'Recording from microphone... click Stop Recording when done.';
        } catch {
          statusEl.textContent = 'Microphone access blocked. You can upload an MP3, WAV, or M4A file instead.';
        }
      });

      audioInput.addEventListener('change', () => {
        const f = audioInput.files && audioInput.files[0];
        if (!f) return;
        const ext = (f.name.split('.').pop() || 'mp3').toLowerCase();
        setReady(f, ext, 'Selected ' + f.name + ' (' + (f.size / 1024).toFixed(1) + ' KB) — ready to merge.');
      });

      mergeBtn.addEventListener('click', async () => {
        if (!audioBlob) return;
        mergeBtn.disabled = true;
        mergeBtn.style.opacity = '0.6';
        statusEl.textContent = 'Merging your voice with the video on the server...';
        try {
          const resp = await fetch('/demo-downloads/merge-voice', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/octet-stream',
              'X-Target-Video': targetEl.value,
              'X-Audio-Ext': audioExt,
            },
            body: audioBlob,
          });
          if (!resp.ok) {
            const err = await resp.json().catch(() => ({}));
            throw new Error(err.error || 'Merge failed');
          }
          const mp4Blob = await resp.blob();
          const dlName = targetEl.value === '9x16'
            ? 'ammas_kitchen_reels_1080x1920_voiced.mp4'
            : 'ammas_kitchen_demo_1080p_voiced.mp4';
          const a = document.createElement('a');
          a.href = URL.createObjectURL(mp4Blob);
          a.download = dlName;
          document.body.appendChild(a);
          a.click();
          a.remove();
          statusEl.textContent = 'Merged and downloaded ' + dlName + '!';
        } catch (err) {
          statusEl.textContent = err.message || 'Failed to merge audio.';
        } finally {
          mergeBtn.disabled = false;
          mergeBtn.style.opacity = '1';
        }
      });
    })();
  </script>
</body>
</html>`);
});

// ========================
// VITE DEV OR STATIC SERVING
// ========================
async function startServer() {
  const distDir = path.resolve(process.cwd(), 'dist');
  const assetsImagesDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (fs.existsSync(assetsImagesDir)) {
      app.use('/src/assets/images', express.static(assetsImagesDir, { fallthrough: false, maxAge: '7d' }));
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Amma's Kitchen running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
