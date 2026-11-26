import { db } from './db.ts';

function safeJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function hydrateRecipes(rows: any[], viewerUserId: number | null) {
  if (rows.length === 0) return [];
  const recipeIds = rows.map((r) => r.id);
  const placeholders = recipeIds.map(() => '?').join(',');

  const ingRows = db
    .prepare(
      `SELECT id, recipe_id, name, quantity, unit, category, sort_order
       FROM ingredients WHERE recipe_id IN (${placeholders})
       ORDER BY sort_order ASC, id ASC`
    )
    .all(...recipeIds) as any[];

  const stepRows = db
    .prepare(
      `SELECT id, recipe_id, step_number, instruction, duration_minutes, tip
       FROM recipe_steps WHERE recipe_id IN (${placeholders})
       ORDER BY step_number ASC, id ASC`
    )
    .all(...recipeIds) as any[];

  const ratingRows = db
    .prepare(
      `SELECT recipe_id, AVG(rating) as avgRating, COUNT(*) as ratingCount
       FROM ratings WHERE recipe_id IN (${placeholders})
       GROUP BY recipe_id`
    )
    .all(...recipeIds) as any[];

  const commentCountRows = db
    .prepare(
      `SELECT recipe_id, COUNT(*) as commentsCount
       FROM comments WHERE recipe_id IN (${placeholders})
       GROUP BY recipe_id`
    )
    .all(...recipeIds) as any[];

  const cookedCountRows = db
    .prepare(
      `SELECT recipe_id, COUNT(*) as cookedCount
       FROM cooking_activity WHERE recipe_id IN (${placeholders})
       GROUP BY recipe_id`
    )
    .all(...recipeIds) as any[];

  let favSet = new Set<number>();
  let savedSet = new Set<number>();
  let likeSet = new Set<number>();
  let userRatings = new Map<number, number>();

  if (viewerUserId) {
    const favRows = db
      .prepare(`SELECT recipe_id FROM favourites WHERE user_id = ? AND recipe_id IN (${placeholders})`)
      .all(viewerUserId, ...recipeIds) as any[];
    favSet = new Set(favRows.map((x) => x.recipe_id));

    const savedRows = db
      .prepare(`SELECT recipe_id FROM saved_recipes WHERE user_id = ? AND recipe_id IN (${placeholders})`)
      .all(viewerUserId, ...recipeIds) as any[];
    savedSet = new Set(savedRows.map((x) => x.recipe_id));

    const likeRows = db
      .prepare(`SELECT recipe_id FROM likes WHERE user_id = ? AND recipe_id IN (${placeholders})`)
      .all(viewerUserId, ...recipeIds) as any[];
    likeSet = new Set(likeRows.map((x) => x.recipe_id));

    const urRows = db
      .prepare(`SELECT recipe_id, rating FROM ratings WHERE user_id = ? AND recipe_id IN (${placeholders})`)
      .all(viewerUserId, ...recipeIds) as any[];
    for (const r of urRows) userRatings.set(r.recipe_id, r.rating);
  }

  const ingMap = new Map<number, any[]>();
  for (const ing of ingRows) {
    const list = ingMap.get(ing.recipe_id) || [];
    list.push({
      id: ing.id,
      name: ing.name,
      quantity: ing.quantity,
      unit: ing.unit,
      category: ing.category,
      sortOrder: ing.sort_order,
    });
    ingMap.set(ing.recipe_id, list);
  }

  const stepMap = new Map<number, any[]>();
  for (const st of stepRows) {
    const list = stepMap.get(st.recipe_id) || [];
    list.push({
      id: st.id,
      stepNumber: st.step_number,
      instruction: st.instruction,
      durationMinutes: st.duration_minutes,
      tip: st.tip || '',
    });
    stepMap.set(st.recipe_id, list);
  }

  const ratingMap = new Map<number, { avgRating: number | null; ratingCount: number }>();
  for (const rr of ratingRows) {
    ratingMap.set(rr.recipe_id, {
      avgRating: rr.avgRating ? Math.round(rr.avgRating * 10) / 10 : null,
      ratingCount: rr.ratingCount || 0,
    });
  }

  const commentMap = new Map<number, number>();
  for (const cr of commentCountRows) {
    commentMap.set(cr.recipe_id, cr.commentsCount || 0);
  }

  const cookedMap = new Map<number, number>();
  for (const ck of cookedCountRows) {
    cookedMap.set(ck.recipe_id, ck.cookedCount || 0);
  }

  return rows.map((r) => {
    const ratingInfo = ratingMap.get(r.id);
    const categories = safeJsonArray(r.categories_json);
    return {
      id: r.id,
      authorId: r.author_id,
      authorName: r.authorName,
      authorAvatar: r.authorAvatar || '',
      authorLocation: r.authorLocation || '',
      title: r.title,
      tamilTitle: r.tamil_title || '',
      slug: r.slug,
      description: r.description,
      imageUrl: r.image_url,
      cuisine: r.cuisine,
      mealType: r.meal_type,
      dietaryType: r.dietary_type,
      difficulty: r.difficulty,
      prepTime: r.prep_time,
      cookTime: r.cook_time,
      servings: r.servings,
      isPublic: Boolean(r.is_public),
      isDemo: Boolean(r.is_demo),
      isFeatured: Boolean(r.is_featured),
      categories: categories.length > 0 ? categories : [r.cuisine, r.meal_type].filter(Boolean),
      taughtBy: r.taught_by || '',
      recipeOwner: r.recipe_owner || '',
      occasion: r.occasion || '',
      familyMemory: r.family_memory || '',
      specialNote: r.special_note || '',
      platingNotes: r.plating_notes || '',
      sourceHandwritingImage: r.source_handwriting_image || '',
      tags: safeJsonArray(r.tags_json),
      likesCount: r.likes_count || 0,
      viewsCount: r.views_count || 0,
      cookedCount: cookedMap.get(r.id) || 0,
      avgRating: ratingInfo ? ratingInfo.avgRating : null,
      ratingCount: ratingInfo ? ratingInfo.ratingCount : 0,
      commentsCount: commentMap.get(r.id) || 0,
      isFavourited: favSet.has(r.id),
      isSaved: savedSet.has(r.id),
      isLiked: likeSet.has(r.id),
      userRating: userRatings.get(r.id) ?? null,
      ingredients: ingMap.get(r.id) || [],
      steps: stepMap.get(r.id) || [],
      createdAt: r.created_at,
    };
  });
}

export function getRecipeByIdForViewer(recipeId: number, viewerUserId: number | null) {
  const row = db
    .prepare(
      `SELECT r.*, u.name as authorName, u.avatar_url as authorAvatar, u.location as authorLocation
       FROM recipes r
       JOIN users u ON u.id = r.author_id
       WHERE r.id = ? AND (r.is_public = 1 OR r.author_id = ?)`
    )
    .get(recipeId, viewerUserId ?? -1);

  if (!row) return null;
  return hydrateRecipes([row], viewerUserId)[0] || null;
}

export function getCommentsForRecipe(recipeId: number) {
  const comments = db
    .prepare(
      `SELECT c.id, c.recipe_id as recipeId, c.user_id as userId, u.name as authorName, u.avatar_url as authorAvatar,
              c.content, c.created_at as createdAt
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.recipe_id = ?
       ORDER BY c.created_at DESC, c.id DESC`
    )
    .all(recipeId) as any[];

  if (comments.length === 0) return [];

  const ids = comments.map((c) => c.id);
  const placeholders = ids.map(() => '?').join(',');
  const replies = db
    .prepare(
      `SELECT cr.id, cr.comment_id as commentId, cr.user_id as userId, u.name as authorName, u.avatar_url as authorAvatar,
              cr.content, cr.created_at as createdAt
       FROM comment_replies cr
       JOIN users u ON u.id = cr.user_id
       WHERE cr.comment_id IN (${placeholders})
       ORDER BY cr.created_at ASC, cr.id ASC`
    )
    .all(...ids) as any[];

  const replyMap = new Map<number, any[]>();
  for (const r of replies) {
    const arr = replyMap.get(r.commentId) || [];
    arr.push(r);
    replyMap.set(r.commentId, arr);
  }

  return comments.map((c) => ({
    ...c,
    replies: replyMap.get(c.id) || [],
  }));
}
