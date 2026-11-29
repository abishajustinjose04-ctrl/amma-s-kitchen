import {
  ArrowLeft,
  Bookmark,
  BookMarked,
  Check,
  ChefHat,
  Clock,
  Edit3,
  FileImage,
  Flag,
  Heart,
  MessageSquare,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  ShoppingBag,
  Sparkles,
  Star,
  ThumbsUp,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';
import { useLanguage } from '../i18n/translations';
import { api, ApiError } from '../services/api';
import type { Cookbook, Recipe, RecipeComment, User } from '../types';
import { scaleQuantity } from '../utils/recipeMath';
import { SafeImage } from './SafeImage';

interface RecipeDetailViewProps {
  recipeId: number;
  currentUser: User | null;
  userCookbooks: Cookbook[];
  onBack: () => void;
  onEditRecipe: (recipe: Recipe) => void;
  onDeleteRecipe: (recipeId: number) => Promise<void>;
  onOpenCookingMode: (recipe: Recipe, targetServings: number) => void;
  onOpenPlating: (recipe: Recipe) => void;
  onOpenShare: (recipe: Recipe) => void;
  onOpenAuthorProfile: (authorId: number) => void;
  onAddIngredientsToShopping: (items: { name: string; quantity: string; unit: string; category: any; recipeId: number }[]) => Promise<void>;
  onRequireAuth: () => void;
  onNotify: (msg: string) => void;
  onRecipeMutated: (recipe: Recipe) => void;
  onCookbookAssigned?: () => void;
}

export function RecipeDetailView({
  recipeId,
  currentUser,
  userCookbooks,
  onBack,
  onEditRecipe,
  onDeleteRecipe,
  onOpenCookingMode,
  onOpenPlating,
  onOpenShare,
  onOpenAuthorProfile,
  onAddIngredientsToShopping,
  onRequireAuth,
  onNotify,
  onRecipeMutated,
  onCookbookAssigned,
}: RecipeDetailViewProps) {
  const { t } = useLanguage();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [comments, setComments] = useState<RecipeComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cookedJustNow, setCookedJustNow] = useState(false);

  // Serving calculator state
  const [servings, setServings] = useState(4);
  const [manualOverrides, setManualOverrides] = useState<Record<number, string>>({});
  const [checkedIngs, setCheckedIngs] = useState<Record<number, boolean>>({});

  // Substitutions state
  const [subTarget, setSubTarget] = useState<string | null>(null);
  const [subLoading, setSubLoading] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [substitutions, setSubstitutions] = useState<{ substitute: string; ratio: string; flavorNote: string }[]>([]);

  // Comments & replies state
  const [newComment, setNewComment] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [replyTargetId, setReplyTargetId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');

  // Cookbook picker & Report state
  const [selectedCookbookId, setSelectedCookbookId] = useState('');
  const [reportTarget, setReportTarget] = useState<{ type: 'recipe' | 'comment'; id: number } | null>(null);
  const [reportReason, setReportReason] = useState('');

  const storyReveal = useRevealOnScroll<HTMLElement>(0.06);
  const cookbookBarReveal = useRevealOnScroll<HTMLDivElement>(0.06);
  const ingredientsReveal = useRevealOnScroll<HTMLElement>(0.06);
  const stepsReveal = useRevealOnScroll<HTMLElement>(0.06);
  const commentsReveal = useRevealOnScroll<HTMLElement>(0.06);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getRecipe(recipeId)
      .then((res) => {
        if (!active) return;
        setRecipe(res.recipe);
        setComments(res.comments);
        setServings(res.recipe.servings || 4);
        setManualOverrides({});
        setCheckedIngs({});
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load this recipe.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [recipeId]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6 animate-pulse">
        <div className="h-8 w-40 rounded bg-[#E3DDD0] dark:bg-[#2C3A32]" />
        <div className="aspect-[16/9] rounded-2xl bg-[#E3DDD0] dark:bg-[#2C3A32]" />
        <div className="h-6 w-2/3 rounded bg-[#E3DDD0] dark:bg-[#2C3A32]" />
      </div>
    );
  }

  if (error || !recipe) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
          {error || 'Recipe not found'}
        </h2>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg bg-[#254735] text-[#FFFDF8] text-sm font-medium cursor-pointer"
        >
          Back to Recipes
        </button>
      </div>
    );
  }

  const isOwner = currentUser?.id === recipe.authorId;

  const handleToggleLike = async () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.toggleLike(recipe.id);
      const updated = { ...recipe, isLiked: res.isLiked, likesCount: res.likesCount };
      setRecipe(updated);
      onRecipeMutated(updated);
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to update like.');
    }
  };

  const handleToggleFav = async () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.toggleFavourite(recipe.id);
      const updated = { ...recipe, isFavourited: res.isFavourited };
      setRecipe(updated);
      onRecipeMutated(updated);
      onNotify(res.isFavourited ? 'Added to Favourites.' : 'Removed from Favourites.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to update favourites.');
    }
  };

  const handleToggleSave = async () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.toggleSaveRecipe(recipe.id);
      const updated = { ...recipe, isSaved: res.isSaved };
      setRecipe(updated);
      onRecipeMutated(updated);
      onNotify(res.isSaved ? 'Saved to your collection.' : 'Removed from saved recipes.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to save recipe.');
    }
  };

  const handleMarkCooked = async () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.markRecipeCooked(recipe.id, `Cooked for ${servings} servings`);
      const updated = { ...recipe, cookedCount: res.cookedCount };
      setRecipe(updated);
      setCookedJustNow(true);
      onRecipeMutated(updated);
      onNotify('Logged to your Cooking Activity!');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to log cooking check-in.');
    }
  };

  const handleRate = async (stars: number) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.rateRecipe(recipe.id, stars);
      const updated = { ...recipe, userRating: res.userRating, avgRating: res.avgRating, ratingCount: res.ratingCount };
      setRecipe(updated);
      onRecipeMutated(updated);
      onNotify('Thank you for rating this recipe.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to submit rating.');
    }
  };

  const handleAskSubstitutions = async (ingredientName: string) => {
    setSubTarget(ingredientName);
    setSubLoading(true);
    setSubError(null);
    setSubstitutions([]);
    try {
      const res = await api.aiSubstitutions({
        recipeTitle: recipe.title,
        ingredient: ingredientName,
        dietaryNotes: recipe.dietaryType,
      });
      setSubstitutions(res.substitutions);
    } catch (err) {
      setSubError(err instanceof ApiError ? err.message : 'Unable to fetch substitutions.');
    } finally {
      setSubLoading(false);
    }
  };

  const handleAddToShopping = async () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const items = recipe.ingredients.map((ing, idx) => ({
      name: ing.name,
      quantity:
        manualOverrides[idx] !== undefined
          ? manualOverrides[idx]
          : scaleQuantity(ing.quantity, recipe.servings, servings),
      unit: ing.unit,
      category: ing.category,
      recipeId: recipe.id,
    }));
    await onAddIngredientsToShopping(items);
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (newComment.trim().length < 2) return;
    try {
      const res = await api.addComment(recipe.id, newComment.trim());
      setComments(res.comments);
      setNewComment('');
      onNotify('Comment posted.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to post comment.');
    }
  };

  const handleSaveCommentEdit = async (commentId: number) => {
    if (editingText.trim().length < 2) return;
    try {
      const res = await api.updateComment(commentId, editingText.trim());
      setComments(res.comments);
      setEditingCommentId(null);
      setEditingText('');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to update comment.');
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    try {
      const res = await api.deleteComment(commentId);
      setComments(res.comments);
      onNotify('Comment deleted.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to delete comment.');
    }
  };

  const handlePostReply = async (commentId: number) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (replyText.trim().length < 2) return;
    try {
      const res = await api.replyToComment(commentId, replyText.trim());
      setComments(res.comments);
      setReplyTargetId(null);
      setReplyText('');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to post reply.');
    }
  };

  const handleAssignCookbook = async (cbId: string) => {
    setSelectedCookbookId(cbId);
    if (!cbId) return;
    try {
      await api.addRecipeToCookbook(Number(cbId), recipe.id);
      onCookbookAssigned?.();
      onNotify('Added recipe to your cookbook.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to add recipe to cookbook.');
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || reportReason.trim().length < 4) return;
    try {
      const res = await api.reportContent({
        targetType: reportTarget.type,
        targetId: reportTarget.id,
        reason: reportReason.trim(),
      });
      setReportTarget(null);
      setReportReason('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to submit report.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 pb-24 space-y-10">
      {/* Top Breadcrumb & Owner Controls */}
      <div className="animate-enter flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#5A625B] dark:text-[#B0B8AF] hover:text-[#183426] dark:hover:text-[#F4EFE4] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {isOwner && (
            <>
              <button
                type="button"
                onClick={() => onEditRecipe(recipe)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4] text-xs font-medium cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                Edit Recipe
              </button>
              <button
                type="button"
                onClick={() => onDeleteRecipe(recipe.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C47752]/50 text-xs font-medium text-[#C47752] hover:bg-[#C47752]/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Delete
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onOpenShare(recipe)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4] text-xs font-medium cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            Share
          </button>
        </div>
      </div>

      {/* Editorial Header + Hero Photo */}
      <header className="space-y-6">
        <div className="space-y-3">
          <div
            className="animate-enter flex flex-wrap items-center gap-2 text-xs text-[#5A625B] dark:text-[#B0B8AF]"
            style={{ '--enter-delay': '40ms' } as CSSProperties}
          >
            <span>{recipe.cuisine}</span>
            <span aria-hidden="true">·</span>
            <span>{recipe.mealType}</span>
            <span aria-hidden="true">·</span>
            <span>{recipe.dietaryType}</span>
            <span aria-hidden="true">·</span>
            <span>{recipe.difficulty}</span>
            {!recipe.isPublic && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#C47752] font-medium">Private Family Recipe</span>
              </>
            )}
            {recipe.isDemo && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#C47752] font-medium">Sample Collection</span>
              </>
            )}
          </div>

          <h1
            className="animate-enter font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#183426] dark:text-[#F4EFE4] [text-wrap:balance]"
            style={{ '--enter-delay': '100ms' } as CSSProperties}
          >
            {recipe.title}
          </h1>

          {recipe.tamilTitle && (
            <p
              className="animate-enter text-base sm:text-lg text-[#5A625B] dark:text-[#B0B8AF]"
              style={{ '--enter-delay': '140ms' } as CSSProperties}
            >
              {recipe.tamilTitle}
            </p>
          )}

          <p
            className="animate-enter text-base sm:text-lg text-[#252A26] dark:text-[#F4EFE4]/90 leading-relaxed max-w-3xl"
            style={{ '--enter-delay': '180ms' } as CSSProperties}
          >
            {recipe.description}
          </p>

          <div
            className="animate-enter flex flex-wrap items-center justify-between gap-4 pt-2"
            style={{ '--enter-delay': '220ms' } as CSSProperties}
          >
            <button
              type="button"
              onClick={() => onOpenAuthorProfile(recipe.authorId)}
              className="inline-flex items-center gap-2.5 text-left group cursor-pointer"
            >
              <SafeImage
                src={recipe.authorAvatar || ''}
                alt={recipe.authorName}
                className="w-9 h-9 rounded-full object-cover border border-[#E3DDD0] dark:border-[#2C3A32]"
              />
              <div>
                <p className="text-sm font-medium text-[#183426] dark:text-[#F4EFE4] group-hover:underline">
                  {recipe.authorName}
                </p>
                {recipe.authorLocation && (
                  <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">{recipe.authorLocation}</p>
                )}
              </div>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleLike}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  recipe.isLiked
                    ? 'border-[#254735] bg-[#254735] text-[#FFFDF8]'
                    : 'border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4]'
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="font-mono-tabular">{recipe.likesCount}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSave}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  recipe.isSaved
                    ? 'border-[#254735] bg-[#254735]/10 text-[#254735] dark:text-[#D9AC56]'
                    : 'border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4]'
                }`}
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${recipe.isSaved ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
                {recipe.isSaved ? t('savedToCollection') : t('saveToCollection')}
              </button>

              <button
                type="button"
                onClick={handleToggleFav}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  recipe.isFavourited
                    ? 'border-[#C47752] bg-[#C47752]/15 text-[#C47752]'
                    : 'border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${recipe.isFavourited ? 'fill-[#C47752]' : ''}`} aria-hidden="true" />
                {recipe.isFavourited ? 'Favourited' : 'Favourite'}
              </button>

              <button
                type="button"
                onClick={handleMarkCooked}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  cookedJustNow
                    ? 'border-[#254735] bg-[#254735]/15 text-[#254735] dark:text-[#D9AC56]'
                    : 'border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4]'
                }`}
              >
                <Check className="w-3.5 h-3.5 text-[#254735] dark:text-[#D9AC56]" aria-hidden="true" />
                {t('iMadeThis')} {(recipe.cookedCount ?? 0) > 0 ? `(${recipe.cookedCount})` : ''}
              </button>

              <button
                type="button"
                onClick={() => onOpenPlating(recipe)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4] text-xs font-medium hover:border-[#254735] cursor-pointer"
              >
                <Utensils className="w-3.5 h-3.5 text-[#C47752]" aria-hidden="true" />
                Plate It
              </button>

              <button
                type="button"
                onClick={() => onOpenCookingMode(recipe, servings)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#254735] hover:bg-[#183426] dark:bg-[#3E7356] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
              >
                <ChefHat className="w-4 h-4" aria-hidden="true" />
                Start Cooking Mode
              </button>
            </div>
          </div>
        </div>

        <div
          className="animate-enter-media aspect-[16/9] max-h-[480px] w-full rounded-2xl overflow-hidden border border-[#E3DDD0] dark:border-[#2C3A32]"
          style={{ '--enter-delay': '160ms' } as CSSProperties}
        >
          <SafeImage
            src={recipe.imageUrl}
            alt={recipe.title}
            fallbackTitle={recipe.title}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Key Time & Rating Strip */}
        <div
          className="animate-enter grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-4"
          style={{ '--enter-delay': '240ms' } as CSSProperties}
        >
          <div>
            <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">Prep Time</p>
            <p className="font-mono-tabular text-lg font-semibold mt-0.5">{recipe.prepTime} mins</p>
          </div>
          <div>
            <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">Cook Time</p>
            <p className="font-mono-tabular text-lg font-semibold mt-0.5">{recipe.cookTime} mins</p>
          </div>
          <div>
            <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">Original Yield</p>
            <p className="font-mono-tabular text-lg font-semibold mt-0.5">{recipe.servings} servings</p>
          </div>
          <div>
            <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">Community Rating</p>
            <p className="font-mono-tabular text-lg font-semibold mt-0.5 inline-flex items-center gap-1.5">
              <Star className="w-4 h-4 fill-[#D9AC56] text-[#D9AC56]" aria-hidden="true" />
              {recipe.avgRating !== null ? `${recipe.avgRating} (${recipe.ratingCount})` : 'Not rated yet'}
            </p>
          </div>
        </div>
      </header>

      {/* Family Memory & Handwritten Keepsake Card */}
      {(recipe.familyMemory ||
        recipe.taughtBy ||
        recipe.occasion ||
        recipe.specialNote ||
        recipe.sourceHandwritingImage) && (
        <section
          ref={storyReveal.ref}
          className={`reveal-section ${storyReveal.visible ? 'is-visible' : ''} rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 sm:p-8 space-y-4`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              The Family Story Behind This Dish
            </h2>
            {recipe.occasion && (
              <span className="text-xs font-medium text-[#C47752] dark:text-[#D48763]">{recipe.occasion}</span>
            )}
          </div>

          {recipe.familyMemory && (
            <p className="font-display italic text-base sm:text-lg text-[#252A26] dark:text-[#F4EFE4] leading-relaxed">
              &ldquo;{recipe.familyMemory}&rdquo;
            </p>
          )}

          <div className="flex flex-wrap gap-6 text-xs text-[#5A625B] dark:text-[#B0B8AF] pt-1">
            {recipe.taughtBy && (
              <span>
                Taught by: <strong className="text-[#252A26] dark:text-[#F4EFE4]">{recipe.taughtBy}</strong>
              </span>
            )}
            {recipe.recipeOwner && (
              <span>
                Source: <strong className="text-[#252A26] dark:text-[#F4EFE4]">{recipe.recipeOwner}</strong>
              </span>
            )}
          </div>

          {recipe.specialNote && (
            <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] pt-2 border-t border-[#E3DDD0] dark:border-[#2C3A32]">
              <strong className="text-[#254735] dark:text-[#D9AC56]">Kitchen Secret: </strong>
              {recipe.specialNote}
            </p>
          )}

          {recipe.sourceHandwritingImage && (
            <div className="pt-3 border-t border-[#E3DDD0] dark:border-[#2C3A32] space-y-2">
              <p className="text-xs font-semibold inline-flex items-center gap-1.5 text-[#C47752]">
                <FileImage className="w-3.5 h-3.5" aria-hidden="true" />
                Original Handwritten Recipe Keepsake
              </p>
              <SafeImage
                src={recipe.sourceHandwritingImage}
                alt={`Handwritten card for ${recipe.title}`}
                className="max-h-72 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] object-contain"
              />
            </div>
          )}
        </section>
      )}

      {/* Save to Cookbook Bar */}
      {currentUser && userCookbooks.length > 0 && (
        <div
          ref={cookbookBarReveal.ref}
          className={`reveal-section ${cookbookBarReveal.visible ? 'is-visible' : ''} flex flex-wrap items-center gap-3 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] px-5 py-3.5`}
        >
          <BookMarked className="w-4 h-4 text-[#254735] dark:text-[#D9AC56]" aria-hidden="true" />
          <label htmlFor="assign-cookbook" className="text-sm font-medium">
            Organise in My Cookbook:
          </label>
          <select
            id="assign-cookbook"
            value={selectedCookbookId}
            onChange={(e) => handleAssignCookbook(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-sm"
          >
            <option value="">Choose a cookbook...</option>
            {userCookbooks.map((cb) => (
              <option key={cb.id} value={cb.id}>
                {cb.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Main Content Split: Ingredients (Smart Serving Calculator) + Steps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Ingredients & Serving Calculator */}
        <section
          ref={ingredientsReveal.ref}
          className={`reveal-section ${ingredientsReveal.visible ? 'is-visible' : ''} lg:col-span-5 rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 space-y-5`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">Ingredients</h2>
            <button
              type="button"
              onClick={handleAddToShopping}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              Add to Shopping List
            </button>
          </div>

          {/* Smart Serving Calculator */}
          <div className="rounded-xl bg-[#F7F3EA] dark:bg-[#121915] border border-[#E3DDD0] dark:border-[#2C3A32] p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#5A625B] dark:text-[#B0B8AF]">Smart Serving Calculator</p>
              <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">
                Original: {recipe.servings} servings
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setServings((s) => Math.max(1, s - 1))}
                aria-label="Decrease servings"
                className="w-8 h-8 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4] flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span
                key={servings}
                className="font-mono-tabular text-sm font-semibold min-w-[2.5rem] text-center inline-block animate-serving-tick"
                data-testid="servings-value"
              >
                {servings}
              </span>
              <button
                type="button"
                onClick={() => setServings((s) => Math.min(40, s + 1))}
                aria-label="Increase servings"
                className="w-8 h-8 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              {(servings !== recipe.servings || Object.keys(manualOverrides).length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setServings(recipe.servings);
                    setManualOverrides({});
                  }}
                  aria-label="Reset servings to original"
                  title="Reset servings"
                  className="p-1.5 text-[#5A625B] hover:text-[#183426] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <ul className="space-y-3">
            {recipe.ingredients.map((ing, idx) => {
              const scaledQty = scaleQuantity(ing.quantity, recipe.servings, servings);
              const displayQty = manualOverrides[idx] !== undefined ? manualOverrides[idx] : scaledQty;
              const checked = Boolean(checkedIngs[idx]);

              return (
                <li
                  key={idx}
                  className="pb-3 border-b border-[#E3DDD0]/60 dark:border-[#2C3A32]/60 last:border-b-0 last:pb-0 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setCheckedIngs((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                      className="flex items-start gap-2.5 text-left cursor-pointer group"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          checked
                            ? 'bg-[#254735] border-[#254735] text-white'
                            : 'border-[#5A625B]/50 group-hover:border-[#254735]'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                      </span>
                      <span className={`text-sm ${checked ? 'line-through text-[#5A625B]' : ''}`}>
                        {ing.name}
                      </span>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="text"
                        aria-label={`Quantity for ${ing.name}`}
                        value={displayQty}
                        onChange={(e) => setManualOverrides((prev) => ({ ...prev, [idx]: e.target.value }))}
                        className="w-16 text-right font-mono-tabular text-xs font-semibold px-1.5 py-0.5 rounded border border-transparent hover:border-[#E3DDD0] focus:border-[#254735] bg-transparent focus:bg-[#F7F3EA] dark:focus:bg-[#121915] focus:outline-none"
                      />
                      <span className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">{ing.unit}</span>
                    </div>
                  </div>

                  <div className="pl-6">
                    <button
                      type="button"
                      onClick={() => handleAskSubstitutions(ing.name)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5A625B] dark:text-[#B0B8AF] hover:text-[#254735] dark:hover:text-[#D9AC56] cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" aria-hidden="true" />
                      Find substitute
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* AI Ingredient Substitution Box */}
          {subTarget && (
            <div className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold inline-flex items-center gap-1.5 text-[#254735] dark:text-[#D9AC56]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Substitutes for {subTarget}
                </p>
                <button
                  type="button"
                  onClick={() => setSubTarget(null)}
                  className="text-xs text-[#5A625B] cursor-pointer"
                >
                  Close
                </button>
              </div>
              {subLoading && <p className="text-xs text-[#5A625B]">Checking kitchen alternatives...</p>}
              {subError && <p className="text-xs text-[#C47752]">{subError}</p>}
              {!subLoading &&
                !subError &&
                substitutions.map((s, idx) => (
                  <div key={idx} className="text-xs space-y-0.5 pt-1 border-t border-[#E3DDD0]/60 dark:border-[#2C3A32]/60 first:border-t-0 first:pt-0">
                    <p className="font-semibold text-[#183426] dark:text-[#F4EFE4]">
                      {s.substitute} <span className="font-normal text-[#5A625B]">({s.ratio})</span>
                    </p>
                    <p className="text-[#5A625B] dark:text-[#B0B8AF]">{s.flavorNote}</p>
                  </div>
                ))}
            </div>
          )}
        </section>

        {/* Preparation Steps */}
        <section
          ref={stepsReveal.ref}
          className={`reveal-section ${stepsReveal.visible ? 'is-visible' : ''} lg:col-span-7 space-y-5`}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              Preparation Steps
            </h2>
            <button
              type="button"
              onClick={() => onOpenCookingMode(recipe, servings)}
              className="text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
            >
              Open Step-by-Step Cooking Mode →
            </button>
          </div>

          <ol className="space-y-4">
            {recipe.steps.map((step, idx) => (
              <li
                key={step.stepNumber}
                style={{ '--enter-delay': `${Math.min(idx, 8) * 55}ms` } as CSSProperties}
                className="reveal-child rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-5 space-y-2"
              >
                <div className="flex items-center justify-between text-xs text-[#5A625B] dark:text-[#B0B8AF]">
                  <span className="font-mono-tabular font-semibold text-[#C47752]">
                    Step {String(step.stepNumber).padStart(2, '0')}
                  </span>
                  {step.durationMinutes > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono-tabular">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      {step.durationMinutes} mins
                    </span>
                  )}
                </div>
                <p className="text-base leading-relaxed text-[#252A26] dark:text-[#F4EFE4]">{step.instruction}</p>
                {step.tip && (
                  <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] pt-1">
                    <strong className="text-[#254735] dark:text-[#D9AC56]">Tip: </strong>
                    {step.tip}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Community Rating & Comments Discussion */}
      {recipe.isPublic && (
        <section
          ref={commentsReveal.ref}
          className={`reveal-section ${commentsReveal.visible ? 'is-visible' : ''} rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 sm:p-8 space-y-6`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E3DDD0] dark:border-[#2C3A32]">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
                Community Kitchen Table
              </h2>
              <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] mt-1">
                Share how this dish turned out in your home or ask a question.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-[#5A625B] dark:text-[#B0B8AF]">Your Rating:</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => handleRate(star)}
                    aria-label={`Rate ${star} out of 5 stars`}
                    className="p-1 cursor-pointer hover:scale-110 transition-transform"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        (recipe.userRating || 0) >= star
                          ? 'fill-[#D9AC56] text-[#D9AC56]'
                          : 'text-[#5A625B]/40'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    onRequireAuth();
                    return;
                  }
                  setReportTarget({ type: 'recipe', id: recipe.id });
                }}
                aria-label="Report recipe"
                className="ml-2 p-2 rounded-lg text-[#5A625B] hover:text-[#C47752] cursor-pointer"
                title="Report inappropriate content"
              >
                <Flag className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <form onSubmit={handlePostComment} className="space-y-3">
            <label htmlFor="recipe-comment-input" className="block text-sm font-medium">
              Add a note or question
            </label>
            <textarea
              id="recipe-comment-input"
              rows={3}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder={
                currentUser
                  ? 'Share your cooking experience or family twist...'
                  : 'Sign in to leave a comment or reply...'
              }
              className="w-full px-4 py-3 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm focus:outline-none focus:ring-2 focus:ring-[#254735]"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
              >
                Post Comment
              </button>
            </div>
          </form>

          {comments.length === 0 ? (
            <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] py-4">
              No notes shared yet. Be the first cook to share how this dish turned out.
            </p>
          ) : (
            <div className="space-y-5">
              {comments.map((c) => {
                const isMine = currentUser?.id === c.userId;
                return (
                  <div
                    key={c.id}
                    className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#183426] dark:text-[#F4EFE4]">{c.authorName}</p>
                        <p className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF]">
                          {new Date(c.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            if (!currentUser) {
                              onRequireAuth();
                              return;
                            }
                            setReplyTargetId(replyTargetId === c.id ? null : c.id);
                          }}
                          className="text-[#254735] dark:text-[#D9AC56] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3" aria-hidden="true" />
                          Reply
                        </button>
                        {isMine && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(c.id);
                                setEditingText(c.content);
                              }}
                              className="text-[#5A625B] hover:underline cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              className="text-[#C47752] hover:underline cursor-pointer"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {editingCommentId === c.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveCommentEdit(c.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#254735] text-white text-xs font-medium cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCommentId(null)}
                            className="px-3 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] text-[#252A26] dark:text-[#F4EFE4] text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-[#252A26] dark:text-[#F4EFE4]">{c.content}</p>
                    )}

                    {/* Replies */}
                    {c.replies.length > 0 && (
                      <div className="pl-4 space-y-2 border-t border-[#E3DDD0]/60 dark:border-[#2C3A32]/60 pt-2">
                        {c.replies.map((rep) => (
                          <div key={rep.id} className="text-xs space-y-0.5">
                            <p className="font-semibold text-[#183426] dark:text-[#F4EFE4]">{rep.authorName}</p>
                            <p className="text-[#5A625B] dark:text-[#B0B8AF]">{rep.content}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {replyTargetId === c.id && (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Write a reply..."
                          className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4]"
                        />
                        <button
                          type="button"
                          onClick={() => handlePostReply(c.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#254735] text-white text-xs font-medium cursor-pointer"
                        >
                          Send
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Report Dialog */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-md rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-semibold">Report Content</h3>
            <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">
              Let our moderators know why this content should be reviewed.
            </p>
            <textarea
              rows={3}
              required
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe the issue..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] text-[#252A26] dark:text-[#F4EFE4] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#C47752] text-white text-xs font-semibold cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
