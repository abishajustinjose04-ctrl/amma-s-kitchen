import { Bookmark, Clock, Heart, Star } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../i18n/translations';
import type { Recipe } from '../types';
import { SafeImage } from './SafeImage';

interface RecipeCardProps {
  recipe: Recipe;
  onSelect: (recipe: Recipe) => void;
  onToggleFavourite?: (recipeId: number, e: React.MouseEvent) => void;
  onToggleSave?: (recipeId: number, e: React.MouseEvent) => void;
  className?: string;
  style?: React.CSSProperties;
}

export function RecipeCard({
  recipe,
  onSelect,
  onToggleFavourite,
  onToggleSave,
  className = '',
  style,
}: RecipeCardProps) {
  const { language, translateCategory } = useLanguage();
  const totalTime = recipe.prepTime + recipe.cookTime;
  const [popKey, setPopKey] = useState<'save' | 'fav' | null>(null);

  const triggerPop = (kind: 'save' | 'fav') => {
    setPopKey(kind);
    window.setTimeout(() => setPopKey((curr) => (curr === kind ? null : curr)), 320);
  };

  return (
    <article
      style={style}
      className={`group rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-md flex flex-col ${className}`}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#EFE9DC] dark:bg-[#222D27]">
        <button
          type="button"
          onClick={() => onSelect(recipe)}
          aria-label={`Open recipe: ${recipe.title}`}
          className="block w-full h-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#254735]"
        >
          <SafeImage
            src={recipe.imageUrl}
            alt={recipe.title}
            fallbackTitle={recipe.title}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </button>

        {/* Subtle cookbook page corner fold accent on hover */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 w-0 h-0 border-t-[20px] border-r-[20px] border-t-[#F7F3EA]/90 dark:border-t-[#121915]/90 border-r-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        />

        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {onToggleSave && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerPop('save');
                onToggleSave(recipe.id, e);
              }}
              aria-label={recipe.isSaved ? `Remove ${recipe.title} from saved recipes` : `Save ${recipe.title} to collection`}
              className={`w-8 h-8 rounded-full bg-[#FFFDF8]/90 dark:bg-[#1A231E]/90 border border-[#E3DDD0] dark:border-[#2C3A32] flex items-center justify-center text-[#252A26] dark:text-[#F4EFE4] hover:scale-105 transition-transform cursor-pointer ${
                popKey === 'save' ? 'animate-pop-feedback' : ''
              }`}
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${recipe.isSaved ? 'fill-[#254735] text-[#254735] dark:fill-[#D9AC56] dark:text-[#D9AC56]' : ''}`}
                aria-hidden="true"
              />
            </button>
          )}
          {onToggleFavourite && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerPop('fav');
                onToggleFavourite(recipe.id, e);
              }}
              aria-label={recipe.isFavourited ? `Remove ${recipe.title} from favourites` : `Heart ${recipe.title}`}
              className={`w-8 h-8 rounded-full bg-[#FFFDF8]/90 dark:bg-[#1A231E]/90 border border-[#E3DDD0] dark:border-[#2C3A32] flex items-center justify-center text-[#252A26] dark:text-[#F4EFE4] hover:scale-105 transition-transform cursor-pointer ${
                popKey === 'fav' ? 'animate-pop-feedback' : ''
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${recipe.isFavourited ? 'fill-[#C47752] text-[#C47752]' : ''}`}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#5A625B] dark:text-[#B0B8AF] mb-1.5 truncate">
            <span>{translateCategory(recipe.cuisine)}</span>
            <span aria-hidden="true">·</span>
            <span>{translateCategory(recipe.mealType)}</span>
            <span aria-hidden="true">·</span>
            <span>{recipe.dietaryType}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(recipe)}
            className="text-left w-full cursor-pointer focus-visible:outline-none focus-visible:underline"
          >
            <h3 className="font-display text-lg font-semibold leading-snug text-[#252A26] dark:text-[#F4EFE4] group-hover:text-[#254735] dark:group-hover:text-[#D9AC56] transition-colors line-clamp-2">
              {language === 'ta' && recipe.tamilTitle ? recipe.tamilTitle : recipe.title}
            </h3>
          </button>

          {language === 'en' && recipe.tamilTitle && (
            <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] mt-1 line-clamp-1">{recipe.tamilTitle}</p>
          )}
          {language === 'ta' && recipe.tamilTitle && (
            <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] mt-1 line-clamp-1">{recipe.title}</p>
          )}

          <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] mt-2 line-clamp-2 leading-relaxed">
            {recipe.description}
          </p>
        </div>

        <div className="pt-3 border-t border-[#E3DDD0]/70 dark:border-[#2C3A32]/70 flex items-center justify-between text-xs text-[#5A625B] dark:text-[#B0B8AF]">
          <span className="truncate max-w-[140px]">By {recipe.authorName}</span>
          <div className="flex items-center gap-3 shrink-0 font-mono-tabular">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {totalTime}m
            </span>
            {recipe.avgRating !== null && (
              <span className="inline-flex items-center gap-1 text-[#252A26] dark:text-[#F4EFE4]">
                <Star className="w-3.5 h-3.5 fill-[#D9AC56] text-[#D9AC56]" aria-hidden="true" />
                {recipe.avgRating}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
